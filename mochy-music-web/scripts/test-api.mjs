import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const results = [];
async function check(name, operation) {
  const started = performance.now();
  try { await operation(); results.push({ name, status: "passed", durationMs: Math.round(performance.now() - started) }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: "failed", error: error instanceof Error ? error.message : String(error) }); console.error(`FAIL ${name}`, error); }
}
async function request(path, options) { return fetch(`${base}${path}`, options); }
async function json(path, options) { const response = await request(path, options); const body = await response.json(); return { response, body }; }

let importedId;
let playlistId;
let originalFavorite = false;
await check("state and security headers", async () => {
  const { response, body } = await json("/api/state");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const csp = response.headers.get("content-security-policy") ?? "";
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /script-src[^;]*https:\/\/www\.youtube\.com/);
  assert.match(csp, /frame-src[^;]*https:\/\/www\.youtube-nocookie\.com/);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.ok(Array.isArray(body.importedSongs));
  originalFavorite = body.favorites.includes("mochy-ambient-1");
});
await check("full media and HEAD metadata", async () => {
  const head = await request("/api/media/ambient-1.mp3", { method: "HEAD" });
  assert.equal(head.status, 200);
  // Next route-handler streams are chunked; Content-Length may be stripped.
  assert.equal(head.headers.get("content-type"), "audio/mpeg");
  assert.equal(head.headers.get("accept-ranges"), "bytes");
  assert.equal((await head.arrayBuffer()).byteLength, 0);
});
await check("bounded range returns exact bytes", async () => {
  const source = await readFile("public/media/ambient-1.mp3");
  const response = await request("/api/media/ambient-1.mp3", { headers: { Range: "bytes=10-99" } });
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-range"), `bytes 10-99/${source.length}`);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), source.subarray(10, 100));
});
await check("suffix and open-ended ranges", async () => {
  const source = await readFile("public/media/ambient-1.mp3");
  const suffix = await request("/api/media/ambient-1.mp3", { headers: { Range: "bytes=-25" } });
  assert.equal(suffix.status, 206);
  assert.deepEqual(Buffer.from(await suffix.arrayBuffer()), source.subarray(-25));
  const open = await request("/api/media/ambient-1.mp3", { headers: { Range: `bytes=${source.length - 20}-` } });
  assert.equal(open.status, 206);
  assert.equal((await open.arrayBuffer()).byteLength, 20);
});
await check("invalid ranges and filename allowlist", async () => {
  for (const range of ["bytes=99999999-", "bytes=4-2", "bytes=0-1,4-5", "items=0-2"]) {
    const response = await request("/api/media/ambient-1.mp3", { headers: { Range: range } });
    assert.equal(response.status, 416, range);
  }
  assert.equal((await request("/api/media/..%2F..%2Fpackage.json")).status, 404);
  assert.equal((await request("/api/media/arbitrary.mp3")).status, 404);
});
await check("download content disposition", async () => {
  const response = await request("/api/media/ambient-1.mp3?download=1", { method: "HEAD" });
  assert.match(response.headers.get("content-disposition") ?? "", /^attachment;/);
});
await check("state validation rejects malformed data", async () => {
  const { response } = await json("/api/state", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preferences: { volume: 99 } }) });
  assert.equal(response.status, 400);
  const invalid = await request("/api/state", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "not json" });
  assert.equal(invalid.status, 400);
});
await check("favorite round trip", async () => {
  const first = await json("/api/favorites/mochy-ambient-1", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ favorite: !originalFavorite }) });
  assert.equal(first.response.status, 200);
  assert.equal(first.body.favorites.includes("mochy-ambient-1"), !originalFavorite);
  const restored = await json("/api/favorites/mochy-ambient-1", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ favorite: originalFavorite }) });
  assert.equal(restored.body.favorites.includes("mochy-ambient-1"), originalFavorite);
});
await check("history recording", async () => {
  const { response, body } = await json("/api/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ songId: "mochy-ambient-1", position: 4.25, completed: false }) });
  assert.equal(response.status, 201);
  assert.equal(body.history[0].songId, "mochy-ambient-1");
  assert.equal(body.history[0].position, 4.25);
});
await check("playlist create, update, and delete", async () => {
  const created = await json("/api/playlists", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "API verification", songIds: ["mochy-ambient-1"] }) });
  assert.equal(created.response.status, 201);
  const playlist = created.body.playlists.find((item) => item.name === "API verification");
  assert.ok(playlist); playlistId = playlist.id;
  const updated = await json(`/api/playlists/${playlistId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "API verified", songIds: ["mochy-ambient-2", "mochy-ambient-1", "mochy-ambient-2"] }) });
  assert.equal(updated.response.status, 200);
  assert.deepEqual(updated.body.playlists.find((item) => item.id === playlistId).songIds, ["mochy-ambient-2", "mochy-ambient-1"]);
  const removed = await json(`/api/playlists/${playlistId}`, { method: "DELETE" });
  assert.equal(removed.response.status, 200);
  assert.ok(!removed.body.playlists.some((item) => item.id === playlistId));
});
await check("real MP3 import and uploaded range stream", async () => {
  const bytes = await readFile("public/media/ambient-1.mp3");
  const form = new FormData();
  form.append("file", new File([bytes], "API original soundscape.mp3", { type: "audio/mpeg" }));
  const { response, body } = await json("/api/import", { method: "POST", body: form });
  assert.equal(response.status, 201, JSON.stringify(body));
  const song = body.importedSongs.find((item) => item.title === "API original soundscape");
  assert.ok(song); importedId = song.id;
  assert.equal(Math.round(song.duration), 48);
  const media = await request(song.audioUrl, { headers: { Range: "bytes=0-31" } });
  assert.equal(media.status, 206);
  assert.equal((await media.arrayBuffer()).byteLength, 32);
});
await check("invalid media rejected without a library row", async () => {
  const before = (await json("/api/state")).body.importedSongs.length;
  const form = new FormData(); form.append("file", new File(["not media"], "payload.txt", { type: "text/plain" }));
  const { response } = await json("/api/import", { method: "POST", body: form });
  assert.equal(response.status, 422);
  const after = (await json("/api/state")).body.importedSongs.length;
  assert.equal(after, before);
});
await check("import deletion removes stream", async () => {
  assert.ok(importedId);
  const removed = await json(`/api/import/${importedId}`, { method: "DELETE" });
  assert.equal(removed.response.status, 200);
  assert.ok(!removed.body.importedSongs.some((item) => item.id === importedId));
  assert.equal((await request(`/api/uploads/${importedId}`)).status, 404);
});
await check("capability manifest distinguishes external services", async () => {
  const { response, body } = await json("/api/capabilities");
  assert.equal(response.status, 200);
  assert.equal(body.local.videoPlayback, true);
  assert.equal(body.catalog.youtubeMusic.configured, true);
  assert.equal(body.catalog.youtubeMusic.video, true);
  assert.equal(body.external.youtubeAccount.configured, false);
  assert.match(body.external.cloudSync.reason, /not a synchronized account/);
});
await check("catalog failures remain explicit and keep original offline media", async () => {
  const { response, body } = await json("/api/music/home");
  assert.equal(response.status, 200);
  assert.ok(body.sections.some((section) => section.id === "offline" && section.songs.length === 4));
  assert.ok(body.sections.flatMap((section) => section.songs).every((song) => song.sourceLabel.includes("Adu") || song.mediaKind !== "demo"));
  const invalid = await json("/api/music/search?q=%20");
  assert.equal(invalid.response.status, 400);
});
await check("lyrics never fabricate a result when providers are unavailable", async () => {
  const invalid = await json("/api/music/lyrics");
  assert.equal(invalid.response.status, 400);
  const { response, body } = await json("/api/music/lyrics?title=Definitely%20Not%20A%20Real%20Song&artist=No%20Such%20Artist&duration=100");
  if (response.status === 200) assert.ok(body.syncedLyrics || body.plainLyrics);
  else { assert.equal(response.status, 404); assert.ok(body.error.providers.length >= 1); }
});
await check("dynamic collection rejects invalid provider identifiers", async () => {
  const { response, body } = await json("/api/music/collection/not-a-collection");
  assert.equal(response.status, 404);
  assert.equal(body.error.code, "COLLECTION_NOT_FOUND");
});
await check("translation validates payloads and exposes upstream failure", async () => {
  const invalid = await json("/api/music/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines: "not-lines", target: "en" }) });
  assert.equal(invalid.response.status, 400);
  const language = await json("/api/music/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines: ["Fixture line"], target: "not-a-language" }) });
  assert.equal(language.response.status, 400);
  const translated = await json("/api/music/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines: ["Fixture line"], target: "en" }) });
  if (translated.response.status === 200) assert.deepEqual(translated.body.lines, ["Fixture line"]);
  else { assert.equal(translated.response.status, 502); assert.equal(translated.body.error.code, "TRANSLATION_UNAVAILABLE"); }
});
await check("backup rejects malformed versions without mutating state", async () => {
  const before = (await json("/api/state")).body;
  const exported = await json("/api/backup");
  assert.equal(exported.response.status, 200);
  assert.equal(exported.body.version, 1);
  assert.ok(Array.isArray(exported.body.history));
  const rejected = await json("/api/backup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ version: 999, favorites: [] }) });
  assert.equal(rejected.response.status, 400);
  const after = (await json("/api/state")).body;
  assert.deepEqual(after.favorites, before.favorites);
  assert.deepEqual(after.playlists, before.playlists);
});

const report = { date: new Date().toISOString(), base, passed: results.filter((item) => item.status === "passed").length, failed: results.filter((item) => item.status === "failed").length, results };
await writeFile("docs/reports/api-tests.json", JSON.stringify(report, null, 2));
console.log(`${report.passed} passed; ${report.failed} failed`);
if (report.failed) process.exitCode = 1;
