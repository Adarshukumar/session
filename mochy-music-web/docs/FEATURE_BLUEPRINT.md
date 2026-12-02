# Adu feature blueprint and acceptance checkpoints

Adu is the current name and visual identity for the web app formerly presented as Nocturne and Mochy Music Web. The supplied 16 × 16 pixel mark is the product logo. The six supplied desktop references define the visual direction: narrow navigation rail, floating transport dock, adaptive artwork colors, album detail split view, grouped search, Cover Flow library, comments, and plugin/settings cards.

This is a web product built on the existing Next.js playback/library engine, not a claim that Kotlin Android code or private streaming accounts can run in a browser. A checkpoint is marked complete only when its real interaction exists and is exercised. Provider/account restrictions remain visible in the UI.

## Checkpoint conventions

- **[ ]** not yet accepted.
- **[x]** implemented and checked in this build.
- **Browser boundary** means the equivalent web feature exists, but the named Android subsystem does not.
- **Requires connection** means the app must not imply an account or service is connected when it is not.

## Verification snapshot — 2026-12-01

The Adu optimized production build, ESLint and TypeScript pass. Verification against the isolated production server passed **19/19 API checks**, **19/19 integrated Chromium checks**, **3/3 playback transition checks**, **11/11 YouTube provider/format-selection checks**, and lyric-parser assertions. The new Chromium check routes a YouTube-shaped official-video result through range-capable audio/video fixtures and verifies synchronized playback; it is integration evidence, not live provider evidence. The local sandbox cannot reach YouTube, so live YouTube search/stream acceptance remains pending external deployment verification. Earlier Nocturne verification against the isolated production server passed **19/19 API checks**, **18/18 integrated Chromium checks**, **3/3 playback transition checks**, and **5 lyric-parser assertions**. Desktop/mobile captures and exact reports are indexed in `VERIFICATION_2026-12-01.md`. Checked rows below are supported by those runtime checks, final screenshot review, or direct inspection of preserved playback/settings engine behavior. Route fixtures are not represented as external provider availability. The subsequent READY/PROMOTED Nocturne deployment and production Home/provider checks are recorded in `VERIFICATION_2026-12-01.md`; live lyric-provider acceptance remains open because it has not been verified.

## 1. Identity, visual system, and motion

- [x] **UI-01** Adu name and supplied pixel SVG used for navigation, metadata, favicon, player, and settings.
- [x] **UI-02** Near-black neutral foundation with electric-blue brand accent; no lime/purple leftovers in primary controls.
- [x] **UI-03** Narrow desktop navigation rail with Home, Explore, Library, Settings, and profile destinations.
- [x] **UI-04** Floating bottom transport dock with real seek, volume, shuffle, repeat, previous/next, queue, like, and play/pause controls.
- [x] **UI-05** Mobile rail becomes reachable bottom navigation; player controls remain usable at 390 px without horizontal page overflow.
- [x] **UI-06** Album/page colors respond to the current artwork accent with legible contrast.
- [x] **UI-07** Route, shelf, player, lyrics-line, Cover Flow, dialog, and tab transitions use Motion/CSS springs and respect reduced motion.
- [x] **UI-08** Artwork, track rows, cards, pills, and controls share the reference geometry and spacing rather than a separate visual language.
- [x] **UI-09** Loading, empty, provider-error, playback-error, and unavailable-feature states are deliberate and readable.
- [x] **UI-10** Keyboard focus, accessible names, dialogs, and reduced-motion behavior remain intact.

## 2. Home, discovery, and real source behavior

- [x] **DISC-01** Home presents a featured playable track, quick picks, recent listening, and catalog shelves from live provider responses. **Production verified:** the deployed Nocturne Home returned live Audius full-track shelves and Apple preview shelves; local offline preservation and failure/retry checks also passed.
- [x] **DISC-02** Audius tracks remain labelled full tracks; Apple items remain labelled 30-second previews.
- [x] **DISC-03** No commercial title is silently mapped to an unrelated bundled soundscape.
- [x] **DISC-04** Provider failure offers retry and preserves other usable sources/offline originals.
- [x] **DISC-05** Every visible Play control starts the represented source or toggles that same active track.
- [x] **DISC-06** Search queries YouTube Music, Audius, and Apple, merges local imports, and preserves provider warnings.
- [x] **DISC-07** Search groups real results into Songs, Albums, Artists, and user Playlists with working tabs/counts.
- [x] **DISC-08** YouTube Music, official Videos, Audius, and Apple preview filters request the actual selected provider scope; Play All uses that result set.
- [ ] **DISC-10** Live YouTube Music search, official artwork, full-track streaming, video streaming, and album lookup are externally verified. **Partially verified:** hosted search, artwork, and album responses are genuine; production audio/video still returned no stream in external run `46968818000`, so full-track acceptance remains open.
- [x] **DISC-09** Artist surfaces use the current catalog/imported songs rather than a single hard-coded artist.

## 3. Album, collection, and library surfaces

- [x] **LIB-01** Apple and YouTube Music album cards open provider collection endpoints and display available track lists/artwork; live YouTube album acceptance remains part of DISC-10.
- [x] **LIB-02** Album detail uses the reference split composition: cover/artist/actions beside numbered tracks and total duration.
- [x] **LIB-03** Collection Play, Shuffle, Like/save, search, selection, and playlist actions act on real track IDs.
- [x] **LIB-04** Library contains Songs, Albums, Playlists, Artists, Liked, History, and Imports views with real counts.
- [x] **LIB-05** Library Cover Flow supports pointer drag, previous/next, keyboard navigation, active album metadata, and opening/playing the selected album.
- [x] **LIB-06** Sort and view controls change the actual displayed collection.
- [x] **LIB-07** Likes, playlists, measured history, imports, deletion, and clear-history behavior continue to work after reload within their documented storage boundaries.
- [x] **LIB-08** Imported audio and video play the user's actual full-length local file from IndexedDB, with server backup treated as optional.

## 4. Player, lyrics, video, queue, comments, and similar music

- [x] **PLAY-01** Animated Now Playing view uses large draggable/swipeable artwork, adaptive background, complete transport, source label, and playback errors.
- [x] **PLAY-02** Real queue supports current/up-next display, track selection, and removal.
- [ ] **PLAY-03** Lyrics view fetches real LRCLib results and falls back to BetterLyrics/LyricsPlus-compatible providers; no invented lyrics. **Live-provider acceptance open:** LRCLib → BetterLyrics → LyricsPlus integration and honest failure are implemented; synchronized response behavior is fixture-tested, but live provider retrieval was unreachable here.
- [x] **PLAY-04** Synced LRC/TTML lines highlight and auto-follow current playback; line click seeks; plain lyrics remain readable when timing is unavailable.
- [x] **PLAY-05** Lyrics provider, loading, unavailable, error, retry, and instrumental states are explicit.
- [x] **PLAY-06** Optional real translation uses Google Translate through a same-origin route and never alters the original lyrics.
- [x] **PLAY-07** Video is a first-class player tab for provider-identified official YouTube music videos, imported videos, and bundled original visuals, synchronized to audio. Online-provider acceptance remains part of DISC-10.
- [x] **PLAY-08** Video fit, quality, fullscreen, Picture in Picture, buffering, and decode errors work where the browser supports them.
- [x] **PLAY-09** Sources without a supplied video show an honest unavailable state instead of unrelated visuals.
- [x] **PLAY-10** Comments are real provider comments when available or clearly labelled on-device listener notes; no fabricated users, counts, or dates.
- [x] **PLAY-11** Signed-out listeners can add/delete local notes and see their persistence scope.
- [x] **PLAY-12** Similar uses real genre/artist catalog searches and can play/replace the queue with returned tracks.
- [x] **PLAY-13** Playback position, Media Session, keyboard shortcuts, repeat-one, shuffle, next/previous, and optional crossfade remain functional.

## 5. Audio Lab and settings

- [x] **SET-01** Existing two-deck Web Audio engine, seven-band EQ, analyser, effects, tempo, and crossfade controls remain reachable and functional.
- [x] **SET-02** Appearance controls change actual accent, font, motion, blur, cover, background, and player presentation settings.
- [x] **SET-03** Settings use the reference sidebar plus plugin/source cards, with active/not-configured states grounded in actual capabilities.
- [x] **SET-04** Catalog reload, import, storage measurement, Audio Lab, TV mode, and source documentation links work.
- [x] **SET-05** JSON library/settings backup export and restore work locally and validate imported data.
- [x] **SET-06** The in-app feature checkpoint page links to this blueprint and distinguishes working web features from account/native requirements.
- [x] **SET-07** YouTube Music public catalog status is reported separately from personal accounts; no Last.fm, Discord, Spotify, YouTube account, cloud, or native Android module connection is simulated.

## 6. Verification and delivery

- [x] **QA-01** TypeScript passes with no errors.
- [x] **QA-02** ESLint passes with no errors.
- [x] **QA-03** Production Next.js build succeeds.
- [x] **QA-04** API tests pass, including validation, byte ranges, library behavior, and new lyrics/collection/translation failure handling.
- [x] **QA-05** Existing browser playback/import/transition/settings suites pass or are updated only where the intentional new UI requires it.
- [x] **QA-06** New desktop screenshots cover Home, Search, Album, Library Cover Flow, Now Playing/Lyrics, Video, Comments, and Settings.
- [x] **QA-07** New mobile checks cover 390 px Home/Search/Library/player without page overflow.
- [x] **QA-08** Real audio currentTime/readyState, seek, next/previous, queue, and repeat are checked in Chromium.
- [x] **QA-09** Real lyric response parsing and active-line seek are tested without embedding commercial lyric text in fixtures.
- [x] **QA-10** Comments, backup restore, Cover Flow keyboard/drag, tabs, and plugin/source actions receive browser checks.
- [x] **QA-11** The work is committed and pushed only to `arena/81cf6b82-session`.
- [x] **QA-12** Production deployment and external checks are reported separately from local checks; no success is claimed before the run exists. **Verified:** Vercel deployment `dpl_CJ3H3JfA9zmBLjD8BNHY5ezbNg5d` is READY/PROMOTED at https://mochy-music.vercel.app from commit `369f246`; external HTTP checks confirmed Nocturne and live provider APIs. The earlier legacy smoke remains separately labelled.

## Explicit native/account boundaries (not fake completions)

The following original Android capabilities require native code, private credentials, user accounts, or licensed provider integrations and are not marked working merely because a card exists: YouTube Music/Apple subscription playback, Spotify/Tidal account import, Last.fm/Libre.fm/ListenBrainz scrobbling, Discord Rich Presence, Shazam recognition, Dropbox/OneDrive/WebDAV sync, DeepL/Mistral/OpenRouter account calls, Android WebView source modules, Widevine CDM playback, Android Auto, Chromecast discovery, and native downloads/background services. Adu's working web alternatives are documented above and in `WEB_LIMITATIONS.md`. Public YouTube Music catalog/search/album/provider-permitted media resolution is implemented; personal YouTube account features remain outside that boundary.
