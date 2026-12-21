# MyAI Music

A cross-platform music discovery and player project. The first milestone is a responsive web/PWA client backed by a provider adapter architecture.

## Current MVP

- Audius search and trending catalog integration.
- Track playback through the provider's stream endpoint.
- Curated discovery shelves and starter playlists.
- Local favorites and user-created playlists.
- Responsive layout suitable for desktop and mobile browsers.
- PWA manifest and GitHub Actions build checks.

## Music catalog scope

This project does **not** copy or mirror third-party catalogs. Each provider is queried through its supported API and playback is delegated to the provider's permitted stream endpoint. A result in a catalog does not imply worldwide playback rights.

Audius is the first provider. Create a free Audius API key at https://api.audius.co/plans and add it in **Settings → Music sources**. The API key is intended for client use; never put an Audius Bearer Token or other server secret in the browser.

A Yandex Music-sized catalog requires contracts / licensing from labels, distributors and rightsholders. This codebase is designed so licensed providers can be added later; it does not promise access to every Yandex Music track.

## Development

Requirements: Node.js 20+ and npm.

```bash
npm install
cp .env.example .env
npm run dev
```

Set `VITE_AUDIUS_API_KEY` in `.env` or paste an API key in Settings. The key is stored locally in the current browser profile if entered in the UI.

```bash
npm run typecheck
npm run build
npm run preview
```

## Platforms

- **Web:** Vite production build.
- **Android:** PWA install is supported as the first mobile milestone. A native Capacitor package is planned after the web player is stable.
- **Windows:** desktop browser/PWA first; Tauri packaging is planned after the shared client stabilizes.

## Content and clean-playlist policy

The “Без мата” shelf is conservative and must not be presented as a guarantee unless a provider supplies reliable explicit-content metadata or the recording is verified as instrumental/clean. Metadata-only checks cannot prove that lyrics are profanity-free.

## License

The application source is licensed under the MIT License. This license does not grant rights to music, artwork, provider APIs, or trademarks.
