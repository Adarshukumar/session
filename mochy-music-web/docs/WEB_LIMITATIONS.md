# Web limitations

This milestone focuses on a runnable, coherent frontend. The following boundaries are intentional.

## Playback and audio

- **No audible playback is implemented.** Play, pause, next, previous, seek, repeat, shuffle, queue, volume, progress, and lyric synchronization operate on a simulated local transport.
- No streams are fetched, decrypted, buffered, cached, or licensed. Song names and listening figures are demo content.
- Equalizer bands, AutoEQ, Audio FX, crossfade, quality, Audio Pass, and other DSP controls change visual state only. They are not attached to a Web Audio graph.
- Downloads and offline playback require a real provider and an appropriate offline/licensing design. Download controls explain this rather than saving audio.
- Video mode displays a demo artwork canvas, not an actual music video.
- Bluetooth, Cast, Android Auto, media sessions, headset hooks, audio focus, equalizer hardware, output routing, and same-network discovery are not browser implementations here.

## Accounts and integrations

- YouTube Music, Spotify, Last.fm, and Discord cards are explicitly labeled demo connections. They do not perform OAuth, scrobble, import, or publish presence.
- Library import, playlist creation, cloud sync, real listening history, remote profiles, and provider-backed search need backend adapters.
- No credentials are requested or stored. There is no server-side account database.
- Recap, Rewrap, statistics, achievements, and listening charts use representative local data, not a user's actual history.

## Native modules and graphics

- Android module packages, repositories, native themes, route replacements, and executable plugins cannot run in the browser and are not emulated.
- The native onboarding character uses mesh deformation. The web version preserves the independently positioned base, face, hair, phone, and hand artwork plus blinking, but not the full skeletal/mesh idle animation.
- Native blur, shader, waveform, haptic, and transition behavior is approximated with CSS, SVG, and Motion. It will not be pixel-identical to Compose on every device.

## Platform behavior

- TV mode is a responsive keyboard-accessible interface, not a certified Android TV remote implementation. Directional behavior differs between browsers and TV browsers need hardware testing.
- File-system imports, native local-track scanning, and Android backup/restore are not implemented.
- Browser persistence is limited to selected appearance and motion preferences; other demo state is temporary. Storage figures are illustrative, not a browser storage measurement.
- Browser clipboard and share behavior depends on permissions and platform support.
- The app has not been packaged as an installable offline PWA. An always-available service worker and offline media cache are not included.
- Automated browser coverage is currently a manual smoke pass rather than a committed end-to-end suite. Native Android builds were not run as part of this web rebuild.

These limitations should remain visible in any product demonstration until the corresponding adapter is implemented and verified.
