import type { MusicTrack } from "../types";
import { searchTracks as searchAudiusTracks } from "./audius";

export type CatalogProvider = "Audius" | "Jamendo" | "Openverse" | "Internet Archive" | "Wikimedia Commons" | "ccMixter" | "YouTube" | "SoundCloud";
export interface CatalogSearchResult {
  tracks: MusicTrack[];
  providers: { name: CatalogProvider; status: "ok" | "empty" | "unconfigured" | "error"; count: number }[];
  assignments?: { name: CatalogProvider; artists: string[] }[];
}

const env = import.meta.env as ImportMetaEnv & {
  VITE_JAMENDO_CLIENT_ID?: string;
  VITE_YOUTUBE_API_KEY?: string;
  VITE_SOUNDCLOUD_ACCESS_TOKEN?: string;
};
const timeout = () => AbortSignal.timeout(14000);
const safeUrl = (value: unknown) => typeof value === "string" && /^https:\/\//i.test(value) ? value : "";
const makeTrack = (data: {
  id: string; title: string; artist: string; source: CatalogProvider; streamUrl?: string;
  embedUrl?: string; sourceUrl?: string; artwork?: string; duration?: number; license?: string;
}): MusicTrack => ({
  id: `${data.source.toLowerCase().replace(/[^a-z]/g, "")}:${data.id}`,
  title: data.title || "Без названия",
  artist: data.artist || "Неизвестный исполнитель",
  duration: Math.max(0, Number(data.duration || 0)),
  artwork: safeUrl(data.artwork),
  genre: data.source,
  mood: "",
  playCount: 0,
  permalink: safeUrl(data.sourceUrl),
  tags: data.license ? [`Лицензия: ${data.license}`] : [],
  isExplicit: false,
  isInstrumental: false,
  source: data.source,
  streamUrl: safeUrl(data.streamUrl),
  embedUrl: safeUrl(data.embedUrl),
  sourceUrl: safeUrl(data.sourceUrl),
  license: data.license || "",
});

async function searchOpenverse(query: string): Promise<MusicTrack[]> {
  const params = new URLSearchParams({ q: query, page_size: "18", mature: "false" });
  const response = await fetch(`https://api.openverse.org/v1/audio/?${params}`, { signal: timeout() });
  if (!response.ok) throw new Error(`Openverse ${response.status}`);
  const json = await response.json() as { results?: Array<{ id?: string; title?: string; creator?: string; url?: string; foreign_landing_url?: string; thumbnail?: string; duration?: number; license?: string; license_version?: string }> };
  return (json.results || []).flatMap((item) => {
    const url = safeUrl(item.url);
    const license = [item.license, item.license_version].filter(Boolean).join(" ");
    if (!url || !item.id || !license) return [];
    return [makeTrack({ id: item.id, title: item.title || "Без названия", artist: item.creator || "Неизвестный автор", source: "Openverse", streamUrl: url, sourceUrl: item.foreign_landing_url, artwork: item.thumbnail, duration: item.duration, license })];
  });
}

interface ArchiveItem { identifier: string; title?: string; creator?: string; licenseurl?: string; }
interface ArchiveMetadata { metadata?: { title?: string; creator?: string | string[]; licenseurl?: string }; files?: Array<{ name: string; format?: string; source?: string; size?: string; length?: string }>; }
async function searchInternetArchive(query: string): Promise<MusicTrack[]> {
  const q = `mediatype:audio AND "${query.replace(/["\\]/g, " ").trim()}"`;
  const params = new URLSearchParams({ q, fl: "identifier,title,creator,licenseurl", rows: "12", page: "1", output: "json" });
  params.delete("fl");
  params.append("fl[]", "identifier"); params.append("fl[]", "title"); params.append("fl[]", "creator"); params.append("fl[]", "licenseurl");
  const response = await fetch(`https://archive.org/advancedsearch.php?${params}`, { signal: timeout() });
  if (!response.ok) throw new Error(`Internet Archive ${response.status}`);
  const json = await response.json() as { response?: { docs?: ArchiveItem[] } };
  const items = (json.response?.docs || []).slice(0, 10);
  const details = await Promise.allSettled(items.map(async (item) => {
    const metaResponse = await fetch(`https://archive.org/metadata/${encodeURIComponent(item.identifier)}`, { signal: timeout() });
    if (!metaResponse.ok) return null;
    const meta = await metaResponse.json() as ArchiveMetadata;
    const license = meta.metadata?.licenseurl || item.licenseurl || "";
    if (!/creativecommons\.org\/licenses|publicdomain|creativecommons\.org\/publicdomain/i.test(license)) return null;
    const audio = (meta.files || []).filter(file => /^(mp3|ogg|flac|m4a|wav)$/i.test((file.name.split(".").pop() || "")) && file.source !== "metadata");
    const file = audio.find(x => x.name.toLowerCase().endsWith(".mp3")) || audio[0];
    if (!file) return null;
    const creator = meta.metadata?.creator || item.creator || "Internet Archive";
    return makeTrack({ id: `${item.identifier}/${file.name}`, title: meta.metadata?.title || item.title || file.name, artist: Array.isArray(creator) ? creator[0] : creator, source: "Internet Archive", streamUrl: `https://archive.org/download/${encodeURIComponent(item.identifier)}/${file.name.split("/").map(encodeURIComponent).join("/")}`, sourceUrl: `https://archive.org/details/${encodeURIComponent(item.identifier)}`, duration: Number(file.length || 0), license });
  }));
  return details.flatMap(result => result.status === "fulfilled" && result.value ? [result.value] : []);
}

async function searchWikimedia(query: string): Promise<MusicTrack[]> {
  const params = new URLSearchParams({
    action: "query", generator: "search", gsrsearch: `${query} filetype:audio`, gsrnamespace: "6", gsrlimit: "20",
    prop: "imageinfo", iiprop: "url|extmetadata|size|mime", format: "json", origin: "*",
  });
  const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { signal: timeout() });
  if (!response.ok) throw new Error(`Wikimedia Commons ${response.status}`);
  const json = await response.json() as { query?: { pages?: Record<string, { pageid: number; title: string; imageinfo?: Array<{ url?: string; mime?: string; size?: number; extmetadata?: Record<string, { value?: string }> }> }> } };
  return Object.values(json.query?.pages || {}).flatMap(page => {
    const info = page.imageinfo?.[0];
    if (!info || !info.mime?.startsWith("audio/")) return [];
    const ext = info.extmetadata || {};
    const license = ext.LicenseShortName?.value?.replace(/<[^>]*>/g, "") || "";
    if (!/CC0|CC BY|CC BY-SA|Public domain/i.test(license)) return [];
    const url = safeUrl(info.url);
    if (!url) return [];
    const title = page.title.replace(/^File:/, "");
    const artist = (ext.Artist?.value || ext.Credit?.value || "Wikimedia Commons").replace(/<[^>]*>/g, "").trim();
    return [makeTrack({ id: String(page.pageid), title, artist, source: "Wikimedia Commons", streamUrl: url, sourceUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`, license })];
  });
}

async function searchCcMixter(query: string): Promise<MusicTrack[]> {
  const params = new URLSearchParams({ tags: query, type: "any", f: "rss" });
  const response = await fetch(`https://ccmixter.org/api/query?${params}`, { signal: timeout() });
  if (!response.ok) throw new Error(`ccMixter ${response.status}`);
  const xml = new DOMParser().parseFromString(await response.text(), "text/xml");
  if (xml.querySelector("parsererror")) throw new Error("ccMixter returned invalid RSS");
  return Array.from(xml.querySelectorAll("item")).flatMap((item, index) => {
    const title = item.querySelector("title")?.textContent?.trim() || "";
    const link = safeUrl(item.querySelector("link")?.textContent?.trim());
    const enclosure = item.querySelector("enclosure")?.getAttribute("url") || item.querySelector("content\\:encoded")?.textContent?.match(/https?:[^"' ]+\\.(?:mp3|ogg)/i)?.[0] || "";
    const audio = safeUrl(enclosure);
    if (!title || !audio) return [];
    return [makeTrack({ id: link || `${query}-${index}`, title, artist: "ccMixter community", source: "ccMixter", streamUrl: audio, sourceUrl: link, license: "Creative Commons (проверь условия трека)" })];
  });
}

interface JamendoTrack { id: string; name: string; artist_name: string; duration: number; image?: string; audio?: string; shareurl?: string; license_ccurl?: string; }
async function searchJamendo(query: string): Promise<MusicTrack[]> {
  const clientId = env.VITE_JAMENDO_CLIENT_ID;
  if (!clientId) throw new Error("Jamendo app client_id is not configured");
  const params = new URLSearchParams({ client_id: clientId, format: "json", limit: "20", search: query, audioformat: "mp32", include: "licenses" });
  const response = await fetch(`https://api.jamendo.com/v3.0/tracks/?${params}`, { signal: timeout() });
  if (!response.ok) throw new Error(`Jamendo ${response.status}`);
  const json = await response.json() as { results?: JamendoTrack[] };
  return (json.results || []).flatMap(item => {
    const audio = safeUrl(item.audio);
    if (!audio) return [];
    return [makeTrack({ id: item.id, title: item.name, artist: item.artist_name, source: "Jamendo", streamUrl: audio, sourceUrl: item.shareurl, artwork: item.image, duration: item.duration, license: item.license_ccurl || "Creative Commons" })];
  });
}

interface YouTubeItem { id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string; thumbnails?: { medium?: { url?: string } } }; }
async function searchYouTube(query: string): Promise<MusicTrack[]> {
  const key = env.VITE_YOUTUBE_API_KEY;
  if (!key) throw new Error("YouTube Data API key is not configured");
  const params = new URLSearchParams({ part: "snippet", type: "video", videoEmbeddable: "true", maxResults: "15", q: query, key });
  const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, { signal: timeout() });
  if (!response.ok) throw new Error(`YouTube API ${response.status}`);
  const json = await response.json() as { items?: YouTubeItem[] };
  return (json.items || []).flatMap(item => {
    const id = item.id?.videoId;
    if (!id) return [];
    return [makeTrack({ id, title: item.snippet?.title || "YouTube video", artist: item.snippet?.channelTitle || "YouTube", source: "YouTube", embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`, sourceUrl: `https://www.youtube.com/watch?v=${id}`, artwork: item.snippet?.thumbnails?.medium?.url })];
  });
}

interface SoundCloudTrack { id: number; title: string; duration: number; permalink_url: string; artwork_url?: string; user?: { username?: string }; }
async function searchSoundCloud(query: string): Promise<MusicTrack[]> {
  const token = env.VITE_SOUNDCLOUD_ACCESS_TOKEN;
  if (!token) throw new Error("SoundCloud API access token is not configured");
  const params = new URLSearchParams({ q: query, limit: "15", access: "playable" });
  const response = await fetch(`https://api.soundcloud.com/tracks?${params}`, { headers: { Authorization: `OAuth ${token}` }, signal: timeout() });
  if (!response.ok) throw new Error(`SoundCloud API ${response.status}`);
  const json = await response.json() as SoundCloudTrack[];
  return (Array.isArray(json) ? json : []).flatMap(item => item.permalink_url ? [makeTrack({
    id: String(item.id), title: item.title, artist: item.user?.username || "SoundCloud artist", source: "SoundCloud",
    embedUrl: `https://w.soundcloud.com/player/?url=${encodeURIComponent(item.permalink_url)}&auto_play=true&show_artwork=true&visual=true`,
    sourceUrl: item.permalink_url, artwork: item.artwork_url, duration: item.duration / 1000,
  })] : []);
}

const providerSearchers: [CatalogProvider, (query: string) => Promise<MusicTrack[]>][] = [
  ["Audius", (q) => searchAudiusTracks(q, "")],
  ["Jamendo", searchJamendo],
  ["Openverse", searchOpenverse],
  ["Internet Archive", searchInternetArchive],
  ["Wikimedia Commons", searchWikimedia],
  ["ccMixter", searchCcMixter],
  ["YouTube", searchYouTube],
  ["SoundCloud", searchSoundCloud],
];

function uniqueTracks(tracks: MusicTrack[]): MusicTrack[] {
  const unique = new Map<string, MusicTrack>();
  for (const track of tracks) {
    const key = `${track.title.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")}|${track.artist.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")}`;
    if (!unique.has(key)) unique.set(key, track);
  }
  return [...unique.values()];
}

export async function searchRecommendedArtistsByProvider(artists: string[], audiusKey: string): Promise<CatalogSearchResult> {
  const assignments = providerSearchers.map(([name], index) => ({ name, artists: artists.slice(index * 2, index * 2 + 2) }));
  const settled = await Promise.all(providerSearchers.map(async ([name, searcher], index) => {
    const assigned = assignments[index].artists;
    if (!assigned.length) return [] as MusicTrack[];
    const queries = await Promise.allSettled(assigned.map(artist => name === "Audius" ? searchAudiusTracks(artist, audiusKey, 15) : searcher(artist)));
    const tracks = queries.flatMap(result => result.status === "fulfilled" ? result.value : []);
    if (!tracks.length) {
      const failure = queries.find((result): result is PromiseRejectedResult => result.status === "rejected");
      if (failure) throw failure.reason;
    }
    return tracks;
  }));
  const providers = settled.map((result, index) => status(providerSearchers[index][0], result));
  return { tracks: uniqueTracks(settled.flatMap(result => result.status === "fulfilled" ? result.value : [])), providers, assignments };
}

function status(name: CatalogProvider, result: PromiseSettledResult<MusicTrack[]>): CatalogSearchResult["providers"][number] {
  if (result.status === "rejected") {
    const message = String(result.reason || "");
    const unconfigured = /not configured/i.test(message);
    return { name, status: unconfigured ? "unconfigured" : "error", count: 0 };
  }
  return { name, status: result.value.length ? "ok" : "empty", count: result.value.length };
}

export async function searchMusicEverywhere(query: string, audiusKey: string): Promise<CatalogSearchResult> {
  const providers: [CatalogProvider, Promise<MusicTrack[]>][] = [
    ["Audius", searchAudiusTracks(query, audiusKey, 30)],
    ["Jamendo", searchJamendo(query)],
    ["Openverse", searchOpenverse(query)],
    ["Internet Archive", searchInternetArchive(query)],
    ["Wikimedia Commons", searchWikimedia(query)],
    ["ccMixter", searchCcMixter(query)],
    ["YouTube", searchYouTube(query)],
    ["SoundCloud", searchSoundCloud(query)],
  ];
  const settled = await Promise.allSettled(providers.map(([, promise]) => promise));
  const tracks = settled.flatMap(result => result.status === "fulfilled" ? result.value : []);
  return { tracks: uniqueTracks(tracks), providers: providers.map(([name], index) => status(name, settled[index])) };
}
