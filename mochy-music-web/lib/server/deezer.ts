import type { CollectionDetail, Song } from "@/lib/data";

const DEEZER_API = "https://api.deezer.com";
const accents = ["#8b5cf6", "#06b6d4", "#f97316", "#ec4899", "#22c55e", "#eab308"];


type DeezerAlbum = {
  id?: number;
  title?: string;
  link?: string;
  cover_xl?: string;
  cover_big?: string;
  release_date?: string;
  artist?: { id?: number; name?: string };
  tracks?: { data?: DeezerTrack[] };
};

type DeezerTrack = {
  id?: number;
  title?: string;
  title_short?: string;
  duration?: number;
  readable?: boolean;
  preview?: string;
  link?: string;
  artist?: { id?: number; name?: string };
  album?: { id?: number; title?: string; cover_xl?: string; cover_big?: string; cover_medium?: string };
};

async function deezerJson<T>(path: string, revalidate: number, fetcher: typeof fetch = fetch): Promise<T> {
  const response = await fetcher(`${DEEZER_API}${path}`, {
    headers: { Accept: "application/json", "User-Agent": "Adu/2.0" },
    next: { revalidate }, signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Deezer returned ${response.status}`);
  const payload = await response.json() as T & { error?: { message?: string } };
  if (payload.error) throw new Error(payload.error.message || "Deezer request failed");
  return payload;
}

function clean(value: unknown, fallback: string, maximum = 180) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, maximum) : fallback;
}

export function normalizeDeezer(track: DeezerTrack): Song | null {
  if (!track.id || !track.artist?.name || !(track.title_short || track.title) || !track.preview || track.readable === false || !track.duration) return null;
  const id = `deezer-${track.id}`;
  const accent = accents[[...id].reduce((hash, character) => ((hash * 31) + character.charCodeAt(0)) >>> 0, 7) % accents.length];
  return {
    id,
    title: clean(track.title_short || track.title, "Untitled track"),
    artist: clean(track.artist.name, "Unknown artist"),
    artistId: `deezer-artist-${track.artist.id ?? "unknown"}`,
    album: clean(track.album?.title, "Deezer release", 160),
    collectionId: `deezer-collection-${track.album?.id ?? track.id}`,
    duration: 30,
    originalDuration: Math.max(1, Math.round(track.duration)),
    cover: "static",
    accent,
    audioUrl: `/api/music/stream/deezer/${track.id}`,
    mediaKind: "deezer",
    mimeType: "audio/mpeg",
    artworkUrl: track.album?.cover_xl || track.album?.cover_big || track.album?.cover_medium,
    playbackType: "preview",
    sourceLabel: "Deezer · 30-second preview",
    externalUrl: track.link?.replace("http://", "https://") || `https://www.deezer.com/track/${track.id}`,
  };
}

export async function deezerTracks(query: string, limit = 12, revalidate = 300, fetcher: typeof fetch = fetch) {
  const parameters = new URLSearchParams({ q: query.trim().slice(0, 120), limit: String(Math.min(50, Math.max(1, limit))) });
  const payload = await deezerJson<{ data?: DeezerTrack[] }>(`/search?${parameters}`, revalidate, fetcher);
  return (payload.data ?? []).map(normalizeDeezer).filter((song): song is Song => Boolean(song));
}

export async function deezerPreviewUrl(trackId: string, fetcher: typeof fetch = fetch) {
  if (!/^\d{1,20}$/.test(trackId)) throw new Error("Invalid Deezer track ID");
  const track = await deezerJson<DeezerTrack>(`/track/${trackId}`, 300, fetcher);
  if (track.id !== Number(trackId) || track.readable === false || !track.preview) throw new Error("Deezer preview not found");
  const url = new URL(track.preview.replace("http://", "https://"));
  if (url.protocol !== "https:" || !(url.hostname === "dzcdn.net" || url.hostname.endsWith(".dzcdn.net"))) throw new Error("Untrusted Deezer preview host");
  return url;
}

export function deezerStreamHeaders() {
  return { Accept: "audio/*,*/*;q=0.8", Referer: "https://www.deezer.com/", "User-Agent": "Mozilla/5.0" };
}

export async function getDeezerCollection(collectionId: string, fetcher: typeof fetch = fetch): Promise<CollectionDetail> {
  if (!/^\d{1,20}$/.test(collectionId)) throw new Error("Invalid Deezer collection ID");
  const album = await deezerJson<DeezerAlbum>(`/album/${collectionId}`, 900, fetcher);
  const artworkUrl = album.cover_xl || album.cover_big;
  const songs = (album.tracks?.data ?? []).map((track) => normalizeDeezer({
    ...track,
    artist: track.artist ?? album.artist,
    album: { id: album.id, title: album.title, cover_xl: artworkUrl },
  })).filter((song): song is Song => Boolean(song)).map((song) => ({ ...song, releaseDate: album.release_date }));
  if (!album.id || !album.title || !songs.length) throw new Error("Deezer collection has no playable previews");
  const first = songs[0];
  return {
    id: `deezer-collection-${collectionId}`,
    title: clean(album.title, "Deezer album", 160),
    artist: clean(album.artist?.name ?? first.artist, "Unknown artist"),
    artistId: `deezer-artist-${album.artist?.id ?? first.artistId.replace("deezer-artist-", "")}`,
    year: album.release_date?.slice(0, 4) || "Deezer",
    artworkUrl,
    cover: "static",
    accent: first.accent,
    description: "Album metadata from Deezer. Available tracks play their official 30-second previews; Adu does not present them as full subscription streams.",
    songs,
    sourceLabel: "Deezer · Preview catalog",
  };
}
