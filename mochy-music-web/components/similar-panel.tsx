"use client";

import { LoaderCircle, Play, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import type { MusicSearchResponse, Song } from "@/lib/data";
import { SongRow } from "./media";
import { usePlayer } from "./player-provider";

export function SimilarPanel() {
  const { currentSong, allSongs, playTrack } = usePlayer();
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const query = currentSong.genre || currentSong.artist;

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => { setLoading(true); setError("");
    fetch(`/api/music/search?q=${encodeURIComponent(query)}`, { signal: controller.signal, cache: "no-store" }).then(async (response) => {
      const payload = await response.json() as MusicSearchResponse & { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "Similar music is unavailable.");
      const local = allSongs.filter((song) => song.id !== currentSong.id && (song.artist === currentSong.artist || (currentSong.genre && song.genre === currentSong.genre)));
      const merged = new Map<string, Song>();
      [...local, ...payload.songs].forEach((song) => { if (song.id !== currentSong.id && song.audioUrl && !merged.has(song.id)) merged.set(song.id, song); });
      setSongs([...merged.values()].slice(0, 18));
    }).catch((reason: unknown) => { if (!(reason instanceof Error && reason.name === "AbortError")) setError(reason instanceof Error ? reason.message : "Similar music is unavailable."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); }); }, 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [attempt, allSongs, currentSong.artist, currentSong.genre, currentSong.id, query]);

  return <section className="noct-similar-panel"><header><div><span className="noct-eyebrow">KEEP THE FEELING</span><h2>Similar to {currentSong.title}</h2><p>Real catalog matches for {query}. Nothing is substituted for the current recording.</p></div>{songs.length > 0 && <button className="noct-button" onClick={() => playTrack(songs[0], songs)}><Play size={16} fill="currentColor" />Play all</button>}</header>
    {loading ? <div className="noct-player-empty"><LoaderCircle className="spin" size={30} /><h3>Listening for connections…</h3></div> : error ? <div className="noct-player-empty"><Sparkles size={30} /><h3>Similar music is unavailable</h3><p>{error}</p><button className="noct-button" onClick={() => setAttempt((value) => value + 1)}><RefreshCw size={15} />Retry</button></div> : songs.length ? <div className="noct-similar-list">{songs.map((song, index) => <SongRow key={song.id} song={song} index={index} queueIds={songs.map((item) => item.id)} showAlbum />)}</div> : <div className="noct-player-empty"><Sparkles size={30} /><h3>No close matches yet</h3><p>Try another track or search the full catalog.</p></div>}
  </section>;
}
