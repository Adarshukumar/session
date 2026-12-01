# Mochy Music Web

A responsive React/Next.js rebuild of the [Mochy Music](https://github.com/realidkroo/Mochy-Music) Android interface. This is a hand-built web frontend, **not** Kotlin-to-JavaScript compilation and not a drop-in replacement for the native playback stack.

The implementation uses local demo content, bundled visual assets, and browser-native interaction patterns. Unsupported native services are identified in the interface instead of being presented as working integrations.

## Run

Requirements: Node.js 22.12 or newer and npm.

```sh
cd mochy-music-web
npm ci
npm run dev
```

Open `http://localhost:3000`. The server binds to `0.0.0.0` for container and preview environments.

Production:

```sh
npm run build
npm run start
```

No environment variables, account, API key, or external media service are required for the demo.

## Included

- **Home:** animated featured carousel, quick picks, artist and collection shelves, Rewrap entry, and swipe navigation.
- **Search:** live local filtering, recent searches, mood discovery, and separate song/artist/collection results.
- **Library:** filtering, search, sorting, list/grid display, liked songs, genre views, and pinned collections.
- **Collections and artists:** responsive heroes, alternate collection layouts, local track search, selection mode, playback controls, artist biographies, and related content.
- **Player:** nine presentations, seek/volume controls, queue, simulated synchronized lyrics, favorites, shuffle/repeat, swipe gestures, hold/double-tap actions, Player Studio, and appearance editor.
- **Settings:** searchable categories, playback/interface preferences, an illustrated Audio Lab editor, storage, device, integration, and native-module explanations.
- **Profile and stats:** flippable identity card, listening overview, charts, achievements, and settings links.
- **Recap / Rewrap:** timed stories, chapter navigation, hold-to-share, swipe-to-exit, and downloadable SVG story cards.
- **Onboarding:** terms, profile setup, interactive gesture guide, and a layered character with independent facial artwork and blinking.
- **TV:** a separate large-screen navigation model with keyboard-focusable controls and playback chrome.
- Responsive phone/desktop layouts, reduced-motion support, keyboard shortcuts, loading and not-found states, and locally hosted Inter fonts.

The transport intentionally **simulates progress without producing audio**. See [Web limitations](docs/WEB_LIMITATIONS.md) before treating any control as a real media or account integration.

## Main routes

| Route | Surface |
| --- | --- |
| `/` | Home |
| `/search`, `/library` | Discovery and local library |
| `/collection/[id]`, `/artist/[id]` | Catalog details |
| `/profile`, `/stats` | Profile and listening statistics |
| `/recap`, `/rewrap` | Monthly and yearly stories |
| `/settings`, `/settings/[section]` | Preferences and Audio Lab |
| `/onboarding` | Five-step setup |
| `/tv` | Large-screen experience |

The player is an overlay available from the persistent mini-player. Catalog IDs are defined in `lib/data.ts`.

## Controls

Outside text fields:

- `Space`: play/pause the demo transport
- `N`: next song
- `P`: previous song
- `M`: mute/unmute the interface volume
- `L`: like/unlike the current song; when the player is open, toggle lyrics
- `F`: open/close the full player
- `Escape`: close the top sheet/editor or the full player

In the player, drag the artwork horizontally to change songs, double-click it to toggle playback, or hold it to open Player Studio. Stories support arrow keys, Space, and swipe-down exit. TV controls use ordinary keyboard focus, Enter, and the provided playback buttons.

## Project map

```text
app/                    Next.js routes, global metadata, and route styling
components/             Screens, player, shared media/UI, and client state
lib/data.ts             Local songs, artists, collections, moods, and demo lyrics
lib/settings.ts         Settings taxonomy and control metadata
public/fonts/           Bundled Inter fonts and OFL license
public/images/          Reused upstream artwork and mascots
```

Playback and UI state live in `components/player-provider.tsx`; it is deliberately independent of a native media engine. Motion uses `motion/react`, icons use Lucide, and all catalog/artwork rendering is local. There are no runtime calls to a music provider.

## Verification

```sh
npm run typecheck
npm run lint
npm run build
```

The final optimized build also passed **71 production-browser smoke assertions** in two Chromium sessions: 51 desktop interaction checks and 20 TV/mobile/responsive checks, with zero application console or page errors. Coverage included every player style, mobile lyrics and queue, search, Audio Lab, complete onboarding, story SVG export, keyboard controls, TV mode, and layouts at 320px, 390px, 768px, and 1920px. These checks used a temporary local harness and are not yet a committed automated test suite.

## Porting scope and provenance

The source audit used upstream commit `fda4661f166b776db307893437919fc5bcabd277`. The Android repository contains 1,251 Kotlin files; this project recreates representative product surfaces and interaction models rather than claiming that every file or native subsystem was translated.

See [the porting notes](docs/PORTING.md), [web limitations](docs/WEB_LIMITATIONS.md), and [third-party notices](THIRD_PARTY_NOTICES.md). The original GPL v3 license text is included in `LICENSE`.
