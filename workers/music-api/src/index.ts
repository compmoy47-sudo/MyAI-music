interface Env {
  YOUTUBE_API_KEY: string;
  SOUNDCLOUD_CLIENT_ID: string;
  SOUNDCLOUD_CLIENT_SECRET: string;
  JAMENDO_CLIENT_ID: string;
}
interface NormalizedTrack {
  id: string;
  title: string;
  artist: string;
  sourceUrl?: string;
  artwork?: string;
  duration?: number;
  streamUrl?: string;
  embedUrl?: string;
  license?: string;
}
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};
const json = (body: unknown, status = 200, cache = "public, max-age=300") =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache } });

interface YouTubeSearchItem {
  id?: { videoId?: string };
  snippet?: { title?: string; channelTitle?: string; thumbnails?: { medium?: { url?: string } } };
}

async function youtube(query: string, env: Env): Promise<NormalizedTrack[]> {
  if (!env.YOUTUBE_API_KEY) throw new Error("YouTube API credentials are not configured");
  const params = new URLSearchParams({ part: "snippet", type: "video", videoEmbeddable: "true", maxResults: "15", q: query, key: env.YOUTUBE_API_KEY });
  const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
  if (!response.ok) throw new Error(`YouTube API returned ${response.status}`);
  const data = await response.json() as { items?: YouTubeSearchItem[] };
  return (data.items || []).flatMap(item => {
    const id = item.id?.videoId;
    if (!id) return [];
    return [{
      id, title: item.snippet?.title || "YouTube video", artist: item.snippet?.channelTitle || "YouTube",
      sourceUrl: `https://www.youtube.com/watch?v=${id}`, artwork: item.snippet?.thumbnails?.medium?.url,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
    }];
  });
}

async function soundcloud(query: string, env: Env): Promise<NormalizedTrack[]> {
  if (!env.SOUNDCLOUD_CLIENT_ID || !env.SOUNDCLOUD_CLIENT_SECRET) throw new Error("SoundCloud API credentials are not configured");
  const body = new URLSearchParams({ grant_type: "client_credentials", client_id: env.SOUNDCLOUD_CLIENT_ID, client_secret: env.SOUNDCLOUD_CLIENT_SECRET });
  const tokenResponse = await fetch("https://secure.soundcloud.com/oauth/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body });
  if (!tokenResponse.ok) throw new Error(`SoundCloud OAuth returned ${tokenResponse.status}`);
  const token = await tokenResponse.json() as { access_token: string };
  const params = new URLSearchParams({ q: query, limit: "15", access: "playable" });
  const response = await fetch(`https://api.soundcloud.com/tracks?${params}`, { headers: { Authorization: `OAuth ${token.access_token}` } });
  if (!response.ok) throw new Error(`SoundCloud API returned ${response.status}`);
  const tracks = await response.json() as Array<{ id: number; title: string; duration: number; permalink_url: string; artwork_url?: string; user?: { username?: string } }>;
  return (Array.isArray(tracks) ? tracks : []).flatMap(track => track.permalink_url ? [{
    id: String(track.id), title: track.title, artist: track.user?.username || "SoundCloud artist",
    sourceUrl: track.permalink_url, artwork: track.artwork_url, duration: track.duration / 1000,
    embedUrl: `https://w.soundcloud.com/player/?url=${encodeURIComponent(track.permalink_url)}&auto_play=true&show_artwork=true&visual=true`,
  }] : []);
}

async function jamendo(query: string, env: Env): Promise<NormalizedTrack[]> {
  if (!env.JAMENDO_CLIENT_ID) throw new Error("Jamendo API credentials are not configured");
  const params = new URLSearchParams({ client_id: env.JAMENDO_CLIENT_ID, format: "json", limit: "20", search: query, audioformat: "mp32", include: "licenses" });
  const response = await fetch(`https://api.jamendo.com/v3.0/tracks/?${params}`);
  if (!response.ok) throw new Error(`Jamendo API returned ${response.status}`);
  const data = await response.json() as { results?: Array<{ id: string; name: string; artist_name: string; duration: number; image?: string; audio?: string; shareurl?: string; license_ccurl?: string }> };
  return (data.results || []).flatMap(track => track.audio ? [{
    id: track.id, title: track.name, artist: track.artist_name, sourceUrl: track.shareurl,
    artwork: track.image, duration: track.duration, streamUrl: track.audio,
    license: track.license_ccurl || "Creative Commons",
  }] : []);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(request.url);
    if (url.pathname === "/health") return json({ ok: true, service: "MyAI Music API" }, 200, "no-store");
    if (url.pathname !== "/search" || request.method !== "GET") return json({ error: "Not found" }, 404);
    const provider = url.searchParams.get("provider") || "";
    const query = (url.searchParams.get("q") || "").trim().replace(/\\s+/g, " ").slice(0, 120);
    if (!query) return json({ items: [] });
    if (query.length < 2) return json({ error: "Search query is too short" }, 400, "no-store");
    if (!["youtube", "soundcloud", "jamendo"].includes(provider)) return json({ error: "Unsupported provider" }, 400, "no-store");

    // Cache successful catalog responses at the edge to reduce provider quota usage
    // and avoid requesting a fresh SoundCloud OAuth token for repeated searches.
    const cacheUrl = new URL(request.url);
    cacheUrl.search = "";
    cacheUrl.searchParams.set("provider", provider);
    cacheUrl.searchParams.set("q", query.toLocaleLowerCase("en-US"));
    const cacheKey = new Request(cacheUrl.toString(), { method: "GET" });
    const cache = (caches as CacheStorage & { default: Cache }).default;
    const cached = await cache.match(cacheKey);
    if (cached) return new Response(cached.body, { status: cached.status, headers: cached.headers });

    try {
      const items = provider === "youtube" ? await youtube(query, env)
        : provider === "soundcloud" ? await soundcloud(query, env)
        : await jamendo(query, env);
      const response = json({ items }, 200, "public, max-age=600, s-maxage=600");
      await cache.put(cacheKey, response.clone());
      return response;
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : "Provider request failed" }, 502, "no-store");
    }
  },
};
