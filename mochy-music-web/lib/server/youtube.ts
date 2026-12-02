import { Innertube, YTNodes, type YTMusic } from "youtubei.js";
import type { CoverVariant, Song } from "@/lib/data";

type MusicItem = YTNodes.MusicResponsiveListItem;
type SearchType = "song" | "video" | "album";
type StreamKind = "audio" | "video";

let clientPromise: Promise<Innertube> | null = null;
const streamCache = new Map<string, { url: string; expires: number }>();

function youtubeClient() {
  if (!clientPromise) {
    clientPromise = Innertube.create({ retrieve_player: true, generate_session_locally: true }).catch((error) => {
      clientPromise = null;
      throw error;
    });
  }
  return clientPromise;
}

function artwork(url: string | undefined) {
  if (!url) return undefined;
  // The artwork route only proxies the two fixed image origins below.
  if (!/^https:\/\/(?:i\.ytimg\.com|lh3\.googleusercontent\.com)\//.test(url)) return undefined;
  return `/api/music/artwork/youtube?url=${encodeURIComponent(url)}`;
}

function artistFor(item: MusicItem) {
  const credited = item.artists?.length ? item.artists : item.authors;
  if (credited?.length) return credited.map((artist) => artist.name).filter(Boolean).join(", ");
  const secondary = item.flex_columns?.[1]?.title?.runs ?? [];
  const first = secondary.find((run) => run.text && !/views|\d{1,2}:\d{2}/i.test(run.text))?.text;
  return first?.replace(/^[·•\s]+|[·•\s]+$/g, "") || "YouTube Music artist";
}

export function youtubeSong(item: MusicItem): Song | null {
  const id = item.id || item.endpoint?.payload?.videoId;
  const title = item.title?.trim();
  if (!id || !title || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
  if (item.item_type !== "song" && item.item_type !== "video") return null;
  const isVideo = item.item_type === "video";
  const titleRun = item.flex_columns?.[0]?.title.runs?.[0];
  const videoType = titleRun && "endpoint" in titleRun ? titleRun.endpoint?.payload?.watchEndpointMusicSupportedConfigs?.watchEndpointMusicConfig?.musicVideoType : undefined;
  const officialVideo = isVideo && videoType === "MUSIC_VIDEO_TYPE_OMV";
  const duration = Math.max(1, Math.round(item.duration?.seconds || 180));
  const art = artwork(item.thumbnails?.at(-1)?.url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`);
  return {
    id: `youtube:${id}`,
    title,
    artist: artistFor(item),
    album: item.album?.name || (isVideo ? officialVideo ? "Official YouTube Music video" : "YouTube Music video" : "YouTube Music"),
    duration,
    originalDuration: duration,
    cover: "static" satisfies CoverVariant,
    artworkUrl: art,
    accent: "#ff655f",
    audioUrl: `/api/music/stream/youtube/${id}`,
    videoUrl: isVideo ? `/api/music/stream/youtube/${id}?kind=video&quality=720` : undefined,
    mediaKind: "youtube",
    playbackType: "full",
    sourceLabel: isVideo ? officialVideo ? "YouTube Music · official video" : "YouTube Music · video" : "YouTube Music",
    artistId: `youtube-artist-${item.artists?.[0]?.channel_id || item.authors?.[0]?.channel_id || "unknown"}`,
    collectionId: item.album?.id ? `youtube-collection-${item.album.id}` : "youtube",
    externalUrl: `https://music.youtube.com/watch?v=${id}`,
    genre: isVideo ? "Music video" : "YouTube Music",
  };
}

function itemSongs(response: YTMusic.Search) {
  const songs: Song[] = [];
  const seen = new Set<string>();
  for (const item of response.contents ?? []) {
    if (!item.is(YTNodes.MusicShelf)) continue;
    for (const entry of item.contents ?? []) {
      if (!entry.is(YTNodes.MusicResponsiveListItem)) continue;
      const song = youtubeSong(entry);
      if (song && !seen.has(song.id)) { songs.push(song); seen.add(song.id); }
    }
  }
  return songs;
}

export async function searchYouTube(query: string, type: SearchType = "song") {
  const youtube = await youtubeClient();
  const response = await youtube.music.search(query, { type });
  const songs = itemSongs(response);
  if (type === "album") {
    const albums = response.albums?.contents
      ?.filter((item): item is MusicItem => item.is(YTNodes.MusicResponsiveListItem) && item.item_type === "album")
      .map((album) => ({
        id: `youtube:${album.id}`, title: album.title, artist: album.author?.name || "YouTube Music",
        year: album.year, artworkUrl: artwork(album.thumbnails?.at(-1)?.url),
        externalUrl: album.id ? `https://music.youtube.com/browse/${album.id}` : undefined,
      })) ?? [];
    return { songs, albums };
  }
  return { songs, albums: [] };
}

export async function youtubeHome() {
  const queries = ["today's biggest hits", "new music this week", "pop music videos"];
  const results = await Promise.allSettled([
    searchYouTube(queries[0], "song"), searchYouTube(queries[1], "song"), searchYouTube(queries[2], "video"),
  ]);
  const labels = ["YouTube Music · global picks", "Fresh on YouTube Music", "YouTube Music videos"];
  const descriptions = [
    "Full-length songs and original artwork from YouTube Music.",
    "A fresh YouTube Music discovery shelf alongside Adu's open and preview catalogs.",
    "Provider-identified music videos with synchronized audio and visual playback in Adu. Official uploads are labelled individually.",
  ];
  const sections = results.flatMap((result, index) => {
    if (result.status !== "fulfilled" || !result.value.songs.length) return [];
    return [{ id: `youtube-${index}`, title: labels[index], description: descriptions[index], songs: result.value.songs.slice(0, 10) }];
  });
  return { sections, warnings: results.flatMap((result, index) => result.status === "rejected" ? [`${labels[index]} is temporarily unavailable.`] : []) };
}

export async function youtubeAlbum(browseId: string) {
  if (!/^MPR[A-Za-z0-9_-]{5,100}$/.test(browseId)) throw new Error("Invalid YouTube Music album ID");
  const youtube = await youtubeClient();
  const album = await youtube.music.getAlbum(browseId);
  return normalizeYoutubeAlbum(album, browseId);
}

export function normalizeYoutubeAlbum(album: YTMusic.Album, browseId: string) {
  const title = album.header?.title?.toString() || "YouTube Music album";
  const headerArtwork = artwork(album.header && "thumbnails" in album.header ? album.header.thumbnails?.at(-1)?.url : album.header && "thumbnail" in album.header ? album.header.thumbnail?.contents?.at(-1)?.url : undefined);
  const collectionId = `youtube-collection-${browseId}`;
  const songs = album.contents.map(youtubeSong).filter((song): song is Song => Boolean(song))
    .map((song) => ({ ...song, album: title, collectionId, artworkUrl: song.artworkUrl || headerArtwork }));
  const responsiveArtist = album.header && "strapline_text_one" in album.header ? album.header.strapline_text_one?.toString() : "";
  return {
    id: `youtube:${browseId}`, title,
    subtitle: `${album.header && "year" in album.header ? album.header.year || "" : ""}${songs.length ? ` · ${songs.length} songs` : ""}`.replace(/^ · /, ""),
    artist: album.header && "author" in album.header ? album.header.author?.name || songs[0]?.artist || "YouTube Music" : responsiveArtist || songs[0]?.artist || "YouTube Music",
    artworkUrl: headerArtwork || songs[0]?.artworkUrl,
    songs,
  };
}

type StreamClient = "VISIONOS" | "YTMUSIC" | "WEB" | "WEB_CREATOR" | "ANDROID_VR" | "TV_EMBEDDED" | "TV" | "YTSTUDIO_ANDROID";
const streamClients: StreamClient[] = ["VISIONOS", "YTMUSIC", "WEB", "WEB_CREATOR", "ANDROID_VR", "TV_EMBEDDED", "TV", "YTSTUDIO_ANDROID"];

export async function youtubeVideoFormat(youtube: Innertube, id: string, quality: number, client: StreamClient = "VISIONOS") {
  const normalizedQuality = quality === 360 ? 360 : 720;
  try {
    // The visual element is muted and synchronized to Adu's independent audible stream.
    return await youtube.getStreamingData(id, { type: "video", format: "mp4", quality: `${normalizedQuality}p`, client });
  } catch (error) {
    if (normalizedQuality !== 720 || !(error instanceof Error && /No matching formats/i.test(error.message))) throw error;
    return youtube.getStreamingData(id, { type: "video", format: "mp4", quality: "360p", client });
  }
}

export async function resolveYoutubeFormat(youtube: Innertube, id: string, kind: StreamKind, quality: number) {
  const failures: string[] = [];
  // This mirrors Mochy's working native order: VISIONOS first, then web and device fallbacks.
  for (const client of streamClients) {
    try {
      const format = kind === "audio"
        ? await youtube.getStreamingData(id, { type: "audio", format: "mp4", quality: "best", client })
        : await youtubeVideoFormat(youtube, id, quality, client);
      if (format.url) return format;
      failures.push(`${client}: no media URL`);
    } catch (error) {
      failures.push(`${client}: ${error instanceof Error ? error.message.slice(0, 100) : "stream unavailable"}`);
    }
  }
  throw new Error(`YouTube media unavailable (${failures.join("; ")})`);
}

export async function youtubeStream(id: string, kind: StreamKind = "audio", quality = 720) {
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) throw new Error("Invalid YouTube video ID");
  const normalizedQuality = quality === 360 ? 360 : 720;
  const key = `${id}:${kind}:${normalizedQuality}`;
  const cached = streamCache.get(key);
  if (cached && cached.expires > Date.now() + 60_000) return new URL(cached.url);
  const youtube = await youtubeClient();
  const format = await resolveYoutubeFormat(youtube, id, kind, normalizedQuality);
  if (!format.url || !/^https:\/\/[^/]*googlevideo\.com\//.test(format.url)) throw new Error("YouTube did not supply a playable media URL");
  streamCache.set(key, { url: format.url, expires: Date.now() + 4 * 60 * 60 * 1000 });
  if (streamCache.size > 100) {
    const oldest = streamCache.keys().next().value;
    if (oldest) streamCache.delete(oldest);
  }
  return new URL(format.url);
}
