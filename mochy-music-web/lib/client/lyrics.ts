export type DisplayLyricLine = { time: number | null; text: string };

export function parseLyrics(synced?: string, plain?: string): DisplayLyricLine[] {
  if (synced?.trim()) {
    const lines: DisplayLyricLine[] = [];
    for (const raw of synced.split(/\r?\n/)) {
      const times = [...raw.matchAll(/\[(\d{1,3}):(\d{1,2}(?:\.\d{1,3})?)\]/g)];
      if (!times.length) continue;
      const text = raw.replace(/\[\d{1,3}:\d{1,2}(?:\.\d{1,3})?\]/g, "").replace(/<\d{1,3}:\d{1,2}(?:\.\d{1,3})?>/g, "").replace(/\{(?:bg|agent:[^}]+)\}/g, "").trim();
      for (const match of times) {
        const time = Number(match[1]) * 60 + Number(match[2]);
        if (Number.isFinite(time)) lines.push({ time, text: text || "♪" });
      }
    }
    if (lines.length) return lines.sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
  }
  return (plain ?? "").split(/\r?\n/).map((text) => ({ time: null, text: text.trim() })).filter((line) => line.text);
}
