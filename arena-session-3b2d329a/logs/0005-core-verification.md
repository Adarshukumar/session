# LOG-0005 — Core CLI and live MCP verification

| Field | Value |
|---|---|
| id | `0005` |
| ts_utc | 2026-12-01T15:04:00Z |
| phase | P4 — core installation |
| status | ✅ done |

## Task

Verify that the built Rea checkout is genuinely usable through both its CLI and a real MCP client, and establish the extent of test/lint coverage.

## Plan

1. Run bounded lint/type/architecture checks independently.
2. Inspect CLI version/help and structured readiness.
3. Start Rea through the official MCP stdio server and enumerate its live tools.
4. Run focused MCP boundary tests; record any resource-sensitive full-suite failure without hiding it.

## Commands run (verbatim)

```bash
./node_modules/.bin/oxlint --threads=1
node scripts/verify-module-boundaries.mjs
node scripts/verify/rea-numeric-limits.mjs
node scripts/verify/fixed-ceilings.mjs
npm run typecheck
npm run verify:architecture-guards
node scripts/rea.mjs --version
node scripts/rea.mjs --help
node scripts/rea.mjs doctor --json
node scripts/rea.mjs setup --all-detected --dry-run --json
node /home/user/session/arena-session-3b2d329a/artifacts/rea/mcp-smoke.mjs
npm run test:mcp
npm run test:focused -- tests/boundary/mcp/officialTools.test.ts tests/boundary/mcp/promptMcp.test.ts
```

## Results

- CLI starts as `rea@7.0.0`; its generated catalog exposes **218 CLI commands**.
- Doctor confirms Node 24.22.1 and Debian 12 are healthy. Missing provider/skill registrations explain its initial nonzero readiness result.
- No supported agent client was detected. An all-detected setup dry-run therefore planned only the shared skill at `/home/user/.agents/skills/reverse-engineer-anything`; explicit common-client setup is still needed.
- Added `artifacts/rea/mcp-smoke.mjs`, which uses Rea's own installed MCP SDK client to spawn the actual stdio server.
- **Live MCP smoke passed:** server `rea@7.0.0`, **275 tools**, **6 prompts**, `binary_session` call succeeded, and shutdown completed without errors. Tool-name SHA-256: `8aa9d6c92401654ad50975845cb8e295f5bdf2178b75ea1d1f52e0e5021249ac`.
- Passed independently: TypeScript and scripts typecheck, module boundaries across 5,240 source files, numeric limits, fixed ceilings, and architecture guards across 3,381 source files.
- **Focused boundary tests passed:** 2 files, 26 tests (`officialTools` and `promptMcp`).
- Oxlint still aborts with SIGABRT even with `--threads=1`; the exact `check:fast` gate therefore remains unpassed.
- The broad `test:mcp` run printed many passing files but exited 1 after about 497 seconds without a final Vitest summary. Its full local log is retained under ignored reports. It was not rerun wholesale; the focused relevant lane passed instead.

## Decisions

- Core setup is considered functional based on the successful build, type/architecture checks, focused tests, CLI smoke, and real MCP handshake/tool call.
- Keep the oxlint and broad-suite failures explicitly open as upstream validation limitations; do not describe the full PR gate as green.
- Proceed with providers, then run official setup with their environment so MCP registrations record the correct absolute paths.

## Next

Install verified Linux provider releases (Ghidra/JDK 25, JADX headless MCP, Kuna, Rizin, WABT, Apktool) and Python/CLI support tools, then run provider-specific doctor and real analysis checks.
