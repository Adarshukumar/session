import type { Song } from "@/lib/data";

type VaultEntry = { id: string; song: Song; blob: Blob };
const objectUrls = new Map<string, string>();

function openVault(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) { reject(new Error("Browser media vault is unavailable")); return; }
    const request = window.indexedDB.open("mochy-music-media-vault", 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("imports")) request.result.createObjectStore("imports", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open browser media vault"));
    request.onblocked = () => reject(new Error("Browser media vault is blocked by another tab"));
  });
}

async function transact<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openVault();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction("imports", mode);
      const request = operation(transaction.objectStore("imports"));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Media vault operation failed"));
      transaction.onabort = () => reject(transaction.error ?? new Error("Media vault transaction was interrupted"));
    });
  } finally { database.close(); }
}

function hydrate(song: Song, blob: Blob): Song {
  let audioUrl = objectUrls.get(song.id);
  if (!audioUrl) { audioUrl = URL.createObjectURL(blob); objectUrls.set(song.id, audioUrl); }
  return { ...song, audioUrl, sourceLabel: "Your device · Full-length import" };
}

export async function createLocalImport(file: File): Promise<Song> {
  if (!file.size) throw new Error("Choose a non-empty media file.");
  if (file.size > 500 * 1024 * 1024) throw new Error("Browser imports are limited to 500 MB per file.");
  const url = URL.createObjectURL(file);
  try {
    const duration = await new Promise<number>((resolve, reject) => {
      const audio = document.createElement("audio");
      const timer = window.setTimeout(() => reject(new Error("The media metadata took too long to read.")), 20_000);
      audio.preload = "metadata";
      audio.onloadedmetadata = () => { window.clearTimeout(timer); resolve(audio.duration); };
      audio.onerror = () => { window.clearTimeout(timer); reject(new Error("This browser could not decode the selected media.")); };
      audio.src = url;
    });
    if (!Number.isFinite(duration) || duration <= 0 || duration > 43_200) throw new Error("Choose an audio file between 1 second and 12 hours.");
    return {
      id: crypto.randomUUID(), title: file.name.replace(/\.[^.]+$/, "").replace(/[ _-]+/g, " ").trim().slice(0, 160) || "Imported track",
      artist: "Local import", artistId: "local", album: "On this device", collectionId: "local", duration,
      cover: "blue", accent: "#38bdf8", audioUrl: "", mediaKind: "local", mimeType: file.type || "audio/mpeg",
      playbackType: "full", sourceLabel: "Your device · Full-length import",
    };
  } finally { URL.revokeObjectURL(url); }
}

export async function saveImportedMedia(song: Song, file: File): Promise<Song> {
  const entry: VaultEntry = { id: song.id, song: { ...song, audioUrl: `/api/uploads/${song.id}` }, blob: file };
  await transact("readwrite", (store) => store.put(entry) as IDBRequest<IDBValidKey>);
  return hydrate(entry.song, file);
}

export async function listImportedMedia(): Promise<Song[]> {
  try {
    const entries = await transact("readonly", (store) => store.getAll() as IDBRequest<VaultEntry[]>);
    return entries.filter((entry) => entry?.song?.id && entry.blob?.size).map((entry) => hydrate(entry.song, entry.blob));
  } catch { return []; }
}

export async function removeImportedMedia(id: string): Promise<void> {
  const url = objectUrls.get(id);
  if (url) { URL.revokeObjectURL(url); objectUrls.delete(id); }
  try { await transact("readwrite", (store) => store.delete(id) as IDBRequest<undefined>); } catch { /* The server copy can still be removed. */ }
}
