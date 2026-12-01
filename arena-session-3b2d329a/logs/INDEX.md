# logs/INDEX.md — work log index

Newest at the bottom. One entry per logical step. **Never renumber, never rewrite.**

| # | Entry | UTC | Phase | Status | Summary |
|---|-------|-----|-------|--------|---------|
| 0001 | [Rea discovery and session bootstrap](0001-rea-discovery.md) | 2026-12-01T14:37:51Z | P1 — discovery | ✅ done | Inspected both repositories and created the recoverable session environment. |
| 0002 | [Rea source added as a submodule](0002-rea-source-submodule.md) | 2026-12-01T14:40:24Z | P2 — source integration | ✅ done | Pinned upstream revision 16b91f3e and recorded host/toolchain facts. |
| 0003 | [Installation requirements and provider matrix](0003-installation-requirements.md) | 2026-12-01T14:45:00Z | P3 — prerequisites | ✅ done | Mapped exact runtime, host, MCP, and external-provider requirements. |
| 0004 | [Pinned runtime, complete source dependencies, and core build](0004-core-build.md) | 2026-12-01T14:46:49Z | P4 — core installation | 🟡 partial | Toolchain, recursive sources, npm ci, and build passed; oxlint aborted. |
| 0005 | [Core CLI and live MCP verification](0005-core-verification.md) | 2026-12-01T15:04:00Z | P4 — core installation | ✅ done | Live MCP exposed 275 tools/6 prompts; focused tests and static checks passed. |
| 0006 | [Provider release downloads and network constraints](0006-provider-download-constraints.md) | 2026-12-01T15:12:41Z | P5 — external providers | 🟡 partial | Release CDN blocked; registry/source alternatives verified and invalid substitutes rejected. |
| 0007 | [Source-built providers and operation-level Evidence](0007-provider-builds-and-operation-evidence.md) | 2026-12-01T16:25:05Z | P5 — external providers | 🟡 partial | Eight provider groups passed real operations; reusable setup/verifier and compact Evidence added. |
| 0008 | [Reproducible recovery, readiness guide, and final audit](0008-recovery-and-readiness.md) | 2026-12-01T16:37:22Z | P6 — recovery and readiness | ✅ done | Operator guide and source pins complete; final fresh-fixture verification and Git/source audits passed. |
