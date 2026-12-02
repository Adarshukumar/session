import { Innertube, YTNodes, type YTMusic } from "youtubei.js";
import type { CoverVariant, Song } from "@/lib/data";

type MusicItem = YTNodes.MusicResponsiveListItem;
type SearchType = "song" | "video" | "album";
type StreamKind = "audio" | "video";

let clientPromise: Promise<Innertube> | null = null;
const streamCache = new Map<string, { url: string; expires: number; headers: Record<string, string> }>();

const VISION_OS_CLIENT = {
  clientName: "VISIONOS",
  clientVersion: "1.04",
  clientId: "101",
  userAgent: "com.google.visionos.youtube/1.04(RealityDevice17,1; U; CPU visionOS 26_6_0 like Mac OS X; US)",
} as const;
const WEB_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0";
const MUSIC_ORIGIN = "https://music.youtube.com";

type PlayerProfile = {
  clientName: string;
  clientVersion: string;
  clientId: string;
  userAgent: string;
  apiOrigin: string;
  apiFormatVersion?: string;
  native?: boolean;
  signatureTimestamp?: boolean;
  embedded?: boolean;
  context?: Record<string, unknown>;
};

const PLAYER_PROFILES: Record<string, PlayerProfile> = {
  VISIONOS: {
    ...VISION_OS_CLIENT,
    apiOrigin: "https://www.youtube.com",
    apiFormatVersion: "2",
    native: true,
    context: {
      clientScreen: "WATCH",
      platform: "MOBILE",
      osName: "visionOS",
      osVersion: "26.6.0.23O770",
      deviceMake: "Apple",
      deviceModel: "RealityDevice17,1",
      utcOffsetMinutes: 0,
    },
  },
  WEB_REMIX: {
    clientName: "WEB_REMIX", clientVersion: "1.20260707.12.00", clientId: "67", userAgent: WEB_USER_AGENT,
    apiOrigin: MUSIC_ORIGIN, signatureTimestamp: true,
  },
  WEB: {
    clientName: "WEB", clientVersion: "2.20260708.00.00", clientId: "1", userAgent: WEB_USER_AGENT,
    apiOrigin: MUSIC_ORIGIN, signatureTimestamp: true,
  },
  WEB_CREATOR: {
    clientName: "WEB_CREATOR", clientVersion: "1.20260708.06.00", clientId: "62", userAgent: WEB_USER_AGENT,
    apiOrigin: MUSIC_ORIGIN, signatureTimestamp: true,
  },
  ANDROID_VR: {
    clientName: "ANDROID_VR", clientVersion: "1.65.10", clientId: "28",
    userAgent: "com.google.android.apps.youtube.vr.oculus/1.65.10 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip",
    apiOrigin: MUSIC_ORIGIN,
    context: {
      osName: "Android", osVersion: "12L", deviceMake: "Oculus", deviceModel: "Quest 3", androidSdkVersion: "32",
    },
  },
  TVHTML5_SIMPLY_EMBEDDED_PLAYER: {
    clientName: "TVHTML5_SIMPLY_EMBEDDED_PLAYER", clientVersion: "2.0", clientId: "85",
    userAgent: "Mozilla/5.0 (PlayStation; PlayStation 4/12.02) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.4 Safari/605.1.15",
    apiOrigin: MUSIC_ORIGIN, signatureTimestamp: true, embedded: true,
  },
  TVHTML5: {
    clientName: "TVHTML5", clientVersion: "7.20260707.07.00", clientId: "7",
    userAgent: "Mozilla/5.0(SMART-TV; Linux; Tizen 4.0.0.2) AppleWebkit/605.1.15 (KHTML, like Gecko) SamsungBrowser/9.2 TV Safari/605.1.15",
    apiOrigin: MUSIC_ORIGIN, signatureTimestamp: true,
  },
  ANDROID_CREATOR: {
    clientName: "ANDROID_CREATOR", clientVersion: "25.03.101", clientId: "14",
    userAgent: "com.google.android.apps.youtube.creator/25.03.101 (Linux; U; Android 15; en_US; Pixel 9 Pro Fold; Build/AP3A.241005.015.A2; Cronet/132.0.6779.0)",
    apiOrigin: MUSIC_ORIGIN, signatureTimestamp: true,
    context: {
      osName: "Android", osVersion: "15", deviceMake: "Google", deviceModel: "Pixel 9 Pro Fold", androidSdkVersion: "35",
    },
  },
};

type PlayerPayload = {
  context?: { client?: Record<string, unknown>; user?: Record<string, unknown>; thirdParty?: unknown };
  playbackContext?: unknown;
  videoId?: unknown;
  [key: string]: unknown;
};

function playerContext(profile: PlayerProfile, original: Record<string, unknown> | undefined, visitorData?: string, videoId?: string) {
  return {
    client: {
      hl: typeof original?.hl === "string" ? original.hl : "en",
      gl: typeof original?.gl === "string" ? original.gl : "US",
      ...profile.context,
      clientName: profile.clientName,
      clientVersion: profile.clientVersion,
      ...(visitorData ? { visitorData } : {}),
    },
    user: {},
    ...(profile.embedded ? { thirdParty: { embedUrl: `https://www.youtube.com/watch?v=${videoId ?? ""}` } } : {}),
  };
}

function playerHeaders(original: Headers, profile: PlayerProfile, visitorData?: string) {
  const headers = new Headers(original);
  headers.set("Accept", "application/json");
  headers.set("Accept-Language", "en-US,en;q=0.9");
  headers.set("Cache-Control", "no-cache");
  headers.set("Content-Type", "application/json");
  headers.set("User-Agent", profile.userAgent);
  headers.set("X-Goog-Api-Format-Version", profile.apiFormatVersion ?? "1");
  headers.set("X-YouTube-Client-Name", profile.clientId);
  headers.set("X-YouTube-Client-Version", profile.clientVersion);
  headers.delete("Origin");
  if (profile.native) {
    headers.delete("Referer");
    headers.delete("X-Origin");
  } else {
    headers.set("X-Origin", profile.apiOrigin);
    headers.set("Referer", `${profile.apiOrigin}/`);
  }
  if (visitorData) headers.set("X-Goog-Visitor-Id", visitorData);
  else headers.delete("X-Goog-Visitor-Id");
  return headers;
}

/** Match Mochy's current native/web player contracts instead of youtubei.js's stale presets. */
export function createYoutubeFetch(fetcher: typeof fetch = fetch): typeof fetch {
  let visitorPromise: Promise<string | undefined> | null = null;
  const mintVisitor = () => {
    if (!visitorPromise) {
      visitorPromise = (async () => {
        try {
          const profile = PLAYER_PROFILES.VISIONOS;
          const response = await fetcher("https://www.youtube.com/youtubei/v1/visitor_id?prettyPrint=false", {
            method: "POST",
            headers: playerHeaders(new Headers(), profile),
            body: JSON.stringify({ context: playerContext(profile, undefined) }),
            signal: AbortSignal.timeout(15_000),
          });
          if (!response.ok) return undefined;
          const payload = await response.json() as { responseContext?: { visitorData?: unknown } };
          return typeof payload.responseContext?.visitorData === "string" ? payload.responseContext.visitorData : undefined;
        } catch {
          return undefined;
        }
      })();
    }
    return visitorPromise;
  };

  return async (input, init) => {
    const inputUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(inputUrl);
    if (url.hostname === "www.youtube.com" && url.pathname === "/youtubei/v1/player" && typeof init?.body === "string") {
      const payload = JSON.parse(init.body) as PlayerPayload;
      const clientName = payload.context?.client?.clientName;
      const profile = typeof clientName === "string" ? PLAYER_PROFILES[clientName] : undefined;
      if (profile) {
        const originalVisitor = payload.context?.client?.visitorData;
        const visitorData = profile.native
          ? await mintVisitor()
          : typeof originalVisitor === "string" ? originalVisitor : undefined;
        const originalHeaders = new Headers(init.headers ?? (input instanceof Request ? input.headers : undefined));
        const headers = playerHeaders(originalHeaders, profile, visitorData);
        const body: PlayerPayload = {
          ...payload,
          context: playerContext(profile, payload.context?.client, visitorData, typeof payload.videoId === "string" ? payload.videoId : undefined),
        };
        if (profile.signatureTimestamp) {
          const playback = payload.playbackContext as { contentPlaybackContext?: { signatureTimestamp?: unknown } } | undefined;
          const signatureTimestamp = playback?.contentPlaybackContext?.signatureTimestamp;
          if (typeof signatureTimestamp === "number") {
            body.playbackContext = { contentPlaybackContext: { signatureTimestamp, html5Preference: "HTML5_PREF_WANTS" } };
          } else delete body.playbackContext;
        } else delete body.playbackContext;
        const apiOrigin = new URL(profile.apiOrigin);
        url.protocol = apiOrigin.protocol;
        url.host = apiOrigin.host;
        url.pathname = "/youtubei/v1/player";
        url.search = "";
        url.searchParams.set("prettyPrint", "false");
        const response = await fetcher(url, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(15_000),
        });
        if (response.ok) {
          const player = await response.clone().json().catch(() => undefined) as { playabilityStatus?: { status?: string; reason?: string }; streamingData?: unknown } | undefined;
          const status = player?.playabilityStatus?.status;
          if (status && status !== "OK") throw new Error(`${profile.clientName} ${status}: ${player?.playabilityStatus?.reason || "No reason supplied"}`.slice(0, 240));
          if (status === "OK" && !player?.streamingData) throw new Error(`${profile.clientName} OK without streaming data`);
        }
        return response;
      }
    }
    return fetcher(input, init);
  };
}

function youtubeClient() {
  if (!clientPromise) {
    clientPromise = Innertube.create({ retrieve_player: true, generate_session_locally: true, fetch: createYoutubeFetch() }).catch((error) => {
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

export async function youtubeVideoFormat(youtube: Innertube, id: string, quality: number, client: StreamClient = "VISIONOS", poToken?: string) {
  const normalizedQuality = quality === 360 ? 360 : 720;
  const token = poToken ? { po_token: poToken } : {};
  try {
    // The visual element is muted and synchronized to Adu's independent audible stream.
    return await youtube.getStreamingData(id, { type: "video", format: "mp4", quality: `${normalizedQuality}p`, client, ...token });
  } catch (error) {
    if (normalizedQuality !== 720 || !(error instanceof Error && /No matching formats/i.test(error.message))) throw error;
    return youtube.getStreamingData(id, { type: "video", format: "mp4", quality: "360p", client, ...token });
  }
}

type MintPoToken = (contentBinding: string) => Promise<string>;
const webPoTokenClients = new Set<StreamClient>(["YTMUSIC", "WEB", "TV_EMBEDDED", "TV"]);
async function mintWebPoToken(contentBinding: string) {
  const { mintYoutubePoToken } = await import("./youtube-po-token");
  return mintYoutubePoToken(contentBinding);
}

export async function resolveYoutubeFormat(youtube: Innertube, id: string, kind: StreamKind, quality: number, mintPoToken: MintPoToken = mintWebPoToken) {
  const failures: string[] = [];
  // This mirrors Mochy's working native order: VISIONOS first, then token-capable web and device fallbacks.
  for (const client of streamClients) {
    try {
      const usesWebPoToken = webPoTokenClients.has(client);
      const visitorData = youtube.session.context.client.visitorData;
      if (usesWebPoToken && !visitorData) throw new Error("no visitor ID for WebPO player token");
      // Mochy binds the player token to the guest session and the media token to this video.
      const playerPoToken = usesWebPoToken ? await mintPoToken(visitorData as string) : undefined;
      const format = kind === "audio"
        ? await youtube.getStreamingData(id, { type: "audio", format: "mp4", quality: "best", client, ...(playerPoToken ? { po_token: playerPoToken } : {}) })
        : await youtubeVideoFormat(youtube, id, quality, client, playerPoToken);
      if (format.url) {
        if (!usesWebPoToken) return { url: format.url, client };
        const mediaUrl = new URL(format.url);
        mediaUrl.searchParams.set("pot", await mintPoToken(id));
        return { url: mediaUrl.toString(), client };
      }
      failures.push(`${client}: no media URL`);
    } catch (error) {
      failures.push(`${client}: ${error instanceof Error ? error.message.slice(0, 100) : "stream unavailable"}`);
    }
  }
  throw new Error(`YouTube media unavailable (${failures.join("; ")})`);
}

export function youtubeStreamHeaders(client: StreamClient) {
  const headers: Record<string, string> = {
    Accept: "*/*",
    "Accept-Language": "en-US,en;q=0.9",
    Origin: "https://www.youtube.com",
    Referer: "https://www.youtube.com/",
    "User-Agent": WEB_USER_AGENT,
  };
  if (client === "VISIONOS") headers["User-Agent"] = VISION_OS_CLIENT.userAgent;
  if (client === "ANDROID_VR") headers["User-Agent"] = "com.google.android.apps.youtube.vr.oculus/1.65.10 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip";
  if (client === "YTSTUDIO_ANDROID") headers["User-Agent"] = "com.google.android.apps.youtube.creator/25.03.101 (Linux; U; Android 15; en_US; Pixel 9 Pro Fold; Build/AP3A.241005.015.A2; Cronet/132.0.6779.0)";
  if (client === "YTMUSIC") {
    headers.Origin = "https://music.youtube.com";
    headers.Referer = "https://music.youtube.com/";
  }
  if (client === "WEB_CREATOR") {
    headers.Origin = "https://studio.youtube.com";
    headers.Referer = "https://studio.youtube.com/";
  }
  return headers;
}

export async function youtubeStream(id: string, kind: StreamKind = "audio", quality = 720) {
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) throw new Error("Invalid YouTube video ID");
  const normalizedQuality = quality === 360 ? 360 : 720;
  const key = `${id}:${kind}:${normalizedQuality}`;
  const cached = streamCache.get(key);
  if (cached && cached.expires > Date.now() + 60_000) return { url: new URL(cached.url), headers: cached.headers };
  const youtube = await youtubeClient();
  let format: { url: string; client: StreamClient };
  try {
    format = await resolveYoutubeFormat(youtube, id, kind, normalizedQuality);
  } catch (primaryError) {
    try {
      const { youtubeOnesieUrl } = await import("./youtube-onesie");
      format = { url: await youtubeOnesieUrl(youtube, id, kind, normalizedQuality, mintWebPoToken), client: "WEB" };
    } catch (onesieError) {
      const primary = primaryError instanceof Error ? primaryError.message : "player unavailable";
      const onesie = onesieError instanceof Error ? onesieError.message.slice(0, 160) : "Onesie unavailable";
      throw new Error(`YouTube media unavailable (ONESIE: ${onesie}; standard players: ${primary})`);
    }
  }
  if (!format.url || !/^https:\/\/[^/]*googlevideo\.com\//.test(format.url)) throw new Error("YouTube did not supply a playable media URL");
  const headers = youtubeStreamHeaders(format.client);
  streamCache.set(key, { url: format.url, expires: Date.now() + 4 * 60 * 60 * 1000, headers });
  if (streamCache.size > 100) {
    const oldest = streamCache.keys().next().value;
    if (oldest) streamCache.delete(oldest);
  }
  return { url: new URL(format.url), headers };
}
