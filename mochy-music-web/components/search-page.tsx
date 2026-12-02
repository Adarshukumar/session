"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, LoaderCircle, Play, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Artwork } from "./artwork";
import { SongRow } from "./media";
import { EmptyMusic, MusicLoading, MusicNotice, TrackCardGrid } from "./music-ui";
import { usePlayer } from "./player-provider";
import type { MusicSearchResponse, Song } from "@/lib/data";

const suggestions = ["Taylor Swift", "Arijit Singh", "The Weeknd", "AP Dhillon", "Lo-fi", "Electronic"];
type Filter = "all" | "youtube" | "videos" | "audius" | "deezer" | "apple";
type Tab = "all" | "songs" | "albums" | "artists" | "playlists";
type AlbumResult = { id: string; title: string; artist: string; year: string; artworkUrl?: string; songs: Song[] };

function AlbumCard({ album }: { album: AlbumResult }) {
  return <Link href={`/collection/${album.id}`} className="noct-album-card"><Artwork variant="static" src={album.artworkUrl} title={`${album.title} cover`} rounded /><strong>{album.title}</strong><span>{album.artist}</span><small>{album.year} · {album.songs.length} result{album.songs.length === 1 ? "" : "s"}</small></Link>;
}

export function SearchPage() {
  const { allSongs, homeSections, catalogLoading, playTrack, playlists, registerTracks } = usePlayer();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [tab, setTab] = useState<Tab>("all");
  const [result, setResult] = useState<MusicSearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const normalized = query.trim();

  useEffect(() => {
    const listener = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); inputRef.current?.focus(); } };
    window.addEventListener("keydown", listener); return () => window.removeEventListener("keydown", listener);
  }, []);
  useEffect(() => {
    if (!normalized) { const reset = window.setTimeout(() => { setResult(null); setError(""); setLoading(false); }, 0); return () => window.clearTimeout(reset); }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true); setError("");
      try {
        const response = await fetch(`/api/music/search?q=${encodeURIComponent(normalized)}&scope=${filter}`, { signal: controller.signal, cache: "no-store" });
        const payload = await response.json() as MusicSearchResponse & { error?: { message?: string } };
        if (!response.ok) throw new Error(payload.error?.message ?? `Search failed (${response.status})`);
        setResult(payload); registerTracks(payload.songs);
      } catch (reason) { if (reason instanceof Error && reason.name === "AbortError") return; setError(reason instanceof Error ? reason.message : "Search is unavailable"); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }, 350);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [normalized, attempt, filter, registerTracks]);

  const songs = useMemo(() => {
    const needle = normalized.toLowerCase();
    const merged = new Map<string, Song>();
    const local = normalized && (filter === "all" || filter === "videos") ? allSongs.filter((song) => song.mediaKind === "local" && (filter !== "videos" || Boolean(song.videoUrl)) && `${song.title} ${song.artist} ${song.album}`.toLowerCase().includes(needle)) : [];
    [...local, ...(result?.songs ?? [])].forEach((song) => { if (!merged.has(song.id)) merged.set(song.id, song); });
    const sourceOrder: Record<Song["mediaKind"], number> = { local: 0, demo: 0, audius: 1, deezer: 2, apple: 3, youtube: 4 };
    return [...merged.values()].sort((a, b) => sourceOrder[a.mediaKind] - sourceOrder[b.mediaKind]);
  }, [allSongs, filter, normalized, result]);
  const playableSongs = useMemo(() => songs.filter((song) => song.audioUrl && song.playbackType !== "unavailable"), [songs]);
  const albums = useMemo(() => {
    const map = new Map<string, AlbumResult>();
    songs.filter((song) => song.collectionId.startsWith("apple-collection-") || song.collectionId.startsWith("deezer-collection-") || song.collectionId.startsWith("youtube-collection-") || song.collectionId === "mochy-offline").forEach((song) => {
      const current = map.get(song.collectionId) ?? { id: song.collectionId, title: song.album, artist: song.artist, year: song.releaseDate?.slice(0, 4) ?? "", artworkUrl: song.artworkUrl, songs: [] };
      current.songs.push(song); if (!current.artworkUrl) current.artworkUrl = song.artworkUrl; map.set(song.collectionId, current);
    });
    return [...map.values()];
  }, [songs]);
  const artists = useMemo(() => {
    const map = new Map<string, { id: string; name: string; artworkUrl?: string; songs: Song[] }>();
    songs.forEach((song) => { const current = map.get(song.artistId) ?? { id: song.artistId, name: song.artist, artworkUrl: song.artworkUrl, songs: [] }; current.songs.push(song); map.set(song.artistId, current); });
    return [...map.values()];
  }, [songs]);
  const matchingPlaylists = useMemo(() => playlists.filter((playlist) => !normalized || playlist.name.toLowerCase().includes(normalized.toLowerCase())), [normalized, playlists]);
  const browse = homeSections[0]?.songs.slice(0, 10) ?? [];
  const tabs: { id: Tab; label: string; count?: number }[] = [{ id: "all", label: "All" }, { id: "songs", label: "Songs", count: songs.length }, { id: "albums", label: "Albums", count: albums.length }, { id: "artists", label: "Artists", count: artists.length }, { id: "playlists", label: "Playlists", count: matchingPlaylists.length }];

  const playlistCards = <div className="noct-playlist-results">{matchingPlaylists.map((playlist) => {
    const tracks = playlist.songIds.map((id) => allSongs.find((song) => song.id === id)).filter((song): song is Song => Boolean(song));
    return <article key={playlist.id}><span className="noct-playlist-stack"><Artwork variant={tracks[0]?.cover ?? "midnight"} src={tracks[0]?.artworkUrl} title="" rounded /></span><div><strong>{playlist.name}</strong><span>Your playlist · {tracks.length} tracks</span></div><button aria-label={`Play ${playlist.name}`} disabled={!tracks.length} onClick={() => playTrack(tracks[0], tracks)}><Play size={16} fill="currentColor" /></button></article>;
  })}{!matchingPlaylists.length && <EmptyMusic title="No matching playlists" body="Create a playlist from Library or any song’s options menu." />}</div>;

  return <main className="noct-page noct-search-page">
    <div className="noct-search-bar"><Search size={23} /><input ref={inputRef} autoFocus autoComplete="off" value={query} onChange={(event) => { setQuery(event.target.value); setTab("all"); }} placeholder="Songs, albums, artists, or playlists" aria-label="Search music" />{loading && <LoaderCircle size={19} className="spin" />}{query && !loading && <button aria-label="Clear search" onClick={() => setQuery("")}><X size={19} /></button>}<kbd>⌘ K</kbd></div>
    <div className="noct-search-suggestions">{suggestions.map((suggestion) => <button key={suggestion} onClick={() => setQuery(suggestion)}>{suggestion}<ArrowUpRight size={12} /></button>)}</div>
    {normalized ? <>
      <nav className="noct-result-tabs" aria-label="Search result types">{tabs.map((item) => <button key={item.id} className={tab === item.id ? "is-active" : ""} onClick={() => setTab(item.id)}>{item.label}{item.count !== undefined && <sup>{item.count}</sup>}</button>)}</nav>
      <div className="noct-search-filter"><span>{loading ? "Searching live catalogs…" : `${playableSongs.length} playable song result${playableSongs.length === 1 ? "" : "s"}`}</span><div>{(["all", "audius", "deezer", "apple", "youtube", "videos"] as const).map((item) => <button key={item} className={filter === item ? "is-active" : ""} onClick={() => { setFilter(item); setResult(null); }}>{item === "all" ? "All sources" : item === "youtube" ? "YouTube · experimental" : item === "videos" ? "Videos · experimental" : item === "audius" ? "Audius full tracks" : item === "deezer" ? "Deezer previews" : "Apple previews"}</button>)}</div></div>
      {error && <MusicNotice retry={() => setAttempt((value) => value + 1)}>{error}</MusicNotice>}
      {result?.warnings.map((warning) => <MusicNotice key={warning}>{warning} Results from the other provider are still shown.</MusicNotice>)}
      {loading && !result ? <MusicLoading label={filter === "videos" ? "Finding official music videos…" : filter === "youtube" ? "Searching YouTube Music…" : "Searching Audius full tracks, Deezer, and Apple…"} /> : <div className="noct-search-results-body">
        {(tab === "all" || tab === "songs") && <section className="noct-search-songs"><div className="noct-section-heading"><div><span>FULL TRACKS FIRST · THEN LABELLED PREVIEWS</span><h2>Songs</h2></div>{tab === "all" && songs.length > 5 && <button onClick={() => setTab("songs")}>View all {songs.length}<ArrowRight size={14} /></button>}</div>{songs.length ? <div className="noct-search-track-list">{(tab === "all" ? songs.slice(0, 5) : songs).map((song, index) => <SongRow key={song.id} song={song} index={index} queueIds={songs.map((item) => item.id)} showAlbum />)}</div> : !loading && <EmptyMusic title="No playable matches" body="Try a simpler title, another artist, or the All sources filter. No unrelated demo will be substituted." />}{playableSongs.length > 0 && <button className="noct-button noct-play-results" onClick={() => playTrack(playableSongs[0], playableSongs)}><Play size={16} fill="currentColor" />Play all {playableSongs.length} result{playableSongs.length === 1 ? "" : "s"}</button>}</section>}
        {tab === "all" && <aside className="noct-search-side"><section><div className="noct-section-heading"><div><span>PEOPLE</span><h2>Artists</h2></div></div>{artists.slice(0, 3).map((artist) => <Link href={`/artist/${artist.id}`} className="noct-artist-result" key={artist.id}><Artwork variant="static" src={artist.artworkUrl} title="" rounded /><span><strong>{artist.name}</strong><small>{artist.songs.length} matching track{artist.songs.length === 1 ? "" : "s"}</small></span><ArrowRight size={15} /></Link>)}</section><section><div className="noct-section-heading"><div><span>YOUR COLLECTIONS</span><h2>Playlists</h2></div></div>{playlistCards}</section></aside>}
        {(tab === "all" || tab === "albums") && albums.length > 0 && <section className="noct-search-albums"><div className="noct-section-heading"><div><span>COMPLETE COLLECTIONS</span><h2>Albums</h2></div>{tab === "all" && albums.length > 4 && <button onClick={() => setTab("albums")}>All {albums.length}<ArrowRight size={14} /></button>}</div><div className="noct-album-grid">{(tab === "all" ? albums.slice(0, 4) : albums).map((album) => <AlbumCard key={album.id} album={album} />)}</div></section>}
        {tab === "artists" && <section className="noct-artist-grid">{artists.map((artist) => <Link href={`/artist/${artist.id}`} key={artist.id}><Artwork variant="static" src={artist.artworkUrl} title="" rounded /><strong>{artist.name}</strong><span>Artist · {artist.songs.length} match{artist.songs.length === 1 ? "" : "es"}</span></Link>)}</section>}
        {tab === "playlists" && playlistCards}
      </div>}
    </> : <>
      <header className="noct-search-intro"><span className="noct-eyebrow">THE WHOLE CATALOG, ONE SEARCH AWAY</span><h1>Find your frequency.</h1><p>Real tracks, real artists, clear source labels.</p></header>
      <section className="noct-search-discover-cards"><button onClick={() => setQuery("Electronic")}><span>OPEN CATALOG</span><h3>Independent & electronic</h3><p>Complete songs streamed from Audius.</p><ArrowUpRight /></button><button onClick={() => setQuery("Taylor Swift")}><span>ALBUMS & ARTISTS</span><h3>Mainstream discovery</h3><p>Official Deezer and Apple previews with album metadata.</p><ArrowUpRight /></button><button onClick={() => setQuery("Arijit Singh")}><span>INDIAN VOICES</span><h3>Bollywood & beyond</h3><p>Search the artists already in your head.</p><ArrowUpRight /></button></section>
      <section className="noct-section"><div className="noct-section-heading"><div><span>START LISTENING NOW</span><h2>Trending full tracks</h2><p>No account needed. Press any cover to play.</p></div></div>{catalogLoading && !browse.length ? <MusicLoading /> : <TrackCardGrid songs={browse} ranked />}</section>
    </>}
  </main>;
}
