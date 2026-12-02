# Nocturne verification — 2026-12-01

## Gates

- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm run build` — passed; Next.js 16.4.6 optimized production build, all app and API routes generated.
- `npm run test:lyrics` — passed **5 parser assertions** covering chronological sorting, repeated timestamps, word tags, plain text, instrumental markers, ignored malformed input, and empty input.
- `npm run test:browser` against `http://127.0.0.1:3002` — **18/18 integrated browser checks passed**, followed by **3/3 dedicated playback transition checks** in the same command.
- `npm run test:api` against the same production server — **19/19 passed**.

Reports: `docs/reports/nocturne/browser-results.json`, `docs/reports/playback-transition-tests.json`, and `docs/reports/api-tests.json`.

## Verified in the real application

- Original bundled MP3 decodes, advances, pauses, seeks and advances to the next track; two audio decks remain mounted.
- Two-deck crossfade overlaps real media, transfers the active deck and pauses the outgoing deck. Repeat-one restarts the same real source.
- Six player views work. Queue rows support selection and removal of upcoming tracks.
- Supplied video decodes, synchronizes with audio, changes quality/fit, and enters/exits Picture-in-Picture and fullscreen.
- Playback speed changes the actual media element; seven-band EQ controls and reverb/spatial/stage switches operate through the audio engine.
- Local MP3 import persists in IndexedDB across reload, appears in Library, and plays through its blob source.
- Offline album assembly, song selection/filtering, dynamic grouped Search, album navigation, and artist caching work.
- Search source filters and Play All use the actual playable filtered set; unavailable rows remain visible but disabled and are not counted as playable.
- Cover Flow keyboard selection and pointer dragging work with SVG and imported-image artwork. Grid view and release-date sorting change the real album collection.
- Lyric lines follow playback, seek on selection, and translate using explicit test fixtures. Local listener notes support reply, like, delete, sorting and reload persistence.
- Similar results render and start playback; playlist CRUD, appearance packs, backup export/restore and mobile layouts work.
- No unexpected browser runtime errors occurred in the final integrated run.
- API byte ranges and suffix/open ranges return exact bytes; malformed ranges and paths are rejected. Imports, favorites, history, playlists, capabilities, backup validation, invalid collection identifiers, lyric failure, and translation validation/upstream failure are covered.

## Visual evidence

Final captures are in `docs/reports/nocturne/`:

- Desktop: `home-desktop.png`, `search-desktop.png`, `album-desktop.png`, `library-desktop.png`, `library-grid-desktop.png`, `cover-flow-desktop.png`, `settings-plugins-desktop.png`.
- Player: `player-now-playing-desktop.png`, `player-lyrics-fixture-desktop.png`, `player-video-desktop.png`, `player-comments-desktop.png`, `player-similar-desktop.png`.
- Mobile: `home-mobile-final.png`, `player-mobile.png`, `search-mobile.png`, `library-mobile.png`, `settings-mobile.png`, `collection-mobile.png`.

The supplied Nocturne mark is used in the rail, player style studio, public icon, settings, and PWA manifest. Bundled Inter is used locally. The desktop shell retains its narrow icon rail, minimal Search control and bottom dock. Desktop player spacing is preserved; mobile becomes a stacked, scrolling player.

## Evidence limits

- Search, lyrics, translation, Similar and listener-note route responses in the browser suite are **explicit route fixtures**. They verify UI/integration behavior, not provider availability.
- The bundled audio/video and imported media are real decoded media. Playback, persistence, controls and state assertions use the actual application.
- Audius, Apple, LRCLib and BetterLyrics could not be reached from this sandbox. The deployed Nocturne Home and provider APIs were subsequently verified from production as described below. Live lyric-provider acceptance remains open in the blueprint.
- Apple results remain 30-second previews or disabled unavailable tracks; Audius results are labelled full tracks. Commercial music-video playback is not integrated.
- Listener notes are browser-local, not cloud synchronized or posted to providers. Imported media blobs are deliberately excluded from JSON backups.
- Desktop and 390px Chromium layouts were checked. There is no physical-device, Android or iOS evidence in this work.
## Nocturne production deployment

- Production URL: **https://mochy-music.vercel.app**
- Vercel deployment: `dpl_CJ3H3JfA9zmBLjD8BNHY5ezbNg5d`
- Deployed Git commit: `369f2468418b4209b42ea5bd486c683bfbde4be6`
- Final state: **READY**, **PROMOTED**, production alias assigned with no alias error.
- External HTTP verification returned the page title **Nocturne — Music after dark**, the Nocturne featured collection and track shelves, **22 Audius full tracks**, and honestly labelled Apple 30-second previews.
- `/api/capabilities` and `/api/music/home` returned the expected source contracts from the production domain. These external checks are distinct from the local Chromium/API results above.

## Hosted legacy smoke — historical, not Nocturne deployment evidence

GitHub Actions run **46934599806** completed successfully with **10/10 checks** against `https://mochy-music.vercel.app`. Its published evidence is in `docs/reports/production/46934599806/`. The run confirmed live Audius/Apple catalog responses, exact provider range streaming, real playback, search, imports, and mobile behavior in the hosted environment.

Inspection of `scripts/test-vercel-smoke.mjs` shows that this workflow targets the previous hosted Mochy interface (`Good to see you`, `.featured-music`, `.mini-player`, and other legacy selectors). It therefore does **not** prove that commit `567baad` or the Nocturne interface is deployed. The live Nocturne Home and hosted-deployment blueprint checkpoints remain open; no Vercel deployment is claimed here.
