"use client";

import Link from "next/link";
import { ArrowDownUp, Clock3, Heart, ListMusic, Music2, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Artwork } from "./artwork";
import { CoverFlow, type LibraryAlbum } from "./cover-flow";
import { SongRow } from "./media";
import { EmptyMusic, MusicNotice } from "./music-ui";
import { usePlayer } from "./player-provider";
import type { Song } from "@/lib/data";

type Tab = "songs" | "albums" | "playlists" | "artists";
type Shelf = "all" | "liked" | "history" | "imports";

export function LibraryPage() {
  const { allSongs, liked, history, playlists, importMedia, removeImportedSong, createPlaylist, deletePlaylist, playTrack, refreshLibrary, toast, backendError } = usePlayer();
  const [tab, setTab] = useState<Tab>("albums");
  const [shelf, setShelf] = useState<Shelf>("all");
  const [query, setQuery] = useState("");
  const [importing, setImporting] = useState(false);
  const [playlistName, setPlaylistName] = useState("");
  const [creating, setCreating] = useState(false);
  const [grid, setGrid] = useState(false);
  const [sort, setSort] = useState<"title" | "artist" | "year">("title");
  const fileRef = useRef<HTMLInputElement>(null);

  const albums = useMemo(() => {
    const map = new Map<string, LibraryAlbum>();
    allSongs.forEach((song) => {
      const supported = song.collectionId.startsWith("apple-collection-") || song.collectionId.startsWith("deezer-collection-") || song.collectionId.startsWith("youtube-collection-") || song.collectionId === "mochy-offline" || song.mediaKind === "local";
      if (!supported) return;
      const id = song.mediaKind === "local" ? "local-imports" : song.collectionId;
      const current = map.get(id) ?? { id, title: song.mediaKind === "local" ? "On this device" : song.album, artist: song.mediaKind === "local" ? "Your imports" : song.artist, year: song.releaseDate?.slice(0, 4) ?? (song.mediaKind === "demo" ? "2026" : ""), artworkUrl: song.artworkUrl, cover: song.cover, accent: song.accent, songs: [] };
      current.songs.push(song); if (!current.artworkUrl) current.artworkUrl = song.artworkUrl; map.set(id, current);
    });
    return [...map.values()].filter((album) => !query || `${album.title} ${album.artist}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => sort === "artist" ? a.artist.localeCompare(b.artist) : sort === "year" ? b.year.localeCompare(a.year) : a.title.localeCompare(b.title));
  }, [allSongs, query, sort]);
  const artists = useMemo(() => {
    const map = new Map<string, { id: string; name: string; artworkUrl?: string; cover: Song["cover"]; songs: Song[] }>();
    allSongs.forEach((song) => { const current = map.get(song.artistId) ?? { id: song.artistId, name: song.artist, artworkUrl: song.artworkUrl, cover: song.cover, songs: [] }; current.songs.push(song); map.set(song.artistId, current); });
    return [...map.values()].filter((artist) => !query || artist.name.toLowerCase().includes(query.toLowerCase())).sort((a, b) => b.songs.length - a.songs.length);
  }, [allSongs, query]);
  const historySongs = useMemo(() => {
    const unique = new Map<string, Song>();
    history.forEach((entry) => { const song = allSongs.find((item) => item.id === entry.songId); if (song && !unique.has(song.id)) unique.set(song.id, song); });
    return [...unique.values()];
  }, [allSongs, history]);
  const sourceSongs = shelf === "liked" ? allSongs.filter((song) => liked.has(song.id)) : shelf === "history" ? historySongs : shelf === "imports" ? allSongs.filter((song) => song.mediaKind === "local") : allSongs;
  const visibleSongs = sourceSongs.filter((song) => !query || `${song.title} ${song.artist} ${song.album}`.toLowerCase().includes(query.toLowerCase()));
  const likedCount = allSongs.filter((song) => liked.has(song.id)).length;

  const upload = async (file?: File) => {
    if (!file) return; setImporting(true);
    try { await importMedia(file); setTab("songs"); setShelf("imports"); } catch (error) { toast(error instanceof Error ? error.message : "Import failed"); }
    finally { setImporting(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  const addPlaylist = async () => {
    if (!playlistName.trim()) return; setCreating(true);
    try { await createPlaylist(playlistName); setPlaylistName(""); } catch (error) { toast(error instanceof Error ? error.message : "Could not create playlist"); }
    finally { setCreating(false); }
  };
  const clearHistory = async () => {
    if (!window.confirm("Clear this listening history?")) return;
    const response = await fetch("/api/history", { method: "DELETE" });
    if (!response.ok) { toast("Could not clear history"); return; }
    await refreshLibrary(); toast("Listening history cleared");
  };
  const tabs: { id: Tab; label: string; count: number }[] = [{ id: "songs", label: "Songs", count: allSongs.length }, { id: "albums", label: "Albums", count: albums.length }, { id: "playlists", label: "Playlists", count: playlists.length }, { id: "artists", label: "Artists", count: artists.length }];

  return <main className="noct-page noct-library-page">
    <header className="noct-library-header"><nav aria-label="Library sections">{tabs.map((item) => <button key={item.id} className={tab === item.id ? "is-active" : ""} onClick={() => { setTab(item.id); setQuery(""); }}>{item.label}<sup>{item.count.toLocaleString()}</sup></button>)}</nav><button className="noct-button" disabled={importing} onClick={() => fileRef.current?.click()}><Upload size={16} />{importing ? "Importing…" : "Import media"}</button><input ref={fileRef} hidden type="file" accept="audio/*,video/*" onChange={(event) => void upload(event.target.files?.[0])} /></header>
    {backendError && <MusicNotice>{backendError}. Playback remains available; server persistence may be temporary on Vercel.</MusicNotice>}
    <div className="noct-library-toolbar"><label><Search size={16} /><input aria-label="Filter library" placeholder={`Filter ${tab}`} value={query} onChange={(event) => setQuery(event.target.value)} />{query && <button aria-label="Clear filter" onClick={() => setQuery("")}><X size={14} /></button>}</label><div><ArrowDownUp size={15} /><select aria-label="Sort library" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="title">Title A–Z</option><option value="artist">Artist</option><option value="year">Release date</option></select></div></div>

    {tab === "albums" && (albums.length ? <CoverFlow key={`${sort}-${query}`} albums={albums} grid={grid} onToggleGrid={() => setGrid((value) => !value)} /> : <EmptyMusic title="No albums in this view" body="Search for an artist to cache real album results, or import your own full-length media." action={<Link className="noct-button" href="/search">Find albums</Link>} />)}

    {tab === "songs" && <section className="noct-library-songs"><div className="noct-song-shelves">{(["all", "liked", "history", "imports"] as const).map((item) => <button key={item} className={shelf === item ? "is-active" : ""} onClick={() => setShelf(item)}>{item === "all" ? <Music2 size={15} /> : item === "liked" ? <Heart size={15} /> : item === "history" ? <Clock3 size={15} /> : <Upload size={15} />}{item === "all" ? "All songs" : item[0].toUpperCase() + item.slice(1)}{item === "liked" && <sup>{likedCount}</sup>}</button>)}{shelf === "history" && history.length > 0 && <button className="noct-clear-history" onClick={() => void clearHistory()}><Trash2 size={14} />Clear history</button>}</div>
      {visibleSongs.length ? <div className="noct-library-track-list">{visibleSongs.map((song, index) => <div className="library-song-wrap" key={song.id}><SongRow song={song} index={index} queueIds={visibleSongs.map((item) => item.id)} showAlbum />{shelf === "imports" && <button className="remove-import" aria-label={`Remove ${song.title}`} onClick={() => void removeImportedSong(song.id)}><Trash2 size={16} /></button>}</div>)}</div> : <EmptyMusic title={query ? "No songs match this filter" : shelf === "liked" ? "Nothing liked yet" : shelf === "history" ? "No listening yet" : shelf === "imports" ? "Import your first full song" : "Your song library is empty"} body={shelf === "imports" ? "Choose an audio file—or a video with audio—to play your own full-length media." : "Use Home or Search to find something real, then come back to your collection."} action={shelf === "imports" ? <button className="noct-button" onClick={() => fileRef.current?.click()}><Upload size={16} />Choose a file</button> : <Link className="noct-button" href="/search">Find music</Link>} />}
    </section>}

    {tab === "playlists" && <section className="noct-library-playlists"><form onSubmit={(event) => { event.preventDefault(); void addPlaylist(); }}><div><span className="noct-eyebrow">MAKE A COLLECTION</span><h2>New playlist</h2></div><input aria-label="Playlist name" placeholder="Late-night drive" maxLength={80} value={playlistName} onChange={(event) => setPlaylistName(event.target.value)} /><button className="noct-button" disabled={creating || !playlistName.trim()}><Plus size={16} />Create</button></form>{playlists.length ? <div className="noct-playlist-library-grid">{playlists.map((playlist) => {
      const tracks = playlist.songIds.map((id) => allSongs.find((song) => song.id === id)).filter((song): song is Song => Boolean(song));
      return <article key={playlist.id}><div className="noct-playlist-cover">{tracks.slice(0, 4).map((song) => <Artwork key={song.id} variant={song.cover} src={song.artworkUrl} title="" />)}{!tracks.length && <ListMusic size={32} />}</div><div><h3>{playlist.name}</h3><p>{tracks.length} playable track{tracks.length === 1 ? "" : "s"}</p></div><button className="noct-button" disabled={!tracks.length} onClick={() => playTrack(tracks[0], tracks)}>Play</button><button className="playlist-delete" aria-label={`Delete ${playlist.name}`} onClick={() => void deletePlaylist(playlist.id)}><Trash2 size={17} /></button></article>;
    })}</div> : <EmptyMusic title="No playlists yet" body="Create a playlist above, then add tracks from any song’s options menu." />}</section>}

    {tab === "artists" && <section className="noct-artist-grid noct-library-artists">{artists.map((artist) => <Link href={`/artist/${artist.id}`} key={artist.id}><Artwork variant={artist.cover} src={artist.artworkUrl} title={`${artist.name} artwork`} rounded /><strong>{artist.name}</strong><span>{artist.songs.length} cached track{artist.songs.length === 1 ? "" : "s"}</span></Link>)}{!artists.length && <EmptyMusic title="No artists found" body="Clear the filter or discover more music first." />}</section>}
  </main>;
}
