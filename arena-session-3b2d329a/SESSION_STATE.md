# SESSION_STATE.md — live state

> Read this first after any disconnect. Updated in the same commit as every log entry.

| Field | Value |
|---|---|
| Branch | `arena/81cf6b82-session` |
| Repo | `session` |
| Environment created | 2026-12-01T14:37:51Z by `bootstrap.sh` |
| Last log entry | `logs/0003-installation-requirements.md` |
| Status | 🟡 Prerequisites mapped; installing pinned runtime and core build |
| Updated (UTC) | 2026-12-01T14:45:00Z |

## Last done

- Mapped Rea's core, agent, provider, host, and external-tool requirements.
- Confirmed exact Node 24.22.1 and npm 11.21.3 are available from the allowed npm registry.
- Confirmed required Linux `ps`/`prlimit` supervision tools are present.
- Identified commercial/GUI tools that cannot be represented as ready without user software or licenses.

## In progress

- Installing a session-local pinned runtime, recursive source dependencies, and the Rea core build.

## Next actions

1. Install Node 24.22.1 and npm 11.21.3 under the session's ignored `runtime/`.
2. Initialize Rea's five nested source submodules.
3. Run `npm ci`, `npm run build:cached`, and relevant checks.
4. Configure official CLI/MCP/agent setup and external providers.

## Open questions / blocked

- Hopper's automated installer does not support Debian 12. IDA and JEB require user-provided commercial installations/licenses. These are external prerequisites, not silent omissions.
