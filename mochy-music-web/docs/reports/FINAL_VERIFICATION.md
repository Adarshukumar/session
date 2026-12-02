# Functional port verification

Verified against the production Next.js server on 2026-12-01.

## Static and production checks

- `npm run typecheck` — passed
- `npm run lint` — passed
- `npm run build` — passed; all application and API routes compiled

## Runtime checks

Run sequentially against the same local server; browser suites intentionally exercise the same SQLite library.

| Suite | Result | Coverage |
| --- | ---: | --- |
| `scripts/test-api.mjs` | 14/14 | Security headers, validation, ranges, favorites, history, playlists, imports, uploaded streams, capabilities |
| `scripts/test-browser-core.mjs` | 11/11 | Real MP3 clock, pause/seek/next, tempo, EQ/effects, synchronized video, quality, download |
| `scripts/test-playback-transitions.mjs` | 3/3 | Genuine two-deck overlap, outgoing-deck pause, repeat-one, persisted repeat cleanup |
| `scripts/test-browser-library.mjs` | 9/9 | Import/playback, favorite and playlist persistence, history, deletion and HTTP 404 cleanup |
| `scripts/test-settings-story-responsive.mjs` | 9/9 | Measured storage, real ZIP, preferences/onboarding, real Stats/Recap, mobile, TV keyboard, accessible dialogs |
| **Total** | **46/46** | Zero application errors in the final passing runs |

Raw results are in the adjacent JSON files. Browser tests used packaged headless Chromium with `LD_LIBRARY_PATH=/tmp/al2023/lib:/tmp` in the sandbox. The transition suite initializes Repeat Off and uses Node-side API polling for final persistence; it does not treat an asynchronous browser predicate as proof of a server write.

## Data hygiene

The Stats/Recap test creates one identified history fixture and deletes it through the validated history API after its assertions. Earlier development fixtures with exactly 7,542 seconds were removed. Test imports and playlists are deleted by their suites. `.mochy-data/` is ignored by Git.

## Boundaries

- No Android build, physical phone/TV, hardware remote, or external streaming account was tested.
- YouTube, Spotify, Last.fm, Discord, cloud sync, native modules, Cast/discovery, and Android DSP remain unconfigured or unavailable.
- Built-in media consists of original generated previews; catalog artist names are demo metadata, not claims of recorded performances.
- This is a single local server library without authentication or per-user isolation.
- Browser accessibility checks cover names, labelled modal headings, focus trapping/restoration, keyboard operation, and mobile controls; they are not a full WCAG audit.

Rea analysis and provider prerequisites are tracked separately under `../../../arena-session-3b2d329a/artifacts/rea/`; static analysis findings are not runtime verification.
