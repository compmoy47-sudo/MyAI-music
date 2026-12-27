export interface AudiusTrack {
  id: string;
  title?: string;
  duration?: number;
  genre?: string;
  mood?: string;
  artwork?: { _150x150?: string; _480x480?: string; _1000x1000?: string };
  user?: { id?: string; name?: string; handle?: string };
  playCount?: number;
  permalink?: string;
  tags?: string[] | string;
  description?: string;
  parentalWarningType?: string;
}

export interface AudiusArtist {
  id: string;
  name: string;
  handle: string;
  bio: string;
  avatar: string;
  cover: string;
  followerCount: number;
  trackCount: number;
  isVerified: boolean;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  albumName?: string;
  duration: number;
  artwork: string;
  genre: string;
  mood: string;
  playCount: number;
  permalink: string;
  tags: string[];
  isExplicit: boolean;
  isInstrumental: boolean;
  source: "Audius" | "Jamendo" | "Openverse" | "Internet Archive" | "Wikimedia Commons" | "ccMixter" | "YouTube" | "SoundCloud";
  previewUrl?: string;
  streamUrl?: string;
  embedUrl?: string;
  sourceUrl?: string;
  license?: string;
}

export interface UserPlaylist {
  id: string;
  name: string;
  tracks: MusicTrack[];
  createdAt: number;
}

export interface CuratedPlaylist {
  id: string;
  title: string;
  subtitle: string;
  query: string;
  kind: "clean" | "popular" | "mood" | "genre";
  gradient: string;
  icon: string;
  cover: string;
}