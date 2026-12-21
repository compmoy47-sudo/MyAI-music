import type { AudiusTrack, MusicTrack } from "../types";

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
    artwork: track.artwork?._480x480 || track.artwork?._1000x1000 || track.artwork?._150x150 || "",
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

export function getStreamUrl(trackId: string, apiKey: string): string {
  const params = new URLSearchParams();
  if (apiKey) params.set("api_key", apiKey);
  return `${API_BASE}/tracks/${encodeURIComponent(trackId)}/stream${params.size ? `?${params.toString()}` : ""}`;
}