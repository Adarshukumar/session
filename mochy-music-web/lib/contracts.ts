import { z } from "zod";

export const playerStyleSchema = z.enum(["flagship", "turntable", "poster", "timeline", "lyrics", "ipod", "bedside", "bedside-tiles", "video"]);
export const repeatSchema = z.enum(["off", "all", "one"]);

export const preferencesSchema = z.object({
  playerStyle: playerStyleSchema,
  motion: z.boolean(),
  coverStyle: z.enum(["square", "disc", "edge"]),
  backgroundStyle: z.enum(["gradient", "blur", "plain"]),
  volume: z.number().min(0).max(1),
  shuffle: z.boolean(),
  repeat: repeatSchema,
  playbackRate: z.number().min(0.5).max(2),
  eqEnabled: z.boolean(),
  eqBands: z.array(z.number().min(-12).max(12)).length(7),
  effects: z.object({ Stage: z.boolean(), Reverb: z.boolean(), Loudness: z.boolean(), Spatial: z.boolean() }),
  crossfade: z.number().min(0).max(12),
  videoQuality: z.enum(["auto", "360", "720"]),
  videoFit: z.enum(["contain", "cover"]),
  displayName: z.string().trim().min(1).max(24),
  onboarded: z.boolean(),
  pauseWhenHidden: z.boolean(),
  keepAwake: z.boolean(),
  marquee: z.boolean(),
  swipeArtwork: z.boolean(),
  holdForStyles: z.boolean(),
  haptics: z.boolean(),
  blur: z.boolean(),
  font: z.enum(["inter", "system"]),
  restoreLastTab: z.boolean(),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

export type Preferences = z.infer<typeof preferencesSchema>;
export const defaultPreferences: Preferences = {
  playerStyle: "flagship", motion: true, coverStyle: "square", backgroundStyle: "gradient",
  volume: 0.72, shuffle: false, repeat: "off", playbackRate: 1, eqEnabled: true,
  eqBands: [-2, -1, 0, 1, 2, 1, -1],
  effects: { Stage: true, Reverb: false, Loudness: true, Spatial: false },
  crossfade: 0, videoQuality: "auto", videoFit: "contain",
  displayName: "Adarsh", onboarded: false, pauseWhenHidden: false, keepAwake: false,
  marquee: true, swipeArtwork: true, holdForStyles: true, haptics: false, blur: true,
  font: "inter", restoreLastTab: false, accent: "#4a6bff",
};

export const playbackSchema = z.object({
  queue: z.array(z.string().min(1).max(160)).max(500),
  currentSongId: z.string().min(1).max(160).nullable(),
  currentTime: z.number().min(0).max(60 * 60 * 12),
});

export const statePatchSchema = z.object({
  preferences: preferencesSchema.partial().optional(),
  playback: playbackSchema.partial().optional(),
}).strict();

export const importedSongSchema = z.object({
  id: z.string(), title: z.string(), artist: z.string(), artistId: z.string(), album: z.string(),
  collectionId: z.string(), duration: z.number(), cover: z.literal("verity"), accent: z.string(),
  audioUrl: z.string(), videoUrl: z.string().optional(), mediaKind: z.literal("local"), mimeType: z.string(),
});

export const historySchema = z.object({
  id: z.number().int().positive().optional(),
  songId: z.string().min(1).max(160), position: z.number().min(0).max(60 * 60 * 12),
  completed: z.boolean().default(false),
  listenedSeconds: z.number().min(0).max(60 * 60 * 12).default(0),
});

export const playlistInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  songIds: z.array(z.string().min(1).max(160)).max(500).default([]),
});

export const playlistPatchSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  songIds: z.array(z.string().min(1).max(160)).max(500).optional(),
}).strict().refine((value) => value.name !== undefined || value.songIds !== undefined);

export type Playlist = { id: string; name: string; songIds: string[]; createdAt: string; updatedAt: string };
export type HistoryEntry = { id: number; songId: string; playedAt: string; position: number; completed: boolean; listenedSeconds: number };
export type LibraryState = {
  importedSongs: z.infer<typeof importedSongSchema>[];
  favorites: string[];
  history: HistoryEntry[];
  playlists: Playlist[];
  preferences: Preferences;
  playback: z.infer<typeof playbackSchema>;
  revision: number;
};
