export const MAX_LYRIC_OFFSET = 30;

export function clampLyricOffset(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.max(-MAX_LYRIC_OFFSET, Math.min(MAX_LYRIC_OFFSET, value)) * 2) / 2;
}

/** A video edit gets its own correction; the song's other uploads remain unchanged. */
export function lyricTimingKey(songId: string, recordingId: string) {
  return `${songId.slice(0, 160)}::${recordingId.slice(0, 160)}`;
}

export function sanitizeLyricOffsets(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {} as Record<string, number>;
  const entries = Object.entries(value).flatMap(([key, offset]) => key.length <= 321 && key.includes("::") && typeof offset === "number"
    ? [[key, clampLyricOffset(offset)] as const] : []);
  return Object.fromEntries(entries.slice(-100)) as Record<string, number>;
}

/** Positive values make late lyrics appear earlier; negative values delay early lyrics. */
export function adjustedLyricPosition(position: number, offset: number) {
  return Math.max(0, position + clampLyricOffset(offset));
}

/** Convert a lyric timestamp back into the selected recording's own clock. */
export function positionForLyricLine(lineTime: number, offset: number) {
  return Math.max(0, lineTime - clampLyricOffset(offset));
}
