import assert from "node:assert/strict";
import { YTNodes } from "youtubei.js";
import { createYoutubeFetch, normalizeYoutubeAlbum, resolveYoutubeFormat, youtubeSong, youtubeStreamHeaders, youtubeVideoFormat } from "../lib/server/youtube.ts";
import { getVideoUrl } from "../lib/data.ts";

const song = new YTNodes.MusicResponsiveListItem({
  playlistItemData: { videoId: "dQw4w9WgXcQ" },
  flexColumns: [
    { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: "Never Gonna Give You Up", navigationEndpoint: { watchEndpoint: { videoId: "dQw4w9WgXcQ", watchEndpointMusicSupportedConfigs: { watchEndpointMusicConfig: { musicVideoType: "MUSIC_VIDEO_TYPE_ATV" } } } } }] } } },
    { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [
      { text: "Rick Astley", navigationEndpoint: { browseEndpoint: { browseId: "UCuAXFkgsw1L7xaCfnd5JJOw" } } },
      { text: " • " },
      { text: "Whenever You Need Somebody", navigationEndpoint: { browseEndpoint: { browseId: "MPREb_testAlbum123" } } },
      { text: " • " }, { text: "3:33" },
    ] } } },
  ],
  thumbnail: { musicThumbnailRenderer: { thumbnail: { thumbnails: [{ url: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg" }] } } },
});
const normalized = youtubeSong(song);
assert.ok(normalized);
assert.equal(normalized.id, "youtube:dQw4w9WgXcQ");
assert.equal(normalized.mediaKind, "youtube");
assert.equal(normalized.playbackType, "full");
assert.equal(normalized.duration, 213);
assert.equal(normalized.artist, "Rick Astley");
assert.equal(normalized.collectionId, "youtube-collection-MPREb_testAlbum123");
assert.equal(normalized.videoUrl, undefined);
assert.match(normalized.audioUrl, /^\/api\/music\/stream\/youtube\//);
assert.match(normalized.artworkUrl, /^\/api\/music\/artwork\/youtube\?url=/);
console.log("PASS YouTube song metadata, identity, album, artwork, and audio route");
song.thumbnail = undefined;
assert.match(youtubeSong(song).artworkUrl, /i\.ytimg\.com%2Fvi%2FdQw4w9WgXcQ%2Fhqdefault\.jpg/);
console.log("PASS missing song thumbnails use the official YouTube video artwork fallback");

const video = new YTNodes.MusicResponsiveListItem({
  navigationEndpoint: { watchEndpoint: { videoId: "dQw4w9WgXcQ" } },
  flexColumns: [
    { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: "Never Gonna Give You Up (Official Video)", navigationEndpoint: { watchEndpoint: { videoId: "dQw4w9WgXcQ", watchEndpointMusicSupportedConfigs: { watchEndpointMusicConfig: { musicVideoType: "MUSIC_VIDEO_TYPE_OMV" } } } } }] } } },
    { musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: "Rick Astley", navigationEndpoint: { browseEndpoint: { browseId: "UCuAXFkgsw1L7xaCfnd5JJOw" } } }, { text: " • 4:04" }] } } },
  ],
});
const normalizedVideo = youtubeSong(video);
assert.ok(normalizedVideo);
assert.equal(normalizedVideo.videoUrl, "/api/music/stream/youtube/dQw4w9WgXcQ?kind=video&quality=720");
assert.equal(getVideoUrl(normalizedVideo, 360), "/api/music/stream/youtube/dQw4w9WgXcQ?kind=video&quality=360");
assert.match(normalizedVideo.sourceLabel, /official video/);
console.log("PASS official-video detection and quality-specific same-origin route");
video.flex_columns[0].title.runs[0].endpoint.payload.watchEndpointMusicSupportedConfigs.watchEndpointMusicConfig.musicVideoType = "MUSIC_VIDEO_TYPE_UGC";
assert.equal(youtubeSong(video).sourceLabel, "YouTube Music · video");
console.log("PASS user uploads are not mislabelled as official videos");

const album = normalizeYoutubeAlbum({
  header: { title: { toString: () => "Fixture Album" }, strapline_text_one: { toString: () => "Fixture Artist" }, thumbnail: null },
  contents: [video],
}, "MPREb_fixtureAlbum");
assert.equal(album.artist, "Fixture Artist");
assert.equal(album.songs[0].album, "Fixture Album");
assert.equal(album.songs[0].collectionId, "youtube-collection-MPREb_fixtureAlbum");
assert.ok(album.songs[0].artworkUrl);
console.log("PASS album tracks inherit opened album identity, collection routing, and artwork");

const nonMusic = new YTNodes.MusicResponsiveListItem({ flexColumns: [{ musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: "Unrelated upload" }] } } }] });
assert.equal(youtubeSong(nonMusic), null);
console.log("PASS unrelated/non-music parser items are not substituted");

const formatRequests = [];
const formats = {
  async getStreamingData(id, options) {
    formatRequests.push({ id, options });
    if (options.quality === "720p") throw new Error("No matching formats found");
    return { url: "https://rr1.googlevideo.com/fixture" };
  },
};
await youtubeVideoFormat(formats, "dQw4w9WgXcQ", 720);
assert.deepEqual(formatRequests.map((request) => request.options.quality), ["720p", "360p"]);
assert.ok(formatRequests.every((request) => request.options.type === "video" && request.options.format === "mp4" && request.options.client === "VISIONOS"));
await assert.rejects(() => youtubeVideoFormat({ getStreamingData: async () => { throw new Error("LOGIN_REQUIRED"); } }, "dQw4w9WgXcQ", 720), /LOGIN_REQUIRED/);
console.log("PASS YouTube VISIONOS quality labels, muted visual selection, 360p fallback, and non-format error propagation");

const clientWalk = [];
const tokenBindings = [];
const resolved = await resolveYoutubeFormat({
  session: { context: { client: { visitorData: "fixture-visitor" } } },
  getStreamingData: async (id, options) => {
    clientWalk.push(options.client);
    if (options.client === "VISIONOS") throw new Error("Streaming data not available");
    assert.equal(options.po_token, "token-fixture-visitor");
    return { url: "https://rr1.googlevideo.com/fixture" };
  },
}, "dQw4w9WgXcQ", "audio", 720, async (binding) => {
  tokenBindings.push(binding);
  return `token-${binding}`;
});
assert.equal(new URL(resolved.url).searchParams.get("pot"), "token-dQw4w9WgXcQ");
assert.deepEqual(clientWalk, ["VISIONOS", "YTMUSIC"]);
assert.deepEqual(tokenBindings, ["fixture-visitor", "dQw4w9WgXcQ"]);
assert.equal(resolved.client, "YTMUSIC");
console.log("PASS Mochy-compatible VISIONOS-first walk and separate visitor/video WebPO token bindings");

const nativeRequests = [];
const nativeFetch = createYoutubeFetch(async (input, init) => {
  const request = new Request(input, init);
  nativeRequests.push({ url: request.url, headers: request.headers, body: await request.clone().text() });
  if (new URL(request.url).pathname.endsWith("/visitor_id")) return Response.json({ responseContext: { visitorData: "native-visitor" } });
  return Response.json({ playabilityStatus: { status: "OK" }, streamingData: { adaptiveFormats: [] } });
});
await nativeFetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false&alt=json", {
  method: "POST",
  headers: { Origin: "https://www.youtube.com", Referer: "https://www.youtube.com/", "X-Origin": "https://www.youtube.com" },
  body: JSON.stringify({ context: { client: { clientName: "VISIONOS", hl: "en", gl: "US", browserName: "Chrome" }, user: { lockedSafetyMode: false } }, videoId: "dQw4w9WgXcQ", playbackContext: { contentPlaybackContext: { signatureTimestamp: 123 } } }),
});
assert.equal(nativeRequests.length, 2);
const playerRequest = nativeRequests[1];
const playerBody = JSON.parse(playerRequest.body);
assert.equal(new URL(playerRequest.url).search, "?prettyPrint=false");
assert.equal(playerBody.context.client.clientVersion, "1.04");
assert.equal(playerBody.context.client.clientScreen, "WATCH");
assert.equal(playerBody.context.client.deviceModel, "RealityDevice17,1");
assert.equal(playerBody.context.client.visitorData, "native-visitor");
assert.equal(playerBody.context.client.browserName, undefined);
assert.equal(playerBody.playbackContext, undefined);
assert.match(playerRequest.headers.get("user-agent"), /^com\.google\.visionos\.youtube\/1\.04/);
assert.equal(playerRequest.headers.get("x-goog-api-format-version"), "2");
assert.equal(playerRequest.headers.get("x-goog-visitor-id"), "native-visitor");
assert.equal(playerRequest.headers.get("origin"), null);
assert.equal(playerRequest.headers.get("referer"), null);
assert.equal(playerRequest.headers.get("x-origin"), null);
await nativeFetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false&alt=json", {
  method: "POST",
  body: JSON.stringify({ context: { client: { clientName: "WEB_REMIX", hl: "en", gl: "US", visitorData: "web-visitor", browserName: "Chrome" } }, videoId: "dQw4w9WgXcQ", playbackContext: { contentPlaybackContext: { signatureTimestamp: 456, lactMilliseconds: "-1" } } }),
});
const remixRequest = nativeRequests[2];
const remixBody = JSON.parse(remixRequest.body);
assert.equal(new URL(remixRequest.url).origin, "https://music.youtube.com");
assert.equal(remixBody.context.client.clientVersion, "1.20260707.12.00");
assert.equal(remixBody.context.client.visitorData, "web-visitor");
assert.equal(remixBody.context.client.browserName, undefined);
assert.deepEqual(remixBody.playbackContext, { contentPlaybackContext: { signatureTimestamp: 456, html5Preference: "HTML5_PREF_WANTS" } });
assert.equal(remixRequest.headers.get("x-youtube-client-name"), "67");
assert.equal(remixRequest.headers.get("x-origin"), "https://music.youtube.com");
assert.equal(remixRequest.headers.get("referer"), "https://music.youtube.com/");
assert.equal(remixRequest.headers.get("origin"), null);
console.log("PASS native VISIONOS and current WEB_REMIX contexts, visitors, endpoints, headers, and playback payloads match the Android client");

const refusedFetch = createYoutubeFetch(async (input) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.pathname.endsWith("/visitor_id")) return Response.json({ responseContext: { visitorData: "native-visitor" } });
  return Response.json({ playabilityStatus: { status: "LOGIN_REQUIRED", reason: "Sign in to confirm you’re not a bot" } });
});
await assert.rejects(() => refusedFetch("https://www.youtube.com/youtubei/v1/player", {
  method: "POST",
  body: JSON.stringify({ context: { client: { clientName: "VISIONOS" } }, videoId: "dQw4w9WgXcQ" }),
}), /VISIONOS LOGIN_REQUIRED: Sign in to confirm you’re not a bot/);
console.log("PASS native player failures retain YouTube's playability reason");

const visionHeaders = youtubeStreamHeaders("VISIONOS");
assert.match(visionHeaders["User-Agent"], /^com\.google\.visionos\.youtube\/1\.04/);
assert.equal(visionHeaders.Origin, "https://www.youtube.com");
const musicHeaders = youtubeStreamHeaders("YTMUSIC");
assert.equal(musicHeaders.Origin, "https://music.youtube.com");
assert.equal(musicHeaders.Referer, "https://music.youtube.com/");
console.log("PASS googlevideo requests retain the resolved client's required origin and user agent");
