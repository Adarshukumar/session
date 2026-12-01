# LOG-0004 — Pinned runtime, complete source dependencies, and core build

| Field | Value |
|---|---|
| id | `0004` |
| ts_utc | 2026-12-01T14:46:49Z |
| phase | P4 — core installation |
| status | 🟡 partial |

## Task

Install Rea's exact development toolchain and source dependencies, then build and validate the checkout.

## Plan

1. Install Node 24.22.1 and npm 11.21.3 locally.
2. Initialize all nested source submodules.
3. Install the npm lockfile exactly with `npm ci`.
4. Build Rea and run its fast validation gate.

## Commands run (verbatim)

```bash
mkdir -p runtime/node artifacts/rea/reports
npm install --prefix runtime/node --no-save --no-package-lock --engine-strict=false node@24.22.1 npm@11.21.3
export PATH="/home/user/session/arena-session-3b2d329a/runtime/node/node_modules/.bin:$PATH"
node --version
npm --version
git submodule update --init --recursive
git submodule status --recursive
npm ci
npm run build:cached
npm run check:fast
./node_modules/.bin/oxlint --help | grep -iE -C 2 'thread|concurr|jobs'
```

Full captured output is in ignored local files under `artifacts/rea/reports/` (`runtime-install.log`, `source-submodules.log`, `npm-ci.log`, `build.log`, and `check-fast.log`).

## Results

- **Runtime passed:** Node `v24.22.1`, npm `11.21.3`; both resolve under the session-local `runtime/node/node_modules/.bin/`.
- **Recursive sources passed:** all five nested submodules initialized at their upstream-pinned revisions: Binwalk `4fdab3d`, Ghidra NativeAOT `effeb734`, JADX headless MCP `2b2a560e`, Unblob `1fcc7a0a`, Wakaru `8219bf50`.
- **Locked dependencies passed:** `npm ci` installed 666 packages and audited 667. npm reported 2 moderate and 1 critical dependency vulnerabilities; no unreviewed `audit fix --force` was run.
- npm warned that two esbuild install scripts are not covered by the upstream `allowScripts` map. The subsequent compile completed, so this warning was not treated as a build failure by itself.
- **Build passed:** `npm run build:cached` completed compile, metadata, and packaged skill tasks successfully (3/3, 26.521s).
- **Fast gate failed in lint:** `oxlint` aborted inside its Rust allocator (`crates/oxc_allocator/src/pool/fixed_size.rs`) and was terminated by SIGABRT before typecheck/lint could pass. Oxlint supports `--threads=1`; a bounded single-thread run is the next diagnostic.
- The earlier build and install commands exited successfully. The lint failure is recorded rather than hidden; future piped verification commands use `set -o pipefail` so `tee` cannot mask a failing status.

## Decisions

- Keep the exact upstream dependency lock despite audit findings; do not silently upgrade or replace upstream packages during setup.
- Retry only the affected linter with explicit bounded concurrency, and run typecheck/architecture checks separately to preserve their individual results.
- Continue CLI setup only after the built entrypoint is directly smoke-tested.

## Next

Run oxlint single-threaded, typecheck, architecture guards, CLI version/help, and a structured doctor report. Then configure MCP and providers.
