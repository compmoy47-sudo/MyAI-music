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
