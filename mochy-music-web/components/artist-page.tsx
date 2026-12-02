"use client";

import Link from "next/link";
import { ArrowLeft, Bell, Play, Shuffle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Artwork } from "./artwork";
import { SongRow } from "./media";
import { usePlayer } from "./player-provider";
import { getArtist, type Song } from "@/lib/data";
import { IconButton } from "./ui";
import { EmptyMusic } from "./music-ui";

export function ArtistPage({ id }: { id: string }) {
  const { allSongs, playTrack, toggleShuffle, toast } = usePlayer();
  const router = useRouter();
  const [following, setFollowing] = useState(false);
  const artistSongs = useMemo(() => allSongs.filter((song) => song.artistId === id), [allSongs, id]);
  const fallback = getArtist(id);
  const name = artistSongs[0]?.artist ?? (id === fallback.id ? fallback.name : "Artist");
  const artwork = artistSongs[0]?.artworkUrl;
  const accent = artistSongs[0]?.accent ?? "#4a6bff";
  const playable = artistSongs.filter((song) => song.audioUrl && song.playbackType !== "unavailable");
  const topSongs = [...playable].sort((a, b) => (b.playCount ?? 0) - (a.playCount ?? 0));
  const albums = useMemo(() => {
    const map = new Map<string, Song>();
    artistSongs.forEach((song) => { if ((song.collectionId.startsWith("apple-collection-") || song.collectionId.startsWith("deezer-collection-") || song.collectionId.startsWith("youtube-collection-")) && !map.has(song.collectionId)) map.set(song.collectionId, song); });
    return [...map.values()];
  }, [artistSongs]);
  const play = () => { if (playable[0]) playTrack(playable[0], playable); };
  return <main className="noct-artist-page" style={{ "--artist-accent": accent } as React.CSSProperties}>
    <section className="noct-artist-hero"><div className="noct-artist-wash"><Artwork variant={artistSongs[0]?.cover ?? fallback.cover} src={artwork} title="" /></div><header><IconButton label="Go back" onClick={() => router.back()}><ArrowLeft size={21} /></IconButton><span>ARTIST</span><button className={following ? "is-following" : ""} onClick={() => { setFollowing((value) => !value); toast(following ? `Removed ${name} from followed artists` : `Following ${name} in this session`); }}><Bell size={16} />{following ? "Following" : "Follow"}</button></header><div className="noct-artist-identity"><Artwork variant={artistSongs[0]?.cover ?? fallback.cover} src={artwork} title={`${name} artwork`} rounded /><span>ARTIST</span><h1>{name}</h1><p>{artistSongs.length} tracks in your current catalog cache</p><div><button className="noct-button noct-button-light" disabled={!playable.length} onClick={play}><Play size={17} fill="currentColor" />Play</button><IconButton label="Shuffle artist" disabled={!playable.length} onClick={() => { toggleShuffle(); play(); }}><Shuffle size={20} /></IconButton></div></div></section>
    <div className="noct-artist-body"><section><div className="noct-section-heading"><div><span>CATALOG MATCHES</span><h2>Top songs</h2></div></div>{topSongs.length ? <div className="noct-artist-tracks">{topSongs.slice(0, 10).map((song, index) => <SongRow key={song.id} song={song} index={index} queueIds={topSongs.map((item) => item.id)} showAlbum />)}</div> : <EmptyMusic title="No cached tracks for this artist" body="Open Search and look up the artist to load their real catalog results. No unrelated songs will be played here." action={<Link className="noct-button" href="/search">Search music</Link>} />}</section>
      {albums.length > 0 && <section><div className="noct-section-heading"><div><span>RELEASES</span><h2>Albums</h2></div></div><div className="noct-album-grid">{albums.map((song) => <Link className="noct-album-card" href={`/collection/${song.collectionId}`} key={song.collectionId}><Artwork variant={song.cover} src={song.artworkUrl} title={`${song.album} cover`} rounded /><strong>{song.album}</strong><span>{song.releaseDate?.slice(0, 4) ?? (song.mediaKind === "deezer" ? "Deezer" : "Apple Music")}</span></Link>)}</div></section>}
    </div>
  </main>;
}
