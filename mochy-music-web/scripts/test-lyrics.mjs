import assert from "node:assert/strict";
import { parseLyrics } from "../lib/client/lyrics.ts";

const synced = "[00:02.50][00:04.00]Repeated timestamp\n[00:01.25]First line\n[00:03.00]<00:03.00>Word timing\nnot a lyric timestamp";
assert.deepEqual(parseLyrics(synced), [
  { time: 1.25, text: "First line" },
  { time: 2.5, text: "Repeated timestamp" },
  { time: 3, text: "Word timing" },
  { time: 4, text: "Repeated timestamp" },
]);
assert.deepEqual(parseLyrics("[00:02.00]   "), [{ time: 2, text: "♪" }]);
assert.deepEqual(parseLyrics("", "First plain line\n\nSecond plain line"), [{ time: null, text: "First plain line" }, { time: null, text: "Second plain line" }]);
assert.deepEqual(parseLyrics("not synchronized", ""), []);
assert.deepEqual(parseLyrics(undefined, undefined), []);
console.log("PASS lyric parser: chronological sorting, repeated timestamps, word tags, instrumental markers, plain text, and empty input");
