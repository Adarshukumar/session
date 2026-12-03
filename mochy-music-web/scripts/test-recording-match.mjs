import assert from "node:assert/strict";
import { attachVideoChoices, cleanRecordingTitle, isUnrelatedCompilation, normalizeRecordingText, scoreRecordingCandidate } from "../lib/recording-match.ts";
import { adjustedLyricPosition, clampLyricOffset, lyricTimingKey, positionForLyricLine, sanitizeLyricOffsets } from "../lib/client/lyric-timing.ts";
import { canCleanArtwork } from "../lib/client/artwork-cleanup.ts";

const target = { id: "dQw4w9WgXcQ", title: "Never Gonna Give You Up", artist: "Rick Astley", duration: 213 };
const accepted = (title, extra = {}) => scoreRecordingCandidate({ id: "aaaaaaaaaaa", title, artist: "Rick Astley", duration: 214, ...extra }, target);
const rejected = (title, extra = {}) => scoreRecordingCandidate({ id: "bbbbbbbbbbb", title, artist: "Rick Astley", duration: 214, ...extra }, target);

assert.equal(normalizeRecordingText("  Beyoncé—TEXAS   HOLD ’EM "), "beyonce texas hold em");
assert.equal(cleanRecordingTitle("Never Gonna Give You Up (4K Official Music Video)"), "Never Gonna Give You Up");
assert.equal(accepted("Never Gonna Give You Up (4K Official Music Video)").accepted, true);
assert.equal(accepted("Never Gonna Give You Up", { artist: "Rick Astley - Topic" }).accepted, true);
assert.ok(accepted("Never Gonna Give You Up (Official Video)", { official: true }).score > accepted("Never Gonna Give You Up").score);
console.log("PASS exact recording, provider descriptors, Topic channels, and official signals");

for (const [name, candidate] of [
  ["unrelated artist", { ...target, id: "bbbbbbbbbbb", artist: "Unrelated Singer" }],
  ["cover", { ...target, id: "bbbbbbbbbbb", title: "Never Gonna Give You Up (Cover)" }],
  ["reaction", { ...target, id: "bbbbbbbbbbb", title: "Never Gonna Give You Up REACTION" }],
  ["karaoke", { ...target, id: "bbbbbbbbbbb", title: "Never Gonna Give You Up Karaoke Version" }],
  ["lyric-only", { ...target, id: "bbbbbbbbbbb", title: "Never Gonna Give You Up Lyrics" }],
  ["live", { ...target, id: "bbbbbbbbbbb", title: "Never Gonna Give You Up Live 2008" }],
  ["acoustic", { ...target, id: "bbbbbbbbbbb", title: "Never Gonna Give You Up Acoustic" }],
  ["remix", { ...target, id: "bbbbbbbbbbb", title: "Never Gonna Give You Up Club Remix" }],
  ["shorts", { ...target, id: "bbbbbbbbbbb", title: "Never Gonna Give You Up #shorts" }],
  ["incompatible duration", { ...target, id: "bbbbbbbbbbb", duration: 640 }],
]) {
  const score = scoreRecordingCandidate(candidate, target);
  assert.equal(score.accepted, false, `${name} must not be accepted: ${JSON.stringify(score)}`);
}
console.log("PASS unrelated artists, covers, reactions, karaoke, lyrics, live/acoustic/remix edits, shorts, and durations are rejected");

const love = { id: "ccccccccccc", title: "Love", artist: "Fixture Artist", duration: 200 };
assert.equal(scoreRecordingCandidate({ ...love, id: "ddddddddddd", title: "Love Story" }, love).accepted, false);
assert.equal(scoreRecordingCandidate({ ...love, id: "ddddddddddd", title: "Another Song" }, love).accepted, false);
assert.equal(rejected("Never Gonna Give You Up (Official Video)", { artist: "Rick Astley Fan Channel" }).accepted, false);
console.log("PASS short-title substring collisions and fan channels cannot impersonate recording identity");

const song = (id, title = target.title, artist = target.artist, duration = target.duration, extra = {}) => ({
  id: `youtube:${id}`, title, artist, duration, originalDuration: duration, mediaKind: "youtube",
  audioUrl: "fixture", videoUrl: `https://www.youtube.com/watch?v=${id}`, externalUrl: `https://www.youtube.com/watch?v=${id}`,
  sourceLabel: extra.official ? "YouTube Music · official video" : "YouTube Music", ...extra,
});
const primary = song(target.id);
const matched = attachVideoChoices(primary, [
  song("eeeeeeeeeee", "Never Gonna Give You Up (Official Video)", target.artist, 214, { official: true }),
  song("fffffffffff", "Never Gonna Give You Up Karaoke"),
  song("ggggggggggg", "Never Gonna Give You Up", "Somebody Else"),
  song("hhhhhhhhhhh", "Never Gonna Give You Up", target.artist, 214, { mediaKind: "local" }),
  song("eeeeeeeeeee", "Never Gonna Give You Up (Official Video)", target.artist, 214, { official: true }),
]);
assert.equal(matched.videoChoices.length, 2);
assert.equal(matched.videoChoices[0].id, target.id, "The provider-identified primary stays the dependable default");
assert.equal(matched.videoChoices[1].id, "eeeeeeeeeee");
assert.equal(new Set(matched.videoChoices.map((choice) => choice.id)).size, 2);
console.log("PASS alternate choices are per song, deduplicated, YouTube-only, and never include wrong recordings");

assert.equal(isUnrelatedCompilation({ title: "Top 50 Hits 2026", artist: "Various", duration: 4000 }, "pop"), true);
assert.equal(isUnrelatedCompilation({ title: "Best Rick Astley Songs", artist: "Rick Astley", duration: 2400 }, "Never Gonna Give You Up"), true);
assert.equal(isUnrelatedCompilation({ title: "Never Gonna Give You Up", artist: "Rick Astley", duration: 213 }, "Rick Astley"), false);
console.log("PASS compilations are excluded without excluding an ordinary recording");

const songKey = lyricTimingKey("youtube:dQw4w9WgXcQ", "dQw4w9WgXcQ");
const videoKey = lyricTimingKey("youtube:dQw4w9WgXcQ", "eeeeeeeeeee");
assert.notEqual(songKey, videoKey, "Each video edit needs an independent lyric correction");
assert.equal(adjustedLyricPosition(100, 2.5), 102.5);
assert.equal(adjustedLyricPosition(1, -5), 0);
assert.equal(positionForLyricLine(100, 2.5), 97.5);
assert.equal(positionForLyricLine(1, 5), 0);
assert.equal(clampLyricOffset(100), 30);
assert.equal(clampLyricOffset(-100), -30);
assert.deepEqual(sanitizeLyricOffsets({ [songKey]: 1.26, [videoKey]: -2, invalid: 3, bad: "4" }), { [songKey]: 1.5, [videoKey]: -2 });
console.log("PASS lyric offset identity, active-line adjustment, inverse seeking, clamping, and storage validation");

assert.equal(canCleanArtwork("/api/music/artwork/youtube?url=fixture"), true);
assert.equal(canCleanArtwork("https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg"), true);
assert.equal(canCleanArtwork("https://example.com/unrelated.jpg"), false);
assert.equal(canCleanArtwork("javascript:alert(1)"), false);
console.log("PASS artwork cleanup is restricted to trusted recording artwork sources");
