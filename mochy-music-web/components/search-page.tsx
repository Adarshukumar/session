"use client";

import { ArrowUpRight, LoaderCircle, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { SongRow } from "./media";
import { EmptyMusic, MusicLoading, MusicNotice, TrackCardGrid } from "./music-ui";
import { usePlayer } from "./player-provider";
import type { MusicSearchResponse, Song } from "@/lib/data";

const suggestions = ["Arijit Singh", "The Weeknd", "AP Dhillon", "Lo-fi", "Electronic", "Adele", "Punjabi", "Indie"];
type Filter = "all" | "full" | "preview";

export function SearchPage() {
  const { allSongs, homeSections, catalogLoading, playTrack } = usePlayer();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [result, setResult] = useState<MusicSearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const normalized = query.trim();

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); inputRef.current?.focus(); }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  useEffect(() => {
    if (!normalized) {
      const reset = window.setTimeout(() => { setResult(null); setError(""); setLoading(false); }, 0);
      return () => window.clearTimeout(reset);
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true); setError("");
      try {
        const response = await fetch(`/api/music/search?q=${encodeURIComponent(normalized)}`, { signal: controller.signal, cache: "no-store" });
        const payload = await response.json() as MusicSearchResponse & { error?: { message?: string } };
        if (!response.ok) throw new Error(payload.error?.message ?? `Search failed (${response.status})`);
        setResult(payload);
      } catch (reason) {
        if (reason instanceof Error && reason.name === "AbortError") return;
        setError(reason instanceof Error ? reason.message : "Search is unavailable");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 350);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [normalized, attempt]);

  const localMatches = useMemo(() => {
    if (!normalized) return [];
    const needle = normalized.toLowerCase();
    return allSongs.filter((song) => song.mediaKind === "local" && `${song.title} ${song.artist} ${song.album}`.toLowerCase().includes(needle));
  }, [allSongs, normalized]);
  const songs = useMemo(() => {
    const merged = new Map<string, Song>();
    [...localMatches, ...(result?.songs ?? [])].forEach((song) => { if (!merged.has(song.id)) merged.set(song.id, song); });
    return [...merged.values()]
      .filter((song) => filter === "all" || (filter === "full" ? song.playbackType !== "preview" : song.playbackType === "preview"))
      .sort((a, b) => Number(b.mediaKind === "apple") - Number(a.mediaKind === "apple"));
  }, [filter, localMatches, result]);
  const warnings = result?.warnings ?? [];
  const browse = homeSections[0]?.songs.slice(0, 10) ?? [];

  return <main className="studio-page search-studio">
    <header className="search-studio-header"><span className="studio-kicker">REAL CATALOGS. REAL PLAY BUTTONS.</span><h1>Find your next song.</h1><p>Search Audius for full-length independent tracks and Apple for familiar artists with 30-second previews.</p></header>
    <div className="studio-search-field"><Search size={23} /><input ref={inputRef} autoFocus autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try “Arijit Singh”, “Blinding Lights”, or “lo-fi”" aria-label="Search music" />{loading && <LoaderCircle size={19} className="spin" />}{query && !loading && <button aria-label="Clear search" onClick={() => setQuery("")}><X size={19} /></button>}<kbd>⌘ K</kbd></div>
    <div className="search-suggestions" aria-label="Suggested searches">{suggestions.map((suggestion) => <button key={suggestion} onClick={() => setQuery(suggestion)}>{suggestion}<ArrowUpRight size={13} /></button>)}</div>

    {normalized ? <section className="search-results-studio" data-testid="search-results">
      <div className="results-toolbar"><div><span className="studio-kicker">SEARCH RESULTS</span><h2>“{normalized}”</h2><p>{loading ? "Searching both catalogs…" : `${songs.length} playable result${songs.length === 1 ? "" : "s"}`}</p></div><div className="result-filters" role="group" aria-label="Filter playback type">{(["all", "full", "preview"] as const).map((item) => <button key={item} className={filter === item ? "is-active" : ""} onClick={() => setFilter(item)}>{item === "all" ? "All" : item === "full" ? "Full tracks" : "30s previews"}</button>)}</div></div>
      {error && <MusicNotice retry={() => setAttempt((value) => value + 1)}>{error}</MusicNotice>}
      {warnings.map((warning) => <MusicNotice key={warning}>{warning} Results from the other provider are still shown.</MusicNotice>)}
      {loading && !result ? <MusicLoading label="Searching Audius and Apple…" /> : songs.length ? <div className="studio-track-list search-result-list">{songs.map((song, index) => <SongRow key={song.id} song={song} index={index} queueIds={songs.map((item) => item.id)} showAlbum />)}</div> : !loading && !error ? <EmptyMusic title="No playable matches" body="Try an artist name, a simpler song title, or switch the playback filter. We never replace an empty result with an unrelated demo." action={<button className="studio-primary" onClick={() => { setFilter("all"); setQuery("Electronic"); }}>Browse electronic full tracks</button>} /> : null}
      {songs.length > 0 && <div className="search-play-all"><button className="studio-primary" onClick={() => playTrack(songs[0], songs)}>Play all {songs.length} results</button><span>Exact Apple matches appear first; use Full tracks to hear complete songs.</span></div>}
    </section> : <>
      <section className="search-onboarding-grid"><button onClick={() => setQuery("Electronic")}><span>FULL TRACKS</span><h3>Independent & electronic</h3><p>Complete songs streamed from Audius.</p><ArrowUpRight /></button><button onClick={() => setQuery("The Weeknd")}><span>FAMILIAR ARTISTS</span><h3>Mainstream discovery</h3><p>Official Apple previews, clearly labelled.</p><ArrowUpRight /></button><button onClick={() => setQuery("Arijit Singh")}><span>INDIAN VOICES</span><h3>Bollywood & beyond</h3><p>Search artists you actually know.</p><ArrowUpRight /></button></section>
      <section className="music-section"><div className="music-section-heading"><div><span>START LISTENING NOW</span><h2>Trending full tracks</h2><p>No account needed. Press any cover to play.</p></div></div>{catalogLoading && !browse.length ? <MusicLoading /> : <TrackCardGrid songs={browse} ranked />}</section>
    </>}
  </main>;
}
