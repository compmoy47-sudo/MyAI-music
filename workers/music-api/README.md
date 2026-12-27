# MyAI Music API Worker

This worker keeps service credentials on the server. They are never shipped inside the browser app or Windows installer.

## Deploy

Install Wrangler on the maintainer machine and authenticate with the Cloudflare account:

```sh
npx wrangler login
npx wrangler deploy --config workers/music-api/wrangler.toml
```

Add provider credentials as Worker secrets:

```sh
npx wrangler secret put YOUTUBE_API_KEY --config workers/music-api/wrangler.toml
npx wrangler secret put SOUNDCLOUD_CLIENT_ID --config workers/music-api/wrangler.toml
npx wrangler secret put SOUNDCLOUD_CLIENT_SECRET --config workers/music-api/wrangler.toml
npx wrangler secret put JAMENDO_CLIENT_ID --config workers/music-api/wrangler.toml
```

Then set the GitHub repository Actions variable `VITE_MUSIC_API_PROXY_URL` to the deployed worker URL. Push to `main) to rebuild the browser and Windows app with the shared endpoint.

The end user does not need Cloudflare, Wrangler, API accounts, or provider keys. Only the project maintainer configures the worker once.
