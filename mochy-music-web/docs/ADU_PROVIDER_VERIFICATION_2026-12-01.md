# Adu provider verification — 2026-12-01

## Current implementation

Adu renames the previous Nocturne interface throughout navigation, metadata, PWA metadata, backups, settings, source labels, and user-facing copy. The web provider layer now includes YouTube Music through `youtubei.js` 18.3.0:

- song and provider-identified official music-video search;
- real titles, artists, durations, album identifiers, and same-origin proxied artwork;
- same-origin audio and 360p/720p video stream resolution with upstream byte-range forwarding;
- YouTube Music album lookup through the existing collection surface;
- Home shelves, source-scoped search, and synchronized Video-tab playback;
- explicit provider warnings when YouTube is unreachable, with Audius, Apple previews, local imports, and original offline media preserved.

YouTube personal accounts/private libraries, Apple/Spotify subscription streaming, Monochrome, JioSaavn, Spotify Canvas, native Android modules, Widevine, and account-only features remain unconnected. They are not represented as active merely because a settings card exists.

## Local production checks

Against an optimized `next start` server on port 3004 at revision `22ee4b7`:

- **19/19 API checks passed** (`docs/reports/api-tests.json`).
- **19/19 integrated Chromium checks passed**, including the new YouTube official-video result/audio/video synchronization check.
- **3/3 playback-transition checks passed** (`docs/reports/playback-transition-tests.json`).
- **11/11 YouTube provider/format-selection assertions passed** (`npm run test:provider`), including thumbnail fallback, honest upload labels, album inheritance, VISIONOS-first client fallback, native VISIONOS request/visitor-ID fidelity, playability diagnostics, client-specific googlevideo headers, `720p` labels, muted visual selection, and 360p fallback.
- Lyric parser, ESLint, TypeScript, and `next build` passed.
- Desktop/mobile screenshots were reviewed after the Adu rename and provider UI changes.

The YouTube Chromium check uses a provider-shaped fixture and range-capable local media responses. It proves application routing and synchronized media behavior, not live YouTube availability. The parser checks prove normalization of song/video/album metadata and rejection of unrelated items, not upstream playback permission.

## External-provider status

**Live YouTube acceptance is pending.** The local sandbox returned `fetch failed` for YouTube Music song and video searches. The API returned HTTP 200 with zero YouTube songs and explicit warnings rather than fabricated results. No successful YouTube search, album, audio stream, or video stream is claimed from that environment.

The production URL is https://mochy-music.vercel.app. Revision `22ee4b7` reached READY/PROMOTED as deployment `dpl_3xaFF8VTdGXHRJBJ5x7sQ2LG4AYa`. External run `46968818000` passed **8/11 checks**: Adu UI/capabilities, live Home metadata, exact Apple search, Audius/Apple range bytes, desktop Audius playback, Apple Search playback, library/player interactions, and browser runtime errors.

That run also established genuine hosted YouTube search results, a real eight-track album response, and HTTP 206 JPEG artwork. **YouTube audio and synchronized video remain unaccepted:** every resolver client returned no streaming data and 33/80 Home media checks failed. The mobile Search check also timed out while waiting for aggregate results. The subsequent native VISIONOS request correction and Apple-scoped mobile check require a new hosted run before either failure can be called fixed.
