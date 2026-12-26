# MyAI Music

MyAI Music is a cross-platform music discovery and player project. The project is designed around independent catalog providers and explicit playback-rights checks.

## Current release line

**0.3.2 — Expanded artist discovery and responsive UI**

- Responsive Web/PWA client.
- Tauri 2 Windows desktop installer (.exe, NSIS).
- Audius search, trending discovery and public-track streaming.
- Thematic playlist artwork and starter playlists.
- Local favorites and user-created playlists.
- MusicBrainz-based discography indexing tool for authorized artist lists.
- Provider-neutral catalog and rights roadmap.

## Important music-catalog distinction

MyAI Music aims to index the available discography of artists whose verified Yandex Music monthly audience is at least 500,000 unique listeners. Yandex does not provide a public third-party bulk API that grants our app permission to copy its complete listener metrics, music database or streams.

A qualifying-artist list must therefore come from an authorized data feed, partner report or user-provided export with documented provenance. The catalog worker accepts a CSV with the columns in data/qualifying-artists.example.csv. It will not scrape or mirror Yandex Music.

Music metadata and audio playback are separate:
- Audius provides playable tracks through its API when the track is available.
- MusicBrainz provides discography metadata, not audio streams; its public Web Service is rate-limited to one request per second and free use is for non-commercial purposes. Contact MetaBrainz before commercial use.
- Apple Music offers a broad licensed catalog and user-authorized playback through MusicKit. It requires developer credentials and an Apple Music subscription for full playback; no credentials are embedded in this repository.
- Jamendo API use beyond non-commercial purposes requires a licensing agreement.

A track is marked playable only when the selected provider permits playback in the app. A metadata result must never be shown as if it were a working audio stream.

## Open the web version

The production web client is published automatically from `main` through GitHub Pages. Users open the site in a browser; they do not need Node.js, npm, a source archive, or API keys. The project owner only needs to enable GitHub Pages with the GitHub Actions source once in repository Settings if Pages is not already enabled.

## Development

Requirements: Node.js 22+ and npm. For Windows desktop builds, install Rust stable and the Visual Studio C++ Build Tools (the GitHub Windows runner already has the required build environment).

~~~bash
npm install
npm run dev
~~~

Open http://localhost:5173.

### Build a Windows installer

The NSIS setup bundles the Microsoft Edge WebView2 offline installer. This makes setup larger, but avoids asking users to find and install WebView2 separately or requiring the setup to download the runtime during installation.


~~~bash
npm install
npm run desktop:build
~~~

The NSIS setup executable is produced under:

~~~text
src-tauri/target/release/bundle/nsis/
~~~

GitHub Actions also builds a Windows installer and uploads it as the MyAI-Music-Windows-Setup artifact on every push to main.

## Catalog indexing tool

Prepare an authorized audience report based on the CSV template and run:

~~~bash
npm run catalog:sync -- --input data/qualifying-artists.csv --threshold 500000
~~~

The worker resolves artists against MusicBrainz, pages through release groups/releases, captures tracklists and ISRCs where available, and saves incremental checkpoints. It uses a one-request-per-second limit. This indexes metadata; it does not create streaming rights.

## Platform strategy

- Web/PWA: responsive browser client.
- Windows: Tauri desktop installer.
- Android: native Tauri Android target is planned after the shared player and account sync are stable.

## Project family

MyAI Music will be one entry point into the wider MyAI ecosystem. Cross-project links and campaign tracking are documented in docs/GROWTH_PLAN.md.

## License

The application source is licensed under the MIT License. This license does not grant rights to music recordings, cover artwork, provider APIs, or third-party trademarks.


## Shared MyAI Cloud Catalog

Search discoveries can be shared across users through the optional Supabase catalog. The app publishes track metadata and provider references only; it does not upload or redistribute audio. Favorites, history and private playlists remain local. To activate the shared catalog, apply [the migration](supabase/migrations/202612220001_cloud_catalog.sql) in Supabase and configure `VITE_SUPABASE_URL` plus `VITE_SUPABASE_ANON_KEY`. See [Cloud Catalog setup](docs/CLOUD_CATALOG_SETUP.md). Without these settings, the app continues to use provider search normally.


## Russian artist discovery and album artwork
- Search now also queries Apple's public iTunes catalog, so Russian releases and official preview clips can appear even before a user adds an Apple Music Developer Token.
- Apple/iTunes artwork requests are upgraded to 1000×1000 where the provider offers that size; Audius prefers its 1000×1000 artwork variant.
- Track rows can show the album/release title alongside the artist.
- Featured quick searches include Серёга Пират, nyan.mp3, Mzlff, Слава КПСС and Lida. Results still depend on the exact spelling and availability in the provider's country catalog.
- Public iTunes previews are short samples, not full-track playback. Full playback remains controlled by the licensed provider and the user's account/subscription.


## Player quality improvements
- Space toggles playback; Left/Right arrows switch tracks when focus is not inside a form field or clickable control.
- Browser and desktop media-session metadata and media-key actions are exposed for supported browsers and operating systems.
- Artist portraits use a clean circular crop without the heavy dark edge.


## 0.3.0 — Personal library and player upgrade
- Persistent playback queue with add-to-queue, remove, clear and manual reordering.
- Automatic queue continuation before falling back to the current discovery list.
- Local listening history with the latest 100 previously played tracks.
- Follow artists from their Audius profile and keep them in a personal artist library on the home screen.
- Sleep timer with 15, 30, 45 and 60 minute presets, accessible from the player.
- Queue and sleep timer controls integrated into the compact player; queue layout adapts to mobile screens.
- Queue, history and followed artists are stored locally on the current device/browser. Account sync is not yet enabled for this data.
