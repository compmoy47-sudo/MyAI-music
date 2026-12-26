import {
  Activity, ArrowRight, AudioLines, Check, ChevronDown, Disc3, Heart,
  Home, Library, ListMusic, ListPlus, Menu, Music2, Pause, Play, Plus,
  Repeat2, Search, Settings, Shuffle, SkipBack, SkipForward, Sparkles,
  Volume2, VolumeX, X, CircleAlert, Trash2, ArrowUp, ArrowDown, Clock3,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { getArtistProfile, getArtistTracks, getStreamUrl, getTrendingTracks, searchArtists, searchTracks } from "./lib/audius";
import { getAppleMusicInstance, getAppleMusicPlaybackState, searchAppleTracks, searchItunesTracks, startAppleMusicTrack, toggleAppleMusicPlayback } from "./lib/appleMusic";
import { getApiKey, getAppleStorefront, getAppleToken, getFavorites, getPlaylists, saveApiKey, saveAppleStorefront, saveAppleToken, saveFavorites, savePlaylists } from "./lib/storage";
import { publishDiscoveries, searchSharedCatalog } from "./lib/cloudCatalog";
import type { AudiusArtist, CuratedPlaylist, MusicTrack, UserPlaylist } from "./types";
import { russianArtistGroups, russianArtists } from "./data/russianArtists";
import ExternalSources from "./components/ExternalSources";

type Page = "home" | "search" | "artist" | "library" | "favorites" | "queue" | "settings";

const collections: CuratedPlaylist[] = [
  { id: "clean", title: "Без мата", subtitle: "Инструментал и чистое звучание", query: "instrumental clean no vocals", kind: "clean", gradient: "linear-gradient(135deg,#455e82,#18243a)", icon: "☁", cover: "/covers/clean.svg" },
  { id: "best", title: "Лучшее", subtitle: "Популярное за неделю", query: "popular", kind: "popular", gradient: "linear-gradient(135deg,#7547aa,#201537)", icon: "✦", cover: "/covers/best.svg" },
  { id: "chill", title: "Для чилла", subtitle: "Lo-fi, downtempo и ambient", query: "lofi chill ambient", kind: "mood", gradient: "linear-gradient(135deg,#4f8d91,#182e46)", icon: "☾", cover: "/covers/chill.svg" },
  { id: "workout", title: "Для тренировок", subtitle: "Энергия и высокий темп", query: "workout energetic electronic", kind: "mood", gradient: "linear-gradient(135deg,#b65a39,#361e2b)", icon: "↗", cover: "/covers/workout.svg" },
  { id: "night", title: "Ночная поездка", subtitle: "Synthwave и ночная электроника", query: "synthwave night drive", kind: "mood", gradient: "linear-gradient(135deg,#4e4c9d,#17162f)", icon: "◒", cover: "/covers/night-drive.svg" },
  { id: "study", title: "Для учёбы", subtitle: "Музыка для концентрации", query: "focus study instrumental", kind: "mood", gradient: "linear-gradient(135deg,#967c4e,#302a20)", icon: "⌁", cover: "/covers/study.svg" },
  { id: "rap", title: "Рэп и хип-хоп", subtitle: "Новые имена и знакомый звук", query: "hip hop rap", kind: "genre", gradient: "linear-gradient(135deg,#a84f64,#321c31)", icon: "♫", cover: "/covers/rap.svg" },
  { id: "electro", title: "Электроника", subtitle: "House, techno и EDM", query: "electronic house techno", kind: "genre", gradient: "linear-gradient(135deg,#348eaa,#172e4b)", icon: "⌬", cover: "/covers/electronic.svg" },
  { id: "soundtracks", title: "Саундтреки", subtitle: "Музыка с атмосферой кино", query: "cinematic soundtrack ambient", kind: "genre", gradient: "linear-gradient(135deg,#5b668b,#182039)", icon: "✧", cover: "/covers/soundtracks.svg" },
  { id: "russian-rap", title: "Русский рэп", subtitle: "Новая школа и андеграунд", query: "русский рэп russian rap", kind: "genre", gradient: "linear-gradient(135deg,#9b455b,#27182f)", icon: "♬", cover: "/covers/rap.svg" },
  { id: "russian-rock", title: "Русский рок", subtitle: "От классики до новой сцены", query: "русский рок russian rock", kind: "genre", gradient: "linear-gradient(135deg,#78624d,#241d20)", icon: "⚡", cover: "/covers/soundtracks.svg" },
  { id: "indie", title: "Инди и альтернатива", subtitle: "Независимая сцена и новые голоса", query: "indie alternative indie pop", kind: "genre", gradient: "linear-gradient(135deg,#477c79,#182c32)", icon: "✳", cover: "/covers/chill.svg" },
  { id: "hyperpop", title: "Hyperpop", subtitle: "Глитч, скорость и цифровой поп", query: "hyperpop digicore", kind: "genre", gradient: "linear-gradient(135deg,#8b4ea5,#25173d)", icon: "✦", cover: "/covers/electronic.svg" },
  { id: "rnb", title: "R&B и соул", subtitle: "Мягкий грув и вокал", query: "rnb soul contemporary", kind: "genre", gradient: "linear-gradient(135deg,#986b4e,#30202a)", icon: "☼", cover: "/covers/night-drive.svg" },
];

const time = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
};
const shortNumber = (n: number) => new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 }).format(n);
const featuredArtists = [
  "nyan.mp3",
  "Серёга Пират",
  "Mzlff",
  "Слава КПСС",
  "Lida",
  "PHARAOH",
  "Oxxxymiron",
  "Скриптонит",
  "Miyagi & Andy Panda",
  "MACAN",
  "OG Buda",
  "Big Baby Tape",
  "Mayot",
  "Boulevard Depo",
  "Хаски",
  "ATL",
  "Noize MC",
  "Markul",
  "Thomas Mraz",
  "Feduk",
  "Элджей",
  "Кизару",
  "ЛСП",
  "Дора",
  "Монеточка",
  "Земфира",
  "IC3PEAK",
  "Мукка",
  "pyrokinesis",
  "Три дня дождя",
  "ssshhhiiittt!",
  "Дайте танк (!)",
  "Кино",
  "Король и Шут",
  "Моргенштерн",
  "Friendly Thug 52 NGG",
  "The Weeknd",
  "Billie Eilish",
  "Travis Scott",
  "Kendrick Lamar",
  "Lana Del Rey",
  "Daft Punk",
  "Arctic Monkeys",
  "Linkin Park",
  "Imagine Dragons",
  "Joji",
  "Tyler, The Creator",
  "Eminem"
];
const normalizeArtistName = (value: string) => value.toLocaleLowerCase("ru").replace(/ё/g, "е").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function Cover({ track, small = false }: { track: MusicTrack; small?: boolean }) {
  return <div className={small ? "cover cover-small" : "cover"}>
    {track.artwork ? <img src={track.artwork} alt="" loading="lazy"/> : <AudioLines size={small ? 20 : 28}/>}
  </div>;
}

function TrackRow({ track, index, active, playing, liked, onPlay, onLike, onAdd, onQueue }: {
  track: MusicTrack; index: number; active: boolean; playing: boolean; liked: boolean;
  onPlay: (track: MusicTrack) => void; onLike: (track: MusicTrack) => void; onAdd: (track: MusicTrack) => void; onQueue: (track: MusicTrack) => void;
}) {
  return <div className={`track-row ${active ? "track-active" : ""}`}>
    <button className="track-index" onClick={() => onPlay(track)} aria-label="Воспроизвести">
      {active && playing ? <AudioLines size={16}/> : <><span>{index + 1}</span><Play className="hover-play" size={15} fill="currentColor"/></>}
    </button>
    <button className="track-info" onClick={() => onPlay(track)}>
      <Cover track={track} small/>
      <span className="track-text"><b>{track.title}</b><small>{track.artist}</small>{track.albumName && <small className="track-album">{track.albumName}</small>}<small className="track-provider">{track.source === "AppleMusic" ? "APPLE MUSIC" : "AUDIUS"}</small></span>
    </button>
    <span className="track-genre">{track.genre}</span>
    <span className="track-count">{track.playCount ? shortNumber(track.playCount) : "—"}</span>
    <span className="track-time">{time(track.duration)}</span>
    <div className="track-buttons">
      <button className={liked ? "tiny-icon liked" : "tiny-icon"} onClick={() => onLike(track)} aria-label="Избранное"><Heart size={16} fill={liked ? "currentColor" : "none"}/></button>
      <button className="tiny-icon" onClick={() => onQueue(track)} aria-label="Добавить в очередь" title="В очередь"><ListPlus size={16}/></button><button className="tiny-icon" onClick={() => onAdd(track)} aria-label="Добавить в плейлист" title="В плейлист"><Plus size={16}/></button>{track.source === "AppleMusic" && track.appleMusicUrl && <a className="tiny-icon external-track-link" href={track.appleMusicUrl} target="_blank" rel="noreferrer" aria-label="Открыть в Apple Music" title="Открыть в Apple Music">↗</a>}
    </div>
  </div>;
}

export default function App() {
  const audio = useRef<HTMLAudioElement>(null);
  const [page, setPage] = useState<Page>("home");
  const [apiKey, setKey] = useState(() => getApiKey() || import.meta.env.VITE_AUDIUS_API_KEY || "");
  const [keyDraft, setKeyDraft] = useState(() => getApiKey() || import.meta.env.VITE_AUDIUS_API_KEY || "");
  const [appleToken, setAppleToken] = useState(getAppleToken);
  const [appleTokenDraft, setAppleTokenDraft] = useState(getAppleToken);
  const [appleStorefront, setAppleStorefront] = useState(getAppleStorefront);
  const [appleStorefrontDraft, setAppleStorefrontDraft] = useState(getAppleStorefront);
  const [appleMusicActive, setAppleMusicActive] = useState(false);
  const [trending, setTrending] = useState<MusicTrack[]>([]);
  const [results, setResults] = useState<MusicTrack[]>([]);
  const [artistResults, setArtistResults] = useState<AudiusArtist[]>([]);
  const [followedArtists, setFollowedArtists] = useState<AudiusArtist[]>(() => { try { const value = JSON.parse(localStorage.getItem("myai-followed-artists") || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } });
  const [selectedArtist, setSelectedArtist] = useState<AudiusArtist | null>(null);
  const [artistTracks, setArtistTracks] = useState<MusicTrack[]>([]);
  const [artistOffset, setArtistOffset] = useState(0);
  const [artistHasMore, setArtistHasMore] = useState(false);
  const [artistLoading, setArtistLoading] = useState(false);
  const [favorites, setFavorites] = useState<MusicTrack[]>(getFavorites);
  const [queue, setQueue] = useState<MusicTrack[]>(() => { try { const value = JSON.parse(localStorage.getItem("myai-queue") || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } });
  const [history, setHistory] = useState<MusicTrack[]>(() => { try { const value = JSON.parse(localStorage.getItem("myai-history") || "[]"); return Array.isArray(value) ? value : []; } catch { return []; } });
  const [sleepTimerMinutes, setSleepTimerMinutes] = useState(0);
  const [sleepTimerEnd, setSleepTimerEnd] = useState(0);
  const [playlists, setPlaylists] = useState<UserPlaylist[]>(getPlaylists);
  const [search, setSearch] = useState("");
  const [heading, setHeading] = useState("Результаты поиска");
  const [current, setCurrent] = useState<MusicTrack | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [activeCollection, setActiveCollection] = useState<CuratedPlaylist | null>(null);
  const [selectedPlaylist, setSelectedPlaylist] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [artistDirectoryQuery, setArtistDirectoryQuery] = useState("");
  const [artistGroupFilter, setArtistGroupFilter] = useState("Все");
  const [artistVisibleCount, setArtistVisibleCount] = useState(60);

  const visibleArtists = useMemo(() => {
    const source = artistGroupFilter === "Все" ? [...featuredArtists, ...russianArtists] : (russianArtistGroups[artistGroupFilter] || []);
    const unique = [...new Map(source.map((name) => [normalizeArtistName(name), name])).values()];
    const query = normalizeArtistName(artistDirectoryQuery);
    return query ? unique.filter((name) => normalizeArtistName(name).includes(query)) : unique;
  }, [artistDirectoryQuery, artistGroupFilter]);
  const displayedArtists = visibleArtists.slice(0, artistVisibleCount);

  const selectedUserPlaylist = playlists.find((p) => p.id === selectedPlaylist) || null;
  const likedIds = useMemo(() => new Set(favorites.map((t) => t.id)), [favorites]);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2400);
  }, []);

  useEffect(() => { saveFavorites(favorites); }, [favorites]);
  useEffect(() => { try { localStorage.setItem("myai-followed-artists", JSON.stringify(followedArtists)); } catch { /* Storage may be unavailable. */ } }, [followedArtists]);
  useEffect(() => { try { localStorage.setItem("myai-queue", JSON.stringify(queue)); } catch { /* Storage may be unavailable. */ } }, [queue]);
  useEffect(() => { try { localStorage.setItem("myai-history", JSON.stringify(history.slice(0,100))); } catch { /* Storage may be unavailable. */ } }, [history]);
  useEffect(() => {
    if (!sleepTimerEnd) return;
    const timer = window.setInterval(() => {
      if (Date.now() < sleepTimerEnd) return;
      if (appleMusicActive && appleToken) void getAppleMusicInstance(appleToken, appleStorefront).then((music) => music.pause()).catch(() => undefined);
      else audio.current?.pause();
      setPlaying(false); setSleepTimerEnd(0); setSleepTimerMinutes(0); notify("Таймер сна остановил воспроизведение");
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepTimerEnd, appleMusicActive, appleToken, appleStorefront, notify]);
  useEffect(() => { savePlaylists(playlists); }, [playlists]);

  const loadTrending = useCallback(async () => {
    setBusy(true); setError("");
    try {
      const items = await getTrendingTracks(apiKey);
      setTrending(items);
      if (page === "home") setResults(items);
    } catch (audiusError) {
      // Keep the home page useful without requiring users to obtain an Audius API key.
      try {
        const publicCatalog = await searchItunesTracks("top hits", 50);
        setTrending(publicCatalog);
        if (page === "home") setResults(publicCatalog);
        setError("");
      } catch {
        setError(audiusError instanceof Error ? audiusError.message : "Музыкальные источники временно недоступны.");
      }
    } finally { setBusy(false); }
  }, [apiKey, page]);

  useEffect(() => { void loadTrending(); }, [loadTrending]);

  useEffect(() => {
    if (!current || !audio.current || current.source === "AppleMusic") return;
    const player = audio.current;
    player.src = getStreamUrl(current.id, apiKey);
    player.load();
    void player.play().then(() => setPlaying(true)).catch(() => {
      setPlaying(false); notify("Поток недоступен. Возможно, у трека есть ограничения.");
    });
  }, [current, apiKey, notify]);

  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
    if (appleMusicActive && appleToken) {
      void getAppleMusicInstance(appleToken, appleStorefront)
        .then((music) => { music.player.volume = volume; })
        .catch(() => undefined);
    }
  }, [volume, appleMusicActive, appleToken, appleStorefront]);

  useEffect(() => {
    if (!appleMusicActive || !appleToken) return;
    let active = true;
    const timer = window.setInterval(() => {
      void getAppleMusicPlaybackState(appleToken, appleStorefront).then((state) => {
        if (!active || !state) return;
        setPosition(state.currentTime);
        setDuration(state.duration);
        setPlaying(state.isPlaying);
      });
    }, 500);
    return () => { active = false; window.clearInterval(timer); };
  }, [appleMusicActive, appleToken, appleStorefront]);

  const play = useCallback((track: MusicTrack) => {
    if (current?.id === track.id) {
      if (track.source === "AppleMusic" && appleMusicActive) {
        void toggleAppleMusicPlayback(appleToken, appleStorefront)
          .then(() => setPlaying((old) => !old))
          .catch(() => notify("Apple Music не смог изменить состояние воспроизведения."));
      } else if (audio.current) {
        if (audio.current.paused) void audio.current.play().catch(() => notify("Не удалось продолжить воспроизведение."));
        else audio.current.pause();
      }
      return;
    }

    if (current && current.id !== track.id) setHistory((old) => [current, ...old.filter((item) => item.id !== current.id)].slice(0,100));
    setPosition(0);
    setDuration(track.duration || 0);
    setCurrent(track);

    if (track.source === "AppleMusic") {
      setAppleMusicActive(false);
      if (audio.current) audio.current.pause();
      if (appleToken && track.appleMusicId) {
        void startAppleMusicTrack(track.appleMusicId, appleToken, appleStorefront)
          .then(() => { setAppleMusicActive(true); setPlaying(true); })
          .catch(() => {
            if (track.previewUrl && audio.current) {
              audio.current.src = track.previewUrl;
              audio.current.load();
              void audio.current.play().catch(() => notify("Apple Music preview недоступен."));
            } else {
              setPlaying(false);
              notify("Для полного воспроизведения нужна авторизация и подписка Apple Music. Превью для этого трека нет.");
            }
          });
      } else if (track.previewUrl && audio.current) {
        audio.current.src = track.previewUrl;
        audio.current.load();
        void audio.current.play().catch(() => notify("Apple Music preview недоступен."));
      } else {
        setPlaying(false);
        notify("Добавь Developer Token Apple Music или открой трек в Apple Music.");
      }
      return;
    }

    setAppleMusicActive(false);
    if (current?.source === "AppleMusic" && appleMusicActive) {
      void getAppleMusicInstance(appleToken, appleStorefront).then((music) => music.pause()).catch(() => undefined);
    }
  }, [current, appleMusicActive, appleToken, appleStorefront, notify]);

  const like = (track: MusicTrack) => setFavorites((old) => {
    const exists = old.some((item) => item.id === track.id);
    notify(exists ? "Удалено из избранного" : "Добавлено в избранное");
    return exists ? old.filter((item) => item.id !== track.id) : [track, ...old];
  });

  const add = (track: MusicTrack) => setPlaylists((old) => {
    if (!old.length) {
      notify("Создан плейлист «Моя музыка»");
      return [{ id: crypto.randomUUID(), name: "Моя музыка", tracks: [track], createdAt: Date.now() }];
    }
    const targetId = selectedPlaylist || old[0].id;
    const target = old.find((playlist) => playlist.id === targetId) || old[0];
    if (target.tracks.some((item) => item.id === track.id)) { notify("Этот трек уже есть в плейлисте «" + target.name + "»"); return old; }
    notify("Добавлено в «" + target.name + "»");
    return old.map((playlist) => playlist.id === target.id ? { ...playlist, tracks: [track, ...playlist.tracks] } : playlist);
  });

  const cycleSleepTimer = () => {
    const choices = [0, 15, 30, 45, 60];
    const nextMinutes = choices[(choices.indexOf(sleepTimerMinutes) + 1) % choices.length];
    setSleepTimerMinutes(nextMinutes);
    setSleepTimerEnd(nextMinutes ? Date.now() + nextMinutes * 60000 : 0);
    notify(nextMinutes ? "Таймер сна: " + nextMinutes + " мин." : "Таймер сна отключён");
  };

  const enqueue = (track: MusicTrack) => { if (current?.id === track.id) { notify("Этот трек уже играет"); return; } setQueue((old) => old.some((item) => item.id === track.id) ? old : [...old, track]); notify("Добавлено в очередь"); };
  const removeFromQueue = (id: string) => setQueue((old) => old.filter((item) => item.id !== id));
  const moveQueueItem = (index: number, direction: -1 | 1) => setQueue((old) => { const target = index + direction; if (target < 0 || target >= old.length) return old; const copy = [...old]; [copy[index], copy[target]] = [copy[target], copy[index]]; return copy; });

  const findMusic = useCallback(async (query: string, title?: string, kind?: CuratedPlaylist["kind"]) => {
    if (!query.trim()) return;
    setPage("search"); setMobileOpen(false); setHeading(title || `Поиск: ${query}`);
    setActiveCollection(null); setSelectedPlaylist(null); setSelectedArtist(null);
    setBusy(true); setError(""); setArtistResults([]);
    try {
      const trackPromise = kind === "popular" && trending.length
        ? Promise.resolve(trending)
        : searchTracks(query, apiKey, 40);
      const artistPromise = kind
        ? Promise.resolve([] as AudiusArtist[])
        : searchArtists(query, apiKey, 12);
      const applePromise = appleToken
        ? searchAppleTracks(query, appleToken, appleStorefront, 25).catch(() => [] as MusicTrack[])
        : Promise.resolve([] as MusicTrack[]);
      const publicApplePromise = searchItunesTracks(query, 50).catch(() => [] as MusicTrack[]);
      const [trackOutcome, artistOutcome, appleOutcome, publicAppleOutcome] = await Promise.allSettled([trackPromise, artistPromise, applePromise, publicApplePromise]);
      let items: MusicTrack[] = [];
      if (trackOutcome.status === "fulfilled") items = trackOutcome.value;
      else setError(trackOutcome.reason instanceof Error ? trackOutcome.reason.message : "Не удалось выполнить поиск треков.");
      if (artistOutcome.status === "fulfilled") setArtistResults(artistOutcome.value);
      else if (trackOutcome.status === "rejected") throw artistOutcome.reason;
      const allApple = [
        ...(appleOutcome.status === "fulfilled" ? appleOutcome.value : []),
        ...(publicAppleOutcome.status === "fulfilled" ? publicAppleOutcome.value : []),
      ];
      // Merge the same recording across providers, preferring official Apple artwork and previews.
      const merged = new Map<string, MusicTrack>();
      for (const item of [...items, ...allApple]) {
        const key = `${normalizeArtistName(item.title)}|${normalizeArtistName(item.artist)}|${Math.round((item.duration || 0) / 5)}`;
        const previous = merged.get(key);
        if (!previous || (!previous.artwork && item.artwork) || (item.source === "AppleMusic" && !previous.previewUrl)) {
          merged.set(key, { ...previous, ...item, albumName: item.albumName || previous?.albumName });
        }
      }
      items = [...merged.values()];
      if (kind === "clean") items = items.filter((t) => t.isInstrumental && !t.isExplicit);
      // Share provider metadata so other MyAI Music users can reuse this discovery.
      // A cloud outage must never break ordinary provider search.
      try {
        await publishDiscoveries(items);
        const shared = await searchSharedCatalog(query, 40);
        const seenShared = new Set(items.map((item) => `${item.source}:${item.id}`));
        const additions = shared.filter((item) => !seenShared.has(`${item.source}:${item.id}`));
        items = [...items, ...additions];
      } catch (cloudError) {
        console.warn("MyAI Cloud Catalog is unavailable; continuing with provider results.", cloudError);
      }
      if (title?.startsWith("Исполнитель: ")) {
        const requestedArtist = normalizeArtistName(title.slice("Исполнитель: ".length));
        items = items.filter((item) => normalizeArtistName(item.artist).includes(requestedArtist));
      }
      setResults(items);
      if (kind === "clean" && !items.length) notify("Нет инструментальных треков с подходящими метаданными.");
    } catch (e) {
      setResults([]);
      setArtistResults([]);
      setError(e instanceof Error ? e.message : "Ошибка поиска.");
    } finally { setBusy(false); }
  }, [apiKey, trending, notify, appleToken, appleStorefront]);

  const openArtist = async (artist: AudiusArtist) => {
    setPage("artist"); setMobileOpen(false); setSelectedArtist(artist);
    setArtistTracks([]); setArtistOffset(0); setArtistHasMore(false);
    setArtistLoading(true); setError("");
    try {
      const [profile, firstTracks] = await Promise.all([
        getArtistProfile(artist.id, apiKey),
        getArtistTracks(artist.id, apiKey, 0, 100),
      ]);
      setSelectedArtist(profile);
      setArtistTracks(firstTracks);
      setArtistOffset(firstTracks.length);
      setArtistHasMore(firstTracks.length === 100);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось загрузить страницу исполнителя.");
    } finally { setArtistLoading(false); }
  };

  const toggleFollowArtist = (artist: AudiusArtist) => setFollowedArtists((old) => {
    const exists = old.some((item) => item.id === artist.id);
    notify(exists ? "Исполнитель удалён из твоей медиатеки" : "Исполнитель добавлен в твою медиатеку");
    return exists ? old.filter((item) => item.id !== artist.id) : [artist, ...old];
  });

  const loadMoreArtistTracks = async () => {
    if (!selectedArtist || artistLoading || !artistHasMore) return;
    setArtistLoading(true);
    try {
      const more = await getArtistTracks(selectedArtist.id, apiKey, artistOffset, 100);
      setArtistTracks((old) => [...old, ...more.filter((track) => !old.some((item) => item.id === track.id))]);
      setArtistOffset((old) => old + more.length);
      setArtistHasMore(more.length === 100);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось загрузить следующую страницу.");
    } finally { setArtistLoading(false); }
  };

  const openCollection = (collection: CuratedPlaylist) => {
    setActiveCollection(collection);
    void findMusic(collection.query, collection.title, collection.kind);
    setActiveCollection(collection);
  };

  const createPlaylist = () => {
    const name = window.prompt("Название нового плейлиста");
    if (!name?.trim()) return;
    const item = { id: crypto.randomUUID(), name: name.trim(), tracks: [], createdAt: Date.now() };
    setPlaylists((old) => [item, ...old]); setSelectedPlaylist(item.id); setPage("library"); notify("Плейлист создан");
  };

  const next = useCallback(() => {
    if (queue.length) { const upNext = queue[0]; setQueue((old) => old.slice(1)); play(upNext); return; }
    const list = results.length ? results : trending;
    if (!list.length) return;
    const index = list.findIndex((t) => t.id === current?.id);
    const target = list[shuffle ? Math.floor(Math.random() * list.length) : (index + 1) % list.length];
    play(target);
  }, [queue, results, trending, current, shuffle, play]);

  const previous = () => {
    if (current?.source !== "AppleMusic" && audio.current && position > 3) { audio.current.currentTime = 0; return; }
    const list = results.length ? results : trending;
    if (!list.length) return;
    const index = list.findIndex((t) => t.id === current?.id);
    play(list[index <= 0 ? list.length - 1 : index - 1]);
  };


  // Desktop and browser media keys, plus simple keyboard controls.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
        || Boolean(target?.isContentEditable) || Boolean(target?.closest("button,a,[role='button']"));
      if (editing || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.code === "Space") {
        event.preventDefault();
        if (current) play(current);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        next();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        previous();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [current, play, next, previous]);

  useEffect(() => {
    if (!("mediaSession" in navigator) || !current) return;
    const session = navigator.mediaSession;
    if ("MediaMetadata" in window) {
      session.metadata = new MediaMetadata({
        title: current.title,
        artist: current.artist,
        album: current.albumName || "MyAI Music",
        artwork: current.artwork ? [
          { src: current.artwork, sizes: "512x512", type: "image/jpeg" },
        ] : [],
      });
    }
    const actions: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ["play", () => { if (!playing) play(current); }],
      ["pause", () => { if (playing) play(current); }],
      ["nexttrack", () => next()],
      ["previoustrack", () => previous()],
    ];
    for (const [action, handler] of actions) {
      try { session.setActionHandler(action, handler); } catch { /* Unsupported action on this browser. */ }
    }
    return () => {
      for (const [action] of actions) {
        try { session.setActionHandler(action, null); } catch { /* Ignore unsupported actions. */ }
      }
    };
  }, [current, playing, play, next, previous]);

  const submitSearch = (event: FormEvent) => { event.preventDefault(); void findMusic(search); };
  const saveAppleSettings = () => {
    const storefront = appleStorefrontDraft.trim().toLowerCase();
    if (!/^[a-z]{2}$/.test(storefront)) {
      notify("Storefront должен быть двухбуквенным кодом страны, например de или us.");
      return;
    }
    saveAppleToken(appleTokenDraft);
    saveAppleStorefront(storefront);
    setAppleToken(appleTokenDraft.trim());
    setAppleStorefront(storefront);
    notify(appleTokenDraft.trim() ? "Настройки Apple Music сохранены" : "Токен Apple Music удалён");
  };

  const testAppleSettings = async () => {
    setBusy(true); setError("");
    try {
      const items = await searchAppleTracks("The Weeknd", appleTokenDraft.trim(), appleStorefrontDraft.trim().toLowerCase(), 1);
      saveAppleToken(appleTokenDraft);
      saveAppleStorefront(appleStorefrontDraft.trim().toLowerCase());
      setAppleToken(appleTokenDraft.trim());
      setAppleStorefront(appleStorefrontDraft.trim().toLowerCase());
      notify(`Apple Music подключён · тестовый поиск вернул ${items.length} результата`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось проверить Apple Music.");
    } finally { setBusy(false); }
  };

  const saveKey = () => {
    saveApiKey(keyDraft); setKey(keyDraft.trim()); setError("");
    notify(keyDraft.trim() ? "API-ключ сохранён на этом устройстве" : "API-ключ удалён");
  };
  const testKey = async () => {
    setBusy(true); setError("");
    try {
      const items = await getTrendingTracks(keyDraft.trim());
      saveApiKey(keyDraft); setKey(keyDraft.trim()); setTrending(items); setResults(items); setPage("home");
      notify(`Подключено · получено ${items.length} треков`);
    } catch (e) { setError(e instanceof Error ? e.message : "Проверка не удалась."); }
    finally { setBusy(false); }
  };

  const title = page === "home" ? "Открой для себя музыку" : page === "search" ? heading :
    page === "artist" ? (selectedArtist?.name || "Исполнитель") :
    page === "library" ? (selectedUserPlaylist?.name || "Моя музыка") :
    page === "favorites" ? "Избранное" : page === "queue" ? "Очередь воспроизведения" : "Настройки";

  const go = (target: Page) => {
    setPage(target); setMobileOpen(false); setActiveCollection(null);
    if (target !== "library") setSelectedPlaylist(null);
    if (target === "home") setResults(trending);
  };

  const trackTable = (items: MusicTrack[]) => <div className="track-table">
    <div className="track-head"><span>#</span><span>Название</span><span>Жанр</span><span>Прослушивания</span><span>Время</span><span/></div>
    {items.map((track, i) => <TrackRow key={track.id} track={track} index={i} active={current?.id === track.id} playing={playing} liked={likedIds.has(track.id)} onPlay={play} onLike={like} onAdd={add} onQueue={enqueue}/>)}
    {!items.length && !busy && <div className="empty"><Disc3 size={34}/><b>Здесь пока пусто</b><span>Попробуй поискать музыку или добавь треки в этот раздел.</span></div>}
  </div>;

  return <div className="app">
    <aside className={mobileOpen ? "sidebar open" : "sidebar"}>
      <div className="brand"><span className="brand-logo"><AudioLines size={21}/></span><span>MyAI <b>Music</b></span><button className="side-close" onClick={() => setMobileOpen(false)}><X size={18}/></button></div>
      <div className="side-scroll">
        <small className="nav-caption">МЕНЮ</small>
        <button className={page === "home" ? "nav active" : "nav"} onClick={() => go("home")}><Home size={18}/>Главная</button>
        <button className={page === "search" ? "nav active" : "nav"} onClick={() => go("search")}><Search size={18}/>Поиск</button>
        <button className={page === "library" ? "nav active" : "nav"} onClick={() => go("library")}><Library size={18}/>Моя музыка</button>
        <button className={page === "favorites" ? "nav active" : "nav"} onClick={() => go("favorites")}><Heart size={18}/>Избранное</button>
        <button className={page === "queue" ? "nav active" : "nav"} onClick={() => go("queue")}><ListMusic size={18}/>Очередь <span className="queue-count">{queue.length}</span></button>
        <div className="side-separator"/>
        <div className="side-title"><small className="nav-caption">ТВОИ ПЛЕЙЛИСТЫ</small><button onClick={createPlaylist} aria-label="Создать плейлист"><Plus size={16}/></button></div>
        {playlists.map((p) => <button key={p.id} className={selectedPlaylist === p.id ? "playlist-nav selected" : "playlist-nav"} onClick={() => {setSelectedPlaylist(p.id);setPage("library");setMobileOpen(false);}}><ListMusic size={15}/><span>{p.name}</span></button>)}
        {!playlists.length && <span className="side-hint">Создай первый плейлист</span>}
        <div className="side-separator"/>
        <small className="nav-caption">ПОДБОРКИ</small>
        {collections.slice(0, 5).map((c) => <button key={c.id} className="playlist-nav" onClick={() => openCollection(c)}><span className="nav-emoji">{c.icon}</span><span>{c.title}</span></button>)}
      </div>
      <div className="side-bottom"><button className="nav" onClick={() => go("settings")}><Settings size={18}/>Настройки</button><div className="source-status"><i className={apiKey ? "online" : ""}/> {apiKey ? "Audius подключён" : "Публичный каталог доступен"}</div></div>
    </aside>
    {mobileOpen && <button className="backdrop" onClick={() => setMobileOpen(false)} aria-label="Закрыть меню"/>}

    <main className="main">
      <header className="topbar">
        <button className="mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Меню"><Menu size={21}/></button>
        <div className="back-buttons"><button onClick={() => go("home")} aria-label="Назад">‹</button><button onClick={() => go("home")} aria-label="Домой">›</button></div>
        <form className="searchbox" onSubmit={submitSearch}><Search size={18}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Песни, исполнители, альбомы..."/><kbd>ENTER</kbd></form>
        <button className="profile" onClick={() => go("settings")}><span>M</span>Мой профиль<ChevronDown size={14}/></button>
      </header>

      <div className="content"><div className="content-inner">
        <div className="page-heading"><div><div className="eyebrow"><Sparkles size={13}/> ТВОЯ МУЗЫКАЛЬНАЯ ВСЕЛЕННАЯ</div><h1>{title}</h1></div>
          {page !== "settings" && <button className="button subtle" onClick={() => void loadTrending()}><Activity size={15}/>Обновить</button>}
        </div>

        {error && <div className="alert"><CircleAlert size={18}/><span>{error}</span><button onClick={() => go("settings")}>Настроить</button></div>}

        {page === "home" && <>
          <section className="hero">
            <div className="hero-copy"><span className="hero-label"><i/> ПОДБОРКА ДНЯ</span><h2>Твой день.<br/><em>Твой саундтрек.</em></h2><p>Открывай новые треки, собирай любимое и находи музыку под любое настроение.</p>
              <div className="hero-buttons"><button className="button primary" onClick={() => trending[0] ? play(trending[0]) : go("settings")}><Play size={16} fill="currentColor"/>Слушать сейчас</button><button className="button glass" onClick={() => openCollection(collections[2])}>Для чилла <ArrowRight size={15}/></button></div>
            </div>
            <div className="hero-art"><div className="orbit o1"/><div className="orbit o2"/><div className="vinyl"><div><AudioLines size={35}/></div></div><b>♫</b></div>
            <div className="hero-foot"><span>◉ Найди свой ритм</span><span>01 / DISCOVER</span></div>
          </section>
          {followedArtists.length > 0 && <section className="section followed-artists"><div className="section-title"><div><small>ТВОЯ МЕДИАТЕКА</small><h2>Любимые исполнители</h2></div><span className="muted">{followedArtists.length} подписок</span></div><div className="artist-grid">{followedArtists.map((artist) => <button className="artist-card" key={artist.id} onClick={() => void openArtist(artist)}><span className="artist-avatar">{artist.avatar ? <img src={artist.avatar} alt="" loading="lazy"/> : <AudioLines size={22}/>}</span><b>{artist.name}</b><small>@{artist.handle || "Audius"}</small><em>Открыть профиль</em></button>)}</div></section>}
          <section className="section artist-picks">
            <div className="section-title"><div><small>БОЛЬШАЯ РУССКОЯЗЫЧНАЯ СЦЕНА</small><h2>Открой своего артиста</h2></div><span className="muted">{russianArtists.length}+ новых имён</span></div>
            <div className="artist-directory-tools">
              <label className="artist-directory-search"><Search size={17}/><input value={artistDirectoryQuery} onChange={(event) => {setArtistDirectoryQuery(event.target.value);setArtistVisibleCount(60);}} placeholder="Найти исполнителя в каталоге..." aria-label="Найти исполнителя"/></label>
              <div className="artist-filter-chips" aria-label="Жанры исполнителей">
                {["Все", ...Object.keys(russianArtistGroups)].map((group) => <button key={group} className={artistGroupFilter === group ? "artist-filter-chip active" : "artist-filter-chip"} onClick={() => {setArtistGroupFilter(group);setArtistVisibleCount(60);}}>{group}</button>)}
              </div>
            </div>
            <div className="artist-directory-meta"><span>{visibleArtists.length} исполнителей в подборке</span><span>Нажми на имя — найдём его музыку</span></div>
            <div className="artist-pick-list">{displayedArtists.map((name) => <button key={normalizeArtistName(name)} className="artist-pick" onClick={() => {setSearch(name); void findMusic(name, `Исполнитель: ${name}`);}}><span className="artist-pick-avatar">{name.slice(0,1)}</span><span>{name}</span><Search size={14}/></button>)}</div>
            {visibleArtists.length > artistVisibleCount && <div className="artist-load-more"><button className="button subtle" onClick={() => setArtistVisibleCount((count) => count + 60)}>Показать ещё 60 <span>({visibleArtists.length - artistVisibleCount} осталось)</span></button></div>}
            <p className="artist-pick-note">Это каталог поиска, а не выдуманная фонотека: при выборе исполнителя MyAI Music ищет реальные релизы, обложки и доступные варианты воспроизведения у подключённых источников.</p>
          </section>
          <section className="section"><div className="section-title"><div><small>ПОД ТВОЁ НАСТРОЕНИЕ</small><h2>Подборки для тебя</h2></div><span className="muted">14 подборок</span></div>
            <div className="collection-grid">{collections.map((c) => <button className="collection-card" key={c.id} onClick={() => openCollection(c)}><div className="collection-art" style={{background:c.gradient}}><img src={c.cover} alt="" loading="lazy"/><i><Play size={16} fill="currentColor"/></i></div><strong>{c.title}</strong><span>{c.subtitle}</span></button>)}</div>
          </section>
          <section className="section"><div className="section-title"><div><small>СЕЙЧАС СЛУШАЮТ</small><h2>Популярное на Audius</h2></div><button className="link-button" onClick={() => {setPage("search");setResults(trending);setHeading("Популярное на Audius");}}>Смотреть всё <ArrowRight size={14}/></button></div>
            {busy && !trending.length ? <div className="loading"><span/>Загружаем музыкальный каталог…</div> : trackTable(trending.slice(0, 12))}
          </section>
          <section className="section"><div className="promo"><div><small>ТВОЯ КОЛЛЕКЦИЯ</small><h2>Собери музыку,<br/>которая звучит как ты.</h2><p>Создавай плейлисты и сохраняй любимые открытия.</p><button className="button primary" onClick={createPlaylist}><Plus size={15}/>Создать плейлист</button></div><Disc3 size={120}/></div></section>
          <section className="section ecosystem">
            <div className="section-title"><div><small>ОДНА КОМАНДА · НЕСКОЛЬКО ПРОЕКТОВ</small><h2>Экосистема MyAI</h2></div><a className="link-button" href="https://github.com/compmoy47-sudo" target="_blank" rel="noreferrer">Все проекты <ArrowRight size={14}/></a></div>
            <div className="ecosystem-grid">
              <a className="ecosystem-card ecosystem-current" href="https://github.com/compmoy47-sudo/MyAI-music" target="_blank" rel="noreferrer"><span className="ecosystem-icon"><AudioLines size={22}/></span><b>MyAI Music</b><span>Музыка и персональные подборки</span><em>Текущий проект</em></a>
              <a className="ecosystem-card" href="https://github.com/compmoy47-sudo/MyAI_MegaHack" target="_blank" rel="noreferrer"><span className="ecosystem-icon"><Sparkles size={22}/></span><b>MyAI MegaHack</b><span>Инструменты и настройки Geometry Dash</span><em>Открыть проект ↗</em></a>
              <a className="ecosystem-card" href="https://github.com/compmoy47-sudo/gdsolver" target="_blank" rel="noreferrer"><span className="ecosystem-icon"><Activity size={22}/></span><b>GD Solver</b><span>Поиск прохождений Geometry Dash</span><em>Открыть проект ↗</em></a>
              <div className="ecosystem-card ecosystem-soon"><span className="ecosystem-icon"><Disc3 size={22}/></span><b>GD Coach</b><span>Тренер и анализ игрового прогресса</span><em>Следующий проект MyAI</em></div>
            </div>
          </section>
        </>}

        {page === "search" && <>
          <ExternalSources />
          {activeCollection && <div className="collection-banner"><span>{activeCollection.icon}</span><div><small>ТЕМАТИЧЕСКАЯ ПОДБОРКА</small><h2>{activeCollection.title}</h2><p>{activeCollection.subtitle}</p></div></div>}
          {activeCollection?.kind === "clean" && <div className="info-note">Подборка отбирает инструментальные треки и исключает явные explicit-метки. Метаданные источника не позволяют гарантировать отсутствие ненормативной лексики во всех записях.</div>}
          {artistResults.length > 0 && <div className="artist-search-block"><div className="section-title"><div><small>ИСПОЛНИТЕЛИ</small><h2>Найденные артисты</h2></div><span className="muted">{artistResults.length}</span></div><div className="artist-grid">{artistResults.map((artist) => <button className="artist-card" key={artist.id} onClick={() => void openArtist(artist)}><span className="artist-avatar">{artist.avatar ? <img src={artist.avatar} alt="" loading="lazy"/> : <AudioLines size={22}/>}</span><b>{artist.name}</b><small>@{artist.handle || "Audius"}</small><em>{shortNumber(artist.followerCount)} подписчиков</em></button>)}</div></div>}
            <div className="section-title results-title"><div><small>МУЗЫКАЛЬНЫЙ КАТАЛОГ</small><h2>{heading}</h2></div><span className="muted">{results.length} треков</span></div>
          {busy ? <div className="loading"><span/>Ищем музыку…</div> : trackTable(results)}
        </>}


        {page === "artist" && selectedArtist && <section className="section artist-page">
          <div className="artist-hero" style={selectedArtist.cover ? { backgroundImage: `linear-gradient(90deg,rgba(10,9,20,.96),rgba(10,9,20,.58)),url("${selectedArtist.cover}")` } : undefined}>
            <div className="artist-large-avatar">{selectedArtist.avatar ? <img src={selectedArtist.avatar} alt="" /> : <AudioLines size={38}/>}</div>
            <div className="artist-hero-copy"><small>ИСПОЛНИТЕЛЬ · AUDIUS</small><h2>{selectedArtist.name}{selectedArtist.isVerified && <span className="verified-mark">✓</span>}</h2><p>@{selectedArtist.handle}</p><div className="artist-stats"><span><b>{shortNumber(selectedArtist.followerCount)}</b> подписчиков Audius</span><span><b>{selectedArtist.trackCount || artistTracks.length}</b> треков в профиле</span></div></div>
            <div className="artist-hero-actions"><button className={followedArtists.some((artist) => artist.id === selectedArtist.id) ? "button subtle" : "button glass"} onClick={() => toggleFollowArtist(selectedArtist)}><Heart size={15} fill={followedArtists.some((artist) => artist.id === selectedArtist.id) ? "currentColor" : "none"}/>{followedArtists.some((artist) => artist.id === selectedArtist.id) ? "В медиатеке" : "Подписаться"}</button><button className="button primary artist-play-all" disabled={!artistTracks.length} onClick={() => artistTracks[0] && play(artistTracks[0])}><Play size={16} fill="currentColor"/>Слушать</button></div>
          </div>
          <div className="info-note">Здесь показаны публичные треки, опубликованные этим профилем в Audius. Это не полная дискография на всех музыкальных площадках и не подтверждение порога 500 000 слушателей Яндекс Музыки.</div>
          <div className="section-title"><div><small>ДОСТУПНЫЕ РЕЛИЗЫ</small><h2>Треки исполнителя</h2></div><span className="muted">{artistTracks.length} загружено</span></div>
          {artistLoading && !artistTracks.length ? <div className="loading"><span/>Загружаем дискографию…</div> : trackTable(artistTracks)}
          {artistHasMore && <div className="load-more-wrap"><button className="button subtle" onClick={() => void loadMoreArtistTracks()} disabled={artistLoading}>{artistLoading ? "Загрузка…" : "Загрузить ещё треки"}</button></div>}
        </section>}
        {page === "favorites" && <>
          <div className="library-banner"><div className="heart-block"><Heart size={32} fill="currentColor"/></div><div><small>ТВОИ СОХРАНЕНИЯ</small><h2>Избранное</h2><p>{favorites.length} сохранённых треков</p></div></div>
          {trackTable(favorites)}
        </>}
        {page === "queue" && <>
          <div className="library-banner queue-banner"><div className="heart-block"><ListMusic size={32}/></div><div><small>СЛЕДУЮЩИЕ ТРЕКИ</small><h2>Очередь воспроизведения</h2><p>{queue.length} треков · очередь сохраняется на этом устройстве</p></div><button className="button subtle" disabled={!queue.length} onClick={() => setQueue([])}><Trash2 size={15}/>Очистить</button></div>
          {queue.length > 0 ? <div className="queue-list">{queue.map((track,index) => <div className="queue-item" key={track.source + ":" + track.id}><span className="queue-position">{index+1}</span><button className="queue-track" onClick={() => { removeFromQueue(track.id); play(track); }}><Cover track={track} small/><span><b>{track.title}</b><small>{track.artist}</small></span></button><div className="queue-actions"><button className="tiny-icon" title="Вверх" aria-label="Переместить вверх" disabled={index===0} onClick={() => moveQueueItem(index,-1)}><ArrowUp size={15}/></button><button className="tiny-icon" title="Вниз" aria-label="Переместить вниз" disabled={index===queue.length-1} onClick={() => moveQueueItem(index,1)}><ArrowDown size={15}/></button><button className="tiny-icon" title="Удалить" aria-label="Удалить из очереди" onClick={() => removeFromQueue(track.id)}><X size={15}/></button></div></div>)}</div> : <div className="empty"><ListMusic size={34}/><b>Очередь пока пуста</b><span>Добавляй треки кнопкой очереди в списке музыки.</span></div>}
          <div className="section-title history-title"><div><small>НЕДАВНО СЛУШАЛ</small><h2>История</h2></div><span className="muted">{history.length} треков</span><button className="link-button" onClick={() => setHistory([])} disabled={!history.length}>Очистить историю</button></div>
          {trackTable(history.slice(0,20))}
        </>}

        {page === "library" && <>
          <div className="library-head"><div><small>ТВОЯ КОЛЛЕКЦИЯ</small><h2>Плейлисты</h2></div><button className="button primary" onClick={createPlaylist}><Plus size={15}/>Новый плейлист</button></div>
          <div className="user-playlists">{playlists.map((p,i) => <button key={p.id} className={selectedPlaylist===p.id?"user-playlist chosen":"user-playlist"} onClick={() => setSelectedPlaylist(p.id)}><div className={`user-cover tone-${i%4}`}><ListMusic size={27}/></div><b>{p.name}</b><span>{p.tracks.length} треков</span></button>)}<button className="user-playlist add-new" onClick={createPlaylist}><div className="user-cover"><Plus size={28}/></div><b>Создать плейлист</b><span>Собери свою музыку</span></button></div>
          {selectedUserPlaylist && <div className="playlist-detail"><div className="section-title"><div><small>ТВОЙ ПЛЕЙЛИСТ</small><h2>{selectedUserPlaylist.name}</h2></div><button className="remove-playlist" onClick={() => {if(confirm("Удалить плейлист?")){setPlaylists((old)=>old.filter((p)=>p.id!==selectedPlaylist));setSelectedPlaylist(null);}}}>Удалить</button></div>{trackTable(selectedUserPlaylist.tracks)}</div>}
        </>}

        {page === "settings" && <section className="settings">
          <div className="settings-intro"><div className="settings-symbol"><Settings size={24}/></div><div><small>MYAI MUSIC</small><h2>Настройки источников</h2><p>Подключай музыкальные каталоги.</p></div></div>
          <div className="settings-card"><div className="provider-head"><div className="provider-logo">A</div><div><b>Audius</b><span>Открытый музыкальный каталог</span></div><label className={apiKey?"badge ok":"badge"}>{apiKey?"Ключ сохранён":"Не настроено"}</label></div>
            <p>Audius предоставляет поиск треков, исполнителей и потоковое воспроизведение. Бесплатный API-ключ можно получить на портале разработчиков.</p>
            <label className="input-label" htmlFor="api-key">Публичный API Key</label><input id="api-key" className="api-input" type="password" autoComplete="off" value={keyDraft} onChange={(e)=>setKeyDraft(e.target.value)} placeholder="Вставь Audius API Key"/>
            <div className="settings-buttons"><button className="button primary" onClick={saveKey}><Check size={15}/>Сохранить</button><button className="button subtle" disabled={busy} onClick={() => void testKey()}><Activity size={15}/>Проверить</button><a href="https://api.audius.co/plans" target="_blank" rel="noreferrer">Получить API Key <ArrowRight size={14}/></a></div>
            <div className="security">ⓘ Используй только публичный API Key. Не вставляй Bearer Token или секрет приложения. Ключ хранится локально в этом браузере и не отправляется на наш сервер.</div>
            {error && <div className="settings-error">{error}</div>}
          </div>
          <div className="settings-card provider-later">
            <div className="provider-head"><div className="provider-logo licensed">A</div><div><b>Apple Music</b><span>Большой лицензированный каталог</span></div><label className={appleToken ? "badge ok" : "badge later"}>{appleToken ? "Токен сохранён" : "Не подключён"}</label></div>
            <p>Официальный каталог Apple Music расширяет поиск песен. Для полного воспроизведения понадобится авторизация каждого пользователя и его собственная подписка Apple Music. Без подписки доступны только preview-фрагменты, если они предоставлены правообладателем.</p>
            <label className="input-label" htmlFor="apple-token">Apple Music Developer Token (JWT)</label>
            <input id="apple-token" className="api-input" type="password" autoComplete="off" value={appleTokenDraft} onChange={(e) => setAppleTokenDraft(e.target.value)} placeholder="Вставь Developer Token"/>
            <label className="input-label storefront-label" htmlFor="apple-storefront">Storefront (страна каталога)</label>
            <input id="apple-storefront" className="api-input" maxLength={2} value={appleStorefrontDraft} onChange={(e) => setAppleStorefrontDraft(e.target.value)} placeholder="de"/>
            <div className="settings-buttons"><button className="button primary" onClick={saveAppleSettings}><Check size={15}/>Сохранить</button><button className="button subtle" disabled={busy || !appleTokenDraft.trim()} onClick={() => void testAppleSettings()}><Activity size={15}/>Проверить поиск</button><a href="https://developer.apple.com/documentation/applemusicapi/generating_developer_tokens" target="_blank" rel="noreferrer">Как получить токен <ArrowRight size={14}/></a></div>
            <div className="security">Токен хранится локально на этом устройстве. Никогда не загружай сюда файл закрытого ключа .p8 или его содержимое — нужен только подписанный Developer Token.</div>
          </div>
          <div className="settings-card provider-later"><div className="provider-head"><div className="provider-logo jamendo">J</div><div><b>Jamendo</b><span>Независимая музыка</span></div><label className="badge later">Позже</label></div><p>Добавим после регистрации API Client ID и проверки условий использования. Для коммерческого использования требуется отдельное согласование лицензии.</p></div>
          <div className="settings-card provider-later"><div className="provider-head"><div className="provider-logo licensed">♫</div><div><b>Лицензированные каталоги</b><span>Лейблы и дистрибьюторы</span></div><label className="badge later">Планируется</label></div><p>Подключение крупных каталогов возможно через официальные договоры с правообладателями.</p></div>
          <div className="settings-foot">Версия 0.3.1 · Очередь, история, избранное и плейлисты хранятся на этом устройстве. Каталоги Audius и Apple Music можно искать вместе.</div>
        </section>}
      </div></div>
    </main>

    <nav className="mobile-tabs" aria-label="Основная навигация">
      <button className={page === "home" ? "selected" : ""} onClick={() => go("home")}><Home size={18}/><span>Главная</span></button>
      <button className={page === "search" ? "selected" : ""} onClick={() => go("search")}><Search size={18}/><span>Поиск</span></button>
      <button className={page === "library" ? "selected" : ""} onClick={() => go("library")}><Library size={18}/><span>Медиатека</span></button>
      <button className={page === "favorites" ? "selected" : ""} onClick={() => go("favorites")}><Heart size={18}/><span>Избранное</span></button>
    </nav>
    <footer className="player">
      <div className="now-playing">{current ? <Cover track={current}/> : <div className="player-empty"><Music2 size={21}/></div>}<div><b>{current?.title || "Выбери свой трек"}</b><span>{current?.artist || "Музыка начнётся здесь"}</span></div>{current && <button className={likedIds.has(current.id)?"tiny-icon liked":"tiny-icon"} onClick={()=>like(current)}><Heart size={16} fill={likedIds.has(current.id)?"currentColor":"none"}/></button>}</div>
      <div className="player-center"><div className="player-buttons"><button className={shuffle?"control selected":"control"} onClick={()=>setShuffle(!shuffle)} aria-label="Перемешать"><Shuffle size={16}/></button><button className="control" onClick={previous} aria-label="Предыдущий"><SkipBack size={18} fill="currentColor"/></button><button className="main-play" onClick={()=>current?play(current):trending[0]&&play(trending[0])} aria-label="Играть" title="Пробел — пауза/воспроизведение">{playing?<Pause size={17} fill="currentColor"/>:<Play size={17} fill="currentColor"/>}</button><button className="control" onClick={next} aria-label="Следующий"><SkipForward size={18} fill="currentColor"/></button><button className={repeat?"control selected":"control"} onClick={()=>setRepeat(!repeat)} aria-label="Повтор"><Repeat2 size={16}/></button></div>
        <div className="timeline"><span>{time(position)}</span><input type="range" min="0" max={duration||100} value={Math.min(position,duration||100)} onChange={(e)=>{const v=Number(e.target.value);if(audio.current)audio.current.currentTime=v;setPosition(v);}} aria-label="Позиция"/><span>{time(duration)}</span></div>
      </div>
      <div className="player-volume">{volume===0?<VolumeX size={17}/>:<Volume2 size={17}/>}<input type="range" min="0" max="1" step=".01" value={volume} onChange={(e)=>setVolume(Number(e.target.value))} aria-label="Громкость"/><button className={sleepTimerEnd ? "tiny-icon sleep-active" : "tiny-icon"} onClick={cycleSleepTimer} title={sleepTimerEnd ? "Таймер сна: " + Math.max(1, Math.ceil((sleepTimerEnd-Date.now())/60000)) + " мин. · нажми для смены" : "Таймер сна"} aria-label="Таймер сна"><Clock3 size={17}/>{sleepTimerEnd && <small>{Math.max(1, Math.ceil((sleepTimerEnd-Date.now())/60000))}</small>}</button><button className="tiny-icon queue-open" onClick={() => go("queue")} title={"Очередь: " + queue.length} aria-label="Открыть очередь"><ListMusic size={17}/><small>{queue.length}</small></button></div>
    </footer>
    <audio ref={audio} onTimeUpdate={(e)=>setPosition(e.currentTarget.currentTime)} onLoadedMetadata={(e)=>setDuration(e.currentTarget.duration||0)} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>{if(repeat&&audio.current){audio.current.currentTime=0;void audio.current.play();}else next();}}/>
    {toast && <div className="toast"><Check size={15}/>{toast}</div>}
  </div>;
}