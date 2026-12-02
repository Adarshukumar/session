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
  mediaKind: "demo" | "local" | "audius" | "apple";
  mimeType?: string;
  artworkUrl?: string;
  playbackType?: "full" | "preview";
  sourceLabel?: string;
  externalUrl?: string;
  genre?: string;
  playCount?: number;
  originalDuration?: number;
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

const songSeeds: Array<Omit<Song, "audioUrl" | "videoUrl" | "mediaKind">> = [
  { id: "blinding-lights", title: "Blinding Lights", artist: "The Weeknd", artistId: "the-weeknd", album: "After Hours", collectionId: "after-hours", duration: 200, cover: "after-hours", accent: "#c72d3c", plays: "4.8B" },
  { id: "starboy", title: "Starboy", artist: "The Weeknd · Daft Punk", artistId: "the-weeknd", album: "Starboy", collectionId: "starboy", duration: 230, cover: "starboy", accent: "#b8a67b", plays: "3.9B" },
  { id: "royalty", title: "Royalty", artist: "Egzod, Maestro Chives, Neoni", artistId: "egzod", album: "Royalty", collectionId: "royalty", duration: 223, cover: "royalty", accent: "#7e6ee8", plays: "982M" },
  { id: "never-gonna", title: "Never Gonna Give You Up", artist: "Rick Astley", artistId: "rick-astley", album: "Whenever You Need Somebody", collectionId: "internet-forever", duration: 213, cover: "rick", accent: "#1786aa", plays: "1.6B" },
  { id: "midnight-city", title: "Midnight City", artist: "M83", artistId: "m83", album: "Hurry Up, We're Dreaming", collectionId: "late-night", duration: 243, cover: "midnight", accent: "#4266b3", plays: "1.3B" },
  { id: "nightcall", title: "Nightcall", artist: "Kavinsky", artistId: "kavinsky", album: "OutRun", collectionId: "late-night", duration: 258, cover: "nightcall", accent: "#a56c72", plays: "854M" },
  { id: "solaris", title: "Solaris", artist: "Lumen", artistId: "lumen", album: "Soft Reset", collectionId: "soft-reset", duration: 194, cover: "solaris", accent: "#e39b52", plays: "42M" },
  { id: "slow-bloom", title: "Slow Bloom", artist: "Alia", artistId: "alia", album: "Soft Reset", collectionId: "soft-reset", duration: 217, cover: "verdant", accent: "#75976d", plays: "28M" },
  { id: "velvet-static", title: "Velvet Static", artist: "Nea", artistId: "nea", album: "Velvet Static", collectionId: "velvet-static", duration: 186, cover: "velvet", accent: "#9a526b", plays: "19M" },
  { id: "gravity", title: "Gravity", artist: "Monoclub", artistId: "monoclub", album: "Zero Gravity", collectionId: "zero-gravity", duration: 231, cover: "gravity", accent: "#93908d", plays: "66M" },
  { id: "blue-hour", title: "Blue Hour", artist: "Oren", artistId: "oren", album: "Blue Hour", collectionId: "blue-hour", duration: 205, cover: "blue", accent: "#4d78b9", plays: "81M" },
  { id: "soft-focus", title: "Soft Focus", artist: "Sora", artistId: "sora", album: "Soft Reset", collectionId: "soft-reset", duration: 178, cover: "soft", accent: "#c997a7", plays: "13M" },
  { id: "no-signal", title: "No Signal", artist: "Monoclub", artistId: "monoclub", album: "Zero Gravity", collectionId: "zero-gravity", duration: 212, cover: "static", accent: "#c8c8c8", plays: "38M" },
  { id: "golden-hour", title: "Golden Hour", artist: "Lumen", artistId: "lumen", album: "Solaris", collectionId: "soft-reset", duration: 226, cover: "golden", accent: "#d7b349", plays: "51M" },
  { id: "echoes", title: "Echoes in Blue", artist: "Oren", artistId: "oren", album: "Blue Hour", collectionId: "blue-hour", duration: 248, cover: "echo", accent: "#4a9a9e", plays: "24M" },
  { id: "verity", title: "Verity", artist: "Mochy Selects", artistId: "mochy-selects", album: "Internet Forever", collectionId: "internet-forever", duration: 201, cover: "verity", accent: "#8295a3", plays: "7M" },
];

// Every built-in entry resolves to a short, original local preview. Artist names are
// catalog fixtures only; these are not the corresponding commercial recordings.
export const songs: Song[] = songSeeds.map((song, index) => ({
  ...song,
  duration: 48,
  audioUrl: `/api/media/ambient-${(index % 4) + 1}.mp3`,
  videoUrl: `/api/media/visual-${(index % 4) + 1}-720.webm`,
  mediaKind: "demo",
}));

export function getVideoUrl(song: Song, quality: 360 | 720 = 720) {
  if (song.mediaKind === "local") return song.videoUrl;
  return song.videoUrl?.replace(/-(?:360|720)\.webm$/, `-${quality}.webm`);
}

export const collections: Collection[] = [
  { id: "after-hours", title: "After Hours", subtitle: "The Weeknd", type: "Album", year: "2020", cover: "after-hours", accent: "#a51f31", description: "A nocturnal world of synth-pop, R&B, and neon-lit melancholy. A Mochy web demo collection with locally rendered artwork.", songIds: ["blinding-lights", "starboy", "nightcall", "midnight-city", "blue-hour"] },
  { id: "starboy", title: "Starboy", subtitle: "The Weeknd", type: "Album", year: "2016", cover: "starboy", accent: "#a59266", description: "Sleek electronic production, late-night atmosphere, and a little science fiction.", songIds: ["starboy", "blinding-lights", "gravity", "no-signal"] },
  { id: "royalty", title: "Royalty", subtitle: "Egzod, Maestro Chives, Neoni", type: "Single", year: "2021", cover: "royalty", accent: "#6c5bd4", description: "Cinematic electronic energy. The signature artwork direction from Mochy's player, rebuilt in SVG for the web.", songIds: ["royalty", "velvet-static", "no-signal", "echoes"] },
  { id: "late-night", title: "Late Night Frequencies", subtitle: "Made for Adarsh", type: "Playlist", year: "2026", cover: "midnight", accent: "#3d5baf", description: "Synthwave, midnight pop, and songs that sound better after the city goes quiet.", songIds: ["midnight-city", "nightcall", "starboy", "blue-hour", "echoes", "royalty"] },
  { id: "soft-reset", title: "Soft Reset", subtitle: "Mochy Selects", type: "Playlist", year: "2026", cover: "solaris", accent: "#d69c57", description: "Warm electronics and soft-focus songs for starting again.", songIds: ["solaris", "slow-bloom", "soft-focus", "golden-hour", "blue-hour"] },
  { id: "velvet-static", title: "Velvet Static", subtitle: "Nea", type: "Album", year: "2025", cover: "velvet", accent: "#8d455e", description: "Dark pop with a soft edge and an analog heart.", songIds: ["velvet-static", "royalty", "no-signal"] },
  { id: "zero-gravity", title: "Zero Gravity", subtitle: "Monoclub", type: "Album", year: "2026", cover: "gravity", accent: "#777574", description: "Minimal club music, suspended somewhere between earth and orbit.", songIds: ["gravity", "no-signal", "echoes", "nightcall"] },
  { id: "blue-hour", title: "Blue Hour", subtitle: "Oren", type: "Album", year: "2025", cover: "blue", accent: "#456fb0", description: "Ambient pop for the space between daylight and dark.", songIds: ["blue-hour", "echoes", "soft-focus", "slow-bloom"] },
  { id: "internet-forever", title: "Internet Forever", subtitle: "Your library", type: "Playlist", year: "2026", cover: "rick", accent: "#147ea2", description: "Songs the internet made immortal. No skips, no context required.", songIds: ["never-gonna", "verity", "royalty", "midnight-city"] },
];

export const artists: Artist[] = [
  { id: "the-weeknd", name: "The Weeknd", cover: "after-hours", image: "/images/weeknd.webp", listeners: "108.4M monthly listeners", genre: "R&B · Pop", bio: "The Weeknd's cinematic take on R&B and pop has defined a decade of after-dark music. This artist page is a web interface demo populated with local sample data." },
  { id: "egzod", name: "Egzod", cover: "royalty", listeners: "8.2M monthly listeners", genre: "Electronic", bio: "Cinematic electronic production with global influences and enormous drops." },
  { id: "rick-astley", name: "Rick Astley", cover: "rick", image: "/images/rick.webp", listeners: "22.7M monthly listeners", genre: "Pop · Dance", bio: "The voice behind some of pop's most enduring and internet-defining songs." },
  { id: "m83", name: "M83", cover: "midnight", listeners: "12.1M monthly listeners", genre: "Electronic · Dream pop", bio: "Sweeping synth landscapes, widescreen emotion, and dream-pop nostalgia." },
  { id: "kavinsky", name: "Kavinsky", cover: "nightcall", listeners: "9.4M monthly listeners", genre: "Synthwave", bio: "Outrun electro and the sound of a night drive that never quite ends." },
  { id: "lumen", name: "Lumen", cover: "solaris", listeners: "2.8M monthly listeners", genre: "Alternative · Electronic", bio: "Warm synths and human-scale songs from a fictional demo artist." },
  { id: "alia", name: "Alia", cover: "verdant", listeners: "1.9M monthly listeners", genre: "Indie · Ambient", bio: "Organic electronics and quiet songs that unfold slowly." },
  { id: "nea", name: "Nea", cover: "velvet", listeners: "3.6M monthly listeners", genre: "Dark pop", bio: "Analog textures, close vocals, and beautiful static." },
  { id: "monoclub", name: "Monoclub", cover: "gravity", listeners: "4.1M monthly listeners", genre: "Minimal · Club", bio: "Monochrome dance music with a precise physical pulse." },
  { id: "oren", name: "Oren", cover: "blue", listeners: "2.2M monthly listeners", genre: "Ambient pop", bio: "Blue-hour electronics and soft, echoing vocals." },
  { id: "sora", name: "Sora", cover: "soft", listeners: "1.4M monthly listeners", genre: "Dream pop", bio: "Small songs with soft edges and long reverbs." },
  { id: "mochy-selects", name: "Mochy Selects", cover: "verity", listeners: "Curated for you", genre: "Eclectic", bio: "A demo curator profile for the Mochy Music web port." },
];

export const moods = [
  { name: "Chill", detail: "Exhale a little", cover: "verdant" as CoverVariant, color: "#627a60" },
  { name: "Late night", detail: "After hours only", cover: "midnight" as CoverVariant, color: "#354b8d" },
  { name: "Energy", detail: "Turn it all the way up", cover: "royalty" as CoverVariant, color: "#6850ad" },
  { name: "Focus", detail: "Stay in the flow", cover: "gravity" as CoverVariant, color: "#64615f" },
  { name: "Feel good", detail: "A little sunlight", cover: "golden" as CoverVariant, color: "#ac8137" },
  { name: "Dreamy", detail: "Somewhere else", cover: "soft" as CoverVariant, color: "#a9798e" },
];

export const lyrics = [
  { time: 0, text: "The city sleeps but we don't" },
  { time: 5, text: "Silver static on the radio" },
  { time: 10, text: "Every street is glowing" },
  { time: 15, text: "And we've got nowhere else to go" },
  { time: 20, text: "We could be royalty" },
  { time: 25, text: "Running through the velvet dark" },
  { time: 30, text: "We could be everything" },
  { time: 35, text: "A little light, a little spark" },
  { time: 40, text: "Hold on to this feeling" },
  { time: 44, text: "Until the morning comes" },
  { time: 47, text: "The city sleeps but we don't" },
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
