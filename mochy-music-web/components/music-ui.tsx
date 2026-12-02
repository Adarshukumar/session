"use client";

import { AlertCircle, LoaderCircle, Pause, Play, RefreshCw } from "lucide-react";
import { Artwork } from "./artwork";
import { PlayingBars } from "./ui";
import { usePlayer } from "./player-provider";
import { formatTime, type Song } from "@/lib/data";

export function SourceBadge({ song }: { song: Song }) {
  return <span className={`music-source music-source--${song.playbackType ?? "full"}`}>{song.playbackType === "unavailable" ? "UNAVAILABLE" : song.playbackType === "preview" ? "30s PREVIEW" : song.mediaKind === "local" ? "YOUR FILE" : song.mediaKind === "demo" ? "ADU ORIGINAL" : song.mediaKind === "youtube" && song.videoUrl ? song.sourceLabel?.includes("official video") ? "OFFICIAL VIDEO" : "MUSIC VIDEO" : "FULL TRACK"}</span>;
}

export function TrackCard({ song, queue, rank }: { song: Song; queue: Song[]; rank?: number }) {
  const { currentSong, isPlaying, playTrack } = usePlayer();
  const active = currentSong.id === song.id;
  return <article className={`track-card ${active ? "is-current" : ""}`} data-track-id={song.id}>
    <button className="track-card-main" onClick={() => playTrack(song, queue)} aria-label={`${active && isPlaying ? "Pause" : "Play"} ${song.title} by ${song.artist}`}>
      <div className="track-card-art">
        <Artwork variant={song.cover} src={song.artworkUrl} title={`${song.album} cover`} rounded />
        {rank !== undefined && <span className="track-rank">{String(rank + 1).padStart(2, "0")}</span>}
        <span className="track-play">{active && isPlaying ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}</span>
        <span className="track-card-source"><SourceBadge song={song} /></span>
      </div>
      <div className="track-card-copy">
        <strong>{song.title}</strong>
        <span>{song.artist}</span>
        <small>{active && isPlaying ? <PlayingBars active /> : formatTime(song.originalDuration ?? song.duration)}{song.genre ? ` · ${song.genre}` : ""}</small>
      </div>
    </button>
  </article>;
}

export function TrackCardGrid({ songs, ranked = false }: { songs: Song[]; ranked?: boolean }) {
  return <div className="track-card-grid">{songs.map((song, index) => <TrackCard key={song.id} song={song} queue={songs} rank={ranked ? index : undefined} />)}</div>;
}

export function MusicLoading({ label = "Finding playable music…" }: { label?: string }) {
  return <div className="music-loading" role="status"><LoaderCircle className="spin" size={22} /><span>{label}</span><div className="loading-grid" aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <i key={index} />)}</div></div>;
}

export function MusicNotice({ children, retry }: { children: React.ReactNode; retry?: () => void }) {
  return <div className="music-notice" role="status"><AlertCircle size={17} /><span>{children}</span>{retry && <button onClick={retry}><RefreshCw size={14} />Retry</button>}</div>;
}

export function EmptyMusic({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return <div className="empty-music"><span><Play size={24} /></span><h3>{title}</h3><p>{body}</p>{action}</div>;
}
