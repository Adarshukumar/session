# Mochy Music — production verification

## Open the app

**https://mochy-music.vercel.app**

Final application deployment: `dpl_F2vWkbZNC1hiL1ucKHVySgdMytc4`, built and promoted from application commit `2bdef7227798dcf5d64fc81b891698c817132fe4`.

## External test result

**10 passed · 0 failed · 0 cleanup errors**

- GitHub Actions run: https://github.com/Adarshukumar/session/actions/runs/46902850302
- Raw machine-readable result: [report.json](reports/production/46902850302/report.json)
- Test implementation: [test-vercel-smoke.mjs](../scripts/test-vercel-smoke.mjs)

| Check | Result |
| --- | --- |
| Public redesigned UI and honest source capabilities | Pass |
| Live Home catalog: 22 full tracks and 29 labelled previews across 5 sections | Pass |
| Search finds exact “Blinding Lights” — The Weeknd Apple recording among 24 results | Pass |
| Audius and Apple range streaming: HTTP 206 and exact 1,024-byte responses | Pass |
| Every one of the 51 Home rows returns audio bytes | Pass |
| Chromium plays a 298.76-second Audius track; `currentTime` advances and `readyState` reaches 4 | Pass |
| Chromium plays the actual 30.001-second Apple preview | Pass |
| Seek to 10 seconds, likes, playlist create/delete, import, and import replay after reload | Pass |
| 390px mobile Home/Search/player with no horizontal overflow | Pass |
| No uncaught browser application errors | Pass |

The all-track check verifies a successful audio response and non-empty bytes for every Home row; it does not claim to listen to every track end-to-end. Separate Chromium checks verify actual media-element playback progression for Audius, Apple, and an imported file. Transient provider/artwork network warnings occurred during mirror failover, but the final responses and application-error assertions passed.

## Production screenshots

- [Desktop Home](reports/production/46902850302/music-home-desktop.png)
- [Desktop Search](reports/production/46902850302/music-search-desktop.png)
- [Mobile Home](reports/production/46902850302/music-home-mobile.png)
- [Mobile Search](reports/production/46902850302/music-search-mobile.png)

These are screenshots captured by the external production run, not local mockups.

## What the rebuild changes

- Audius catalog/search with on-demand signed stream resolution, validated provider hosts, mirror failover, and same-origin range-capable audio proxying.
- Apple iTunes Search metadata, real artwork/store links, and clearly labelled official 30-second previews.
- Exact Apple recordings sorted ahead of covers/remixes; a Full tracks filter remains available.
- No commercial title is silently mapped to unrelated bundled audio. Legacy substitutions and invented lyric states were removed.
- Responsive Home, Search, Library, persistent now-playing panel, full player, and mobile bottom navigation.
- Device-first imports stored in IndexedDB, with full-length blob playback and reload restoration; a temporary server backup is attempted separately.
- Explicit provider outage warnings and four named original instrumental soundscapes for offline fallback.

## Boundaries

- Apple supplies previews, not full commercial recordings. Audius full tracks are independent/provider-supplied media whose availability can change.
- Imported files persist in the same browser's IndexedDB. Clearing site data removes that device copy.
- SQLite, likes, playlists, history, and server upload backups still use the runtime filesystem. On Vercel that filesystem is ephemeral and is not durable cloud synchronization.
- Provider uptime and artwork hosts are external dependencies; failed artwork receives a neutral fallback rather than unrelated cover art.
