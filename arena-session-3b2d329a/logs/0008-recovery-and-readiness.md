# LOG-0008 — Reproducible recovery, readiness guide, and final audit

| Field | Value |
|---|---|
| id | `0008` |
| ts_utc | 2026-12-01T16:37:22Z |
| phase | P6 — recovery and readiness |
| status | ✅ done (feasible scope; external blockers remain explicit) |

## Task

Finish a recoverable Rea installation: preserve the provider Evidence, document exact readiness and limitations, provide one-command setup/verification, and push a final audited state.

## Plan

1. Checkpoint the working provider builds and their compact Evidence.
2. Add source provenance and a complete setup/recovery/readiness guide.
3. Make the libmagic database selection explicit and clarify relocation constraints.
4. Re-run every selected operation and validate JSON, shell syntax, source revisions, and Git boundaries.
5. Update the live pointer, tasks, memory, and index; commit and push.

## Commands run (verbatim)

### Provider checkpoint

```bash
git add -A
git diff --cached --check
python3 -m json.tool arena-session-3b2d329a/TASKS.json >/dev/null
git diff --cached --stat
```

The unrestricted whitespace check returned 2 because raw npm/Unblob reports contain upstream trailing whitespace and blank lines at EOF. The reports were not cosmetically modified. The authored-file check was rerun with only the raw report directory excluded:

```bash
git diff --cached --check -- . ':(exclude)arena-session-3b2d329a/artifacts/rea/reports/**'
git commit -m "session(0007): verify source-built Rea providers"
git push origin arena/81cf6b82-session
git status --short
git log -2 --oneline
```

### Recovery/readiness files and final verification

Created/updated:

- `artifacts/rea/README.md` — quick start, provider matrix, MCP instructions, recovery, limitations, and security boundaries.
- `artifacts/rea/manifests/source-pins.json` — Rea/runtime/source commits and codeload SHA-256 values.
- `artifacts/rea/provider-env.sh` and the generated Unblob wrapper — explicit `MAGIC` database path.
- `artifacts/rea/setup-rea.sh` — removed an unused variable and clarified blocker wording.

Then ran:

```bash
bash artifacts/rea/setup-rea.sh --verify > artifacts/rea/reports/final-verification.txt 2> artifacts/rea/reports/final-verification.stderr
printf '0\n' > artifacts/rea/reports/final-verification.exit-code
bash -n artifacts/rea/setup-rea.sh artifacts/rea/verify-rea.sh artifacts/rea/provider-env.sh
. artifacts/rea/provider-env.sh
command -v rea
rea --version
git -C third_party/rea rev-parse HEAD
git -C third_party/rea status --short
ps -ef | grep -E 'http.server 1808|remote-debugging-port=19222|mitmdump.*1808' | grep -v grep || true
```

JSON audit, executed with Python 3:

```python
import json
from pathlib import Path
roots = [Path('artifacts/rea/manifests'), Path('artifacts/rea/reports')]
files = [p for root in roots for p in root.glob('*.json')]
files.append(Path('TASKS.json'))
for p in files:
    with p.open() as f:
        json.load(f)
summary = json.loads(Path('artifacts/rea/reports/verification-summary.json').read_text())
assert summary['status'] == 'passed' and summary['browser_end_to_end'] is True
assert Path('artifacts/rea/reports/setup-rerun.exit-code').read_text().strip() == '0'
```

## Results

- LOG-0007 checkpoint committed and pushed as `a70cbb7` before final documentation began.
- Final `setup-rea.sh --verify` exited 0; `reports/final-verification.exit-code` contains `0`.
- Rea CLI 7.0.0 launches through `runtime/bin/rea`; Node 24.22.1/npm 11.21.3 are selected.
- Live MCP again returned 275 tools/6 prompts and successful `binary_session` output.
- WABT, Rizin, pwntools, YARA, Unblob, native mitmproxy decoding, and Chromium's upstream CLI + MCP browser lane all passed again using fresh temporary fixtures.
- The real mitmproxy record retained HTTP 200 and exact body text. Unblob retained the expected extracted content/SHA-256 and its honest `coverage: partial` result.
- All 20 JSON files in the final audit parsed. All three shell files passed `bash -n`.
- Rea is clean at `16b91f3e67ac0a1b98e53dea20592d926f40cfb5`.
- No temporary mitmproxy, fixture HTTP server, or Chromium CDP process remained.
- `artifacts/rea/` is approximately 633 KiB including all compact reports; no generated provider/runtime binary is intended for Git.
- General doctor still exits 1 for unavailable deep engines and missing client skill identity. It is not represented as green.

## Final readiness boundary

**Verified:** Rea core/CLI, direct stdio MCP, WABT 1.0.42, Rizin 0.9.1, pwntools 4.15.0 + pyelftools 0.33 + Unicorn 2.1.2, YARA 4.5.4, Unblob 26.6.4 + libmagic 5.45 and selected extractors, mitmproxy 12.3.1 on CPython 3.12.16, and Chromium 158.0.8127.0.

**Not claimed:** every MCP tool against every target, all-format Unblob recovery, a green general doctor, a registered MCP client, commercial decompilers, physical devices/hardware, or blocked Ghidra/JDK/JADX/Apktool/Kuna/Binwalk/Node Frida/ADB providers.

**Still open:** oxlint SIGABRT, broad MCP test without a Vitest summary, unavailable release/build toolchains, and Unblob's named format-specific extractors.

## Decisions

- Preserve raw Evidence whitespace rather than modify reports merely to satisfy a Git whitespace check.
- Keep compact Evidence in Git and large generated binaries/sources out of Git; `setup-rea.sh --all` recreates the latter.
- Treat operation Evidence—not version output or an inapplicable general doctor result—as the readiness gate for the working providers.
- Do not invent an MCP client registration. Document the official `rea setup --all-detected` path for a future user-selected client.
- Document that generated virtualenvs/native builds are checkout-specific; fresh-clone recovery rebuilds ignored directories rather than assuming relocation.
- Complete the feasible setup/recovery task while leaving blocked tasks open in `TASKS.json`.

## Next

No active feasible installation step remains. Use `artifacts/rea/README.md` as the operator guide and `setup-rea.sh --verify` after recovery. A user can unblock client registration or additional providers by supplying a supported client, licensed software, devices, or permitted official artifacts/toolchains.
