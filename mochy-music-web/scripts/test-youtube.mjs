import assert from "node:assert/strict";
import { YTNodes } from "youtubei.js";
import { youtubeSong, youtubeVideoFormat } from "../lib/server/youtube.ts";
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
assert.ok(formatRequests.every((request) => request.options.type === "video+audio" && request.options.format === "mp4"));
await assert.rejects(() => youtubeVideoFormat({ getStreamingData: async () => { throw new Error("LOGIN_REQUIRED"); } }, "dQw4w9WgXcQ", 720), /LOGIN_REQUIRED/);
console.log("PASS YouTube quality labels, combined audio/video selection, 360p fallback, and non-format error propagation");
