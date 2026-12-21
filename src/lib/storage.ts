import type { MusicTrack, UserPlaylist } from "../types";

const FAVORITES = "myai-music:favorites:v1";
const PLAYLISTS = "myai-music:playlists:v1";
const API_KEY = "myai-music:audius-key";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const getFavorites = () => read<MusicTrack[]>(FAVORITES, []);
export const getPlaylists = () => read<UserPlaylist[]>(PLAYLISTS, []);
export const getApiKey = () => localStorage.getItem(API_KEY) || "";
export const saveFavorites = (items: MusicTrack[]) => localStorage.setItem(FAVORITES, JSON.stringify(items));
export const savePlaylists = (items: UserPlaylist[]) => localStorage.setItem(PLAYLISTS, JSON.stringify(items));
export const saveApiKey = (value: string) => value.trim()
  ? localStorage.setItem(API_KEY, value.trim())
  : localStorage.removeItem(API_KEY);