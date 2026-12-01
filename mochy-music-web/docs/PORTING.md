# Porting notes

## Approach

Mochy Music's Android implementation combines Compose UI, Android lifecycle/navigation APIs, native media playback, providers, modules, graphics, and platform integrations. Those layers cannot be mechanically compiled into this Next.js application.

This folder is therefore a manual React/TypeScript rebuild. The visual language and representative user journeys were reconstructed from the source and bundled screenshots, then mapped to browser equivalents where practical. Local demo data replaces service-backed catalog and listening data.

Source reference: `realidkroo/Mochy-Music` at `fda4661f166b776db307893437919fc5bcabd277`.

## Surface mapping

| Android / Compose area | Web implementation |
| --- | --- |
| Home and hero carousel | `components/home-page.tsx`, `app/styles/home.css` |
| Search and Library | `components/search-page.tsx`, `components/library-page.tsx` |
| Album / playlist / artist screens | `components/collection-page.tsx`, `components/artist-page.tsx`, dynamic App Router pages |
| Mini-player and full-player variants | `components/app-shell.tsx`, `components/full-player.tsx`, `app/styles/player.css` |
| Player styles and editing | Player Studio and Player Editor in `components/full-player.tsx` |
| Lyrics and queue | Player overlays backed by local timing data and in-memory queue state |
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

`lib/data.ts` is the complete demo catalog. Song IDs connect collections, artists, lyrics, search results, and the demo queue. Playback timing is simulated in `components/player-provider.tsx`.

Browser-local storage retains motion preference and selected player appearance. Most catalog edits, temporary settings, onboarding data, statistics, and demo connections are session/component state and reset on reload. No Android database or native library is read or modified.

## Adding a real provider

A production adapter should keep credentials and provider tokens on a secure server, expose an authenticated application API, and connect a real `HTMLAudioElement` or Web Audio graph to the transport. Provider URLs, album rights, account entitlement, stream expiry, CORS, offline licensing, and error handling all need explicit treatment. Audio Lab controls should only be described as audible effects after they are connected to that graph.

The demo provider is intentionally not coupled to a specific commercial service. Integration toggles do not initiate OAuth and must not be read as proof of a connected account.
