"use client";

import { useRouter } from "next/navigation";
import { ListPlus, Download, Share2, Disc3, Mic2, Play, ListVideo, Heart, Info } from "lucide-react";
import { Artwork } from "./artwork";
import { usePlayer } from "./player-provider";
import { Sheet } from "./ui";

export function SongMenu() {
  const router = useRouter();
  const { menuSong: song, closeSongMenu, playNext, playSong, liked, toggleLike, toast } = usePlayer();
  if (!song) return null;

  const go = (path: string) => { closeSongMenu(); router.push(path); };
  const action = (message: string) => { toast(message); closeSongMenu(); };
  const share = async () => {
    const data = { title: song.title, text: `${song.title} — ${song.artist}`, url: `${window.location.origin}/collection/${song.collectionId}` };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); toast("Link copied to clipboard"); }
    } catch { /* Native share was dismissed. */ }
    closeSongMenu();
  };

  return <Sheet open onClose={closeSongMenu} title="Song options" className="song-menu-sheet">
    <div className="song-menu-heading"><Artwork variant={song.cover} title="" rounded /><div><h3>{song.title}</h3><p>{song.artist}</p></div></div>
    <div className="song-menu-featured">
      <button onClick={() => action("Downloads need a streaming backend in the web version")}><Download size={24} /><span><strong>Download</strong><small>Listen offline</small></span></button>
      <button onClick={() => { playNext(song.id); closeSongMenu(); }}><ListVideo size={24} /><span><strong>Play next</strong><small>Add to queue</small></span></button>
    </div>
    <div className="menu-list">
      <button onClick={() => { playSong(song.id); closeSongMenu(); }}><Play size={20} />Play now</button>
      <button onClick={() => { toggleLike(song.id); closeSongMenu(); }}><Heart size={20} fill={liked.has(song.id) ? "currentColor" : "none"} />{liked.has(song.id) ? "Remove from Liked Songs" : "Add to Liked Songs"}</button>
      <button onClick={() => action("Playlist creation is available as a local demo action")}><ListPlus size={20} />Add to playlist</button>
      <button onClick={share}><Share2 size={20} />Share song</button>
      <button onClick={() => go(`/collection/${song.collectionId}`)}><Disc3 size={20} />View album</button>
      <button onClick={() => go(`/artist/${song.artistId}`)}><Mic2 size={20} />View artist</button>
      <button onClick={() => action(`${song.title} · ${Math.floor(song.duration / 60)}:${String(song.duration % 60).padStart(2, "0")} · Demo source`)}><Info size={20} />Song details</button>
    </div>
  </Sheet>;
}
