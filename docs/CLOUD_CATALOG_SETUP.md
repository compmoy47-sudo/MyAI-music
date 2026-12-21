# MyAI Cloud Catalog

The shared catalog lets one user's provider discovery benefit every MyAI Music user.

## What is shared
- Track and artist metadata, artwork URLs, provider IDs and provider permalink references.
- Discovery counts and last-seen timestamps for ranking and deduplication.
- Audius/Apple Music provider references only. MyAI Music does **not** copy, host, or redistribute audio files.

Personal favorites, listening history and private playlists remain on the device and are not written to this catalog.

## Setup (Supabase)
1. Create a Supabase project.
2. Open **SQL Editor** and run `supabase/migrations/202612220001_cloud_catalog.sql`.
3. Set these public client variables in the Web/desktop build environment:
   - `VITE_SUPABASE_URL`: project URL.
   - `VITE_SUPABASE_ANON_KEY`: publishable/anon key.
4. Never put a Supabase service-role key in a `VITE_*` variable or desktop app. The client only uses the public anon key and the database function.
5. Redeploy the web app and rebuild the desktop app.

## Behavior
When a search returns tracks, MyAI Music submits metadata to the shared catalog and merges matching shared entries into results. Duplicates are upserted by ISRC when supplied; otherwise by normalized title + artist + duration bucket + provider identity. Provider identity is retained so different versions and sources are not collapsed.

The SQL function accepts at most 100 entries per call, validates provider type and required fields, and exposes read-only public catalog access. Audio URLs are never stored as direct stream URLs; only provider permalinks are stored. Provider playback remains subject to each provider's API, territory, account and licensing rules.

## Important
The migration is ready to apply, but the live shared catalog is not active until a Supabase project is configured and the migration has been run. Until then the app continues to work with its existing provider search and local library.
