# MyAI Music catalog target

## Product requirement

The catalog target is not an arbitrary number of tracks.

Include the **complete available discography** of every artist whose Yandex Music monthly audience is at least **500,000 unique listeners in the latest available monthly period**.

The metric means listeners, not total track plays. Store the measured value, period and last-checked timestamp for each artist. Use the threshold as an inclusion rule, not as a claim that the entire Yandex Music library has been replicated.

## Definition of a complete artist discography

For each qualifying artist, discover and index all releases that the connected metadata source can lawfully expose:

- albums and their tracklists;
- EPs;
- singles;
- collaborations and featured appearances;
- alternate, remastered, deluxe and clean versions where separately released;
- newly published releases on subsequent catalog refreshes.

Deduplicate equivalent recordings with ISRC when available, while preserving distinct edits, remixes, live recordings and remasters as separate recordings.

## Discovery and audience measurement

The Yandex Music ecosystem has an artist monthly-listener statistic exposed by community-maintained, reverse-engineered client libraries as the field `last_month_listeners`. This is not a guarantee of a stable, officially supported public developer API. Official BandLink artist analytics require a verified account and are designed for artist/project analytics.

Production rules:

1. Prefer a written agreement or documented permission from Yandex for bulk artist discovery, metadata use and refresh.
2. Do not rely on an unofficial endpoint as a critical production dependency without reviewing its terms, stability, authentication and rate limits.
3. Build a provider-neutral artist discovery interface. Candidate sources can include licensed music metadata partners, public charts, label feeds and artist catalogs whose use is permitted.
4. Save the source, metric value, period, retrieval time and confidence for every audience measurement.
5. Where a current monthly listener count cannot be verified, mark the artist as `unverified`; do not silently treat an estimate as a confirmed 500,000+ result.
6. Re-check the threshold periodically and retain a short history so temporary changes do not silently rewrite the catalog.

## Playback rights are separate from metadata

Finding an artist or track in a catalog does not grant the right to stream that recording in MyAI Music.

For every track, store provider availability, territory, playback URL/token method, license status and attribution requirements. Playback must use an official licensed stream from a provider that permits this app's use. If no lawful playable source is available, show the track's metadata and an outbound link to a legitimate listening service rather than a fake Play button.

Do not scrape, rip, proxy, download or mirror Yandex Music streams, artwork or its database. The Yandex Music terms describe the service and its database/materials as for personal non-commercial use and prohibit copying or other use without approval.

Yandex Music's content documentation says catalog tracks are supplied by rightsholders under license agreements. A Yandex Music-scale commercial catalog therefore requires suitable agreements with labels, distributors and/or platform partners.

## Catalog and playlist requirements

- Search by artist, track, album, release and ISRC.
- Artist pages show the audience metric, measurement period, source and verification state.
- Show a clear badge when an artist meets the 500k threshold.
- Keep playlists source-neutral: one playlist can combine tracks from multiple authorized providers.
- Seed editorial playlists such as `Без мата`, `Лучшее`, `Для чилла`, `Для учёбы`, `Для тренировок`, `Ночная поездка`, `Русский рэп`, `Зарубежный рэп`, `Рок`, `Электроника`, `Саундтреки`, plus user playlists.
- A `Без мата` playlist must only claim verified clean status where reliable explicit metadata, a licensed clean edit, instrumental status or human review supports it. Missing explicit metadata alone is not proof of clean lyrics.

## Architecture milestones

1. **Metadata provider layer:** provider-neutral interfaces for artist discovery, audience metrics, discography, releases and recordings.
2. **Artist universe:** ingest candidate artists, resolve identities, verify the monthly-listener threshold and retain provenance.
3. **Discography crawler:** expand each qualifying artist into complete release and track metadata, with pagination, checkpoints, retries and deduplication.
4. **Playable-source resolver:** match tracks to authorized stream providers using ISRC and normalized metadata.
5. **Catalog operations:** scheduled incremental refresh, failed-job dashboard, territory/rights checks and coverage reporting.
6. **Cross-device service:** backend catalog, user accounts and synced playlists shared by Web, Windows and Android clients.

## Acceptance criteria

The catalog milestone is complete only when:

- the app can report the number of verified artists at or above 500,000 monthly listeners;
- every discovered qualifying artist has a paginated discography scan with completion state;
- the app can report tracks with metadata, tracks with an authorized playable stream, and tracks unavailable for playback separately;
- a refresh finds new releases without creating duplicates;
- no source's music is presented as playable unless its provider permits the use.
