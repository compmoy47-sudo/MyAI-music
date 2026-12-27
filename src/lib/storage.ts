import type { MusicTrack, UserPlaylist } from "../types";

const FAVORITES = "myai-music:favorites:v1";
const PLAYLISTS = "myai-music:playlists:v1";
const API_KEY = "myai-music:audius-key";

// WebView storage can be unavailable in restricted/private contexts. Never let
// a storage exception prevent React from mounting the entire application.
function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function readString(key: string, fallback = ""): string {
  try {
    return window.localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Keep the app usable even when persistence is blocked or storage is full.
  }
}

function remove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore unavailable storage.
  }
}

const isSupportedTrack = (track: MusicTrack) => ["Audius", "Jamendo", "Openverse", "Internet Archive", "Wikimedia Commons", "ccMixter", "YouTube", "SoundCloud"].includes(String(track?.source));
export const getFavorites = () => read<MusicTrack[]>(FAVORITES, []).filter(isSupportedTrack);
export const getPlaylists = () => read<UserPlaylist[]>(PLAYLISTS, []).map((playlist) => ({ ...playlist, tracks: (playlist.tracks || []).filter(isSupportedTrack) }));
export const getApiKey = () => readString(API_KEY);
export const saveFavorites = (items: MusicTrack[]) => write(FAVORITES, JSON.stringify(items));
export const savePlaylists = (items: UserPlaylist[]) => write(PLAYLISTS, JSON.stringify(items));
export const saveApiKey = (value: string) => value.trim()
  ? write(API_KEY, value.trim())
  : remove(API_KEY);
export const clearLegacyAppleSettings = () => {
  remove("myai-music:apple-developer-token");
  remove("myai-music:apple-storefront");
};
