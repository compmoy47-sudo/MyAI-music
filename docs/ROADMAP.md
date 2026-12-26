# MyAI Music roadmap

## Milestone 0.1 — Web discovery MVP
- [x] Vite + React + TypeScript foundation
- [x] Responsive dark UI
- [x] Audius search and weekly trending adapter
- [x] Browser playback via Audius stream endpoint
- [x] Starter thematic playlist discovery
- [x] Local favorites and user-created playlists
- [x] PWA manifest and app-shell offline fallback
- [x] GitHub Actions typecheck/build pipeline

## Milestone 0.2 — Player quality
- [ ] Queue and next/previous based on queue
- [ ] Better error handling for inaccessible/gated tracks
- [ ] Media Session API and keyboard shortcuts
- [ ] Persist playback position and listening history
- [ ] Artist and album pages

## Milestone 0.3 — Multi-provider catalog
- [ ] Provider capability, territory and license metadata contract
- [ ] Jamendo adapter after API registration and licensing review
- [ ] Official licensed catalog partners when agreements exist
- [ ] Deduplicate recordings using ISRC and normalized metadata
- [ ] Show source and regional availability for each recording

## Milestone 0.4 — Accounts and sync
- [ ] Backend API and PostgreSQL
- [ ] Account registration and authentication
- [ ] Sync playlists, favorites and history across devices
- [ ] Server-side catalog cache and scheduled metadata refresh

## Milestone 0.5 — Native clients
- [ ] Android Capacitor wrapper and signed APK/AAB pipeline
- [ ] Windows Tauri wrapper and signed installer pipeline
- [ ] Shared playback and deep-link behavior

## Rights and catalog coverage

No provider should be treated as a universal catalog. The product must show the source and territory of each playable recording. A Yandex Music-scale commercial catalog requires direct licenses and distribution agreements. The app must not scrape, rip, proxy, or mirror services that do not grant those rights.

## Clean / family-friendly playlists

A provider's explicit flag is useful but is not a full lyric-safety guarantee. The clean playlist should only claim verified status where reliable provider metadata, a licensed clean edit, an instrumental recording, or human review supports it. Otherwise present it as best-effort instrumental discovery.


## Milestone 0.2.2 — Artist discovery and discography coverage
- [ ] Artist Discovery: include artists with a verified Yandex Music audience above 500,000 monthly listeners; preserve report source and reporting period for every qualification.
- [ ] Discography Engine: index albums, EPs, singles, collaborations, featured appearances, remixes, alternate versions and new releases.
- [ ] Music Matching: match recordings by ISRC first, then normalized title, artist and version metadata; avoid duplicate recordings across providers.
- [ ] Availability labels: distinguish full playback, provider-authorized preview, metadata-only result and unavailable recording.
- [ ] Coverage targets: track qualifying artists, discography completeness, matched recordings, playable tracks and newly discovered releases.
- [ ] Featured artist spelling: use the exact artist name `nyan.mp3` everywhere in search, discovery shortcuts, metadata display and catalog records.
- [ ] Keep provider licensing and territory checks; never imply that metadata discovery grants full-track playback rights.

Initial artist coverage priorities include Miyagi, Скриптонит and The Weeknd, while the verified-audience threshold remains the rule for inclusion in the qualifying-artist catalog.
