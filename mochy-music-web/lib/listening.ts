import type { HistoryEntry } from "@/lib/contracts";
import { artists, type Song } from "@/lib/data";

export type Period = { year: number; month: number | null };
export type RankedSong = { song: Song; plays: number; seconds: number };
export type RankedArtist = { id: string; name: string; plays: number; seconds: number };
export type GenreSlice = { name: string; value: number; percent: number };

function inPeriod(date: Date, period: Period) {
  return date.getFullYear() === period.year && (period.month === null || date.getMonth() === period.month);
}
function previousPeriod(period: Period): Period {
  if (period.month === null) return { year: period.year - 1, month: null };
  return period.month === 0 ? { year: period.year - 1, month: 11 } : { year: period.year, month: period.month - 1 };
}

export function summarizeHistory(history: HistoryEntry[], allSongs: Song[], period: Period) {
  const entries = history.filter((entry) => inPeriod(new Date(entry.playedAt), period));
  const previous = previousPeriod(period);
  const previousSeconds = history.filter((entry) => inPeriod(new Date(entry.playedAt), previous)).reduce((total, entry) => total + entry.listenedSeconds, 0);
  const totalSeconds = entries.reduce((total, entry) => total + entry.listenedSeconds, 0);
  const songMap = new Map(allSongs.map((song) => [song.id, song]));
  const songRanks = new Map<string, { plays: number; seconds: number }>();
  const artistRanks = new Map<string, { name: string; plays: number; seconds: number }>();
  const genreRanks = new Map<string, number>();
  const hourRanks = new Map<number, { plays: number; seconds: number }>();
  const dayRanks = new Map<number, number>();
  const activity = Array.from({ length: period.month === null ? 12 : new Date(period.year, period.month + 1, 0).getDate() }, () => 0);
  entries.forEach((entry) => {
    const date = new Date(entry.playedAt);
    const song = songMap.get(entry.songId);
    const songRank = songRanks.get(entry.songId) ?? { plays: 0, seconds: 0 };
    songRank.plays += 1; songRank.seconds += entry.listenedSeconds; songRanks.set(entry.songId, songRank);
    activity[period.month === null ? date.getMonth() : date.getDate() - 1] += entry.listenedSeconds;
    const hour = hourRanks.get(date.getHours()) ?? { plays: 0, seconds: 0 };
    hour.plays += 1; hour.seconds += entry.listenedSeconds; hourRanks.set(date.getHours(), hour);
    dayRanks.set(date.getDay(), (dayRanks.get(date.getDay()) ?? 0) + entry.listenedSeconds);
    if (song) {
      const artist = artistRanks.get(song.artistId) ?? { name: song.artist, plays: 0, seconds: 0 };
      artist.plays += 1; artist.seconds += entry.listenedSeconds; artistRanks.set(song.artistId, artist);
      const artistProfile = artists.find((item) => item.id === song.artistId);
      const genre = song.mediaKind === "local" ? "Local imports" : artistProfile?.genre.split("·")[0].trim() ?? "Other";
      genreRanks.set(genre, (genreRanks.get(genre) ?? 0) + (entry.listenedSeconds || 1));
    }
  });
  const topSongs = [...songRanks.entries()].map(([id, rank]) => ({ song: songMap.get(id), ...rank })).filter((item): item is RankedSong => Boolean(item.song)).sort((a, b) => b.seconds - a.seconds || b.plays - a.plays);
  const topArtists = [...artistRanks.entries()].map(([id, rank]) => ({ id, ...rank })).sort((a, b) => b.seconds - a.seconds || b.plays - a.plays);
  const genreTotal = [...genreRanks.values()].reduce((total, value) => total + value, 0);
  const genres = [...genreRanks.entries()].map(([name, value]) => ({ name, value, percent: genreTotal ? Math.round(value / genreTotal * 100) : 0 })).sort((a, b) => b.value - a.value);
  const goldenHourEntry = [...hourRanks.entries()].sort((a, b) => b[1].seconds - a[1].seconds || b[1].plays - a[1].plays)[0];
  const goldenHour = goldenHourEntry ? new Date(2026, 0, 1, goldenHourEntry[0]).toLocaleTimeString("en", { hour: "numeric", hour12: true }) : "—";
  const dayEntry = [...dayRanks.entries()].sort((a, b) => b[1] - a[1])[0];
  const topDay = dayEntry && dayEntry[1] > 0 ? ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dayEntry[0]] : "—";
  const firstPlays = new Map<string, number>();
  [...history].sort((a, b) => a.playedAt.localeCompare(b.playedAt)).forEach((entry) => { if (!firstPlays.has(entry.songId)) firstPlays.set(entry.songId, new Date(entry.playedAt).getTime()); });
  const newDiscoveries = entries.filter((entry) => firstPlays.get(entry.songId) === new Date(entry.playedAt).getTime()).length;
  const longestEntry = [...entries].sort((a, b) => b.listenedSeconds - a.listenedSeconds)[0];
  const longestSession = longestEntry ? { seconds: longestEntry.listenedSeconds, date: new Date(longestEntry.playedAt), song: songMap.get(longestEntry.songId) } : null;
  const trend = previousSeconds > 0 ? Math.round((totalSeconds - previousSeconds) / previousSeconds * 100) : null;
  return { entries, totalSeconds, previousSeconds, trend, plays: entries.length, topSongs, topArtists, genres, activity, goldenHour, topDay, newDiscoveries, longestSession };
}

export function formatDuration(seconds: number) {
  const rounded = Math.max(0, Math.round(seconds));
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor(rounded % 3600 / 60);
  return hours ? `${hours}h ${minutes}m` : minutes ? `${minutes}m` : `${rounded}s`;
}
