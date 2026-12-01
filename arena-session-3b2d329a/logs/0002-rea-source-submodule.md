# LOG-0002 — Rea source added as a submodule

| Field | Value |
|---|---|
| id | `0002` |
| ts_utc | 2026-12-01T14:40:24Z |
| phase | P2 — source integration |
| status | ✅ done |

## Task

Bring the complete upstream Rea source into the session while keeping its ownership, license, and update path explicit.

## Plan

1. Add upstream as a git submodule under `third_party/`.
2. Record its exact revision and inspect host/runtime prerequisites.
3. Commit the gitlink and `.gitmodules` before dependency installation.

## Commands run (verbatim)

```bash
mkdir -p arena-session-3b2d329a/third_party
git submodule add https://github.com/morluto/rea.git arena-session-3b2d329a/third_party/rea
git submodule status
git -C arena-session-3b2d329a/third_party/rea log -1 --format='%H%n%ci%n%s'
du -sh arena-session-3b2d329a/third_party/rea
cat arena-session-3b2d329a/third_party/rea/.nvmrc
node --version
npm --version
python3 --version
uname -a
command -v java || true
command -v ghidra || true
command -v ida || true
command -v hopper || true
cat .gitmodules
```

## Results

- Submodule path: `arena-session-3b2d329a/third_party/rea`.
- Exact upstream revision: `16b91f3e67ac0a1b98e53dea20592d926f40cfb5` (`refactor(image4): share fixed-limit failure projection (#15484)`, 2026-12-01T14:37:31Z).
- Clone size including its own git metadata: 148 MB; the parent repository stores only a gitlink, not a source dump.
- Host: Linux x86_64, Python 3.11.2.
- Existing Node/npm: v22.22.3 / 10.9.8.
- Upstream pinned Node: **24.22.1**, so the existing runtime must not be treated as the development toolchain.
- No `java`, `ghidra`, `ida`, or `hopper` executable was found on `PATH`.

## Decisions

- Use a submodule rather than copying source: it preserves upstream history/license and makes exact-version recovery and updates reliable.
- Install the pinned Node runtime locally in the session rather than changing the system runtime.
- Provider installation will be evaluated from upstream documentation before any large download.

## Next

Read the local package manifest, installation guide, target/provider matrix, and setup command implementation; then checkpoint the source integration.
