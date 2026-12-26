import type { MusicTrack } from "../types";

const ITUNES_SEARCH_API = "https://itunes.apple.com/search";

interface ITunesSearchResult {
  resultCount?: number;
  results?: Array<{
    trackId?: number;
    trackName?: string;
    artistName?: string;
    collectionName?: string;
    trackTimeMillis?: number;
    artworkUrl100?: string;
    primaryGenreName?: string;
    trackExplicitness?: string;
    previewUrl?: string;
    trackViewUrl?: string;
  }>;
}

function artworkUrl(url?: string): string {
  return url ? url.replace(/100x100bb\.(jpg|png)$/i, "600x600bb.$1") : "";
}

/**
 * Searches Apple's public iTunes catalog. Results provide metadata and, when
 * supplied by the rightsholder, a short preview only — never a full-track URL.
 */
export async function searchITunesTracks(
  query: string,
  storefront = "de",
  limit = 25,
): Promise<MusicTrack[]> {
  const country = /^[a-z]{2}$/i.test(storefront) ? storefront.toLowerCase() : "de";
  const params = new URLSearchParams({
    term: query.trim(),
    entity: "song",
    country,
    limit: String(Math.min(Math.max(Math.trunc(limit), 1), 50)),
  });
  const response = await fetch(`${ITUNES_SEARCH_API}?${params.toString()}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    throw new Error(`Apple iTunes Search вернул ошибку ${response.status}.`);
  }

  const payload = (await response.json()) as ITunesSearchResult;
  return (payload.results || [])
    .filter((item) => item.trackId && item.trackName && item.artistName)
    .map((item) => ({
      id: `itunes:${item.trackId}`,
      title: item.trackName || "Без названия",
      artist: item.artistName || "Неизвестный исполнитель",
      duration: Math.max(0, Number(item.trackTimeMillis || 0) / 1000),
      artwork: artworkUrl(item.artworkUrl100),
      genre: item.primaryGenreName || "Разное",
      mood: "",
      playCount: 0,
      permalink: item.trackViewUrl || "",
      itunesUrl: item.trackViewUrl || "",
      tags: item.collectionName ? [item.collectionName] : [],
      isExplicit: item.trackExplicitness === "explicit",
      isInstrumental: false,
      source: "iTunes",
      previewUrl: item.previewUrl || "",
    } satisfies MusicTrack));
}

function trackKey(track: MusicTrack): string {
  const clean = (value: string) => value.normalize("NFKC").toLowerCase()
    .replace(/[^\\p{L}\\p{N}]+/gu, " ").trim();
  return `${clean(track.title)}|${clean(track.artist)}`;
}

/**
 * Searches multiple country storefronts so regional catalog gaps do not hide
 * mainstream recordings. Metadata is merged; each result keeps its original
 * Apple store link and any rightsholder-provided preview.
 */
export async function searchITunesTracksAcrossStorefronts(
  query: string,
  storefronts: string[] = ["de", "ru", "us"],
  limit = 50,
): Promise<MusicTrack[]> {
  const countries = [...new Set(storefronts
    .map((value) => value.toLowerCase())
    .filter((value) => /^[a-z]{2}$/.test(value)))];
  const selected = countries.length ? countries : ["ru", "us"];
  const outcomes = await Promise.allSettled(
    selected.map((country) => searchITunesTracks(query, country, limit)),
  );
  const merged = new Map<string, MusicTrack>();
  for (const outcome of outcomes) {
    if (outcome.status !== "fulfilled") continue;
    for (const track of outcome.value) {
      const key = trackKey(track);
      const previous = merged.get(key);
      // Prefer a result with an actual preview; otherwise preserve the first
      // regional store listing so its outbound URL remains usable.
      if (!previous || (!previous.previewUrl && track.previewUrl)) merged.set(key, track);
    }
  }
  return [...merged.values()];
}
