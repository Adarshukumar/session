# LOG-0006 — Provider release downloads and network constraints

| Field | Value |
|---|---|
| id | `0006` |
| ts_utc | 2026-12-01T15:12:41Z |
| phase | P5 — external providers |
| status | 🟡 partial |

## Task

Install official external provider releases and determine which providers can be delivered inside the sandbox's network policy.

## Plan

1. Download pinned official release assets with GitHub's CLI.
2. Verify published checksums and install locally.
3. Where release-asset delivery is blocked, use only allowed registry or source-archive alternatives; do not bypass network controls.

## Commands run (verbatim)

```bash
gh release list --repo NationalSecurityAgency/ghidra --limit 5
gh release list --repo adoptium/temurin25-binaries --limit 5
gh release list --repo Noelo-Lab/kuna --limit 5
gh release list --repo 1013503897/jadx-headless-mcp --limit 5
gh release list --repo rizinorg/rizin --limit 5
gh release list --repo WebAssembly/wabt --limit 5
gh release list --repo iBotPeaches/Apktool --limit 5
gh release download 'jdk-25.0.5.1+2' --repo adoptium/temurin25-binaries --dir providers/downloads --pattern 'OpenJDK25U-jdk_x64_linux_hotspot_25.0.5.1_2.tar.gz'
asset_id=$(gh api repos/1013503897/jadx-headless-mcp/releases/tags/v0.8.0 --jq '.assets[] | select(.name=="jadx-headless-mcp.sha256") | .id')
curl -sS -D - -o /dev/null -H 'Accept: application/octet-stream' "https://api.github.com/repos/1013503897/jadx-headless-mcp/releases/assets/$asset_id"
python3 -m pip index versions jdk4py
python3 -m pip download --no-deps --dest /tmp jdk4py==25.0.5.1
unzip -l /tmp/jdk4py-25.0.5.1-py3-none-manylinux_2_17_x86_64.whl
curl -sSIL 'https://codeload.github.com/WebAssembly/wabt/tar.gz/refs/tags/1.0.42'
python3 -m pip index versions unblob
npm view @sparticuz/chromium version description dist.unpackedSize
npm view @rustbin/rustc-1.88.0-x86_64-unknown-linux-gnu dist.unpackedSize
```

## Results

- Official release metadata is available, but the first JDK download failed with `EOF` after GitHub redirected to `release-assets.githubusercontent.com`.
- A header-only API check confirmed release assets return HTTP 302 to that CDN. It is outside the sandbox's allowed hosts, so no official release binaries were downloaded or represented as installed.
- GitHub source archives through `codeload.github.com` are reachable (WABT returned HTTP 200).
- `jdk4py==25.0.5.1` is available from PyPI, but its wheel contains a trimmed Java runtime: its `release` module list omits `jdk.compiler` and its `bin/` lacks `javac`. Rea explicitly requires `jdk.compiler`, so this package is not a valid full-JDK substitute for Ghidra/JADX.
- Kuna 1.1000 source requires Rust 1.90 and Cargo dependencies. Although Rust compiler binaries exist on npm, crates.io/static crate downloads are outside the allowlist; a normal Kuna source build is therefore not currently reproducible here.
- WABT and Rizin source/build metadata are available through GitHub; their builds can use npm/PyPI build tools and GitHub source dependencies.
- Unblob 26.6.4 has a manylinux x86_64 wheel on PyPI. Pwntools, mitmproxy, frida-tools, and other Python integrations are also registry-installable.
- `@sparticuz/chromium` is available as an npm binary package and can be evaluated as Rea's caller-supplied `REA_BROWSER_EXECUTABLE`.
- PyPI `binwalk` is only 2.1.0 while Rea accepts Binwalk 3.1.x; it will not be configured as compatible.

## Decisions

- Do not use URL tricks or unapproved proxy services to evade the release-CDN restriction.
- Do not configure the trimmed jdk4py runtime as a full JDK or claim Ghidra/JADX readiness.
- Continue with allowed source-built WABT/Rizin, PyPI integrations, and npm Chromium; record Ghidra/JDK/JADX/Apktool/Kuna/Binwalk as blocked by missing permitted artifacts unless a valid registry/source route is verified.
- Keep exact pins and failure evidence so the final setup script can complete these providers automatically when run in an environment that permits GitHub release assets.

## Next

Install and verify the Python integration environment and Chromium, then build WABT 1.0.42 and Rizin 0.9.1 from allowed GitHub source archives.
