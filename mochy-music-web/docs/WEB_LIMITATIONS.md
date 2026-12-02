# Web limitations

The web port has real local playback and persistence, but it is not the native Android app or a licensed streaming client.

## Playback and audio

- Built-in soundscapes and visuals are short original generated fixtures. Imported media plays from the device vault or server backup. Adu resolves public YouTube Music songs and official music videos through `youtubei.js`, plus Audius full tracks and Apple 30-second previews. Availability and codecs remain provider-controlled; failures are returned explicitly. Spotify, DRM/Widevine, private-account playback, and offline service-worker caches are not integrated.
- EQ, effects, tempo, analyser and two-deck crossfade use Web Audio. They do not reproduce Android DSP, Audio Pass, hardware equalizers, or every native effect. Crossfade applies to automatic transitions, not manual track skips.
- Lyrics use LRCLib → BetterLyrics → LyricsPlus fallback, with on-demand Google translation and local synchronized parsing. No lyric text is invented when every provider fails. Imported files are not transcribed.
- Video synchronization uses a muted visual element following the audible media element. Only YouTube results identified by the provider as music videos receive an online video route; unrelated clips are never attached. Imported videos and short looping demo visuals have different duration behavior. Picture in Picture, fullscreen, autoplay, and codec support depend on the browser.
- Bluetooth, Cast, Android Auto, headset hooks, native audio focus, output routing, and same-network discovery are not implemented. Browsers use the system output by default.

## Accounts, storage, and integrations

- The YouTube Music public catalog is configured without a personal account. YouTube private libraries/likes, Spotify, Last.fm, and Discord are **Not configured**. No OAuth, scrobbling, provider account import, or Rich Presence is claimed.
- SQLite, preferences, playlists, favorites, imports, and listening history belong to one local server library. There is no authentication, per-user isolation, remote profile, or cloud sync. Do not expose this deployment as a multi-user public service without adding those controls.
- Listening seconds are measured during active local media sessions, with wall-clock caps and periodic serialized writes. They are not a forensic activity record; blocked autoplay, browser crashes, and unsupported media can affect the final update.
- Storage settings measure bundled media, imported files, and SQLite file sizes on the server. They do not estimate browser cache or files already downloaded to a device.
- Stats, Recap, and Rewrap use recorded history only. Empty periods show an empty state; there is no recommendation or popularity service.

## Native modules and graphics

- Android module packages, repositories, native themes, route replacements, and executable plugins cannot run in a browser and are not emulated.
- The onboarding character preserves independently positioned artwork and blinking, not the original full skeletal/mesh animation.
- Native shaders and transitions are approximated with CSS, SVG, Motion, canvas, and Web Audio. Visual output is not pixel-identical to Compose on every device.
- Catalog artist names and cover treatments are interface/demo metadata. Generated soundscapes are not recordings by those artists; downloads include a disclosure.

## Platform behavior and verification

- TV mode is a keyboard/directional-focus web interface, not certified Android TV software. Physical remotes, TV browsers, mobile devices, screen readers, and assistive hardware still need device testing.
- File selection imports user-chosen media; native background library scanning, Android backup/restore, and automatic filesystem watchers are not implemented.
- The app is not packaged as an installable offline PWA. There is no always-available service worker or offline media cache.
- Automated production API/Chromium suites are committed under `scripts/`; they are not a substitute for hardware, accessibility-expert, security, licensing, or native Android verification. No Android build was run for this web port.

These boundaries should remain visible in product demonstrations until the corresponding adapter is implemented and verified.
