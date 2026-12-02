"use client";

import Link from "next/link";
import { Clock3, Heart, ListMusic, Music2, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { SongRow } from "./media";
import { EmptyMusic, MusicNotice } from "./music-ui";
import { usePlayer } from "./player-provider";
import type { Song } from "@/lib/data";

const tabs = ["liked", "history", "imports", "playlists"] as const;
type Tab = typeof tabs[number];

export function LibraryPage() {
  const { allSongs, liked, history, playlists, importMedia, removeImportedSong, createPlaylist, deletePlaylist, playTrack, refreshLibrary, toast, backendError } = usePlayer();
  const [tab, setTab] = useState<Tab>("liked");
  const [query, setQuery] = useState("");
  const [importing, setImporting] = useState(false);
  const [playlistName, setPlaylistName] = useState("");
  const [creating, setCreating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const imports = useMemo(() => allSongs.filter((song) => song.mediaKind === "local"), [allSongs]);
  const likedSongs = useMemo(() => allSongs.filter((song) => liked.has(song.id)), [allSongs, liked]);
  const historySongs = useMemo(() => {
    const unique = new Map<string, Song>();
    history.forEach((entry) => { const song = allSongs.find((item) => item.id === entry.songId); if (song && !unique.has(song.id)) unique.set(song.id, song); });
    return [...unique.values()];
  }, [allSongs, history]);
  const visible = (tab === "liked" ? likedSongs : tab === "history" ? historySongs : tab === "imports" ? imports : []).filter((song) => !query || `${song.title} ${song.artist} ${song.album}`.toLowerCase().includes(query.toLowerCase()));

  const upload = async (file?: File) => {
    if (!file) return;
    setImporting(true);
    try { await importMedia(file); setTab("imports"); }
    catch (error) { toast(error instanceof Error ? error.message : "Import failed"); }
    finally { setImporting(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  const addPlaylist = async () => {
    if (!playlistName.trim()) return;
    setCreating(true);
    try { await createPlaylist(playlistName); setPlaylistName(""); }
    catch (error) { toast(error instanceof Error ? error.message : "Could not create playlist"); }
    finally { setCreating(false); }
  };
  const clearHistory = async () => {
    if (!window.confirm("Clear this listening history?")) return;
    const response = await fetch("/api/history", { method: "DELETE" });
    if (!response.ok) { toast("Could not clear history"); return; }
    await refreshLibrary(); toast("Listening history cleared");
  };

  return <main className="studio-page library-studio">
    <header className="library-studio-header"><div><span className="studio-kicker">YOUR COLLECTION</span><h1>Your library.</h1><p>Liked music, measured listening, playlists, and full-length files you import.</p></div><button className="studio-primary" disabled={importing} onClick={() => fileRef.current?.click()}><Upload size={18} />{importing ? "Importing…" : "Import music"}</button><input ref={fileRef} hidden type="file" accept="audio/*,video/*" onChange={(event) => void upload(event.target.files?.[0])} /></header>
    {backendError && <MusicNotice>{backendError}. Catalog playback remains available; server persistence may be temporary on Vercel.</MusicNotice>}
    <div className="library-metrics"><button onClick={() => setTab("liked")}><Heart /><span><strong>{likedSongs.length}</strong><small>Liked songs</small></span></button><button onClick={() => setTab("history")}><Clock3 /><span><strong>{history.length}</strong><small>Listening sessions</small></span></button><button onClick={() => setTab("imports")}><Music2 /><span><strong>{imports.length}</strong><small>Your files</small></span></button><button onClick={() => setTab("playlists")}><ListMusic /><span><strong>{playlists.length}</strong><small>Playlists</small></span></button></div>
    <div className="library-toolbar"><div className="library-tabs" role="tablist" aria-label="Library sections">{tabs.map((item) => <button role="tab" aria-selected={tab === item} className={tab === item ? "is-active" : ""} key={item} onClick={() => setTab(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}</div>{tab !== "playlists" && <label className="library-filter"><Search size={16} /><input aria-label="Filter library" placeholder="Filter this shelf" value={query} onChange={(event) => setQuery(event.target.value)} />{query && <button aria-label="Clear library filter" onClick={() => setQuery("")}><X size={14} /></button>}</label>}</div>

    {tab === "playlists" ? <section className="playlists-studio"><form onSubmit={(event) => { event.preventDefault(); void addPlaylist(); }}><div><span className="studio-kicker">MAKE A COLLECTION</span><h2>New playlist</h2></div><input aria-label="Playlist name" placeholder="Late-night drive" maxLength={80} value={playlistName} onChange={(event) => setPlaylistName(event.target.value)} /><button className="studio-primary" disabled={creating || !playlistName.trim()}><Plus size={17} />Create</button></form>{playlists.length ? <div className="playlist-cards">{playlists.map((playlist) => {
      const tracks = playlist.songIds.map((id) => allSongs.find((song) => song.id === id)).filter((song): song is Song => Boolean(song));
      return <article key={playlist.id}><span className="playlist-icon"><ListMusic size={28} /></span><div><h3>{playlist.name}</h3><p>{tracks.length} playable track{tracks.length === 1 ? "" : "s"}</p></div><button className="studio-secondary" disabled={!tracks.length} onClick={() => playTrack(tracks[0], tracks)}>Play</button><button className="playlist-delete" aria-label={`Delete ${playlist.name}`} onClick={() => void deletePlaylist(playlist.id)}><Trash2 size={17} /></button></article>;
    })}</div> : <EmptyMusic title="No playlists yet" body="Create a playlist above. Add tracks from any song’s options menu; catalog metadata is cached in this browser for playback." />}</section> : <section className="library-shelf"><div className="music-section-heading"><div><span>{tab === "liked" ? "SAVED BY YOU" : tab === "history" ? "MEASURED LISTENING" : "FULL-LENGTH LOCAL FILES"}</span><h2>{tab === "liked" ? "Liked songs" : tab === "history" ? "Listening history" : "Imported music"}</h2><p>{visible.length} track{visible.length === 1 ? "" : "s"} in this view</p></div>{tab === "history" && history.length > 0 && <button className="studio-secondary" onClick={() => void clearHistory()}><Trash2 size={15} />Clear history</button>}</div>
      {visible.length ? <div className="studio-track-list">{visible.map((song, index) => <div className="library-song-wrap" key={song.id}><SongRow song={song} index={index} queueIds={visible.map((item) => item.id)} showAlbum />{tab === "imports" && <button className="remove-import" aria-label={`Remove ${song.title}`} onClick={() => void removeImportedSong(song.id)}><Trash2 size={16} /></button>}</div>)}</div> : <EmptyMusic title={query ? "No matches in this shelf" : tab === "liked" ? "Nothing liked yet" : tab === "history" ? "No listening yet" : "Import your first full song"} body={query ? "Clear the filter or try another keyword." : tab === "liked" ? "Use the heart beside any real catalog track. Your likes will appear here." : tab === "history" ? "Play music from Home or Search. Actual listening time is recorded here." : "Choose an audio file—or a video with audio—to play your own full-length music."} action={tab === "imports" && !query ? <button className="studio-primary" onClick={() => fileRef.current?.click()}><Upload size={17} />Choose a file</button> : tab !== "imports" && !query ? <Link className="studio-primary" href="/search">Find music</Link> : undefined} />}
    </section>}
  </main>;
}
