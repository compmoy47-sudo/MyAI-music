import type { MusicTrack } from "../types";

const APPLE_API = "https://api.music.apple.com/v1";

interface AppleSong {
  id: string;
  attributes?: {
    name?: string;
    artistName?: string;
    albumName?: string;
    durationInMillis?: number;
    genreNames?: string[];
    url?: string;
    contentRating?: string;
    previews?: Array<{ url: string }>;
    artwork?: { url?: string };
  };
}

interface AppleSearchResponse {
  results?: { songs?: { data?: AppleSong[] } };
}

interface AppleMusicInstance {
  authorize(): Promise<string>;
  setQueue(descriptor: { song: string }): Promise<unknown>;
  play(): Promise<void>;
  pause(): void;
  player: {
    isPlaying: boolean;
    currentPlaybackTime: number;
    currentPlaybackDuration: number;
    volume: number;
  };
}

interface MusicKitGlobal {
  configure(options: {
    developerToken: string;
    app: { name: string; build: string };
    storefrontId?: string;
  }): Promise<AppleMusicInstance>;
  getInstance(): AppleMusicInstance;
}

declare global {
  interface Window {
    MusicKit?: MusicKitGlobal;
  }
}

let scriptPromise: Promise<void> | null = null;
let configuredToken = "";
let configuredStorefront = "";

function artworkUrl(template?: string): string {
  if (!template) return "";
  return template.replace("{w}", "1000").replace("{h}", "1000").replace("{f}", "jpg");
}

export async function searchAppleTracks(
  query: string,
  developerToken: string,
  storefront = "de",
  limit = 25,
): Promise<MusicTrack[]> {
  if (!developerToken.trim()) return [];
  const params = new URLSearchParams({
    term: query,
    types: "songs",
    limit: String(Math.min(Math.max(limit, 1), 25)),
  });
  const response = await fetch(
    `${APPLE_API}/catalog/${encodeURIComponent(storefront)}/search?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${developerToken.trim()}` },
      signal: AbortSignal.timeout(15000),
    },
  );

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Apple Music не принял Developer Token. Проверь токен и срок его действия в настройках.");
    }
    if (response.status === 429) throw new Error("Apple Music временно ограничил поиск. Попробуй позже.");
    throw new Error(`Apple Music API вернул ошибку ${response.status}.`);
  }

  const payload = (await response.json()) as AppleSearchResponse;
  return (payload.results?.songs?.data || []).map((song) => {
    const attributes = song.attributes || {};
    return {
      id: `apple:${song.id}`,
      title: attributes.name || "Без названия",
      artist: attributes.artistName || "Неизвестный исполнитель",
      albumName: attributes.albumName || "",
      duration: Math.max(0, Number(attributes.durationInMillis || 0) / 1000),
      artwork: artworkUrl(attributes.artwork?.url),
      genre: attributes.genreNames?.[0] || "Разное",
      mood: "",
      playCount: 0,
      permalink: attributes.url || "",
      tags: attributes.genreNames || [],
      isExplicit: attributes.contentRating === "explicit",
      isInstrumental: false,
      source: "AppleMusic",
      appleMusicId: song.id,
      appleMusicUrl: attributes.url || "",
      previewUrl: attributes.previews?.[0]?.url || "",
    } satisfies MusicTrack;
  });
}

async function loadMusicKitScript(): Promise<void> {
  if (window.MusicKit) return;
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-myai-musickit="true"]');
      const script = existing || document.createElement("script");
      script.src = "https://js-cdn.music.apple.com/musickit/v3/musickit.js";
      script.async = true;
      script.dataset.myaiMusickit = "true";
      script.onload = () => resolve();
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error("Не удалось загрузить MusicKit от Apple."));
      };
      if (!existing) document.head.appendChild(script);
    });
  }
  await scriptPromise;
}

export async function getAppleMusicInstance(
  developerToken: string,
  storefront = "de",
): Promise<AppleMusicInstance> {
  if (!developerToken.trim()) throw new Error("Сначала добавь Apple Music Developer Token в настройках.");
  await loadMusicKitScript();
  if (!window.MusicKit) throw new Error("MusicKit не загрузился.");
  if (configuredToken !== developerToken || configuredStorefront !== storefront) {
    await window.MusicKit.configure({
      developerToken,
      app: { name: "MyAI Music", build: "0.2.0" },
      storefrontId: storefront,
    });
    configuredToken = developerToken;
    configuredStorefront = storefront;
  }
  return window.MusicKit.getInstance();
}

export async function startAppleMusicTrack(
  trackId: string,
  developerToken: string,
  storefront = "de",
): Promise<void> {
  const music = await getAppleMusicInstance(developerToken, storefront);
  await music.authorize();
  await music.setQueue({ song: trackId });
  await music.play();
}

export async function toggleAppleMusicPlayback(
  developerToken: string,
  storefront = "de",
): Promise<void> {
  const music = await getAppleMusicInstance(developerToken, storefront);
  if (music.player.isPlaying) music.pause();
  else await music.play();
}

export async function getAppleMusicPlaybackState(
  developerToken: string,
  storefront = "de",
): Promise<{ currentTime: number; duration: number; isPlaying: boolean } | null> {
  try {
    const music = await getAppleMusicInstance(developerToken, storefront);
    return {
      currentTime: Number(music.player.currentPlaybackTime || 0),
      duration: Number(music.player.currentPlaybackDuration || 0),
      isPlaying: Boolean(music.player.isPlaying),
    };
  } catch {
    return null;
  }
}


interface ITunesSong {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  trackTimeMillis?: number;
  artworkUrl100?: string;
  previewUrl?: string;
  trackViewUrl?: string;
  primaryGenreName?: string;
  trackExplicitness?: string;
}
interface ITunesSearchResponse { results?: ITunesSong[]; }

/** Public Apple catalog search without a developer token; playback uses official previews. */
export async function searchItunesTracks(query: string, limit = 50): Promise<MusicTrack[]> {
  if (!query.trim()) return [];
  const params = new URLSearchParams({
    term: query, entity: "song", media: "music", country: "ru",
    limit: String(Math.min(Math.max(limit, 1), 200)),
  });
  const response = await fetch("https://itunes.apple.com/search?" + params.toString(), {
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Apple public catalog returned " + response.status);
  const payload = await response.json() as ITunesSearchResponse;
  return (payload.results || []).filter((song) => song.trackId && song.trackName && song.artistName).map((song) => ({
    id: "apple:" + song.trackId,
    title: song.trackName || "Без названия",
    artist: song.artistName || "Неизвестный исполнитель",
    albumName: song.collectionName || "",
    duration: Math.max(0, Number(song.trackTimeMillis || 0) / 1000),
    artwork: (song.artworkUrl100 || "").replace(/\\d+x\\d+bb\\./, "1000x1000bb."),
    genre: song.primaryGenreName || "Разное",
    mood: "",
    playCount: 0,
    permalink: song.trackViewUrl || "",
    tags: song.primaryGenreName ? [song.primaryGenreName] : [],
    isExplicit: song.trackExplicitness === "explicit",
    isInstrumental: false,
    source: "AppleMusic",
    appleMusicId: String(song.trackId),
    appleMusicUrl: song.trackViewUrl || "",
    previewUrl: song.previewUrl || "",
  }));
}
