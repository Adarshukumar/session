# Porting notes

## Approach

Mochy Music's Android implementation combines Compose UI, Android lifecycle/navigation APIs, native media playback, providers, modules, graphics, and platform integrations. Those layers cannot be mechanically compiled into this Next.js application.

This folder is therefore a manual React/TypeScript rebuild. The visual language and representative user journeys were reconstructed from the source and bundled screenshots, then mapped to browser equivalents where practical. Original local media replaces provider streams; imported media, preferences, library state, and measured listening use server-side SQLite rather than a simulated account backend.

Source reference: `realidkroo/Mochy-Music` at `fda4661f166b776db307893437919fc5bcabd277`.

## Surface mapping

| Android / Compose area | Web implementation |
| --- | --- |
| Home and hero carousel | `components/home-page.tsx`, `app/styles/home.css` |
| Search and Library | `components/search-page.tsx`, `components/library-page.tsx` |
| Album / playlist / artist screens | `components/collection-page.tsx`, `components/artist-page.tsx`, dynamic App Router pages |
| Mini-player and full-player variants | `components/app-shell.tsx`, `components/full-player.tsx`, `app/styles/player.css` |
| Player styles and editing | Player Studio and Player Editor in `components/full-player.tsx` |
| Lyrics and queue | Player overlays backed by local timing data and persistent queue state |
| Native playback and effects | HTML media elements, `lib/client/audio-engine.ts`, two-deck crossfade, Web Audio EQ/effects and synchronized video |
| Native library/database | `lib/server/database.ts`, validated App Router APIs, SQLite favorites/playlists/history/preferences and FFprobe imports |
| Settings and Audio Lab | `components/settings-page.tsx`, `components/settings-section-page.tsx`, `components/audio-lab-page.tsx`, `lib/settings.ts` |
| Profile and statistics | `components/profile-page.tsx`, `components/stats-page.tsx` |
| Recap / Rewrap | `components/story-page.tsx` |
| Welcome / onboarding | `components/onboarding-page.tsx` and the original independent character layers |
| TV interface | `components/tv-page.tsx` and TV-specific responsive styling |
| Compose navigation | Next.js App Router plus shared responsive shell |
| Compose animation | CSS transitions and `motion/react` |
| Android canvas artwork | Local SVG/CSS artwork and layered raster images |

## Web interaction substitutions

- Touch gestures use pointer events and Motion drag gestures. Mouse equivalents are available for the primary gestures.
- Persistent bottom navigation becomes a combined floating player/navigation surface on desktop and separate stacked pills on mobile.
- Native sharing uses Web Share when available and a clipboard fallback otherwise.
- Story export creates a local SVG download rather than an Android bitmap/share intent.
- System back gestures are represented by explicit back controls and browser history.
- Android remote key handling becomes standard keyboard focus and button activation. TV platforms still need device-specific testing.
- The original character's canvas mesh deformation is approximated with positioned image layers and a CSS blink. Its mesh-based breathing, hair, wrist, and drawstring deformation are not reproduced.

## State and data

`lib/data.ts` defines the built-in demo catalog. Song IDs connect collections, artists, timed demo lyrics, search results, and the queue. `components/player-provider.tsx` coordinates real media elements and the Web Audio engine; `lib/contracts.ts` validates server/client state.

`.mochy-data/` stores the SQLite library and imported files. Preferences and playback position persist server-side with a small browser-local appearance cache. History records per-play session IDs and measured listening seconds; `lib/listening.ts` supplies Stats, Recap, and Rewrap. No Android database or native library is read or modified.

## Adding a real provider

A production adapter should keep credentials and provider tokens on a secure server, add authentication and per-user authorization to the application API, and supply licensed media URLs to the existing transport. Provider URLs, album rights, account entitlement, stream expiry, CORS, offline licensing, and error handling all need explicit treatment. The current single-library API is intentionally not presented as multi-user hosted infrastructure.

The demo provider is intentionally not coupled to a specific commercial service. Integration toggles do not initiate OAuth and must not be read as proof of a connected account.
