# MEMORY.md — condensed long-term memory

> Facts only, kept short. Live pointer: `SESSION_STATE.md`. Details and commands live in `logs/`.

**Created:** 2026-12-01T14:37:51Z. **Last provider verification:** 2026-12-01.

## Environment

- Repo `session`, branch `arena/81cf6b82-session`, session folder `arena-session-3b2d329a/`.
- Work is only done when committed and pushed. Recovery loop and rules: root `SETUP.md` and this folder's `CLAUDE.md`.
- Rea 7.0.0 source: `third_party/rea` at `16b91f3e67ac0a1b98e53dea20592d926f40cfb5`.
- Activate with `. artifacts/rea/provider-env.sh`; then `rea` resolves to the session launcher.
- Install/recover with `bash artifacts/rea/setup-rea.sh --all`; verify only with `--verify`.
- Node 24.22.1/npm 11.21.3 must precede system Node. Never run Rea with system Node 22.

## Verified facts

- Live MCP: 275 tools, 6 prompts, sorted tool-name SHA-256 `8aa9d6c92401654ad50975845cb8e295f5bdf2178b75ea1d1f52e0e5021249ac`; `binary_session` succeeds.
- Operation-verified: WABT 1.0.42, Rizin 0.9.1, pwntools 4.15.0 + pyelftools 0.33 + Unicorn 2.1.2, YARA 4.5.4, Unblob 26.6.4 + libmagic 5.45, mitmproxy 12.3.1 on CPython 3.12.16, Chromium 158.0.8127.0.
- Chromium passed Rea's real CLI + stdio MCP browser runtime lane (8 public cases), not only a version/CDP probe.
- Compact Evidence is tracked under `artifacts/rea/reports/`; summary: `verification-summary.json`. Multi-GB runtimes/providers/build trees are ignored.
- General doctor exits 1 for missing deep engines/skill. Its scoped provider IDs exclude the working adapters above; use their operation Evidence as readiness gates.

## Decisions of record

- Use only permitted GitHub/codeload/npm/PyPI routes; never bypass blocked release-assets/CDN or other network controls.
- Do not substitute jdk4py for a full JDK, PyPI Binwalk 2.1 for 3.1, Python Frida for Node Frida 17.23.2, or downloader packages for ADB.
- YARA is the real upstream 4.5.4 CLI linked to official yara-python's libyara, loaded by its owning Python process. Rea's YARA Evidence leaves command version null by design.
- Unblob successfully extracts the tested nested archive and verifies content/SHA-256, but Evidence remains `coverage: partial` for an unclassified text leaf; missing external extractors stay listed.
- `REA_BROWSER_NO_SANDBOX=true` is container-specific and is not a security boundary.
- No supported MCP client was detected, so no agent registration was invented. CLI and direct SDK MCP are verified.

## Open items

- Ghidra/full JDK/JADX/Apktool/Kuna/Binwalk/Node Frida/ADB remain unavailable from permitted artifacts; commercial/GUI/hardware/network-target capabilities require the user.
- Unblob lacks debugfs, fsck.erofs, lziprecover, lzop, partclone.restore, sasquatch variants, simg2img, and unar.
- `check:fast`/oxlint SIGABRT and broad `test:mcp` without a summary remain unresolved; focused MCP tests and operation checks pass.
- No active feasible installation step remains after LOG-0008. Operator guide: `artifacts/rea/README.md`; final verification: `artifacts/rea/reports/final-verification.txt`.
