import type { Song, VideoChoice } from "@/lib/data";

export type RecordingIdentity = {
  id: string;
  title: string;
  artist: string;
  duration: number;
  official?: boolean;
};

export type RecordingScore = {
  score: number;
  titleScore: number;
  artistScore: number;
  durationDifference: number;
  accepted: boolean;
  reasons: string[];
};

export function normalizeRecordingText(value = "") {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
}

export function cleanRecordingTitle(value = "") {
  return value
    .replace(/\s*[([](?:feat\.?|ft\.?|featuring|official|remaster(?:ed)?|radio edit|explicit|clean|lyrics?|audio|video|full video|from\b)[^\])]*[\])]/gi, "")
    .replace(/\s*[([](?=[^\])]*\b(?:official|lyrics?|lyrical|audio|video|remaster(?:ed)?|4k|8k|hd|uhd)\b)[^\])]*[\])]/gi, "")
    .replace(/\s*[-|–—]\s*(?:official|lyrics?|lyrical|audio|video|full song|full video).*$/i, "")
    .replace(/["'“”‘’]/g, "").trim();
}

function artistParts(value = "") {
  return value.split(/\s*(?:,|&|×|\band\b|\bx\b|\bfeat\.?|\bft\.?|\bfeaturing\b|\bwith\b)\s*/i)
    .map(normalizeRecordingText).filter((part) => part.length >= 2);
}

function tokenSimilarity(left: string, right: string, allowSubstring = true) {
  const a = normalizeRecordingText(left);
  const b = normalizeRecordingText(right);
  if (a === b) return 1;
  if (!a || !b) return 0;
  if (allowSubstring && ((a.length >= 4 && b.includes(a)) || (b.length >= 4 && a.includes(b)))) return 0.9;
  const aa = new Set(a.split(" "));
  const bb = new Set(b.split(" "));
  const intersection = [...aa].filter((word) => bb.has(word)).length;
  return intersection / Math.max(aa.size, bb.size, 1);
}

const unwantedVersion = /\b(?:karaoke|reaction|live|acoustic|remix|demo|radio\s+edit|extended\s+(?:mix|version)|8d\s*audio|16d\s*audio|sped\s*up|slowed|reverb|nightcore|cover|tutorial|piano\s*cover|instrumental|teaser|trailer|shorts|mashup|jukebox|1\s*hour|2\s*hour|loop|fan\s*made|ai\s*cover)\b/i;
const impersonationChannel = /\b(?:fans?|fan\s+(?:channel|page)|unofficial|tribute)\b/i;
const lyricOnly = /\b(?:lyrics?|lyrical|audio\s*only)\b/i;
const officialVideo = /\bofficial\s*(?:music\s*)?video\b|\bvideo\s*song\b|\bfull\s*video\b|\bfilm\s*version\b/i;
const compilation = /\b(?:top\s*\d*\s*hits|best\s+\w+\s+songs|trending\s+music|jukebox|nonstop|non-stop|mega\s*mix|megamix|mashup|full\s+album|dj\s+mix|back\s+to\s+back|whatsapp\s*status|ringtone|compilation|playlist\s*20\d{2}|latest\s+songs\s+20\d{2})\b/i;

export function isUnrelatedCompilation(song: Pick<Song, "title" | "artist" | "duration">, query = "") {
  const title = song.title || "";
  const artist = song.artist || "";
  const normalizedQuery = normalizeRecordingText(query);
  const match = title.match(compilation);
  if (match && !normalizedQuery.includes(normalizeRecordingText(match[0]))) return true;
  if (song.duration > 900 && !/\b(?:mix|concert|live|symphony|classical)\b/i.test(query)) return true;
  return /\b(?:status|ringtone|lyrics\s*world|lyrical\s*hub|8d\s*music|nightcore|jukebox|top\s*hits|compilation)\b/i.test(artist)
    && !normalizedQuery.includes(normalizeRecordingText(artist));
}

export function scoreRecordingCandidate(candidate: RecordingIdentity, target: RecordingIdentity): RecordingScore {
  const targetBase = normalizeRecordingText(cleanRecordingTitle(target.title));
  const candidateBase = normalizeRecordingText(cleanRecordingTitle(candidate.title));
  const candidateRaw = normalizeRecordingText(candidate.title);
  const titleScore = Math.max(tokenSimilarity(candidateBase, targetBase, false), tokenSimilarity(candidateRaw, targetBase, false));
  const targetArtists = artistParts(target.artist);
  const candidateArtists = artistParts(candidate.artist);
  const artistHit = targetArtists.some((artist) => candidateArtists.some((other) => artist === other || (Math.min(artist.length, other.length) >= 4 && (artist.includes(other) || other.includes(artist)))));
  const artistScore = artistHit ? 1 : Math.max(0, ...targetArtists.map((artist) => Math.max(0, ...candidateArtists.map((other) => tokenSimilarity(artist, other)))));
  const durationDifference = Math.abs((candidate.duration || target.duration) - target.duration);
  const reasons: string[] = [];
  let score = titleScore * 6 + artistScore * 5;
  if (candidate.official || officialVideo.test(candidate.title)) { score += 3; reasons.push("official video signal"); }
  if (impersonationChannel.test(candidate.artist) && !impersonationChannel.test(target.artist)) { score -= 6; reasons.push("fan, tribute, or unofficial channel"); }
  if (unwantedVersion.test(candidate.title) && !unwantedVersion.test(target.title)) { score -= 10; reasons.push("cover, edit, reaction, or unrelated version"); }
  if (lyricOnly.test(candidate.title) && !officialVideo.test(candidate.title)) { score -= 3; reasons.push("lyric/audio-only upload"); }
  const durationLimit = Math.max(75, target.duration * 0.35);
  if (durationDifference > durationLimit) { score -= 8; reasons.push("incompatible duration"); }
  else if (durationDifference > 30) { score -= Math.min(3, durationDifference / 30); reasons.push("different edit or intro"); }
  else if (durationDifference <= 8) { score += 1; reasons.push("matching duration"); }
  const accepted = titleScore >= 0.55 && artistScore >= 0.35 && durationDifference <= durationLimit
    && !reasons.includes("cover, edit, reaction, or unrelated version") && !reasons.includes("lyric/audio-only upload")
    && !reasons.includes("fan, tribute, or unofficial channel");
  if (!accepted && !reasons.length) reasons.push("insufficient title or artist identity");
  return { score, titleScore, artistScore, durationDifference, accepted, reasons };
}

function choiceFromSong(song: Song): VideoChoice {
  return {
    id: song.id.replace(/^youtube:/, ""),
    title: song.title,
    artist: song.artist,
    duration: song.originalDuration ?? song.duration,
    artworkUrl: song.artworkUrl,
    externalUrl: song.externalUrl ?? `https://www.youtube.com/watch?v=${song.id.replace(/^youtube:/, "")}`,
    official: song.sourceLabel?.includes("official video") ?? false,
  };
}

export function attachVideoChoices(primary: Song, candidates: Song[]): Song {
  const target = choiceFromSong(primary);
  const unique = new Map<string, Song>([[primary.id, primary]]);
  candidates.forEach((song) => { if (song.mediaKind === "youtube") unique.set(song.id, song); });
  const ranked = [...unique.values()].map((song) => {
    const choice = choiceFromSong(song);
    const scored = song.id === primary.id
      ? { score: Number.MAX_SAFE_INTEGER, accepted: true }
      : scoreRecordingCandidate(choice, target);
    return { choice, scored };
  }).filter((entry) => entry.scored.accepted)
    .sort((a, b) => b.scored.score - a.scored.score)
    .slice(0, 6);
  return { ...primary, videoChoices: ranked.map((entry) => entry.choice) };
}
