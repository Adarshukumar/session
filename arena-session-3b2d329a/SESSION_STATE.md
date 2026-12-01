# SESSION_STATE.md — live state

> Read this first after any disconnect. Updated in the same commit as every log entry.

| Field | Value |
|---|---|
| Branch | `arena/81cf6b82-session` |
| Repo | `session` |
| Environment created | 2026-12-01T14:37:51Z by `bootstrap.sh` |
| Last log entry | `logs/0006-provider-download-constraints.md` |
| Status | 🟡 Core verified; provider installation constrained by release CDN |
| Updated (UTC) | 2026-12-01T15:12:41Z |

## Last done

- Confirmed official GitHub release metadata and exact provider pins.
- Confirmed release-asset downloads redirect to a blocked CDN; no provider binaries were falsely installed.
- Identified allowed PyPI/npm integrations and GitHub source-build routes.
- Rejected jdk4py as a full JDK because it lacks `jdk.compiler`; rejected PyPI Binwalk 2.1 because Rea requires 3.1.x.

## In progress

- Installing Python tools and Chromium; building WABT and Rizin from allowed source archives.

## Next actions

1. Create an isolated Python environment with Unblob 26.6.4, pwntools, mitmproxy, and frida-tools.
2. Install/test npm Chromium as `REA_BROWSER_EXECUTABLE`.
3. Build and test WABT 1.0.42 and Rizin 0.9.1 locally.
4. Configure MCP/agent registrations with every verified provider path.

## Open questions / blocked

- Ghidra/full JDK/JADX/Apktool/Kuna/Binwalk binaries are blocked by the release-assets/crates.io network boundary. Recovery commands will be supplied, but readiness will not be claimed.
- Hopper/IDA/JEB remain commercial/GUI prerequisites.
- Oxlint and broad MCP suite validation limitations from LOG-0005 remain open.
