import type { CatalogResponse, CatalogSection, CollectionDetail, MusicSearchResponse, Song } from "@/lib/data";
import { searchYouTube, youtubeHome } from "@/lib/server/youtube";

const AUDIUS = "https://api.audius.co/v1";
const ITUNES = "https://itunes.apple.com";
const APP_NAME = "Adu";
const accents = ["#8b5cf6", "#06b6d4", "#f97316", "#ec4899", "#22c55e", "#eab308"];

type AudiusTrack = {
  id?: string;
  title?: string;
  duration?: number;
  genre?: string;
  play_count?: number;
  permalink?: string;
  is_streamable?: boolean;
  is_unlisted?: boolean;
  is_delete?: boolean;
  artwork?: { "480x480"?: string; "1000x1000"?: string };
  stream?: { url?: string; mirrors?: string[] };
  user?: { id?: string; name?: string };
};

type AppleTrack = {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  artistId?: number;
  collectionName?: string;
  collectionId?: number;
  artworkUrl100?: string;
  previewUrl?: string;
  trackViewUrl?: string;
  trackTimeMillis?: number;
  primaryGenreName?: string;
  releaseDate?: string;
  isStreamable?: boolean;
  trackNumber?: number;
  wrapperType?: string;
  collectionType?: string;
};

function clean(value: unknown, fallback: string, maximum = 180) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, maximum) : fallback;
}

function accentFor(id: string) {
  const hash = [...id].reduce((total, character) => ((total * 31) + character.charCodeAt(0)) >>> 0, 7);
  return accents[hash % accents.length];
}

export function normalizeAudius(track: AudiusTrack): Song | null {
  if (!track.id || !track.title || !track.user?.name || !track.is_streamable || track.is_unlisted || track.is_delete || !track.duration) return null;
  const id = `audius-${track.id}`;
  return {
    id,
    title: clean(track.title, "Untitled track"),
    artist: clean(track.user.name, "Independent artist"),
    artistId: `audius-artist-${track.user.id ?? "unknown"}`,
    album: clean(track.genre, "Audius release", 100),
    collectionId: "audius",
    duration: Math.max(1, Math.round(track.duration)),
    cover: "static",
    accent: accentFor(id),
    audioUrl: `/api/music/stream/audius/${encodeURIComponent(track.id)}`,
    mediaKind: "audius",
    mimeType: "audio/mpeg",
    artworkUrl: track.artwork?.["1000x1000"] ?? track.artwork?.["480x480"],
    playbackType: "full",
    sourceLabel: "Audius · Full track",
    externalUrl: track.permalink ? `https://audius.co${track.permalink}` : "https://audius.co",
    genre: track.genre,
    playCount: track.play_count,
  };
}

export function normalizeApple(track: AppleTrack): Song | null {
  if (!track.trackId || !track.trackName || !track.artistName) return null;
  const id = `apple-${track.trackId}`;
  const playable = Boolean(track.previewUrl) && track.isStreamable !== false;
  let artworkUrl = track.artworkUrl100?.replace("http://", "https://");
  if (artworkUrl) artworkUrl = artworkUrl.replace(/\/100x100bb\.(jpg|png)/, "/1200x1200bb.$1");
  const originalDuration = track.trackTimeMillis ? Math.round(track.trackTimeMillis / 1000) : undefined;
  return {
    id,
    title: clean(track.trackName, "Untitled track"),
    artist: clean(track.artistName, "Unknown artist"),
    artistId: `apple-artist-${track.artistId ?? "unknown"}`,
    album: clean(track.collectionName, "Apple Music release", 160),
    collectionId: `apple-collection-${track.collectionId ?? track.trackId}`,
    duration: playable ? 30 : originalDuration ?? 0,
    originalDuration,
    cover: "static",
    accent: accentFor(id),
    audioUrl: playable ? `/api/music/stream/apple/${track.trackId}` : "",
    mediaKind: "apple",
    mimeType: "audio/mp4",
    artworkUrl,
    playbackType: playable ? "preview" : "unavailable",
    sourceLabel: playable ? "Apple · 30-second preview" : "Apple · Preview unavailable",
    externalUrl: track.trackViewUrl?.replace("http://", "https://") ?? "https://music.apple.com",
    genre: track.primaryGenreName,
    releaseDate: track.releaseDate,
    trackNumber: track.trackNumber,
  };
}

async function providerJson<T>(url: string, revalidate: number): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": "Adu/2.0" },
    next: { revalidate },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Provider returned ${response.status}`);
  return await response.json() as T;
}

function trustedAudiusHost(url: URL) {
  const host = url.hostname.toLowerCase();
  return url.protocol === "https:" && ["audius.co", "audiusindex.org", "open-audio-validator.com", "theblueprint.xyz", "figment.io", "staked.cloud", "monophonic.digital", "rickyrombo.com", "altego.net", "audius-nodes.com"].some((domain) => host === domain || host.endsWith(`.${domain}`));
}

export async function audiusStreamSources(trackId: string): Promise<URL[]> {
  const [resolved, detail] = await Promise.allSettled([
    providerJson<{ data?: string }>(`${AUDIUS}/tracks/${encodeURIComponent(trackId)}/stream?app_name=${APP_NAME}&no_redirect=true`, 0),
    providerJson<{ data?: AudiusTrack }>(`${AUDIUS}/tracks/${encodeURIComponent(trackId)}?app_name=${APP_NAME}`, 0),
  ]);
  const candidates: URL[] = [];
  const add = (value?: string) => {
    if (!value) return;
    try {
      const url = new URL(value.replace("http://", "https://"));
      if (trustedAudiusHost(url) && !candidates.some((item) => item.href === url.href)) candidates.push(url);
    } catch { /* Ignore malformed provider mirrors. */ }
  };
  if (resolved.status === "fulfilled") add(resolved.value.data);
  if (detail.status === "fulfilled") {
    const signed = detail.value.data?.stream?.url;
    add(signed);
    if (signed) {
      try {
        const url = new URL(signed);
        detail.value.data?.stream?.mirrors?.forEach((mirror) => {
          try { const host = new URL(mirror); add(`${host.origin}${url.pathname}${url.search}`); } catch { /* Ignore invalid mirror. */ }
        });
      } catch { /* The signed URL was already validated above. */ }
    }
  }
  if (!candidates.length) throw new Error("Audius did not provide a playable stream");
  return candidates.slice(0, 6);
}

async function audiusTracks(path: string, revalidate = 300) {
  const separator = path.includes("?") ? "&" : "?";
  const payload = await providerJson<{ data?: AudiusTrack[] }>(`${AUDIUS}${path}${separator}app_name=${APP_NAME}`, revalidate);
  return (payload.data ?? []).map(normalizeAudius).filter((song): song is Song => Boolean(song));
}

async function appleTracks(query: string, limit: number, revalidate = 900) {
  const parameters = new URLSearchParams({ term: query, media: "music", entity: "song", country: "IN", limit: String(limit), explicit: "yes" });
  const payload = await providerJson<{ results?: AppleTrack[] }>(`${ITUNES}/search?${parameters}`, revalidate);
  return (payload.results ?? []).map(normalizeApple).filter((song): song is Song => Boolean(song?.audioUrl));
}

export function fallbackSection(): CatalogSection {
  const songs: Song[] = Array.from({ length: 4 }, (_, index) => ({
    id: `mochy-ambient-${index + 1}`,
    title: ["Solaris", "Nightcall", "Velvet Static", "Golden Hour"][index],
    artist: "Adu Sound Lab",
    artistId: "mochy-sound-lab",
    album: "Original offline soundscapes",
    collectionId: "mochy-offline",
    duration: 48,
    cover: (["solaris", "nightcall", "velvet", "golden"] as const)[index],
    accent: accents[index],
    audioUrl: `/api/media/ambient-${index + 1}.mp3`,
    videoUrl: `/api/media/visual-${index + 1}-720.webm`,
    mediaKind: "demo",
    playbackType: "full",
    sourceLabel: "Adu · Original offline soundscape",
  }));
  return { id: "offline", title: "Offline soundscapes", subtitle: "Original Adu audio · Available without a provider", songs };
}

export async function getHomeCatalog(): Promise<CatalogResponse> {
  const requests = [
    { id: "trending", title: "Trending now", subtitle: "Full-length independent music from Audius", run: () => audiusTracks("/tracks/trending?limit=12") },
    { id: "full-discovery", title: "Full-track discovery", subtitle: "Open catalog · Electronic, hip-hop and more", run: () => audiusTracks(`/tracks/search?query=${encodeURIComponent("electronic")}&limit=10`, 900) },
    { id: "indian-voices", title: "Indian voices", subtitle: "Arijit Singh and more · Apple 30-second previews", run: () => appleTracks("Arijit Singh", 10) },
    { id: "global", title: "Global after dark", subtitle: "The Weeknd and more · Apple 30-second previews", run: () => appleTracks("The Weeknd", 10) },
    { id: "punjabi", title: "Punjabi rotation", subtitle: "AP Dhillon and more · Apple 30-second previews", run: () => appleTracks("AP Dhillon", 10) },
  ];
  const [settled, youtube] = await Promise.all([
    Promise.allSettled(requests.map((request) => request.run())),
    Promise.allSettled([youtubeHome()]).then((results) => results[0]),
  ]);
  const sections: CatalogSection[] = [];
  const warnings: string[] = [];
  settled.forEach((result, index) => {
    const request = requests[index];
    if (result.status === "fulfilled" && result.value.length) sections.push({ id: request.id, title: request.title, subtitle: request.subtitle, songs: result.value });
    else warnings.push(`${request.title} is temporarily unavailable${result.status === "rejected" ? ` (${result.reason instanceof Error ? result.reason.message : "provider error"})` : ""}.`);
  });
  if (youtube.status === "fulfilled") {
    sections.unshift(...youtube.value.sections.map((section) => ({ ...section, subtitle: section.description })));
    warnings.push(...youtube.value.warnings);
  } else warnings.push("YouTube Music is temporarily unavailable. Audius, Apple previews, and local playback remain available.");
  if (!sections.length) sections.push(fallbackSection());
  return { sections, warnings, generatedAt: new Date().toISOString() };
}

export type SearchScope = "all" | "youtube" | "videos" | "audius" | "apple";

export async function searchMusic(query: string, scope: SearchScope = "all"): Promise<MusicSearchResponse> {
  const normalized = query.trim().slice(0, 120);
  const [youtube, audius, apple] = await Promise.allSettled([
    scope === "all" || scope === "youtube" || scope === "videos"
      ? searchYouTube(normalized, scope === "videos" ? "video" : "song").then((result) => result.songs)
      : Promise.resolve([]),
    scope === "all" || scope === "audius" ? audiusTracks(`/tracks/search?query=${encodeURIComponent(normalized)}&limit=20`, 120) : Promise.resolve([]),
    scope === "all" || scope === "apple" ? appleTracks(normalized, 24, 120) : Promise.resolve([]),
  ]);
  const warnings: string[] = [];
  if (youtube.status === "rejected") warnings.push(`YouTube Music search unavailable: ${youtube.reason instanceof Error ? youtube.reason.message : "provider error"}`);
  if (audius.status === "rejected") warnings.push(`Audius search unavailable: ${audius.reason instanceof Error ? audius.reason.message : "provider error"}`);
  if (apple.status === "rejected") warnings.push(`Apple search unavailable: ${apple.reason instanceof Error ? apple.reason.message : "provider error"}`);
  const songs: Song[] = [];
  const seen = new Set<string>();
  for (const song of [...(youtube.status === "fulfilled" ? youtube.value : []), ...(audius.status === "fulfilled" ? audius.value : []), ...(apple.status === "fulfilled" ? apple.value : [])]) {
    const key = `${song.title} ${song.artist}`.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (seen.has(key)) continue;
    seen.add(key);
    songs.push(song);
  }
  return { query: normalized, songs, warnings };
}

export async function getAppleCollection(collectionId: string): Promise<CollectionDetail> {
  if (!/^\d{1,20}$/.test(collectionId)) throw new Error("Invalid Apple collection ID");
  const payload = await providerJson<{ results?: AppleTrack[] }>(`${ITUNES}/lookup?id=${collectionId}&entity=song&limit=200&country=IN`, 900);
  const results = payload.results ?? [];
  const album = results.find((item) => item.collectionType === "Album" || item.wrapperType === "collection");
  const songs = results.filter((item) => item.trackId && item.trackName).map(normalizeApple).filter((song): song is Song => Boolean(song))
    .sort((a, b) => (a.trackNumber ?? 999) - (b.trackNumber ?? 999));
  if (!album && !songs.length) throw new Error("Apple collection not found");
  const first = songs[0];
  const title = clean(album?.collectionName ?? first?.album, "Apple Music album", 160);
  let artworkUrl = album?.artworkUrl100?.replace("http://", "https://") ?? first?.artworkUrl;
  if (artworkUrl) artworkUrl = artworkUrl.replace(/\/100x100bb\.(jpg|png)/, "/1200x1200bb.$1");
  return {
    id: `apple-collection-${collectionId}`,
    title,
    artist: clean(album?.artistName ?? first?.artist, "Unknown artist"),
    artistId: `apple-artist-${album?.artistId ?? first?.artistId.replace("apple-artist-", "") ?? "unknown"}`,
    year: (album?.releaseDate ?? first?.releaseDate ?? "").slice(0, 4) || "Apple Music",
    artworkUrl,
    cover: "static",
    accent: first?.accent ?? accentFor(collectionId),
    description: "Album metadata and track availability from Apple. Available tracks play their official 30-second previews; Adu does not present them as full subscription streams.",
    songs,
    sourceLabel: "Apple Music · Preview catalog",
  };
}

export async function applePreviewUrl(trackId: string) {
  if (!/^\d{1,20}$/.test(trackId)) throw new Error("Invalid Apple track ID");
  const payload = await providerJson<{ results?: AppleTrack[] }>(`${ITUNES}/lookup?id=${trackId}&country=IN`, 300);
  const track = payload.results?.find((item) => item.trackId === Number(trackId) && item.previewUrl);
  if (!track?.previewUrl) throw new Error("Apple preview not found");
  const url = new URL(track.previewUrl.replace("http://", "https://"));
  if (url.protocol !== "https:" || !(url.hostname === "itunes.apple.com" || url.hostname.endsWith(".itunes.apple.com"))) throw new Error("Untrusted preview host");
  return url;
}
