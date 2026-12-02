"use client";

import { useMemo, useState } from "react";
import { Compass, Play } from "lucide-react";
import { usePlayer } from "./player-provider";
import { MusicLoading, MusicNotice, TrackCardGrid } from "./music-ui";

export function DiscoverPage() {
  const { homeSections, catalogLoading, catalogError, refreshCatalog, playTrack } = usePlayer();
  const [genre, setGenre] = useState("All");
  const genres = useMemo(() => ["All", ...new Set(homeSections.flatMap((section) => section.songs.map((song) => song.genre).filter((value): value is string => Boolean(value))))].slice(0, 9), [homeSections]);
  const songs = useMemo(() => {
    const unique = new Map(homeSections.flatMap((section) => section.songs).map((song) => [song.id, song]));
    return [...unique.values()].filter((song) => genre === "All" || song.genre === genre);
  }, [genre, homeSections]);
  const full = songs.filter((song) => song.playbackType === "full");
  return <main className="noct-page noct-discover"><header className="noct-page-title"><div><span className="noct-eyebrow">BEYOND YOUR USUAL ROTATION</span><h1>Discover</h1><p>Open catalog finds, independent voices, and honest previews.</p></div><Compass size={35} /></header>
    <div className="noct-filter-pills">{genres.map((item) => <button key={item} className={genre === item ? "is-active" : ""} onClick={() => setGenre(item)}>{item}</button>)}</div>
    {catalogError && <MusicNotice retry={() => void refreshCatalog()}>{catalogError}</MusicNotice>}
    <section className="noct-discover-lead"><div><span>NOCTURNE / OPEN FREQUENCIES</span><h2>{genre === "All" ? "Something real, something new." : `${genre}, uninterrupted.`}</h2><p>{full.length} full tracks and {songs.length - full.length} labelled previews in this view.</p></div><button className="noct-button noct-button-light" disabled={!songs.length} onClick={() => playTrack(songs[0], songs)}><Play size={17} fill="currentColor" />Play the selection</button></section>
    {catalogLoading && !songs.length ? <MusicLoading /> : <section className="noct-section"><div className="noct-section-heading"><div><span>CURATED FROM LIVE SOURCES</span><h2>{genre === "All" ? "The open frequency" : genre}</h2></div><span className="noct-section-count">{songs.length} tracks</span></div><TrackCardGrid songs={songs.slice(0, 30)} /></section>}
  </main>;
}
