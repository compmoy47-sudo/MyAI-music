# MyAI MultiSource Music Engine

## Goal
Find more playable music without showing duplicate recordings. A provider adapter is never treated as proof that a recording is playable or that its use is licensed.

## Provider roles

- **Audius**: primary discovery and playable-stream adapter. Use the official REST API/SDK for search, trending, pagination and stream URLs. Read-only calls can work without credentials; configure an API key for production rate limits. Keep the Bearer Token server-side only.
- **Jamendo**: optional independent-music provider. Enable only after registering the application and confirming the intended commercial/non-commercial license. Store the provider track ID and its playback/license terms.
- **MusicBrainz**: metadata and identity resolver only. Use artist/release/recording lookups and ISRCs to identify recordings. It does not provide audio streams. Respect its one-request-per-second limit and non-commercial terms; obtain a commercial agreement before commercial use.
- **YouTube**: broad catalog through the official embedded player. Keep the official player visible and do not extract audio, hide ads, or bypass playback restrictions.
- **SoundCloud**: independent catalog through the official embedded player. Availability depends on each track\’s embed permissions; preserve required attribution.
- **MusicBrainz + Cover Art Archive**: metadata, artist identity, release history and artwork only. They do not provide playable audio; MusicBrainz API use is subject to rate limits and its licensing terms.
- **Internet Archive**: optional public-domain/appropriately licensed audio adapter only. Inspect item-level metadata and rights; do not assume every audio item is reusable.

## Canonical track identity and de-duplication

1. Prefer a normalized ISRC when present. Do not merge two different ISRCs.
2. Otherwise use a fingerprint key from normalized title + normalized primary artist credits + duration bucket (±2 seconds).
3. Preserve version distinctions such as live, remix, radio edit, instrumental, clean/explicit, acoustic and remaster. Version labels are part of identity.
4. Keep one canonical recording with a list of provider offers. Each offer stores provider, provider track ID, stream capability, territories, attribution, license/terms URL, last checked time and availability status.
5. Before rendering a playlist, deduplicate by canonical recording ID. Never deduplicate solely by title.

## Provider health and speed

- Query independent providers concurrently with bounded concurrency and per-provider rate limits.
- Cache search and metadata responses; use stale-while-revalidate for catalog pages.
- Apply exponential backoff and circuit breakers to failing providers.
- Rank playable offers first, then rights/territory eligibility, audio quality where known, and provider health.
- Do not retry the same provider indefinitely; fall back to another eligible offer for the same canonical track.

## "Без мата" playlist

- Populate only with playable offers whose use is permitted in the product.
- Prefer explicitly labeled clean/radio-edit versions.
- An Explicit=false flag is not sufficient proof that lyrics are clean.
- Require a verified lyric/content classification or human-reviewed allowlist. Unknown tracks remain out of the playlist until reviewed.
- Store classification source, confidence, review date and version. Keep clean and explicit versions as separate recordings/offers.
- If no verified track is available, show an honest empty-state explanation rather than inventing entries.

## Catalog sync

- Run incremental sync jobs, not full catalog crawls on every app launch.
- Persist provider cursors/checkpoints and use idempotent upserts.
- Store metadata separately from playable offers and rights decisions.
- Track metrics: discovered, deduplicated, playable, rights-eligible, clean-verified, failed and last-sync timestamp.

## Immediate implementation sequence

1. Add provider adapter interface and Audius adapter.
2. Add Jamendo adapter behind explicit credentials/licensing configuration.
3. Add canonical identity resolver and provider-offer table.
4. Make playlist generation use canonical IDs and verified clean status.
5. Add a visible source/status label and diagnostics so an empty playlist explains why it is empty.
6. Add scheduled incremental sync and tests for duplicates, remixes, clean/explicit versions and provider outages.

## References

- Audius API: https://docs.audius.co/api/
- Audius SDK: https://docs.audius.co/sdk/
- Jamendo API terms: https://devportal.jamendo.com/api_terms_of_use
- MusicBrainz API: https://musicbrainz.org/doc/MusicBrainz_API
- Internet Archive item search: https://doc-tools.readthedocs.io/en/ia-test-gsod/item-search-apis.html


## Unified catalog search

The app searches these sources in parallel and merges matching results:

- Audius — public track search and stream URLs.
- Openverse — openly licensed audio, with attribution/license metadata.
- Internet Archive — audio items are included only when the item exposes a Creative Commons or public-domain license.
- Wikimedia Commons — audio files with CC0, CC BY, CC BY-SA or public-domain metadata.
- ccMixter — community music and remixes (verify the individual track's license before reuse).
- Jamendo, YouTube and SoundCloud — queried through the server-side worker in `workers/music-api`.

### Private provider credentials (app owner only)

End users do not enter API keys. The app owner deploys the Cloudflare Worker and stores provider credentials as Worker secrets:

```sh
cd workers/music-api
npx wrangler deploy
npx wrangler secret put YOUTUBE_API_KEY
npx wrangler secret put SOUNDCLOUD_CLIENT_ID
npx wrangler secret put SOUNDCLOUD_CLIENT_SECRET
npx wrangler secret put JAMENDO_CLIENT_ID
```

Set the repository Actions variable `VITE_MUSIC_API_PROXY_URL` to the deployed Worker URL (for example `https://myai-music-api.<account>.workers.dev`). The CI workflow injects this public endpoint into both the web and Windows builds. The actual API credentials remain on the Worker and are never bundled into the app.

Without the Worker URL, the five public/open sources still work; Jamendo, YouTube and SoundCloud are shown as requiring project configuration. A public YouTube API key is not embedded in the client. No unofficial scraping, audio extraction, or DRM/ad bypass is used.

### Recommendation distribution

The recommendation search assigns two recommended artists to each catalog in provider order, then combines and deduplicates the returned tracks. A normal search query, by contrast, is sent to every configured catalog.
