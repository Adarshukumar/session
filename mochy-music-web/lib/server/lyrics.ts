import "server-only";
import type { LyricsResult } from "@/lib/data";

type LyricsQuery = { title: string; artist: string; album?: string; duration?: number };
type LrcTrack = { trackName?: string; artistName?: string; albumName?: string; duration?: number; syncedLyrics?: string | null; plainLyrics?: string | null; instrumental?: boolean };
type PlusLine = { text?: string; time?: number };
type PlusResult = { trackName?: string; artistName?: string; syncedLyrics?: string; plainLyrics?: string; lyrics?: PlusLine[] };

function normalize(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/\(.*?(version|remaster|edit|mix).*?\)/gi, "").replace(/[^a-z0-9\u0600-\u06ff\u4e00-\u9fff\u3040-\u30ff가-힯]+/gi, " ").trim();
}

function timestamp(milliseconds: number) {
  const safe = Math.max(0, milliseconds);
  const minutes = Math.floor(safe / 60_000);
  const seconds = Math.floor((safe % 60_000) / 1000);
  const fraction = Math.floor(safe % 1000);
  return `[${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(fraction).padStart(3, "0")}]`;
}

function ttmlTime(value: string) {
  if (/^\d+(?:\.\d+)?s$/.test(value)) return Number.parseFloat(value) * 1000;
  if (/^\d+(?:\.\d+)?ms$/.test(value)) return Number.parseFloat(value);
  const parts = value.split(":").map(Number);
  if (parts.some((part) => !Number.isFinite(part))) return null;
  if (parts.length === 3) return ((parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000);
  if (parts.length === 2) return ((parts[0] * 60 + parts[1]) * 1000);
  return null;
}

function entities(value: string) {
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " " };
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith("#x")) return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    if (entity.startsWith("#")) return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    return named[entity.toLowerCase()] ?? match;
  });
}

export function ttmlToLrc(ttml: string) {
  const lines: string[] = [];
  for (const match of ttml.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi)) {
    const begin = /\bbegin=["']([^"']+)["']/i.exec(match[1])?.[1];
    const time = begin ? ttmlTime(begin) : null;
    if (time === null || time === undefined) continue;
    const text = entities(match[2].replace(/<br\s*\/?\s*>/gi, " ").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
    if (text) lines.push(`${timestamp(time)}${text}`);
  }
  return lines.join("\n");
}

async function fetchProvider(url: string, timeout = 8000) {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "Nocturne/2.0 (+https://github.com/Adarshukumar/session)" },
    signal: AbortSignal.timeout(timeout), cache: "no-store",
  });
  if (!response.ok) throw new Error(`Lyrics provider returned ${response.status}`);
  return response;
}

async function fromLrcLib(query: LyricsQuery): Promise<LyricsResult | null> {
  const exact = new URLSearchParams({ track_name: query.title, artist_name: query.artist });
  if (query.album) exact.set("album_name", query.album);
  if (query.duration && query.duration > 0) exact.set("duration", String(Math.round(query.duration)));
  let candidates: LrcTrack[] = [];
  try {
    const response = await fetchProvider(`https://lrclib.net/api/get?${exact}`);
    const track = await response.json() as LrcTrack;
    candidates = [track];
  } catch {
    const search = new URLSearchParams({ track_name: query.title, artist_name: query.artist });
    const response = await fetchProvider(`https://lrclib.net/api/search?${search}`);
    candidates = await response.json() as LrcTrack[];
  }
  const wantedTitle = normalize(query.title);
  const wantedArtist = normalize(query.artist);
  const ranked = candidates.filter((track) => {
    const artistName = normalize(track.artistName ?? "");
    const confidentTitle = normalize(track.trackName ?? "") === wantedTitle;
    const confidentArtist = Boolean(artistName) && (artistName.includes(wantedArtist) || wantedArtist.includes(artistName));
    return confidentTitle && confidentArtist && Boolean(track.syncedLyrics || track.plainLyrics);
  }).map((track) => {
    let score = 0;
    if (normalize(track.trackName ?? "") === wantedTitle) score += 8;
    if (normalize(track.artistName ?? "").includes(wantedArtist) || wantedArtist.includes(normalize(track.artistName ?? ""))) score += 5;
    if (query.duration && track.duration) score += Math.max(0, 4 - Math.abs(query.duration - track.duration) / 3);
    if (track.syncedLyrics) score += 2;
    return { track, score };
  }).sort((a, b) => b.score - a.score);
  const track = ranked[0]?.track;
  if (!track) return null;
  return { provider: "LRCLib", trackName: track.trackName, artistName: track.artistName, syncedLyrics: track.syncedLyrics ?? undefined, plainLyrics: track.plainLyrics ?? undefined };
}

async function fromBetterLyrics(query: LyricsQuery): Promise<LyricsResult | null> {
  const parameters = new URLSearchParams({ s: query.title, a: query.artist });
  if (query.album) parameters.set("al", query.album);
  if (query.duration && query.duration > 0) parameters.set("d", String(Math.round(query.duration)));
  const response = await fetchProvider(`https://lyrics-api.boidu.dev/getLyrics?${parameters}`);
  const payload = await response.json() as { ttml?: string };
  const syncedLyrics = payload.ttml ? ttmlToLrc(payload.ttml) : "";
  if (!syncedLyrics) return null;
  return { provider: "BetterLyrics", syncedLyrics, trackName: query.title, artistName: query.artist };
}

async function fromLyricsPlus(query: LyricsQuery): Promise<LyricsResult | null> {
  const parameters = new URLSearchParams({ title: query.title, artist: query.artist, duration: String(Math.round(query.duration ?? 0)) });
  if (query.album) parameters.set("album", query.album);
  const mirrors = ["https://lyricsplus.prjktla.my.id", "https://lyricsplus.binimum.org"];
  const attempts = await Promise.allSettled(mirrors.map(async (mirror) => {
    const response = await fetchProvider(`${mirror}/v2/lyrics/get?${parameters}`);
    return await response.json() as PlusResult;
  }));
  for (const attempt of attempts) {
    if (attempt.status !== "fulfilled") continue;
    const result = attempt.value;
    const generated = result.lyrics?.filter((line) => line.text?.trim()).map((line) => `${timestamp(line.time ?? 0)}${line.text?.trim()}`).join("\n");
    const syncedLyrics = result.syncedLyrics || generated;
    if (syncedLyrics || result.plainLyrics) return { provider: "LyricsPlus", trackName: result.trackName ?? query.title, artistName: result.artistName ?? query.artist, syncedLyrics, plainLyrics: result.plainLyrics };
  }
  return null;
}

export async function findLyrics(query: LyricsQuery): Promise<{ result: LyricsResult | null; errors: string[] }> {
  const providers = [fromLrcLib, fromBetterLyrics, fromLyricsPlus];
  const settled = await Promise.allSettled(providers.map((provider) => provider(query)));
  const errors: string[] = [];
  let result: LyricsResult | null = null;
  settled.forEach((attempt, index) => {
    if (attempt.status === "fulfilled" && attempt.value && !result) result = attempt.value;
    if (attempt.status === "rejected") errors.push(`${["LRCLib", "BetterLyrics", "LyricsPlus"][index]}: ${attempt.reason instanceof Error ? attempt.reason.message : "unavailable"}`);
  });
  return { result, errors };
}
