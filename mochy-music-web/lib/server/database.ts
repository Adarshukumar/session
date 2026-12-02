import "server-only";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { defaultPreferences, playbackSchema, preferencesSchema, type HistoryEntry, type LibraryState, type Playlist, type Preferences } from "@/lib/contracts";
import type { Song } from "@/lib/data";

const dataDirectory = process.env.MOCHY_DATA_DIR ? path.resolve(process.env.MOCHY_DATA_DIR) : path.join(process.cwd(), ".mochy-data");
mkdirSync(dataDirectory, { recursive: true, mode: 0o700 });
mkdirSync(path.join(dataDirectory, "uploads"), { recursive: true, mode: 0o700 });

const globalDatabase = globalThis as typeof globalThis & { __mochyDatabase?: DatabaseSync };
const db = globalDatabase.__mochyDatabase ?? new DatabaseSync(path.join(dataDirectory, "mochy.sqlite"));
globalDatabase.__mochyDatabase = db;
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
db.exec(`
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS imported_songs (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, artist TEXT NOT NULL, album TEXT NOT NULL,
    duration REAL NOT NULL, audio_path TEXT NOT NULL, video_path TEXT, mime_type TEXT NOT NULL,
    media_type TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS favorites (song_id TEXT PRIMARY KEY, created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS history (
    id INTEGER PRIMARY KEY AUTOINCREMENT, song_id TEXT NOT NULL, played_at TEXT NOT NULL,
    position REAL NOT NULL DEFAULT 0, completed INTEGER NOT NULL DEFAULT 0,
    listened_seconds REAL NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS history_played_at ON history(played_at DESC);
  CREATE TABLE IF NOT EXISTS playlists (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS playlist_songs (
    playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    position INTEGER NOT NULL, song_id TEXT NOT NULL, PRIMARY KEY(playlist_id, position)
  );
`);
const historyColumns = db.prepare("PRAGMA table_info(history)").all() as unknown as Array<{ name: string }>;
if (!historyColumns.some((column) => column.name === "listened_seconds")) db.exec("ALTER TABLE history ADD COLUMN listened_seconds REAL NOT NULL DEFAULT 0");

function getMeta<T>(key: string, fallback: T): T {
  const row = db.prepare("SELECT value FROM meta WHERE key = ?").get(key) as { value: string } | undefined;
  if (!row) return fallback;
  try { return JSON.parse(row.value) as T; } catch { return fallback; }
}

function setMeta(key: string, value: unknown) {
  db.prepare("INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(key, JSON.stringify(value));
}

function transaction<T>(operation: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try { const result = operation(); db.exec("COMMIT"); return result; }
  catch (error) { db.exec("ROLLBACK"); throw error; }
}

function touch() { setMeta("revision", getMeta("revision", 0) + 1); }

export function getPreferences(): Preferences {
  const parsed = preferencesSchema.safeParse({ ...defaultPreferences, ...getMeta("preferences", {}) });
  return parsed.success ? parsed.data : defaultPreferences;
}

export function getPlayback() {
  const fallback = { queue: [] as string[], currentSongId: null, currentTime: 0 };
  const parsed = playbackSchema.safeParse({ ...fallback, ...getMeta("playback", {}) });
  return parsed.success ? parsed.data : fallback;
}

export function getImportedSongs(): Song[] {
  const rows = db.prepare("SELECT * FROM imported_songs ORDER BY created_at DESC").all() as unknown as Array<Record<string, string | number>>;
  return rows.map((row) => ({
    id: String(row.id), title: String(row.title), artist: String(row.artist), artistId: `local-${row.id}`,
    album: String(row.album), collectionId: "local-imports", duration: Number(row.duration), cover: "verity",
    accent: "#8295a3", audioUrl: `/api/uploads/${row.id}`, videoUrl: row.media_type === "video" ? `/api/uploads/${row.id}` : undefined,
    mediaKind: "local", mimeType: String(row.mime_type),
  }));
}

export function getFavorites() {
  return (db.prepare("SELECT song_id FROM favorites ORDER BY created_at DESC").all() as unknown as Array<{ song_id: string }>).map((row) => row.song_id);
}

export function getHistory(limit = 100): HistoryEntry[] {
  const safeLimit = Math.max(1, Math.min(1000, Math.floor(limit)));
  return (db.prepare(`SELECT id, song_id, played_at, position, completed, listened_seconds FROM history ORDER BY played_at DESC LIMIT ${safeLimit}`).all() as unknown as Array<{ id: number; song_id: string; played_at: string; position: number; completed: number; listened_seconds: number }>).map((row) => ({
    id: row.id, songId: row.song_id, playedAt: row.played_at, position: row.position, completed: Boolean(row.completed), listenedSeconds: row.listened_seconds,
  }));
}

export function getPlaylists(): Playlist[] {
  return (db.prepare("SELECT * FROM playlists ORDER BY updated_at DESC").all() as unknown as Array<Record<string, string>>).map((row) => ({
    id: row.id, name: row.name, createdAt: row.created_at, updatedAt: row.updated_at,
    songIds: (db.prepare("SELECT song_id FROM playlist_songs WHERE playlist_id = ? ORDER BY position").all(row.id) as unknown as Array<{ song_id: string }>).map((song) => song.song_id),
  }));
}

export function deleteHistory(id?: number) {
  transaction(() => {
    if (id === undefined) db.prepare("DELETE FROM history").run();
    else db.prepare("DELETE FROM history WHERE id = ?").run(id);
    touch();
  });
  return { history: getHistory() };
}

export function getState(): LibraryState {
  return {
    importedSongs: getImportedSongs() as LibraryState["importedSongs"], favorites: getFavorites(), history: getHistory(),
    playlists: getPlaylists(), preferences: getPreferences(), playback: getPlayback(), revision: getMeta("revision", 0),
  };
}

export function restoreLibrary(input: { favorites: string[]; history: HistoryEntry[]; playlists: Playlist[]; preferences: Preferences }) {
  return transaction(() => {
    db.prepare("DELETE FROM favorites").run();
    db.prepare("DELETE FROM history").run();
    db.prepare("DELETE FROM playlists").run();
    const favorite = db.prepare("INSERT INTO favorites(song_id, created_at) VALUES(?, ?)");
    input.favorites.forEach((songId) => favorite.run(songId, new Date().toISOString()));
    const history = db.prepare("INSERT INTO history(song_id, played_at, position, completed, listened_seconds) VALUES(?, ?, ?, ?, ?)");
    input.history.slice(0, 1000).forEach((entry) => history.run(entry.songId, entry.playedAt, entry.position, entry.completed ? 1 : 0, entry.listenedSeconds));
    const playlist = db.prepare("INSERT INTO playlists(id, name, created_at, updated_at) VALUES(?, ?, ?, ?)");
    const playlistSong = db.prepare("INSERT INTO playlist_songs(playlist_id, position, song_id) VALUES(?, ?, ?)");
    input.playlists.forEach((item) => {
      playlist.run(item.id, item.name, item.createdAt, item.updatedAt);
      [...new Set(item.songIds)].forEach((songId, index) => playlistSong.run(item.id, index, songId));
    });
    setMeta("preferences", preferencesSchema.parse(input.preferences));
    touch();
    return getState();
  });
}

export function patchState(input: { preferences?: Partial<Preferences>; playback?: Partial<ReturnType<typeof getPlayback>> }) {
  return transaction(() => {
    if (input.preferences) {
      const merged = { ...getPreferences(), ...input.preferences, effects: { ...getPreferences().effects, ...input.preferences.effects } };
      setMeta("preferences", preferencesSchema.parse(merged));
    }
    if (input.playback) setMeta("playback", playbackSchema.parse({ ...getPlayback(), ...input.playback }));
    touch();
    return getState();
  });
}

export function setFavorite(songId: string, favorite: boolean) {
  transaction(() => {
    if (favorite) db.prepare("INSERT OR IGNORE INTO favorites(song_id, created_at) VALUES(?, ?)").run(songId, new Date().toISOString());
    else db.prepare("DELETE FROM favorites WHERE song_id = ?").run(songId);
    touch();
  });
  return getFavorites();
}

export function recordHistory(input: { id?: number; songId: string; position: number; completed: boolean; listenedSeconds: number }) {
  let id = input.id ?? 0;
  transaction(() => {
    if (id) {
      const result = db.prepare("UPDATE history SET position = ?, completed = ?, listened_seconds = ? WHERE id = ? AND song_id = ?").run(input.position, input.completed ? 1 : 0, input.listenedSeconds, id, input.songId);
      if (!result.changes) id = 0;
    }
    if (!id) {
      const result = db.prepare("INSERT INTO history(song_id, played_at, position, completed, listened_seconds) VALUES(?, ?, ?, ?, ?)").run(input.songId, new Date().toISOString(), input.position, input.completed ? 1 : 0, input.listenedSeconds);
      id = Number(result.lastInsertRowid);
    }
    db.prepare("DELETE FROM history WHERE id NOT IN (SELECT id FROM history ORDER BY played_at DESC LIMIT 1000)").run();
    touch();
  });
  return { id, history: getHistory() };
}

export function createPlaylist(id: string, name: string, songIds: string[]) {
  const now = new Date().toISOString();
  transaction(() => {
    db.prepare("INSERT INTO playlists(id, name, created_at, updated_at) VALUES(?, ?, ?, ?)").run(id, name, now, now);
    const insert = db.prepare("INSERT INTO playlist_songs(playlist_id, position, song_id) VALUES(?, ?, ?)");
    [...new Set(songIds)].forEach((songId, index) => insert.run(id, index, songId));
    touch();
  });
  return getPlaylists();
}

export function updatePlaylist(id: string, input: { name?: string; songIds?: string[] }) {
  transaction(() => {
    const existing = db.prepare("SELECT id FROM playlists WHERE id = ?").get(id);
    if (!existing) throw new Error("PLAYLIST_NOT_FOUND");
    if (input.name) db.prepare("UPDATE playlists SET name = ?, updated_at = ? WHERE id = ?").run(input.name, new Date().toISOString(), id);
    if (input.songIds) {
      db.prepare("DELETE FROM playlist_songs WHERE playlist_id = ?").run(id);
      const insert = db.prepare("INSERT INTO playlist_songs(playlist_id, position, song_id) VALUES(?, ?, ?)");
      [...new Set(input.songIds)].forEach((songId, index) => insert.run(id, index, songId));
      db.prepare("UPDATE playlists SET updated_at = ? WHERE id = ?").run(new Date().toISOString(), id);
    }
    touch();
  });
  return getPlaylists();
}

export function deletePlaylist(id: string) {
  transaction(() => { db.prepare("DELETE FROM playlists WHERE id = ?").run(id); touch(); });
  return getPlaylists();
}

export function insertImportedSong(input: {
  id: string; title: string; artist: string; album: string; duration: number; audioPath: string;
  mediaType: "audio" | "video"; mimeType: string; size: number;
}) {
  transaction(() => {
    db.prepare(`INSERT INTO imported_songs(id, title, artist, album, duration, audio_path, video_path, mime_type, media_type, size, created_at)
      VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      input.id, input.title, input.artist, input.album, input.duration, input.audioPath,
      input.mediaType === "video" ? input.audioPath : null, input.mimeType, input.mediaType, input.size, new Date().toISOString(),
    );
    touch();
  });
}

export function getImportedMedia(id: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) return null;
  return db.prepare("SELECT id, title, audio_path, mime_type, media_type, size FROM imported_songs WHERE id = ?").get(id) as unknown as {
    id: string; title: string; audio_path: string; mime_type: string; media_type: string; size: number;
  } | null;
}

export function deleteImportedSong(id: string) {
  const media = getImportedMedia(id);
  if (!media) return null;
  transaction(() => {
    db.prepare("DELETE FROM imported_songs WHERE id = ?").run(id);
    db.prepare("DELETE FROM favorites WHERE song_id = ?").run(id);
    db.prepare("DELETE FROM playlist_songs WHERE song_id = ?").run(id);
    touch();
  });
  return media;
}

export function getLibraryCounts() {
  const scalar = (sql: string) => Number((db.prepare(sql).get() as Record<string, number>).value);
  return {
    importedCount: scalar("SELECT COUNT(*) AS value FROM imported_songs"),
    importedBytes: scalar("SELECT COALESCE(SUM(size), 0) AS value FROM imported_songs"),
    favoriteCount: scalar("SELECT COUNT(*) AS value FROM favorites"),
    historyCount: scalar("SELECT COUNT(*) AS value FROM history"),
    playlistCount: scalar("SELECT COUNT(*) AS value FROM playlists"),
    databaseBytes: scalar("SELECT page_count * page_size AS value FROM pragma_page_count(), pragma_page_size()"),
  };
}

export const uploadsDirectory = path.join(dataDirectory, "uploads");
