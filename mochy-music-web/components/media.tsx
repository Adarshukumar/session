"use client";

import Link from "next/link";
import Image from "next/image";
import { Heart, MoreHorizontal, Pause, Play } from "lucide-react";
import { Artwork } from "./artwork";
import { usePlayer } from "./player-provider";
import { formatTime, getArtist, getCollection, getSong, type Collection, type Song } from "@/lib/data";
import { IconButton, PlayingBars } from "./ui";

export function CollectionCard({ collection, large = false }: { collection: Collection; large?: boolean }) {
  const { playSong } = usePlayer();
  return <article className={`media-card ${large ? "media-card--large" : ""}`}>
    <Link href={`/collection/${collection.id}`} className="media-card-art" aria-label={`Open ${collection.title}`}>
      <Artwork variant={collection.cover} title={`${collection.title} cover`} rounded />
      <span className="media-card-type">{collection.type}</span>
    </Link>
    <div className="media-card-copy"><Link href={`/collection/${collection.id}`}><h3>{collection.title}</h3></Link><p>{collection.subtitle}</p></div>
    <button className="media-card-play" aria-label={`Play ${collection.title}`} onClick={() => playSong(collection.songIds[0], collection.songIds)}><Play size={18} fill="currentColor" /></button>
  </article>;
}

export function ArtistCard({ artistId }: { artistId: string }) {
  const artist = getArtist(artistId);
  return <Link href={`/artist/${artist.id}`} className="artist-card">
    <div className="artist-card-image">{artist.image ? <Image src={artist.image} alt="" width={500} height={500} /> : <Artwork variant={artist.cover} title="" />}</div>
    <h3>{artist.name}</h3><p>Artist</p>
  </Link>;
}

export function SongRow({ song, index, queueIds, showArtwork = true, showAlbum = false, compact = false }: { song: Song; index?: number; queueIds?: string[]; showArtwork?: boolean; showAlbum?: boolean; compact?: boolean }) {
  const { currentSong, isPlaying, playTrack, liked, toggleLike, openSongMenu, allSongs } = usePlayer();
  const active = currentSong.id === song.id;
  const play = () => playTrack(song, queueIds?.map((id) => allSongs.find((item) => item.id === id)).filter((item): item is Song => Boolean(item)) ?? [song]);
  return <div className={`song-row ${active ? "is-current" : ""} ${compact ? "song-row--compact" : ""}`}>
    {typeof index === "number" && <span className="song-index">{active ? <PlayingBars active={isPlaying} /> : String(index + 1).padStart(2, "0")}</span>}
    <button className="song-main" onClick={play} disabled={!song.audioUrl || song.playbackType === "unavailable"} aria-label={`${active && isPlaying ? "Pause" : "Play"} ${song.title} by ${song.artist}`}>
      {showArtwork && <div className="song-row-art"><Artwork variant={song.cover} src={song.artworkUrl} title="" rounded /><span className="song-row-play">{active && isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}</span></div>}
      <span className="song-copy"><strong>{song.title}</strong><span>{song.artist}</span>{song.sourceLabel && <small className={`song-source song-source--${song.playbackType ?? "full"}`}>{song.sourceLabel}</small>}</span>
    </button>
    {showAlbum && (song.collectionId.startsWith("apple-collection-") || song.collectionId.startsWith("youtube-collection-") || song.collectionId === "mochy-offline" ? <Link href={`/collection/${song.collectionId}`} className="song-album">{song.collectionId === "mochy-offline" ? getCollection(song.collectionId).title : song.album}</Link> : <span className="song-album">{song.album}</span>)}
    <span className="song-duration">{formatTime(song.originalDuration ?? song.duration)}</span>
    <IconButton label={`${liked.has(song.id) ? "Unlike" : "Like"} ${song.title}`} className={`song-like ${liked.has(song.id) ? "is-liked" : ""}`} onClick={() => toggleLike(song.id)}><Heart size={17} fill={liked.has(song.id) ? "currentColor" : "none"} /></IconButton>
    <IconButton label={`More options for ${song.title}`} onClick={() => openSongMenu(song.id)}><MoreHorizontal size={20} /></IconButton>
  </div>;
}

export function QuickPick({ id }: { id: string }) {
  return <SongRow song={getSong(id)} showArtwork compact />;
}
