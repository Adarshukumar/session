"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { ArrowDownToLine, ArrowLeft, Check, ChevronDown, Heart, ListPlus, MoreHorizontal, Pause, Play, Search, Shuffle, Sparkles, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Artwork } from "./artwork";
import { CollectionCard, SongRow } from "./media";
import { usePlayer } from "./player-provider";
import { collections, formatTime, getCollection, getSong } from "@/lib/data";
import { IconButton, SectionHeader } from "./ui";

export function CollectionPage({ id }: { id: string }) {
  const router = useRouter();
  const collection = getCollection(id);
  const tracks = collection.songIds.map(getSong);
  const { playSong, currentSong, isPlaying, togglePlay, toggleShuffle, shuffle, openSongMenu, toast, playNext, playlists, createPlaylist, deletePlaylist } = usePlayer();
  const savedPlaylist = playlists.find((playlist) => playlist.name === collection.title && playlist.songIds.join("|") === collection.songIds.join("|"));
  const saved = Boolean(savedPlaylist);
  const [style, setStyle] = useState<"flow" | "classic" | "minimal">("flow");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const { scrollY } = useScroll();
  const artY = useTransform(scrollY, [0, 600], [0, -105]);
  const artScale = useTransform(scrollY, [0, 600], [1, 1.18]);
  const artOpacity = useTransform(scrollY, [80, 490], [1, 0]);
  const compactOpacity = useTransform(scrollY, [170, 360], [0, 1]);
  const visibleTracks = useMemo(() => tracks.filter((song) => `${song.title} ${song.artist}`.toLowerCase().includes(query.toLowerCase())), [query, tracks]);
  const totalDuration = tracks.reduce((sum, song) => sum + song.duration, 0);
  const collectionPlaying = tracks.some((song) => song.id === currentSong.id) && isPlaying;

  const playAll = () => {
    if (collectionPlaying) togglePlay();
    else playSong(tracks[0].id, collection.songIds);
  };
  const toggleSelected = (songId: string) => setSelected((old) => {
    const next = new Set(old);
    if (next.has(songId)) next.delete(songId); else next.add(songId);
    return next;
  });

  return <main className={`detail-page detail--${style}`} style={{ "--detail-accent": collection.accent } as React.CSSProperties}>
    <motion.div className="detail-compact-bar" style={{ opacity: compactOpacity }}><IconButton label="Go back" onClick={() => router.back()}><ArrowLeft size={20} /></IconButton><button className="compact-cover" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><Artwork variant={collection.cover} title="" rounded /></button><div><strong>{collection.title}</strong><span>{collection.subtitle}</span></div><IconButton label="Play collection" onClick={playAll}>{collectionPlaying ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}</IconButton></motion.div>
    <motion.section className="detail-hero" style={{ opacity: artOpacity }}>
      <motion.div className="detail-backdrop" style={{ y: artY, scale: artScale }}><Artwork variant={collection.cover} title="" /></motion.div>
      <div className="detail-shade" />
      <header className="detail-topbar"><IconButton label="Go back" onClick={() => router.back()}><ArrowLeft size={21} /></IconButton><div className="detail-layout-picker">{(["flow", "classic", "minimal"] as const).map((item) => <button key={item} className={style === item ? "is-active" : ""} onClick={() => setStyle(item)}>{item}</button>)}</div><IconButton label="Collection options" onClick={() => openSongMenu(tracks[0].id)}><MoreHorizontal size={21} /></IconButton></header>
      <div className="detail-hero-content">
        <motion.div className="detail-cover" layoutId={`cover-${collection.id}`}><Artwork variant={collection.cover} title={`${collection.title} cover`} rounded /></motion.div>
        <div className="detail-title"><span className="eyebrow">{collection.type} · {collection.year}</span><h1>{collection.title}</h1><p>{collection.subtitle}</p><span className="detail-stats">{tracks.length} songs · {Math.floor(totalDuration / 60)} min</span></div>
      </div>
    </motion.section>

    <div className="detail-body">
      <div className="detail-actions"><button className="detail-play" onClick={playAll}>{collectionPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}<span>{collectionPlaying ? "Pause" : "Play"}</span></button><IconButton label={shuffle ? "Disable shuffle" : "Shuffle collection"} className={shuffle ? "is-active" : ""} onClick={() => { toggleShuffle(); if (!collectionPlaying) playAll(); }}><Shuffle size={21} /></IconButton><IconButton label={searchOpen ? "Close collection search" : "Search collection"} className={searchOpen ? "is-active" : ""} onClick={() => { setSearchOpen(!searchOpen); setQuery(""); }}><Search size={20} /></IconButton><IconButton label={saved ? "Remove from library" : "Save to library"} className={saved ? "is-liked" : ""} onClick={() => {
        if (savedPlaylist) void deletePlaylist(savedPlaylist.id).catch((error) => toast(error instanceof Error ? error.message : "Remove failed"));
        else void createPlaylist(collection.title, collection.songIds).catch((error) => toast(error instanceof Error ? error.message : "Save failed"));
      }}><Heart size={21} fill={saved ? "currentColor" : "none"} /></IconButton><a className="icon-button" aria-label="Download collection as ZIP" title="Download collection as ZIP" href={`/api/collections/${collection.id}/download`} download><ArrowDownToLine size={20} /></a><span className="detail-action-spacer" /><button className={`select-mode-button ${selectMode ? "is-active" : ""}`} onClick={() => { setSelectMode(!selectMode); setSelected(new Set()); }}>{selectMode ? "Done" : "Select"}</button></div>
      <p className={`detail-description ${descriptionOpen ? "is-open" : ""}`} onClick={() => setDescriptionOpen(!descriptionOpen)}>{collection.description}<button>{descriptionOpen ? "Less" : "More"}<ChevronDown size={13} /></button></p>
      {searchOpen && <motion.div className="detail-search" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 58 }}><Search size={18} /><input autoFocus placeholder={`Find in ${collection.title}`} value={query} onChange={(event) => setQuery(event.target.value)} /><IconButton label="Clear" onClick={() => setQuery("")}><X size={16} /></IconButton></motion.div>}
      {selectMode && <div className="selection-bar"><button onClick={() => setSelected(selected.size === tracks.length ? new Set() : new Set(collection.songIds))}>{selected.size === tracks.length ? "Clear all" : "Select all"}</button><span>{selected.size} selected</span><IconButton label="Play selected next" disabled={!selected.size} onClick={() => { selected.forEach(playNext); toast(`${selected.size} songs added to queue`); }}><ListPlus size={19} /></IconButton><IconButton label="More selected actions" disabled={!selected.size} onClick={() => {
        const name = window.prompt("Create a playlist from the selected songs", `${collection.title} selection`);
        if (name?.trim()) void createPlaylist(name, [...selected]).then(() => { setSelectMode(false); setSelected(new Set()); }).catch((error) => toast(error instanceof Error ? error.message : "Playlist creation failed"));
      }}><MoreHorizontal size={19} /></IconButton></div>}
      <div className="detail-tracklist">{visibleTracks.map((song, index) => <div className="detail-track-wrap" key={song.id}>{selectMode && <button className={`track-check ${selected.has(song.id) ? "is-checked" : ""}`} aria-label={`${selected.has(song.id) ? "Deselect" : "Select"} ${song.title}`} onClick={() => toggleSelected(song.id)}>{selected.has(song.id) && <Check size={14} />}</button>}<SongRow song={song} index={index} queueIds={collection.songIds} showAlbum={false} /></div>)}</div>
      {visibleTracks.length === 0 && <div className="detail-no-results">No songs match “{query}”.</div>}
      {collection.type === "Playlist" && <button className="mixit-banner" onClick={() => router.push("/settings/audio-lab#transitions")}><Sparkles size={22} /><div><strong>Mix It</strong><p>Shape the transitions between these songs.</p></div><span>Open Audio Lab</span></button>}
      <section className="detail-more"><SectionHeader title="Keep listening" eyebrow="MORE LIKE THIS" /><div className="media-grid">{collections.filter((item) => item.id !== collection.id).slice(0, 5).map((item) => <CollectionCard key={item.id} collection={item} />)}</div></section>
      <footer className="detail-footer"><span>{collection.year}</span><span>{tracks.length} songs, {formatTime(totalDuration)}</span></footer>
    </div>
  </main>;
}
