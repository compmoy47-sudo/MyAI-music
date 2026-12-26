import type { AudiusArtist, AudiusTrack, MusicTrack } from "../types";

const API_BASE = "https://api.audius.co/v1";

interface AudiusResponse<T> {
  data?: T;
  message?: string;
}

async function request<T>(path: string, apiKey: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: apiKey ? { "x-api-key": apiKey } : {},
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Audius не принял API-ключ. Проверь его в Настройках → Музыкальные источники.");
    }
    if (response.status === 429) {
      throw new Error("Audius временно ограничил частоту запросов. Попробуй немного позже.");
    }
    throw new Error(`Audius API вернул ошибку ${response.status}.`);
  }

  const payload = (await response.json()) as AudiusResponse<T>;
  if (payload.data === undefined) throw new Error(payload.message || "Audius вернул неожиданный ответ.");
  return payload.data;
}

function normalizeTrack(track: AudiusTrack): MusicTrack {
  const tags = Array.isArray(track.tags)
    ? track.tags
    : typeof track.tags === "string" ? track.tags.split(",").map((tag) => tag.trim()) : [];
  const text = [track.title, track.description, track.genre, track.mood, ...tags].join(" ").toLowerCase();
  return {
    id: track.id,
    title: track.title?.trim() || "Без названия",
    artist: track.user?.name || track.user?.handle || "Неизвестный исполнитель",
    duration: Number(track.duration || 0),
    artwork: track.artwork?._1000x1000 || track.artwork?._480x480 || track.artwork?._150x150 || "",
    genre: track.genre || "Разное",
    mood: track.mood || "",
    playCount: Number(track.playCount || 0),
    permalink: track.permalink || "",
    tags,
    isExplicit: /explicit|parental.?advisory|adult content/i.test(`${track.parentalWarningType || ""} ${tags.join(" ")}`),
    isInstrumental: /instrumental|no vocals|без вокала|без слов|инструментал/i.test(text),
    source: "Audius",
  };
}

export async function searchTracks(query: string, apiKey: string, limit = 40): Promise<MusicTrack[]> {
  const params = new URLSearchParams({ query, limit: String(limit), sort_method: "popular" });
  const result = await request<AudiusTrack[]>(`/tracks/search?${params.toString()}`, apiKey);
  return result.map(normalizeTrack);
}

export async function getTrendingTracks(apiKey: string): Promise<MusicTrack[]> {
  const params = new URLSearchParams({ limit: "30", time: "week" });
  const result = await request<AudiusTrack[]>(`/tracks/trending?${params.toString()}`, apiKey);
  return result.map(normalizeTrack);
}


interface AudiusUser {
  id: string;
  name?: string;
  handle?: string;
  bio?: string;
  profile_picture?: { _150x150?: string; _480x480?: string } | string | null;
  cover_photo?: { _640x?: string; _2000x?: string } | string | null;
  follower_count?: number;
  track_count?: number;
  is_verified?: boolean;
}

function imageUrl(value: AudiusUser["profile_picture"]): string {
  if (typeof value === "string") return value;
  return value?._480x480 || value?._150x150 || "";
}

function coverUrl(value: AudiusUser["cover_photo"]): string {
  if (typeof value === "string") return value;
  return value?._2000x || value?._640x || "";
}

function normalizeArtist(user: AudiusUser): AudiusArtist {
  return {
    id: user.id,
    name: user.name || user.handle || "Unknown artist",
    handle: user.handle || "",
    bio: user.bio || "",
    avatar: imageUrl(user.profile_picture),
    cover: coverUrl(user.cover_photo),
    followerCount: Number(user.follower_count || 0),
    trackCount: Number(user.track_count || 0),
    isVerified: Boolean(user.is_verified),
  };
}

export async function searchArtists(query: string, apiKey: string, limit = 12): Promise<AudiusArtist[]> {
  const params = new URLSearchParams({ query, limit: String(limit) });
  const result = await request<AudiusUser[]>(`/users/search?${params.toString()}`, apiKey);
  return result.map(normalizeArtist);
}

export async function getArtistProfile(id: string, apiKey: string): Promise<AudiusArtist> {
  const result = await request<AudiusUser>(`/users/${encodeURIComponent(id)}`, apiKey);
  return normalizeArtist(result);
}

export async function getArtistTracks(
  id: string,
  apiKey: string,
  offset = 0,
  limit = 100,
): Promise<MusicTrack[]> {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
    filter_tracks: "public",
    sort_method: "release_date",
    sort_direction: "desc",
  });
  const result = await request<AudiusTrack[]>(
    `/users/${encodeURIComponent(id)}/tracks?${params.toString()}`,
    apiKey,
  );
  return result.map(normalizeTrack);
}

export function getStreamUrl(trackId: string, apiKey: string): string {
  const params = new URLSearchParams();
  if (apiKey) params.set("api_key", apiKey);
  return `${API_BASE}/tracks/${encodeURIComponent(trackId)}/stream${params.size ? `?${params.toString()}` : ""}`;
}