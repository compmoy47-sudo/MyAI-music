import type { MusicTrack, UserPlaylist } from "../types";

const FAVORITES = "myai-music:favorites:v1";
const PLAYLISTS = "myai-music:playlists:v1";
const API_KEY = "myai-music:audius-key";
const APPLE_TOKEN_KEY = "myai-music:apple-developer-token";
const APPLE_STOREFRONT_KEY = "myai-music:apple-storefront";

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
export const getAppleToken = () => localStorage.getItem(APPLE_TOKEN_KEY) || "";
export const getAppleStorefront = () => localStorage.getItem(APPLE_STOREFRONT_KEY) || "de";
export const saveFavorites = (items: MusicTrack[]) => localStorage.setItem(FAVORITES, JSON.stringify(items));
export const savePlaylists = (items: UserPlaylist[]) => localStorage.setItem(PLAYLISTS, JSON.stringify(items));
export const saveApiKey = (value: string) => value.trim()
  ? localStorage.setItem(API_KEY, value.trim())
  : localStorage.removeItem(API_KEY);
export const saveAppleToken = (value: string) => value.trim()
  ? localStorage.setItem(APPLE_TOKEN_KEY, value.trim())
  : localStorage.removeItem(APPLE_TOKEN_KEY);
export const saveAppleStorefront = (value: string) => localStorage.setItem(APPLE_STOREFRONT_KEY, value.trim().toLowerCase());