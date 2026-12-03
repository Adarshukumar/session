export type CoverVariant =
  | "after-hours"
  | "starboy"
  | "royalty"
  | "midnight"
  | "nightcall"
  | "solaris"
  | "verdant"
  | "velvet"
  | "gravity"
  | "blue"
  | "soft"
  | "static"
  | "golden"
  | "echo"
  | "rick"
  | "verity";

export type VideoChoice = {
  id: string;
  title: string;
  artist: string;
  duration: number;
  artworkUrl?: string;
  externalUrl: string;
  official: boolean;
};

export type Song = {
  id: string;
  title: string;
  artist: string;
  artistId: string;
  album: string;
  collectionId: string;
  duration: number;
  cover: CoverVariant;
  accent: string;
  plays?: string;
  audioUrl: string;
  videoUrl?: string;
  mediaKind: "demo" | "local" | "youtube" | "audius" | "deezer" | "apple";
  mimeType?: string;
  artworkUrl?: string;
  playbackType?: "full" | "preview" | "unavailable";
  sourceLabel?: string;
  externalUrl?: string;
  genre?: string;
  playCount?: number;
  originalDuration?: number;
  releaseDate?: string;
  trackNumber?: number;
  /** Other provider-identified uploads matched to this exact recording, never a generic search pool. */
  videoChoices?: VideoChoice[];
};

export type CollectionDetail = {
  id: string;
  title: string;
  artist: string;
  artistId: string;
  year: string;
  artworkUrl?: string;
  cover: CoverVariant;
  accent: string;
  description: string;
  songs: Song[];
  sourceLabel: string;
};

export type LyricsResult = {
  provider: "LRCLib" | "BetterLyrics" | "LyricsPlus";
  trackName?: string;
  artistName?: string;
  syncedLyrics?: string;
  plainLyrics?: string;
};

export type CatalogSection = {
  id: string;
  title: string;
  subtitle: string;
  songs: Song[];
};

export type CatalogResponse = {
  sections: CatalogSection[];
  warnings: string[];
  generatedAt: string;
};

export type MusicSearchResponse = {
  query: string;
  songs: Song[];
  warnings: string[];
};

export type Collection = {
  id: string;
  title: string;
  subtitle: string;
  type: "Album" | "Playlist" | "Single";
  year: string;
  cover: CoverVariant;
  accent: string;
  description: string;
  songIds: string[];
};

export type Artist = {
  id: string;
  name: string;
  cover: CoverVariant;
  image?: string;
  listeners: string;
  genre: string;
  bio: string;
};

const offlineSeeds = [
  { id: "mochy-ambient-1", title: "Solaris", cover: "solaris" as const, accent: "#e39b52" },
  { id: "mochy-ambient-2", title: "Nightcall", cover: "nightcall" as const, accent: "#4266b3" },
  { id: "mochy-ambient-3", title: "Velvet Static", cover: "velvet" as const, accent: "#9a526b" },
  { id: "mochy-ambient-4", title: "Golden Hour", cover: "golden" as const, accent: "#d7b349" },
];

// Bundled tracks are original instrumental soundscapes, never substitutes for commercial recordings.
export const songs: Song[] = offlineSeeds.map((song, index) => ({
  ...song, artist: "Adu Sound Lab", artistId: "mochy-sound-lab", album: "Original offline soundscapes", collectionId: "mochy-offline",
  duration: 48, audioUrl: `/api/media/ambient-${index + 1}.mp3`, videoUrl: `/api/media/visual-${index + 1}-720.webm`,
  mediaKind: "demo", playbackType: "full", sourceLabel: "Adu · Original offline soundscape",
}));

export function getVideoUrl(song: Song, quality: 360 | 720 = 720) {
  if (song.mediaKind === "local") return song.videoUrl;
  if (song.mediaKind === "youtube") return song.videoUrl;
  return song.videoUrl?.replace(/-(?:360|720)\.webm$/, `-${quality}.webm`);
}

export const collections: Collection[] = [
  { id: "mochy-offline", title: "Original offline soundscapes", subtitle: "Adu Sound Lab", type: "Album", year: "2026", cover: "solaris", accent: "#d69c57", description: "Four original instrumental tracks bundled for offline playback and provider-outage fallback.", songIds: songs.map((song) => song.id) },
];

export const artists: Artist[] = [
  { id: "mochy-sound-lab", name: "Adu Sound Lab", cover: "solaris", listeners: "Original bundled audio", genre: "Instrumental · Electronic", bio: "Original instrumental soundscapes bundled with Adu for offline listening." },
];

export const moods = [
  { name: "Chill", detail: "Exhale a little", cover: "verdant" as CoverVariant, color: "#627a60" },
  { name: "Late night", detail: "After hours only", cover: "midnight" as CoverVariant, color: "#354b8d" },
  { name: "Energy", detail: "Turn it all the way up", cover: "royalty" as CoverVariant, color: "#6850ad" },
  { name: "Focus", detail: "Stay in the flow", cover: "gravity" as CoverVariant, color: "#64615f" },
  { name: "Feel good", detail: "A little sunlight", cover: "golden" as CoverVariant, color: "#ac8137" },
  { name: "Dreamy", detail: "Somewhere else", cover: "soft" as CoverVariant, color: "#a9798e" },
];

export function getSong(id: string) {
  return songs.find((song) => song.id === id) ?? songs[0];
}

export function getCollection(id: string) {
  return collections.find((collection) => collection.id === id) ?? collections[0];
}

export function getArtist(id: string) {
  return artists.find((artist) => artist.id === id) ?? artists[0];
}

export function formatTime(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}
