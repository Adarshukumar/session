# `adu-music` reference audit and integration plan

Reference reviewed: `Adarshukumar/adu-music` at `7b7d226dda2e2917060fb71377af140b52072f5f` (2026-12-02 UTC).
Target reviewed: this repository's Next.js application, starting after source-ordering revision `6b308b3`.

## Verification of the reference itself

- `npm ci`: completed. npm reported **13 vulnerabilities** (7 moderate, 5 high, 1 critical). These were not ignored or carried into the target lockfile.
- `npm run build`: **passed** (`tsc -b` and Vite production build).
- `npm run lint`: **failed: 19 errors, 5 warnings**. The largest groups are synchronous state updates in effects, ref writes during render, missing hook dependencies, empty blocks, and a `@ts-ignore`.
- Production bundle warning: the main JavaScript chunk is about **523 kB** before gzip. The optional flock engine is separately chunked.
- No Supabase credentials were copied, requested, printed, or added. The reference's database schema is documentation, not proof of a working hosted database.

## What the reference does well

| Area | Reference behavior | Target gap / decision |
| --- | --- | --- |
| Recording identity | Scores title, artist, duration, official-video markers; rejects covers, reactions, karaoke, lyric-only uploads and long/junk compilations | Port a typed, tested scorer. Never choose an unrelated first result. |
| Alternate videos | Keeps several matched releases and lets the listener switch versions | Port explicit version choices tied to the selected song. |
| A/V synchronization | Uses the YouTube IFrame player as one audible media engine and one clock when direct extraction is unavailable | Replace the target's independent YouTube audio + muted-video drift correction. Keep native two-element sync only for local files and original Adu visuals. |
| Artwork | Prefers square YouTube Music artwork, upgrades Google image sizes, trims video black bars where possible | Preserve album artwork identity; support the same trusted image hosts and avoid replacing a song cover with another song's thumbnail. |
| Lyrics timing | Stores a timing offset per track and recording; clicking a line seeks the same player | Port the per-recording offset and reduced-motion-aware following. |
| Playback recovery | Tries alternate releases for embedding restrictions and explains terminal errors | Port bounded fallback only for eligible error codes; do not loop or hide failures. |
| Motion | GSAP/Flock intro, ambient artwork, panel transitions, reduced-motion handling and skippable intro | Retain the target's existing Motion system and ambient artwork. Port lifecycle/reduced-motion discipline, not the heavy intro or another animation dependency. |
| Discovery | Language-filtered catalog, cached feed, recent/like-weighted rotation | Keep reliable Audius/Deezer/Apple sources. Personalization can use existing local history/likes without replacing the catalog backend. |
| Persistence | Supabase listener ID, likes/history/settings/playlists, media and feed caches | Do not migrate working user data or require new credentials. Existing SQLite + IndexedDB flows already have hosted coverage. |
| Playlist covers | Upload/crop/custom covers and generated styles | Defer: requires a new persisted cover field and storage migration; unrelated to the A/V identity defect. |

## Reference issues not to copy

1. `api/_lib/innertube.js` still uses VISIONOS/googlevideo extraction. The target already proved this can end in `LOGIN_REQUIRED`; a reference implementation is not evidence that extraction works from our deployment.
2. The stream handler caps responses at 1 MiB chunks and demands upstream 206. That is a different range policy, not a fix for source authentication.
3. Video scoring is embedded in a large route and has no standalone unit suite. Port it into a small module with adversarial fixtures.
4. Fallbacks can reuse previous cached recordings. Stale identity must not override a newly validated match.
5. The reference's lint failures and dependency vulnerabilities must not be imported with its source.
6. Supabase service-role architecture is not a drop-in improvement over the target's tested persistence and cannot be verified without a separate configured project.
7. The opening Flock/GSAP experience adds complexity and another large interaction surface. It should not delay media correctness.

## Implementation slices

1. **Identity and artwork**: typed recording-choice model, normalized matching, duration/junk penalties, official labels, square art upgrades, trusted proxy hosts.
2. **Single-clock YouTube engine**: IFrame API player for both audio and video, shared seek/volume/transport/history, no independent YouTube `<audio>`/`<video>` clocks.
3. **Version picker**: only candidates related to the current song; bounded fallback for unavailable embeds; direct source link on terminal failure.
4. **Lyrics**: offset key includes song and selected recording, line seeking accounts for the offset, follow scrolling respects reduced motion.
5. **Native media preserved**: local imports and original Adu visuals continue through existing native elements and range routes.
6. **Verification**: scorer fixtures, provider tests, TypeScript, ESLint, production build, existing desktop/mobile smoke, then dedicated hosted YouTube iframe/identity/artwork checks.

## Acceptance boundaries

- A search result or thumbnail alone is not proof of playback.
- A candidate with a similar title but different artist, cover version, reaction, karaoke, lyric video, or incompatible duration must not be called the same official recording.
- YouTube remains opt-in until its embedded player passes real hosted playback; Audius/Deezer/Apple remain the dependable defaults.
- No claim of completed video sync unless audio, picture, seek, pause, and duration come from the same player.
- No migration of likes, playlists, imports, or preferences without an explicit persistence test.
- Final hosted evidence must identify the exact target commit and preserve screenshots/report JSON.

## Result log

### Local implementation and production-build verification

- Added typed recording scoring and per-song alternate choices. Adversarial fixtures reject unrelated artists, short-title collisions, fan channels, covers, reactions, karaoke, lyric-only uploads, live/acoustic/remix edits, shorts, compilations, and incompatible durations.
- Replaced YouTube's independent audible/muted streams with one official IFrame API player for sound, picture, duration, seeking, transport, volume, rate, history, and persistence. Native dual-deck and local/original-video playback remain intact.
- Added a matched-version picker, bounded eligible-error recovery, direct source links, per-song/per-video lyric offsets, reduced-motion-aware following, trusted artwork upgrades, and conservative symmetric-bar cleanup with original-image fallback.
- Added the required YouTube-only CSP origins, visible mobile version controls, explicit responsive bounds, and honest Audio Lab limits for cross-origin audio.
- TypeScript: **passed**. ESLint: **passed with zero warnings**. Next.js optimized production build: **passed**.
- Recording/artwork/timing fixtures: **passed**. Existing YouTube/Deezer provider tests: **passed**. Lyric parser tests: **passed**.
- API production-build regression suite: **19/19 passed**. Browser suite: **20/20 passed**, including real bundled audio/native video, imports, persistence, deterministic one-clock YouTube transport/version/error cases, per-upload lyric offsets, and 390 px bounds. Playback transitions: **3/3 passed**.
- Deterministic iframe fixtures are not treated as provider evidence. `scripts/test-youtube-hosted.mjs` separately checks real hosted metadata/artwork and the cross-origin YouTube media element for audible playback, decoded picture, pause, seek, duration, view continuity, mobile layout, and reduced motion. The completed hosted results are recorded below.

### Hosted production acceptance — passed

- **Source:** `70d2e360d0161848a2a1d3f18b11f2114bf2f127`.
- **Deployment:** `dpl_n3xUKzzFa7s6hwnH45qSfGj8Gewh`, confirmed **READY** and **PROMOTED** at `https://mochy-music.vercel.app`.
- **Workflow:** [run 47016497165](https://github.com/Adarshukumar/session/actions/runs/47016497165), completed successfully. Static, provider, recording, lyric, dependable-source, and real-YouTube steps all passed.
- **Dependable hosted sources:** **11/11 checks passed**. All **60/60 Home tracks** returned playable bytes (21 full tracks and 39 previews); Audius, Deezer, and Apple start/middle/end range checks returned exact 206 responses. Test imports and temporary playback/history state were cleaned up without errors.
- **Real YouTube:** **5/5 checks passed** against the actual cross-origin media element, not a fixture. The catalog returned Rick Astley's `dQw4w9WgXcQ` with two matched version choices and valid JPEG artwork. The primary upload played unmuted at nonzero volume with a 213.061-second clock and decoded 854×480 picture. Pause froze the clock, seeking to 20 seconds worked, playback resumed, and the later decoded picture was 1280×720.
- The same iframe element and content frame survived Now Playing → Video → Now Playing → Video. Both native audio decks stayed paused, no server-side YouTube extraction request occurred, and no application/CSP errors were reported.
- At a 390 px viewport, the video canvas remained within x=15…375, the correction picker stayed visible, reduced-motion transition duration computed to effectively zero, and playback continued. There were no cleanup errors.

Real-browser acceptance exposed an iframe lifecycle defect that deterministic fixtures could not reproduce: moving an iframe to another DOM parent reloads its browsing context. The final implementation keeps the full-player shell and YouTube Video view alive off-screen and never reparents the iframe. It also prevents hidden horizontal scroll offsets with `overflow: clip` and gives icon-only mobile tabs explicit accessible names.

Evidence is committed under `docs/reports/production/47016497165/`: `report.json`, `youtube-report.json`, `youtube-desktop.png`, and `youtube-mobile.png`, plus the hosted smoke screenshots.

### Remaining provider boundaries

- Only the primary real upload was required to play in the hosted run; the second choice was identity-checked, while manual version switching is covered deterministically. Embedding rights and availability can still vary by upload, region, rights holder, browser, or subsequent provider changes.
- YouTube remains opt-in in Search and is not a Home default. Earlier hosted attempts observed transient Deezer 403 and Audius 503 responses, so the workflow always executes and publishes both suites independently but still requires both to pass before reporting success.
- Cross-origin YouTube audio cannot enter Adu's Web Audio graph. EQ, effects, analyser data, and native-deck crossfade remain native-source features; the official YouTube player owns its own audio, picture, clock, and seeking.
