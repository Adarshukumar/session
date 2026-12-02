import assert from "node:assert/strict";
import { deezerPreviewUrl, deezerTracks, getDeezerCollection, normalizeDeezer } from "../lib/server/deezer.ts";

const track = {
  id: 1198282232,
  readable: true,
  title: "Nashe Si Chadh Gayi",
  title_short: "Nashe Si Chadh Gayi",
  duration: 237,
  preview: "https://cdnt-preview.dzcdn.net/api/example.mp3?hdnea=signed",
  link: "https://www.deezer.com/track/1198282232",
  artist: { id: 873627, name: "Caralisa Monteiro" },
  album: { id: 197823452, title: "Befikre", cover_xl: "https://cdn-images.dzcdn.net/images/cover/example/1000x1000.jpg" },
};
const song = normalizeDeezer(track);
assert.ok(song);
assert.equal(song.id, "deezer-1198282232");
assert.equal(song.mediaKind, "deezer");
assert.equal(song.playbackType, "preview");
assert.equal(song.duration, 30);
assert.equal(song.originalDuration, 237);
assert.equal(song.audioUrl, "/api/music/stream/deezer/1198282232");
assert.equal(song.sourceLabel, "Deezer · 30-second preview");
assert.equal(normalizeDeezer({ ...track, readable: false }), null);
assert.equal(normalizeDeezer({ ...track, preview: undefined }), null);
console.log("PASS Deezer normalization preserves identity and honestly labels playable previews");

const requests = [];
const fetcher = async (input, init) => {
  const request = new Request(input, init);
  requests.push(request.url);
  if (request.url.includes("/search?")) return Response.json({ data: [track, { ...track, id: 2, preview: null }] });
  if (request.url.includes("/album/")) return Response.json({ id: 197823452, title: "Befikre", release_date: "2016-12-09", cover_xl: track.album.cover_xl, artist: track.artist, tracks: { data: [{ ...track, album: undefined }] } });
  return Response.json(track);
};
const songs = await deezerTracks("Arijit Singh", 5, 120, fetcher);
assert.equal(songs.length, 1);
assert.match(requests[0], /q=Arijit\+Singh/);
const preview = await deezerPreviewUrl("1198282232", fetcher);
assert.equal(preview.hostname, "cdnt-preview.dzcdn.net");
await assert.rejects(() => deezerPreviewUrl("../private", fetcher), /Invalid Deezer track ID/);
const collection = await getDeezerCollection("197823452", fetcher);
assert.equal(collection.songs.length, 1);
assert.equal(collection.songs[0].album, "Befikre");
assert.equal(collection.songs[0].releaseDate, "2016-12-09");
console.log("PASS Deezer search and album routes preserve playable previews and collection metadata");

const untrusted = async () => Response.json({ ...track, preview: "https://example.com/private.mp3" });
await assert.rejects(() => deezerPreviewUrl("1198282232", untrusted), /Untrusted Deezer preview host/);
const unavailable = async () => Response.json({ ...track, readable: false });
await assert.rejects(() => deezerPreviewUrl("1198282232", unavailable), /preview not found/);
console.log("PASS Deezer stream resolution rejects untrusted hosts and unreadable tracks");
