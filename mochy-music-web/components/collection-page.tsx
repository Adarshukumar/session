"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowDownToLine, ArrowLeft, Check, Heart, ListPlus, LoaderCircle, MoreHorizontal, Pause, Play, Search, Shuffle, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Artwork } from "./artwork";
import { SongRow } from "./media";
import { usePlayer } from "./player-provider";
import { collections, formatTime, type CollectionDetail, type Song } from "@/lib/data";
import { IconButton } from "./ui";
import { MusicNotice } from "./music-ui";

export function CollectionPage({ id }: { id: string }) {
  const router = useRouter();
  const { allSongs, playTrack, currentSong, isPlaying, togglePlay, toggleShuffle, shuffle, openSongMenu, toast, playNext, playlists, createPlaylist, deletePlaylist } = usePlayer();
  const offline = collections.find((item) => item.id === id);
  const [remote, setRemote] = useState<CollectionDetail | null>(null);
  const [loading, setLoading] = useState(id.startsWith("apple-collection-") || id.startsWith("deezer-collection-") || id.startsWith("youtube-collection-"));
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!id.startsWith("apple-collection-") && !id.startsWith("deezer-collection-") && !id.startsWith("youtube-collection-")) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => { setLoading(true); setError("");
    fetch(`/api/music/collection/${encodeURIComponent(id)}`, { signal: controller.signal, cache: "no-store" }).then(async (response) => {
      const payload = await response.json() as CollectionDetail & { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "Album could not be loaded.");
      setRemote(payload);
    }).catch((reason: unknown) => { if (!(reason instanceof Error && reason.name === "AbortError")) setError(reason instanceof Error ? reason.message : "Album could not be loaded."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); }); }, 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [attempt, id]);

  const collection = useMemo<CollectionDetail | null>(() => {
    if (remote) return remote;
    if (offline) {
      const tracks = offline.songIds.map((songId) => allSongs.find((song) => song.id === songId)).filter((song): song is Song => Boolean(song));
      const first = tracks[0];
      return { id: offline.id, title: offline.title, artist: offline.subtitle, artistId: first?.artistId ?? "nocturne", year: offline.year, artworkUrl: first?.artworkUrl, cover: offline.cover, accent: offline.accent, description: offline.description, songs: tracks, sourceLabel: "Adu originals" };
    }
    if (id === "local-imports") {
      const tracks = allSongs.filter((song) => song.mediaKind === "local");
      return tracks.length ? { id, title: "On this device", artist: "Your imports", artistId: "local", year: "Local library", artworkUrl: tracks[0].artworkUrl, cover: tracks[0].cover, accent: "#4a6bff", description: "Full-length audio and video imported into this browser.", songs: tracks, sourceLabel: "Your device" } : null;
    }
    return null;
  }, [allSongs, id, offline, remote]);

  const tracks = useMemo(() => collection?.songs ?? [], [collection]);
  const playable = tracks.filter((song) => song.audioUrl && song.playbackType !== "unavailable");
  const visibleTracks = tracks.filter((song) => `${song.title} ${song.artist}`.toLowerCase().includes(query.toLowerCase()));
  const totalDuration = tracks.reduce((sum, song) => sum + (song.originalDuration ?? song.duration), 0);
  const collectionPlaying = tracks.some((song) => song.id === currentSong.id) && isPlaying;
  const savedPlaylist = playlists.find((playlist) => playlist.name === collection?.title && playlist.songIds.join("|") === playable.map((song) => song.id).join("|"));
  const saved = Boolean(savedPlaylist);
  const playAll = () => {
    if (!playable.length) { toast("No playable previews or full tracks are available for this collection."); return; }
    if (collectionPlaying) togglePlay(); else playTrack(playable[0], playable);
  };
  const toggleSelected = (songId: string) => setSelected((old) => { const next = new Set(old); if (next.has(songId)) next.delete(songId); else next.add(songId); return next; });

  if (loading) return <main className="noct-page noct-collection-loading"><LoaderCircle className="spin" size={30} /><h1>Opening the album…</h1><p>Fetching its real track list and artwork.</p></main>;
  if (error) return <main className="noct-page noct-collection-loading"><MusicNotice retry={() => setAttempt((value) => value + 1)}>{error}</MusicNotice></main>;
  if (!collection) return <main className="noct-page noct-collection-loading"><h1>This collection is empty</h1><p>Import music or choose a live album from Search.</p><button className="noct-button" onClick={() => router.push("/search")}>Find music</button></main>;

  return <main className="noct-collection" style={{ "--collection-accent": collection.accent } as React.CSSProperties}>
    <div className="noct-collection-wash" aria-hidden="true"><Artwork variant={collection.cover} src={collection.artworkUrl} title="" /></div>
    <header className="noct-collection-top"><IconButton label="Go back" onClick={() => router.back()}><ArrowLeft size={21} /></IconButton><span>{collection.sourceLabel}</span><IconButton label="Collection options" onClick={() => playable[0] && openSongMenu(playable[0].id)}><MoreHorizontal size={21} /></IconButton></header>
    <div className="noct-collection-layout">
      <motion.aside className="noct-collection-info" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }}>
        <motion.div className="noct-collection-cover" layoutId={`cover-${collection.id}`} whileHover={{ rotateY: -3, rotateX: 2 }}><Artwork variant={collection.cover} src={collection.artworkUrl} title={`${collection.title} cover`} rounded /></motion.div>
        <span className="noct-collection-type">Album · {collection.year}</span><h1>{collection.title}</h1><Link className="noct-collection-artist" href={`/artist/${collection.artistId}`}><Artwork variant={collection.cover} src={collection.artworkUrl} title="" rounded /><span>{collection.artist}</span></Link>
        <p className="noct-collection-description">{collection.description}</p>
        <div className="noct-collection-actions"><button className="noct-collection-play" onClick={playAll}>{collectionPlaying ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}<span>{collectionPlaying ? "Pause" : "Play"}</span></button><IconButton label={shuffle ? "Disable shuffle" : "Shuffle collection"} className={shuffle ? "is-active" : ""} onClick={() => { toggleShuffle(); if (!collectionPlaying) playAll(); }}><Shuffle size={20} /></IconButton><IconButton label={saved ? "Remove from library" : "Save to library"} className={saved ? "is-liked" : ""} onClick={() => {
          if (savedPlaylist) void deletePlaylist(savedPlaylist.id).catch((reason) => toast(reason instanceof Error ? reason.message : "Remove failed"));
          else void createPlaylist(collection.title, playable.map((song) => song.id)).catch((reason) => toast(reason instanceof Error ? reason.message : "Save failed"));
        }}><Heart size={20} fill={saved ? "currentColor" : "none"} /></IconButton>{collection.id === "mochy-offline" && <a className="icon-button" aria-label="Download collection as ZIP" href={`/api/collections/${collection.id}/download`} download><ArrowDownToLine size={19} /></a>}</div>
      </motion.aside>
      <motion.section className="noct-collection-tracks" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .08 }}>
        <header><div><h2>Tracks</h2><p>{playable.length} playable · {tracks.length - playable.length} unavailable</p></div><span>{tracks.length} tracks · {Math.round(totalDuration / 60)} min</span></header>
        <div className="noct-collection-tools"><button onClick={() => { setSearchOpen((value) => !value); setQuery(""); }}><Search size={16} />{searchOpen ? "Close search" : "Find a track"}</button><button className={selectMode ? "is-active" : ""} onClick={() => { setSelectMode((value) => !value); setSelected(new Set()); }}>{selectMode ? "Done" : "Select"}</button></div>
        <AnimatePresence>{searchOpen && <motion.label className="noct-collection-search" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 46 }} exit={{ opacity: 0, height: 0 }}><Search size={16} /><input autoFocus placeholder={`Find in ${collection.title}`} value={query} onChange={(event) => setQuery(event.target.value)} /><button aria-label="Clear" onClick={() => setQuery("")}><X size={15} /></button></motion.label>}</AnimatePresence>
        {selectMode && <div className="noct-selection-bar"><button onClick={() => setSelected(selected.size === playable.length ? new Set() : new Set(playable.map((song) => song.id)))}>{selected.size === playable.length ? "Clear all" : "Select all"}</button><span>{selected.size} selected</span><IconButton label="Play selected next" disabled={!selected.size} onClick={() => { selected.forEach(playNext); toast(`${selected.size} songs added to queue`); }}><ListPlus size={18} /></IconButton><button disabled={!selected.size} onClick={() => { const name = window.prompt("Playlist name", `${collection.title} selection`); if (name?.trim()) void createPlaylist(name, [...selected]).then(() => { setSelectMode(false); setSelected(new Set()); }); }}>New playlist</button></div>}
        <div className="noct-album-track-list">{visibleTracks.map((song, index) => <div className="noct-album-track-wrap" key={song.id}>{selectMode && <button className={`track-check ${selected.has(song.id) ? "is-checked" : ""}`} disabled={!song.audioUrl} aria-label={`${selected.has(song.id) ? "Deselect" : "Select"} ${song.title}`} onClick={() => toggleSelected(song.id)}>{selected.has(song.id) && <Check size={14} />}</button>}<SongRow song={song} index={index} queueIds={playable.map((item) => item.id)} showAlbum={false} /></div>)}</div>
        {!visibleTracks.length && <div className="noct-empty-filter">No songs match “{query}”.</div>}
        <footer><span>{collection.year}</span><span>{tracks.length} songs, {formatTime(totalDuration)}</span></footer>
      </motion.section>
    </div>
  </main>;
}
