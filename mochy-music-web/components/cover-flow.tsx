"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ChevronLeft, ChevronRight, Grid2X2, Pause, Play } from "lucide-react";
import { useState } from "react";
import type { Song } from "@/lib/data";
import { Artwork } from "./artwork";
import { usePlayer } from "./player-provider";

export type LibraryAlbum = { id: string; title: string; artist: string; year: string; artworkUrl?: string; cover: Song["cover"]; accent: string; songs: Song[] };

export function CoverFlow({ albums, grid, onToggleGrid }: { albums: LibraryAlbum[]; grid: boolean; onToggleGrid: () => void }) {
  const { currentSong, isPlaying, playTrack, togglePlay } = usePlayer();
  const [active, setActive] = useState(0);
  const index = Math.max(0, Math.min(active, albums.length - 1));
  const selected = albums[index];
  const select = (next: number) => setActive(Math.max(0, Math.min(albums.length - 1, next)));
  const play = (album: LibraryAlbum) => { if (album.songs.some((song) => song.id === currentSong.id)) { togglePlay(); return; } const playable = album.songs.filter((song) => song.audioUrl && song.playbackType !== "unavailable"); if (playable[0]) playTrack(playable[0], playable); };

  if (grid) return <><div className="noct-library-viewbar"><span>{albums.length} albums</span><button onClick={onToggleGrid}><Grid2X2 size={16} />Cover Flow</button></div><div className="noct-album-grid noct-library-album-grid">{albums.map((album) => <Link href={`/collection/${album.id}`} className="noct-album-card" key={album.id}><Artwork variant={album.cover} src={album.artworkUrl} title={`${album.title} cover`} rounded /><strong>{album.title}</strong><span>{album.artist}</span><small>{album.year} · {album.songs.length} tracks</small></Link>)}</div></>;
  if (!selected) return null;
  const playing = selected.songs.some((song) => song.id === currentSong.id) && isPlaying;
  return <section className="noct-flow-section" aria-label="Album Cover Flow">
    <div className="noct-library-viewbar"><span>Drag or use arrow keys · {index + 1} of {albums.length}</span><button onClick={onToggleGrid}><Grid2X2 size={16} />Grid view</button></div>
    <motion.div className="noct-cover-flow" tabIndex={0} role="region" aria-label="Cover Flow albums. Use left and right arrow keys." drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.18} onDragEnd={(_, info) => { if (info.offset.x < -45 || info.velocity.x < -350) select(index + 1); else if (info.offset.x > 45 || info.velocity.x > 350) select(index - 1); }} onKeyDown={(event) => { if (event.key === "ArrowLeft") { event.preventDefault(); select(index - 1); } if (event.key === "ArrowRight") { event.preventDefault(); select(index + 1); } if (event.key === "Enter") { event.preventDefault(); play(selected); } }}>
      <div className="noct-flow-stage">{albums.map((album, itemIndex) => {
        const offset = itemIndex - index;
        const distance = Math.abs(offset);
        const current = itemIndex === index;
        const itemPlaying = album.songs.some((song) => song.id === currentSong.id) && isPlaying;
        return <button key={album.id} className={`noct-flow-item ${current ? "is-active" : ""}`} style={{ "--flow-offset": offset, "--flow-distance": distance, "--flow-x": `${offset * 220}px`, "--flow-z": `${distance * -145}px`, "--flow-rotate": `${offset * -48}deg`, "--flow-scale": Math.max(.64, 1 - distance * .09), zIndex: 50 - distance, opacity: distance > 4 ? 0 : Math.max(.3, 1 - distance * .14), pointerEvents: distance > 4 ? "none" : "auto" } as React.CSSProperties} onClick={() => current ? play(album) : select(itemIndex)} aria-label={current ? `Play ${album.title}` : `Select ${album.title}`} aria-current={current ? "true" : undefined}>
          <Artwork variant={album.cover} src={album.artworkUrl} title={`${album.title} cover`} rounded />{current && <span className="noct-flow-play">{itemPlaying ? <Pause size={25} fill="currentColor" /> : <Play size={25} fill="currentColor" />}</span>}<span className="noct-flow-spine"><strong>{album.title}</strong><small>{album.artist}</small></span><span className="noct-flow-reflection"><Artwork variant={album.cover} src={album.artworkUrl} title="" rounded /></span>
        </button>;
      })}</div>
      <button className="noct-flow-arrow is-prev" disabled={index === 0} onClick={() => select(index - 1)} aria-label="Previous album"><ChevronLeft size={22} /></button><button className="noct-flow-arrow is-next" disabled={index === albums.length - 1} onClick={() => select(index + 1)} aria-label="Next album"><ChevronRight size={22} /></button>
    </motion.div>
    <motion.div className="noct-flow-meta" key={selected.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}><span>{selected.year} · {selected.songs.length} TRACKS</span><h2>{selected.title}</h2><p>{selected.artist}</p><div><button className="noct-button noct-button-light" onClick={() => play(selected)}>{playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}{playing ? "Pause" : "Play album"}</button><Link className="noct-button noct-button-glass" href={`/collection/${selected.id}`}>Open album</Link></div></motion.div>
    <div className="noct-flow-dots">{albums.slice(0, 40).map((album, dotIndex) => <button key={album.id} className={dotIndex === index ? "is-active" : ""} onClick={() => select(dotIndex)} aria-label={`Go to ${album.title}`} />)}</div>
  </section>;
}
