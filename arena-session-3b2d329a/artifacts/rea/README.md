# Rea 7.0.0 — session setup, readiness, and recovery

- **Host tested:** Debian 12, Linux x86_64
- **Verification date:** 2026-12-01
- **Rea source:** `16b91f3e67ac0a1b98e53dea20592d926f40cfb5`
- **Current result:** all selected, feasible provider operations pass. Optional deep engines and agent-client registration remain unavailable.

This directory contains the owned setup and verification files. Upstream Rea remains a credited Git submodule at `../../third_party/rea`; upstream sources and licenses are not copied into these scripts.

## Quick start

From this session directory (`arena-session-3b2d329a/`):

```bash
# Use the existing installation.
. artifacts/rea/provider-env.sh
rea --version
rea doctor --json

# Re-run every operation-level verification.
bash artifacts/rea/setup-rea.sh --verify

# Install or rebuild all feasible components, then verify them.
bash artifacts/rea/setup-rea.sh --all
```

`setup-rea.sh` is idempotent for version-matched installations. Its default mode is `--all`. Other modes:

```bash
bash artifacts/rea/setup-rea.sh --core       # Node, Rea, Python 3.11 environment
bash artifacts/rea/setup-rea.sh --providers  # Core + providers, without final tests
REA_VERIFY_BROWSER=0 bash artifacts/rea/setup-rea.sh --verify
REA_BUILD_JOBS=2 bash artifacts/rea/setup-rea.sh --all
```

The full installer needs Git, curl, tar, Make, GCC/G++, Perl, Python 3 with `venv`, and a system npm for the one-time Node bootstrap. It uses no sudo and changes no host packages. Source builds use two jobs by default for the memory-constrained host.

**Source `provider-env.sh` in every new shell before launching Rea or its MCP server.** It selects the pinned Node runtime, the `runtime/bin/rea` launcher, provider paths, extractor `PATH`, libmagic database, and native library paths. Exporting variables in one shell does not update an already-running MCP server; restart/reconnect it after changes.

## Owned files

| File | Purpose |
|---|---|
| `setup-rea.sh` | Repeatable core/provider installer; writes an explicit blocker report. |
| `verify-rea.sh` | Generates fresh fixtures and performs real CLI/MCP/provider operations. |
| `provider-env.sh` | Checkout-relative runtime and provider environment. |
| `mcp-smoke.mjs` | Real stdio SDK discovery and `binary_session` check. |
| `file-config.h` | Reviewed Debian/glibc build configuration for upstream file/libmagic 5.45. |
| `manifests/` | Exact npm/Python locks and source commits/archive hashes. |
| `reports/verification-summary.json` | Machine-readable final operation result. |
| `reports/` | Compact raw Evidence, doctor diagnostics, build/test output, and freezes. |

Large generated runtimes, Python environments, source trees, and provider binaries stay under ignored `runtime/`, `python/`, and `providers/` directories. They are not Git deliverables. Compact verification Evidence **is tracked** so a recovered session can establish exactly what was tested.

## Verified readiness

The following are operation-verified, not merely present on `PATH`:

| Component | Exact version | Real check performed | Evidence |
|---|---|---|---|
| Rea CLI | 7.0.0 | Version/catalog checks and direct CLI operations | `reports/verification-summary.json` |
| Node/npm | 24.22.1 / 11.21.3 | Pinned runtime runs Rea and its locked build | `reports/setup-rerun.txt` |
| MCP | 275 tools, 6 prompts | Real stdio SDK connection, discovery, `binary_session` | `reports/mcp-smoke.json` |
| WABT | 1.0.42 | Compile WAT to WASM; Rea validates, dissects, and disassembles it | `reports/wabt-smoke.json` |
| Rizin | 0.9.1 | Execute `iI --json` against `/bin/true` through Rea | `reports/rizin-smoke.json` |
| Native diagnostics | pwntools 4.15.0; pyelftools 0.33; Unicorn 2.1.2 | Inspect `/bin/true` ELF layout without executing it | `reports/pwntools-layout.json` |
| YARA | 4.5.4 | Compile a real rule and return matches, metadata, and offsets | `reports/yara-smoke.json` |
| Unblob/libmagic | 26.6.4 / file 5.45 | Extract nested tar/gzip content through Rea; verify bytes and SHA-256 | `reports/unblob-rea-extraction.json` |
| Native extractors | 7-Zip 25.01; zstd 1.5.7; LZ4 1.10.0 | Supply Unblob extractor commands; archive path exercised | `reports/unblob-external-dependencies.txt` |
| mitmproxy | 12.3.1 on CPython 3.12.16 | Capture a real loopback HTTP 200 flow; Rea decodes native `.mitm` bytes | `reports/mitmproxy-native-capture.json` |
| Chromium | 158.0.8127.0 | Real CDP page inspection plus Rea's upstream CLI + stdio MCP browser lane | `reports/chromium-page-inspection.json`; `reports/browser-runtime-verification-result.json` |
| Native build prerequisites | OpenSSL 3.5.10; zlib 1.3.2; libffi 3.8.0 | CPython `_ctypes`, `ssl`, and zlib imports; mitmproxy startup/capture | `reports/mitmproxy-freeze.txt` |

The MCP sorted tool-name SHA-256 is:

```text
8aa9d6c92401654ad50975845cb8e295f5bdf2178b75ea1d1f52e0e5021249ac
```

The browser verifier reports `status: passed` and eight public cases. Its synthetic termination case deliberately retains an explicit `cleanup: unconfirmed_reported` diagnostic; that detail is preserved, not rewritten as confirmed cleanup.

Rea has many built-in static artifact, JavaScript/Electron, managed-binary, firmware, and evidence operations that need no commercial decompiler. Their catalog presence and core tests are verified, but **this session does not claim that every one of the 275 MCP tools was exercised against every target format**.

### Important result qualifications

- **Unblob:** the expected nested file is extracted and its SHA-256 matches. Rea still reports `coverage: partial` because the plain-text leaf is an unclassified range. This is preserved in Evidence. Format-specific extraction can be partial when an external extractor is missing.
- **YARA:** the executable is the upstream 4.5.4 CLI compiled against the official `yara-python==4.5.4` libyara binary and loaded by its owning Python process. It is not a substitute pattern matcher. Rea's YARA adapter does not observe a command version, so its Evidence provider version is null; direct `--version` and real scanning establish the installed profile.
- **Chromium:** the binary is supplied by `@sparticuz/chromium@158.0.0`, including AL2023 libraries and SwiftShader. It is a caller-supplied Chromium distribution, not a claim that an official Google release asset was downloaded.
- **Doctor:** general `rea doctor` exits 1. See [Why doctor is not green](#why-doctor-is-not-green).

## CLI and MCP use

Examples after sourcing the environment:

```bash
rea inspect-wasm-artifact /absolute/module.wasm --json
rea execute-rizin-command /bin/true iI --json
rea inspect-binary-layout /bin/true --json
rea inspect-yara-matches /absolute/file --rule_paths /absolute/rules.yar --json
rea capabilities --json
```

Start a standalone MCP server with:

```bash
. artifacts/rea/provider-env.sh
rea mcp
```

Verify it through the real SDK client:

```bash
. artifacts/rea/provider-env.sh
node artifacts/rea/mcp-smoke.mjs
```

No supported MCP client was detected in this sandbox, so **no client registration was invented or written**. After installing/selecting a supported client, review Rea's official plan and then apply it from the configured environment:

```bash
. artifacts/rea/provider-env.sh
rea setup --all-detected --dry-run
rea setup --all-detected --yes
```

Use Rea's official registration command rather than a minimal hand-written command-only configuration: the registration must preserve provider environment variables. Restart the client/server after registration changes. The standalone SDK MCP result proves the server works; it does not prove registration in an absent client.

## Recovery after a disconnect

1. Recover Git state without discarding work:

   ```bash
   git fetch origin
   git status -sb
   # Reconcile only as needed; never use git reset --hard for session recovery.
   bash bootstrap.sh
   ```

2. Read the live pointers:

   ```bash
   cd arena-session-3b2d329a
   cat SESSION_STATE.md
   cat TASKS.json
   cat logs/INDEX.md
   cat logs/0008-recovery-and-readiness.md
   ```

3. If ignored runtimes still exist, verify them:

   ```bash
   bash artifacts/rea/setup-rea.sh --verify
   ```

4. On a fresh clone, or if generated directories are absent/incomplete, rebuild:

   ```bash
   bash artifacts/rea/setup-rea.sh --all
   ```

The installer restores the exact Rea submodule, npm locks, Python environments, source checkouts, native libraries, wrappers, and `runtime/bin/rea` launcher. It skips version-matched existing providers and supports Meson reconfiguration after partial builds.

**Do not copy generated virtualenvs/native builds between checkout paths and assume they are relocatable.** Virtualenv script shebangs and some linker paths contain the original checkout location. Fresh-clone recovery should rebuild the ignored `runtime/`, `python/`, and `providers/` trees with `--all`. Preserve any needed analysis output before recreating those generated directories.

## Why doctor is not green

`rea doctor --provider` accepts only Hopper, Ghidra, IDA, JADX, Kuna, and the desktop build host as scoped provider IDs. It does not offer scoped doctor checks for WABT, Rizin, Chromium, YARA, Unblob, mitmproxy, or pwntools.

The general doctor report currently identifies:

- unconfigured Ghidra, IDA, JADX, Kuna, and Hopper;
- no installed Rea skill identity/client registration;
- consequently, `healthy: false` and exit code 1.

Those facts are retained in `reports/doctor-configured.json`. They do not invalidate the successful provider operations above, and a passing operation suite is not represented as a green all-provider doctor result.

## Remaining unavailable or partial capabilities

### Blocked by permitted artifacts/toolchains

- **Ghidra 12.2 / full Temurin JDK 25.0.5.1+2:** release assets are outside permitted download hosts. `jdk4py` lacks `javac`/`jdk.compiler` and is not a valid full-JDK substitute.
- **JADX headless MCP 0.8.0 / Apktool 3.0.3:** required artifacts or Java build dependencies are unavailable. The required JADX JAR SHA-256 remains `4b9a01c23845c123c217840182d2b5f2c26a7ca20dec3d08810b310fc80a2372`.
- **Kuna 1.1000 / Binwalk 3.1.x:** Rust/Cargo requirements and crates.io downloads are unavailable. PyPI Binwalk 2.1.0 is not accepted by Rea.
- **Node Frida 17.23.2:** its prebuild route targets blocked release assets; source fallback dependencies are unavailable. Python Frida 17.30.0 does not satisfy Rea's Node binding.
- **ADB:** the inspected npm package is a downloader, not an ADB executable. No device capability is claimed.

### Commercial, GUI, device, or target prerequisites

Hopper's installer does not support Debian 12. IDA and JEB require user-supplied licensed installations. GUI desktop capture, physical devices, hardware signaling, remote/network targets, and commercial decompilers require the caller's actual environment and authorization; none was simulated.

### Unblob extractor coverage

Available: `7z`, `jefferson`, `lz4`, `zstd`, `ubireader_extract_files`, and `ubireader_extract_images`, plus the verified tar/gzip route.

Not installed: `debugfs`, `fsck.erofs`, `lziprecover`, `lzop`, `partclone.restore`, `sasquatch`, `sasquatch-v4be`, `simg2img`, and `unar`. Unblob's default Landlock sandbox and Rea's `--no-sandbox` prohibition remain intact.

### Upstream validation limitations retained

- `npm run check:fast` and direct single-threaded oxlint abort in `oxc_allocator`; changing the thread count did not fix it.
- Broad `npm run test:mcp` exited 1 after about 497 seconds without a Vitest summary. Focused MCP tests passed 26/26, and the real operation-level MCP checks in this session pass.
- These limitations do not get rewritten as full-suite success. Raw output remains in `reports/check-fast.log`, `reports/oxlint-single-thread.log`, and `reports/test-mcp.log`.

## Safety and reproducibility boundaries

- Downloads use only reviewed GitHub/codeload, npm, and PyPI routes. No proxy or URL workaround bypasses the release-asset network policy.
- `REA_BROWSER_NO_SANDBOX=true` is required for this container's Chromium launch. It disables Chromium's sandbox; it is **not** an Rea security boundary. Browser verification uses owned loopback fixtures.
- mitmproxy verification uses a local Python HTTP server and loopback reverse proxy. No external target is contacted.
- Version banners alone are not readiness evidence. `verify-rea.sh` checks actual output content, counts, digests, or decoded records for each selected provider.
- Exact source commits/archive hashes are in `manifests/source-pins.json`; registry integrity data is in the npm lockfiles and exact Python freezes.
- Setup installs only feasible caller-supplied/open providers. It writes `reports/provider-blockers.txt` for everything it deliberately does not install.

See `../../logs/0007-provider-builds-and-operation-evidence.md` for the build/verification history and `../../logs/0008-recovery-and-readiness.md` for the final audit.
