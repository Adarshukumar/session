#!/usr/bin/env bash
# Operation-level verification for every provider installed by setup-rea.sh.
set -euo pipefail
HERE=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
ROOT=$(CDPATH= cd -- "$HERE/../.." && pwd)
REA="$ROOT/third_party/rea"
REPORTS="$ROOT/artifacts/rea/reports"
WORK=$(mktemp -d /tmp/rea-verify.XXXXXX)
http_pid=
proxy_pid=

cleanup() {
  local status=$?
  trap - EXIT INT TERM
  if [[ -n ${proxy_pid:-} ]]; then kill -INT "$proxy_pid" 2>/dev/null || true; wait "$proxy_pid" 2>/dev/null || true; fi
  if [[ -n ${http_pid:-} ]]; then kill "$http_pid" 2>/dev/null || true; wait "$http_pid" 2>/dev/null || true; fi
  rm -rf "$WORK"
  exit "$status"
}
trap cleanup EXIT INT TERM
mkdir -p "$REPORTS"
# shellcheck source=provider-env.sh
. "$HERE/provider-env.sh"
export PATH="$ROOT/python/venv/bin:$PATH"

require_version() {
  local expected=$1; shift
  local output
  output=$("$@" 2>&1)
  [[ $output == *"$expected"* ]] || { echo "Expected $expected from: $*; got: $output" >&2; exit 1; }
  printf '%s\n' "$output" | head -3
}

validate_evidence() {
  local path=$1 operation=$2
  python3 - "$path" "$operation" <<'PY'
import json,sys
path,operation=sys.argv[1:]
with open(path) as f: data=json.load(f)
assert data.get('operation') == operation, (path,data.get('operation'))
assert data.get('evidence_format') == 2, (path,data.get('evidence_format'))
assert data.get('error') is None, (path,data.get('error'))
print(f"PASS {operation}: {path}")
PY
}

run_rea() {
  local report=$1 operation=$2; shift 2
  (cd "$REA" && node scripts/rea.mjs "$@") > "$REPORTS/$report.json"
  validate_evidence "$REPORTS/$report.json" "$operation"
}

require_version v24.22.1 node --version
require_version 11.21.3 npm --version
require_version 7.0.0 node "$REA/scripts/rea.mjs" --version
"$REA_PWNTOOLS_PYTHON" -m pip check > "$REPORTS/python-pip-check.txt"
"$ROOT/python/mitmproxy-venv/bin/python" -m pip check > "$REPORTS/mitmproxy-pip-check.txt"
"$REA_PWNTOOLS_PYTHON" -m pip freeze > "$REPORTS/python-freeze.txt"
"$ROOT/python/mitmproxy-venv/bin/python" -m pip freeze > "$REPORTS/mitmproxy-freeze.txt"

# Exact pinned native-diagnostics profile.
"$REA_PWNTOOLS_PYTHON" - <<'PY'
from importlib.metadata import version
expected={'pwntools':'4.15.0','pyelftools':'0.33','unicorn':'2.1.2','unblob':'26.6.4','yara-python':'4.5.4'}
for package,wanted in expected.items():
    actual=version(package)
    assert actual==wanted,(package,actual,wanted)
    print(f'PASS {package} {actual}')
PY

# Real stdio MCP discovery and binary_session.
node "$HERE/mcp-smoke.mjs" "$REPORTS/mcp-smoke.json" > "$REPORTS/mcp-smoke.txt"
python3 - <<PY
import json
p='$REPORTS/mcp-smoke.json'
d=json.load(open(p))
assert d['ok'],d['errors']
assert d['tool_count']==275,d['tool_count']
assert d['prompt_count']==6,d['prompt_count']
assert d['tools_sha256']=='8aa9d6c92401654ad50975845cb8e295f5bdf2178b75ea1d1f52e0e5021249ac',d['tools_sha256']
print('PASS live MCP: 275 tools, 6 prompts, binary_session observed')
PY

# WABT: compile a fixture, then inspect its actual bytes through Rea.
for tool in wasm-validate wasm-objdump wasm2wat wat2wasm; do
  require_version 1.0.42 "$REA_WABT_BIN_DIRECTORY/$tool" --version
done
cat > "$WORK/module.wat" <<'WAT'
(module
  (memory (export "memory") 1)
  (data (i32.const 16) "answer")
  (func (export "answer") (result i32) i32.const 42))
WAT
"$REA_WABT_BIN_DIRECTORY/wat2wasm" "$WORK/module.wat" -o "$WORK/module.wasm"
run_rea wabt-smoke inspect_wasm_artifact inspect-wasm-artifact "$WORK/module.wasm" --json

# Rizin and pwntools inspect /bin/true without executing it.
require_version 0.9.1 "$REA_RIZIN_COMMAND" -v
run_rea rizin-smoke execute_rizin_command execute-rizin-command /bin/true iI --json
run_rea pwntools-layout inspect_binary_layout inspect-binary-layout /bin/true --json

# YARA: compile and match a real rule through Rea.
require_version 4.5.4 "$REA_YARA_COMMAND" --version
cat > "$WORK/module.yar" <<'YAR'
rule WebAssemblyAnswer {
  meta:
    description = "Rea provider smoke fixture"
    verified = true
  strings:
    $answer = "answer"
  condition:
    $answer
}
YAR
run_rea yara-smoke inspect_yara_matches inspect-yara-matches "$WORK/module.wasm" --rule_paths "$WORK/module.yar" --json
python3 - <<PY
import json
r=json.load(open('$REPORTS/yara-smoke.json'))['normalized_result']
assert any(m['rule']=='WebAssemblyAnswer' and m['string_match_count']>=1 and m['string_match_count']==len(m['strings']) for m in r['matches']),r
assert r['coverage']['string_matches']==sum(m['string_match_count'] for m in r['matches']),r['coverage']
print('PASS YARA match, metadata, and match-count consistency')
PY

# Unblob/libmagic/7-Zip: extract a nested archive through Rea and verify content.
require_version 26.6.4 "$REA_UNBLOB_COMMAND" --version
mkdir -p "$WORK/archive/firmware/etc"
printf 'REA_UNBLOB_EXTRACTION_OK\n' > "$WORK/archive/firmware/etc/banner.txt"
tar -czf "$WORK/firmware.tar.gz" -C "$WORK/archive" firmware
run_rea unblob-rea-extraction extract_firmware extract-firmware "$WORK/firmware.tar.gz" "$WORK/extracted" --json
python3 - <<PY
import hashlib,json,pathlib
r=json.load(open('$REPORTS/unblob-rea-extraction.json'))['normalized_result']
rows=[x for x in r['files'] if x['relative_path'].endswith('/firmware/etc/banner.txt')]
assert len(rows)==1,r['files']
p=pathlib.Path(rows[0]['path'])
assert p.read_text()=='REA_UNBLOB_EXTRACTION_OK\n'
assert hashlib.sha256(p.read_bytes()).hexdigest()==rows[0]['sha256']
print('PASS Unblob nested extraction and SHA-256; coverage:',r['coverage'])
PY
"$REA_UNBLOB_COMMAND" --show-external-dependencies > "$REPORTS/unblob-external-dependencies.txt" || true

# Native mitmproxy capture: real loopback HTTP request, no synthetic tnetstring.
require_version 12.3.1 "$REA_MITMDUMP_COMMAND" --version
mkdir -p "$WORK/www" "$WORK/mitm-conf"
printf 'Rea native capture verified\n' > "$WORK/www/index.html"
read -r http_port proxy_port < <(node - <<'JS'
const net=require('node:net');
(async()=>{
  const servers=[net.createServer(),net.createServer()];
  await Promise.all(servers.map(s=>new Promise((resolve,reject)=>s.listen(0,'127.0.0.1',resolve).once('error',reject))));
  console.log(servers.map(s=>s.address().port).join(' '));
  await Promise.all(servers.map(s=>new Promise(r=>s.close(r))));
})().catch(error=>{console.error(error);process.exit(1)});
JS
)
python3 -m http.server "$http_port" --bind 127.0.0.1 --directory "$WORK/www" > "$WORK/http.log" 2>&1 & http_pid=$!
"$REA_MITMDUMP_COMMAND" -q --mode "reverse:http://127.0.0.1:$http_port" \
  --listen-host 127.0.0.1 -p "$proxy_port" --set "confdir=$WORK/mitm-conf" \
  -w "$WORK/session.mitm" > "$WORK/mitmdump.log" 2>&1 & proxy_pid=$!
node - "$proxy_port" <<'JS'
const port=process.argv[2];
const deadline=Date.now()+15000;
while(Date.now()<deadline){
  try {
    const r=await fetch(`http://127.0.0.1:${port}/index.html?verified=true`);
    const text=await r.text();
    if(r.status===200 && text==='Rea native capture verified\n') process.exit(0);
  } catch {}
  await new Promise(r=>setTimeout(r,200));
}
throw new Error('loopback mitmproxy capture did not return the fixture');
JS
kill -INT "$proxy_pid"; wait "$proxy_pid"; proxy_pid=
kill "$http_pid" 2>/dev/null || true; wait "$http_pid" 2>/dev/null || true; http_pid=
run_rea mitmproxy-native-capture inspect_web_network_capture inspect-web-network-capture "$WORK/session.mitm" mitmproxy --json
python3 - <<PY
import json
r=json.load(open('$REPORTS/mitmproxy-native-capture.json'))['normalized_result']
assert r['decoder']['version']=='12.3.1',r['decoder']
record=next(x for x in r['records'] if x['reported']['request']['path']=='/index.html?verified=true')
assert record['reported']['response']['status_code']==200
assert record['reported']['response']['content']=='Rea native capture verified\n'
print('PASS mitmproxy native capture: HTTP 200 and exact body')
PY

# Chromium: run Rea's own real CLI + stdio MCP browser verification lane.
require_version 158.0.8127.0 "$REA_BROWSER_EXECUTABLE" --version
if [[ ${REA_VERIFY_BROWSER:-1} == 1 ]]; then
  (cd "$REA" && npm run verify:browser:runtime) > "$REPORTS/browser-runtime-verification.txt" 2> "$REPORTS/browser-runtime-verification.stderr"
  python3 - <<PY
import json,pathlib
raw=pathlib.Path('$REPORTS/browser-runtime-verification.txt').read_text()
start=raw.index('{\n  "status"')
result=raw[start:]
data=json.loads(result)
assert data['status']=='passed',data
pathlib.Path('$REPORTS/browser-runtime-verification-result.json').write_text(result)
print('PASS upstream browser runtime:',data['public_cases'],'public cases; CLI and MCP digests agree')
PY
else
  echo 'SKIP upstream browser runtime because REA_VERIFY_BROWSER=0'
fi

# Doctor intentionally remains a report, not a gate for operation-verified providers:
# its scoped provider IDs do not include WABT/Rizin/browser/YARA/Unblob/pwntools.
set +e
(cd "$REA" && node scripts/rea.mjs doctor --json) > "$REPORTS/doctor-configured.json"
doctor_status=$?
set -e
printf '%s\n' "$doctor_status" > "$REPORTS/doctor-configured.exit-code"
python3 - <<PY
import json
p='$REPORTS/doctor-configured.json'
d=json.load(open(p))
assert d['identity']['cli_package_version']=='7.0.0'
print('Doctor status:',$doctor_status,'healthy:',d['healthy'])
print('Unavailable deep engines:',', '.join(x['id'] for x in d['providerInspections'] if not x['available']))
PY

python3 - <<PY
import json,pathlib
report={
  'schema':'rea-session-verification/1',
  'status':'passed',
  'rea':'7.0.0',
  'node':'24.22.1',
  'mcp':{'tools':275,'prompts':6,'tools_sha256':'8aa9d6c92401654ad50975845cb8e295f5bdf2178b75ea1d1f52e0e5021249ac'},
  'providers':{
    'wabt':'1.0.42','rizin':'0.9.1','pwntools':'4.15.0',
    'pyelftools':'0.33','unicorn':'2.1.2','yara':'4.5.4',
    'unblob':'26.6.4','libmagic':'5.45','mitmproxy':'12.3.1',
    'chromium':'158.0.8127.0'
  },
  'browser_end_to_end': ${REA_VERIFY_BROWSER:-1} == 1,
  'doctor_exit_code': $doctor_status,
  'doctor_is_operation_gate': False,
}
pathlib.Path('$REPORTS/verification-summary.json').write_text(json.dumps(report,indent=2)+'\n')
PY
echo "All selected Rea operation-level checks passed. Reports: $REPORTS"
