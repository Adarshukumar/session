"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ListPlus, Download, Share2, Disc3, Mic2, Play, ListVideo, Heart, Info, Trash2 } from "lucide-react";
import { Artwork } from "./artwork";
import { usePlayer } from "./player-provider";
import { Sheet } from "./ui";
import { PlaylistPicker } from "./media-manager";
import { formatTime, type Song } from "@/lib/data";

export function SongMenu() {
  const router = useRouter();
  const { menuSong: song, closeSongMenu, playNext, playSong, liked, toggleLike, toast, removeImportedSong } = usePlayer();
  const [playlistSong, setPlaylistSong] = useState<Song | null>(null);
  const go = (path: string) => { closeSongMenu(); router.push(path); };
  const action = (message: string) => { toast(message); closeSongMenu(); };
  const share = async (target: Song) => {
    const url = target.externalUrl ?? (target.mediaKind === "local" ? `${window.location.origin}/library` : `${window.location.origin}/collection/${target.collectionId}`);
    const data = { title: target.title, text: `${target.title} — ${target.artist}`, url };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); toast("Link copied to clipboard"); }
    } catch (error) { if (error instanceof Error && error.name !== "AbortError") toast("Sharing was unavailable; no link was copied"); }
    closeSongMenu();
  };

  return <>
    {song && <Sheet open onClose={closeSongMenu} title="Song options" className="song-menu-sheet">
      <div className="song-menu-heading"><Artwork variant={song.cover} src={song.artworkUrl} title="" rounded /><div><h3>{song.title}</h3><p>{song.artist}</p></div></div>
      <div className="song-menu-featured">
        {song.mediaKind === "local" || song.mediaKind === "demo" ? <a href={`${song.audioUrl}?download=1`} download onClick={closeSongMenu}><Download size={24} /><span><strong>Download</strong><small>Save local file</small></span></a> : <a href={song.externalUrl} target="_blank" rel="noreferrer" onClick={closeSongMenu}><Disc3 size={24} /><span><strong>Open source</strong><small>{song.sourceLabel}</small></span></a>}
        <button onClick={() => { playNext(song.id); closeSongMenu(); }}><ListVideo size={24} /><span><strong>Play next</strong><small>Add to queue</small></span></button>
      </div>
      <div className="menu-list">
        <button onClick={() => { playSong(song.id); closeSongMenu(); }}><Play size={20} />Play now</button>
        <button onClick={() => { toggleLike(song.id); closeSongMenu(); }}><Heart size={20} fill={liked.has(song.id) ? "currentColor" : "none"} />{liked.has(song.id) ? "Remove from Liked Songs" : "Add to Liked Songs"}</button>
        <button onClick={() => { setPlaylistSong(song); closeSongMenu(); }}><ListPlus size={20} />Add to playlist</button>
        <button onClick={() => void share(song)}><Share2 size={20} />Share song</button>
        {song.mediaKind === "demo" && <button onClick={() => go(`/collection/${song.collectionId}`)}><Disc3 size={20} />View collection</button>}
        {song.mediaKind === "demo" && <button onClick={() => go(`/artist/${song.artistId}`)}><Mic2 size={20} />View artist</button>}
        <button onClick={() => action(`${song.title} · ${formatTime(song.duration)} · ${song.sourceLabel ?? song.mimeType ?? "Local media"}`)}><Info size={20} />Song details</button>
        {song.mediaKind === "local" && <button className="danger-action" onClick={() => {
          if (window.confirm(`Remove “${song.title}” and its uploaded file from this server?`)) void removeImportedSong(song.id).then(closeSongMenu).catch((error) => toast(error instanceof Error ? error.message : "Remove failed"));
        }}><Trash2 size={20} />Remove imported file</button>}
      </div>
    </Sheet>}
    {playlistSong && <PlaylistPicker song={playlistSong} onClose={() => setPlaylistSong(null)} />}
  </>;
}
