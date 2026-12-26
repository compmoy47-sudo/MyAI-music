import type { MusicTrack } from "../types";

type CloudRow = {
  id: string; title: string; artist: string; album_name: string | null; duration: number; artwork_url: string | null; preview_url: string | null;
  genre: string | null; source: "Audius" | "AppleMusic"; provider_track_id: string;
  provider_url: string | null; explicit: boolean; instrumental: boolean;
};

const endpoint = (import.meta.env.VITE_SUPABASE_URL || "").replace(/\/$/, "");
const publicKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
export const cloudCatalogConfigured = Boolean(endpoint && publicKey);

function headers(extra: Record<string,string> = {}) {
  return { apikey: publicKey, Authorization: `Bearer ${publicKey}`, "Content-Type": "application/json", ...extra };
}

function toPayload(track: MusicTrack) {
  return {
    title: track.title, artist: track.artist, album_name: track.albumName || null, preview_url: track.previewUrl || null, duration: Math.round(track.duration || 0),
    artwork_url: track.artwork || null, genre: track.genre || null, source: track.source,
    provider_track_id: track.source === "AppleMusic" ? (track.appleMusicId || track.id) : track.id,
    provider_url: track.appleMusicUrl || track.permalink || null,
    explicit: Boolean(track.isExplicit), instrumental: Boolean(track.isInstrumental),
  };
}

function fromRow(row: CloudRow): MusicTrack {
  return {
    id: row.provider_track_id, title: row.title, artist: row.artist, albumName: row.album_name || undefined, previewUrl: row.preview_url || undefined, duration: row.duration || 0,
    artwork: row.artwork_url || "", genre: row.genre || "Не указан", mood: "", playCount: 0,
    permalink: row.provider_url || "", tags: [], isExplicit: row.explicit, isInstrumental: row.instrumental,
    source: row.source, ...(row.source === "AppleMusic" ? { appleMusicId: row.provider_track_id, appleMusicUrl: row.provider_url || undefined } : {}),
  };
}

/** Publishes provider references and metadata only; never uploads audio bytes. */
export async function publishDiscoveries(tracks: MusicTrack[]): Promise<number> {
  if (!cloudCatalogConfigured || !tracks.length) return 0;
  const unique = [...new Map(tracks.map(t => [`${t.source}:${t.id}`, t])).values()].slice(0,100);
  const response = await fetch(`${endpoint}/rest/v1/rpc/publish_catalog_discoveries`, {
    method: "POST", headers: headers(), body: JSON.stringify({ items: unique.map(toPayload) }),
  });
  if (!response.ok) throw new Error(`Cloud catalog publish failed (${response.status})`);
  return Number(await response.json()) || 0;
}

export async function searchSharedCatalog(query: string, limit = 40): Promise<MusicTrack[]> {
  if (!cloudCatalogConfigured || !query.trim()) return [];
  const params = new URLSearchParams({
    select: "id,title,artist,album_name,duration,artwork_url,preview_url,genre,source,provider_track_id,provider_url,explicit,instrumental",
    or: `(title.ilike.*${query.replace(/[%,()]/g," ").trim()}*,artist.ilike.*${query.replace(/[%,()]/g," ").trim()}*)`,
    order: "discovery_count.desc", limit: String(Math.min(100,Math.max(1,limit))),
  });
  const response = await fetch(`${endpoint}/rest/v1/catalog_tracks?${params}`, { headers: headers() });
  if (!response.ok) throw new Error(`Cloud catalog read failed (${response.status})`);
  return (await response.json() as CloudRow[]).map(fromRow);
}
