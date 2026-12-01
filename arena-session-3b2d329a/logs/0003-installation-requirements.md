# LOG-0003 — Installation requirements and provider matrix

| Field | Value |
|---|---|
| id | `0003` |
| ts_utc | 2026-12-01T14:45:00Z |
| phase | P3 — prerequisites |
| status | ✅ done |

## Task

Determine exactly what a complete Rea setup requires before installing its runtime and external tools.

## Plan

1. Read the package manifest, installation guide, target matrix, and external-provider guides.
2. Check host distribution, process supervision, resources, and currently installed executables.
3. Choose a local, reproducible installation layout.

## Commands run (verbatim)

```bash
cat package.json
cat docs/getting-started/installation.md
cat docs/reference/supported-targets.md
cat docs/reverse-engineering-tools.md
cat docs/kuna-provider.md
cat .gitmodules
cat .npmrc
find src -maxdepth 4 -type f | grep -E '(setup|install|provider|mcp|doctor)'
for x in node npm npx corepack bun deno python3 pip3 java javac ghidra ida idat hopper frida frida-ps adb docker cargo rustc cmake make g++ git; do command -v "$x" || true; done
df -h /home/user/session
free -h
cat /etc/os-release
/bin/ps --version
command -v prlimit
npm view node@24.22.1 version dist.tarball scripts dependencies bin --json
npm view node-linux-x64@24.22.1 version dist.tarball dist.integrity --json
npm view npm@11.21.3 version engines --json
npm view rea-agents dist-tags.latest version engines --json
sed -n '1234,1370p' docs/getting-started/installation.md
```

## Results

- Rea 7.0.0 accepts Node `^22.23.4 || ^24.22.1 || >=26.12.1`; the source checkout pins Node 24.22.1 and npm 11.21.3.
- npm's registry carries `node@24.22.1` and its `node-linux-x64@24.22.1` binary package, so the exact runtime can be installed without accessing a disallowed download host.
- Host is Debian 12 x86_64 with about 19 GiB free disk, 3.8 GiB RAM, procps-ng `ps`, and `prlimit`.
- Core built-in analysis needs no native decompiler. JavaScript/Electron analysis needs Node/npm and the present procps-compatible `ps`.
- Ghidra 12.2+ requires a matching full 64-bit JDK; Ghidra 12.2 declares JDK 25+. Neither is installed by Rea.
- Kuna, GNU objdump, GDB, Rizin, WABT, YARA, JADX, Apktool, ADB, Binwalk/Unblob, mitmproxy, TShark, sigrok-cli, pwntools, and a Chrome-family browser are separate caller-supplied integrations with target-specific requirements.
- Hopper's automated installer does not support Debian 12; IDA/JEB are commercial/external GUI products. These cannot be honestly included as ready providers without user-supplied software/licenses.
- Rea supports many MCP clients. Setup should target detected/common clients explicitly; it must not install dozens of unrelated agent applications under the guise of installing Rea.
- Rea itself has five nested source submodules for JADX headless MCP, Binwalk, Unblob, Ghidra NativeAOT, and Wakaru.

## Decisions

- Install Node and npm into an ignored session-local `runtime/` directory; do not alter `/usr/local/bin` or depend on a system package manager.
- Initialize Rea's nested submodules recursively because the user requested the complete source/tool setup.
- Install and verify core Rea first, then add external providers in bounded groups.
- Configure MCP through Rea's own reviewed non-interactive setup command, not hand-written registrations where an official installer exists.
- Keep provider caches, runtimes, build outputs, and credentials out of Git; keep scripts, reports, manifests, and logs in Git.

## Next

Checkpoint this plan, install the exact Node/npm runtime, initialize nested source submodules, and run `npm ci` plus the upstream build.
