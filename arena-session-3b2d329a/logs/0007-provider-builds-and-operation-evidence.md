# LOG-0007 — Source-built providers and operation-level Evidence

| Field | Value |
|---|---|
| id | `0007` |
| ts_utc | 2026-12-01T16:25:05Z |
| phase | P5 — external providers |
| status | 🟡 partial (all feasible selected providers pass; optional engines remain blocked) |

## Task

Recover from the release-asset CDN restriction by installing valid registry/source alternatives, configure their Rea environment, and prove readiness with real operations rather than version banners alone.

## Plan

1. Build the exact WABT/Rizin profiles and establish the exact Python diagnostic profiles.
2. Stage Chromium and its runtime libraries, then verify a real CDP target and Rea's browser lane.
3. Build CPython's missing native prerequisites and install mitmproxy 12.3.1.
4. Supply a real YARA CLI and native libmagic/Unblob extraction path.
5. Preserve operation Evidence, diagnostics, exact manifests, and a reusable installer/verifier.

## Commands run (verbatim, grouped by logical operation)

The exploratory probes and their failures are retained in the report files. The canonical reusable forms of the successful builds are now in `artifacts/rea/setup-rea.sh`; the following are the principal commands actually executed while deriving it.

### WABT, Rizin, Python diagnostics, and Chromium

```bash
git clone --depth 1 --branch 1.0.42 --recursive https://github.com/WebAssembly/wabt.git providers/sources/wabt
cmake -S providers/sources/wabt -B providers/sources/wabt/build -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX="$PWD/providers/wabt" -DBUILD_TESTS=OFF
cmake --build providers/sources/wabt/build --parallel 2
cmake --install providers/sources/wabt/build
REA_WABT_BIN_DIRECTORY="$PWD/providers/wabt/bin" node scripts/rea.mjs inspect-wasm-artifact /tmp/rea-smoke.wasm --json

git clone --depth 1 --branch v0.9.1 --recursive https://github.com/rizinorg/rizin.git providers/sources/rizin
meson setup providers/sources/rizin/build providers/sources/rizin --prefix="$PWD/providers/rizin" --libdir=lib/x86_64-linux-gnu
meson compile -C providers/sources/rizin/build -j 2
meson install -C providers/sources/rizin/build
REA_RIZIN_COMMAND="$PWD/providers/rizin/bin/rizin" node scripts/rea.mjs execute-rizin-command /bin/true iI --json

python/venv/bin/pip install pwntools==4.15.0 pyelftools==0.33 unicorn==2.1.2
python/venv/bin/pip check
REA_PWNTOOLS_PYTHON="$PWD/python/venv/bin/python" node scripts/rea.mjs inspect-binary-layout /bin/true --json

npm install --prefix runtime/chromium --ignore-scripts @sparticuz/chromium@158.0.0
providers/chromium/chrome --version
```

Rizin's blocked Meson release downloads were replaced with the pinned codeload source cache. PCRE2 was cloned recursively to retain SLJIT; Zydis v4.1.0 was cloned recursively and `make amalgamate` generated `amalgamated-dist/Zydis.c` and `Zydis.h`. The exact archive SHA-256 values and overlays are encoded in `setup-rea.sh`. Chromium's Brotli archives were manually unpacked; its wrapper supplies the staged AL2023 libraries, local fonts, and SwiftShader files.

### CPython and mitmproxy

```bash
git clone --depth 1 --branch openssl-3.5.10 https://github.com/openssl/openssl.git providers/sources/openssl
(cd providers/sources/openssl && ./Configure --prefix="$PWD/providers/openssl" shared && make -j2 && make install_sw)

git clone --depth 1 --branch v3.12.16 https://github.com/python/cpython.git providers/sources/cpython
# zlib 1.3.2 and libffi 3.8.0 were configured/installed first.
(cd providers/sources/cpython && CPPFLAGS="-I$PWD/providers/zlib/include -I$PWD/providers/openssl/include -I$PWD/providers/libffi/include" LDFLAGS="-L$PWD/providers/zlib/lib -L$PWD/providers/openssl/lib -L$PWD/providers/libffi/lib/x86_64-linux-gnu -Wl,-rpath,$PWD/providers/zlib/lib -Wl,-rpath,$PWD/providers/openssl/lib -Wl,-rpath,$PWD/providers/libffi/lib/x86_64-linux-gnu" ./configure --prefix="$PWD/runtime/python312" --with-ensurepip=install --with-openssl="$PWD/providers/openssl" --with-openssl-rpath=auto && make -j2 && make install)
runtime/python312/bin/python3.12 -m venv python/mitmproxy-venv
python/mitmproxy-venv/bin/pip install mitmproxy==12.3.1
python/mitmproxy-venv/bin/pip check
python/mitmproxy-venv/bin/mitmdump --version
python/mitmproxy-venv/bin/pip freeze > artifacts/rea/reports/mitmproxy-freeze.txt
```

The first CPython install failed in ensurepip because zlib was unavailable; the later startup failed at `_ctypes` because libffi headers were unavailable. Those failures were fixed by source-building zlib 1.3.2 and libffi 3.8.0 and rebuilding CPython, not by suppressing imports.

### YARA CLI

```bash
git clone --depth 1 --branch v4.5.4 https://github.com/VirusTotal/yara.git providers/sources/yara
YARA_SO="$PWD/python/venv/lib/python3.11/site-packages/yara.cpython-311-x86_64-linux-gnu.so"
gcc -O2 -fPIC -shared -Dmain=yara_main -Iproviders/sources/yara/libyara/include -Iproviders/sources/yara/libyara -Iproviders/sources/yara/cli providers/sources/yara/cli/args.c providers/sources/yara/cli/common.c providers/sources/yara/cli/threading.c providers/sources/yara/cli/yara.c "$YARA_SO" -Wl,--allow-shlib-undefined -Wl,-rpath,"$PWD/python/venv/lib/python3.11/site-packages" -Wl,-rpath,"$PWD/python/venv/lib/python3.11/site-packages/yara_python.libs" -lpthread -ldl -lm -o providers/yara/lib/libyara-cli.so
providers/yara/bin/yara --version
REA_YARA_COMMAND="$PWD/providers/yara/bin/yara" node scripts/rea.mjs inspect-yara-matches /tmp/rea-smoke.wasm --rule_paths /tmp/rea-smoke.yar --json
```

A direct C executable linked to the Python extension failed with `undefined symbol: PyExc_StopIteration`. The working implementation loads the same upstream CLI from the Python process that owns the official yara-python extension. It is a real upstream YARA scanner, not a pattern-matching imitation.

### libmagic, Unblob, and native extractors

```bash
# Compiled upstream file FILE5_45 sources with artifacts/rea/file-config.h.
gcc -shared -Wl,-soname,libmagic.so.1 -o "$OUT/lib/libmagic.so.1.0.0" $objects -lm
gcc -o "$OUT/bin/file" "$PWD/providers/sources/file/build-config/objects/file-main.o" "$PWD/providers/sources/file/build-config/objects/seccomp.o" -L"$OUT/lib" -Wl,-rpath,"$OUT/lib" -lmagic -lm
cat providers/sources/file/magic/Header providers/sources/file/magic/Localstuff providers/sources/file/magic/Magdir/* > providers/sources/file/build-config/magic
providers/libmagic/bin/file -C -m providers/sources/file/build-config/magic
LD_LIBRARY_PATH="$PWD/providers/libmagic/lib" python/venv/bin/python -c 'import magic; print(magic.from_file("/bin/true"))'
LD_LIBRARY_PATH="$PWD/providers/libmagic/lib" python/venv/bin/unblob --version

make -C providers/sources/rizin/subprojects/zstd-1.5.7 -j2
make -C providers/sources/rizin/subprojects/zstd-1.5.7 install PREFIX="$PWD/providers/extractors" LIBDIR="$PWD/providers/extractors/lib" INCLUDEDIR="$PWD/providers/extractors/include"
make -C providers/sources/rizin/subprojects/lz4-1.10.0 -j2
make -C providers/sources/rizin/subprojects/lz4-1.10.0 install PREFIX="$PWD/providers/extractors" LIBDIR="$PWD/providers/extractors/lib" INCLUDEDIR="$PWD/providers/extractors/include"
git clone --depth 1 --branch 25.01 https://github.com/ip7z/7zip.git providers/sources/7zip
make -C providers/sources/7zip/CPP/7zip/Bundles/Alone2 -j2 -f makefile.gcc
cp providers/sources/7zip/CPP/7zip/Bundles/Alone2/_o/7zz providers/extractors/bin/7z

providers/libmagic/bin/unblob -f -e /tmp/rea-unblob-direct --report /tmp/rea-unblob-direct-report.json /tmp/rea-unblob-input.tar.gz
REA_UNBLOB_COMMAND="$PWD/providers/libmagic/bin/unblob" node scripts/rea.mjs extract-firmware /tmp/rea-unblob-input.tar.gz /tmp/rea-unblob-rea --json
```

The first magic database command wrote `magic.mgc` in the working directory rather than beside the source database; copying the generated database to `providers/libmagic/share/misc/magic.mgc` resolved the load error. The setup script performs this step in the build directory explicitly.

### Real mitmproxy and Chromium operations

```bash
python3 -m http.server 18080 --bind 127.0.0.1 --directory /tmp/rea-mitmproxy-smoke/www &
python/mitmproxy-venv/bin/mitmdump -q --mode reverse:http://127.0.0.1:18080 --listen-host 127.0.0.1 -p 18081 --set confdir=/tmp/rea-mitmproxy-smoke/conf -w /tmp/rea-mitmproxy-smoke/session.mitm &
REA_MITMDUMP_COMMAND="$PWD/python/mitmproxy-venv/bin/mitmdump" node scripts/rea.mjs inspect-web-network-capture /tmp/rea-mitmproxy-smoke/session.mitm mitmproxy --json

providers/chromium/chrome --headless=new --no-sandbox --disable-dev-shm-usage --no-first-run --no-default-browser-check --remote-debugging-address=127.0.0.1 --remote-debugging-port=19222 --user-data-dir="$PWD/.rea-state/chromium-smoke" about:blank
node scripts/rea.mjs list-browser-targets http://127.0.0.1:19222 --json
node scripts/rea.mjs inspect-web-page http://127.0.0.1:19222 BBEF026B3F53D9B51E787EDBD3279B60 --allowed-origins http://127.0.0.1:18082 --include-script-sources --include-accessibility-text --observation-ms 1000 --json
REA_BROWSER_EXECUTABLE="$PWD/providers/chromium/chrome" REA_BROWSER_NO_SANDBOX=true npm run verify:browser:runtime
```

The first proxy fixture requested `/rea-smoke`, which did not exist; it correctly captured 404 responses and the readiness loop rejected them. The corrected request was `/index.html?verified=true`. Chromium initially listed no supported page targets because `about:blank` is intentionally excluded; loading a real loopback HTTP page produced a target and successful page inspection. Temporary browser/server processes were stopped afterward.

### Reproducibility and clean verification

```bash
bash -n artifacts/rea/setup-rea.sh
bash -n artifacts/rea/verify-rea.sh
bash -n artifacts/rea/provider-env.sh
bash artifacts/rea/verify-rea.sh
npm ci --dry-run --ignore-scripts --prefix /tmp/rea-node-lock-check
npm ci --dry-run --ignore-scripts --prefix /tmp/rea-chromium-lock-check
python/venv/bin/python -m pip install --dry-run --no-deps -r artifacts/rea/manifests/python311-requirements.txt
python/mitmproxy-venv/bin/python -m pip install --dry-run --no-deps -r artifacts/rea/manifests/python312-mitmproxy-requirements.txt
bash artifacts/rea/setup-rea.sh --all
. artifacts/rea/provider-env.sh
command -v rea
rea --version
```

The first clean verifier run rejected its own YARA assertion because the fixture contains two `answer` strings (data plus export name), while the test expected one. The corrected assertion checks rule identity, per-rule/list counts, and aggregate count. The first full installer rerun used a session-relative submodule path from the repository root and failed before changes; the second found a `set -u` same-line `local` expansion in the libmagic function. Both script bugs were fixed. The final complete `--all` rerun exited 0.

## Results

| Capability | Verified result | Evidence |
|---|---|---|
| Rea CLI / MCP | Rea 7.0.0; Node 24.22.1/npm 11.21.3; 275 tools/6 prompts; sorted-name SHA-256 `8aa9d6c92401654ad50975845cb8e295f5bdf2178b75ea1d1f52e0e5021249ac` | `reports/mcp-smoke.json` |
| WABT | 1.0.42; actual WAT→WASM and Rea artifact inspection | `reports/wabt-smoke.json` |
| Rizin | 0.9.1 at `c3a90e9226d977f58f4e9c75f78fa6b07afe13c7`; `/bin/true iI --json` | `reports/rizin-smoke.json` |
| Native diagnostics | pwntools 4.15.0, pyelftools 0.33, Unicorn 2.1.2; `/bin/true` layout | `reports/pwntools-layout.json` |
| YARA | Upstream CLI 4.5.4 linked to official yara-python libyara; real rule match | `reports/yara-smoke.json` |
| Unblob | 26.6.4 + libmagic 5.45; nested tar/gzip extraction and SHA-256 verification | `reports/unblob-rea-extraction.json` |
| mitmproxy | 12.3.1 on CPython 3.12.16; real loopback HTTP 200 native capture decoded | `reports/mitmproxy-native-capture.json` |
| Chromium | 158.0.8127.0; real CDP page plus upstream browser runtime lane, 8 public cases | `reports/chromium-page-inspection.json`, `reports/browser-runtime-verification-result.json` |
| Reproducibility | Manifest dry-runs, shell syntax checks, and final idempotent `setup-rea.sh --all` passed | `reports/verification-summary.json`, `reports/setup-rerun.txt` |

- `artifacts/rea/reports/setup-rerun.exit-code` is `0`.
- Unblob's Evidence reports `coverage: partial`: the extracted plain-text leaf is an unclassified range. The expected file content and digest are nevertheless verified. Missing format-specific extractors remain listed in `reports/unblob-external-dependencies.txt`.
- General `rea doctor` exits 1 and reports unconfigured Ghidra, IDA, JADX, Kuna, Hopper, and skill identity. Doctor's scoped provider IDs do not include WABT, Rizin, browser, YARA, Unblob, mitmproxy, or pwntools, so operation Evidence is the readiness gate for those working providers.
- Exact tested Python packages were frozen after the pwntools/Unicorn downgrade; both environments pass `pip check`.
- The compact Evidence and command reports are now tracked in Git. Multi-gigabyte runtimes, provider builds, and source trees remain ignored.

## Decisions

- Use source archives, Git checkouts, npm, and PyPI only through permitted hosts; do not bypass the release-CDN policy.
- Do not configure jdk4py as a full JDK, PyPI Binwalk 2.1 as Binwalk 3.1, Python Frida as Rea's Node binding, or downloader packages as ADB.
- Keep `REA_BROWSER_NO_SANDBOX=true` scoped to this container. It disables Chromium's sandbox for launch; it is not an Rea security boundary.
- Keep the YARA implementation details transparent: Rea runs the real upstream CLI, while its Evidence leaves the command provider version null because Rea does not probe YARA's version. Direct `--version` verification establishes 4.5.4.
- Do not treat general doctor health or version banners as substitutes for operation Evidence.
- Defer Ghidra/full JDK/JADX/Apktool/Kuna/Binwalk/Node Frida/ADB and commercial/GUI/hardware capabilities rather than invent readiness.

## Next

Write the final provider/readiness and recovery guide, update memory/task state, commit and push the checkpoint, then perform a final Git/status and Evidence audit.
