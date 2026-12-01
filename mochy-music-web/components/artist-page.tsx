"use client";

import { motion, useScroll, useTransform } from "motion/react";
import { ArrowLeft, BadgeCheck, Bell, MoreHorizontal, Pause, Play, Shuffle } from "lucide-react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useState } from "react";
import { Artwork } from "./artwork";
import { ArtistCard, CollectionCard, SongRow } from "./media";
import { usePlayer } from "./player-provider";
import { artists, collections, getArtist, songs } from "@/lib/data";
import { IconButton, SectionHeader } from "./ui";

export function ArtistPage({ id }: { id: string }) {
  const artist = getArtist(id);
  const router = useRouter();
  const artistSongs = songs.filter((song) => song.artistId === artist.id);
  const playableSongs = artistSongs.length ? artistSongs : songs.slice(0, 5);
  const artistCollections = collections.filter((collection) => collection.subtitle.includes(artist.name) || collection.songIds.some((songId) => playableSongs.some((song) => song.id === songId))).slice(0, 5);
  const { playSong, currentSong, isPlaying, togglePlay, toggleShuffle, toast } = usePlayer();
  const [following, setFollowing] = useState(false);
  const { scrollY } = useScroll();
  const opacity = useTransform(scrollY, [80, 500], [1, 0]);
  const y = useTransform(scrollY, [0, 600], [0, -100]);
  const artistPlaying = playableSongs.some((song) => song.id === currentSong.id) && isPlaying;
  const play = () => artistPlaying ? togglePlay() : playSong(playableSongs[0].id, playableSongs.map((song) => song.id));

  return <main className="artist-page" style={{ "--artist-accent": artist.id === "the-weeknd" ? "#8d2430" : "#474747" } as React.CSSProperties}>
    <motion.section className="artist-hero" style={{ opacity }}>
      <motion.div className="artist-hero-image" style={{ y }}>{artist.image ? <Image src={artist.image} alt={artist.name} fill sizes="100vw" /> : <Artwork variant={artist.cover} title={artist.name} />}</motion.div>
      <div className="artist-hero-shade" />
      <header className="detail-topbar"><IconButton label="Go back" onClick={() => router.back()}><ArrowLeft size={21} /></IconButton><span>ARTIST</span><IconButton label="Artist options" onClick={() => toast(`More options for ${artist.name}`)}><MoreHorizontal size={21} /></IconButton></header>
      <div className="artist-identity"><div className="artist-avatar">{artist.image ? <Image src={artist.image} alt="" width={600} height={600} /> : <Artwork variant={artist.cover} title="" />}</div><span className="artist-verified"><BadgeCheck size={16} fill="currentColor" />Verified artist</span><h1>{artist.name}</h1><p>{artist.listeners}</p></div>
    </motion.section>
    <div className="artist-body">
      <div className="artist-actions"><button className="detail-play" onClick={play}>{artistPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}{artistPlaying ? "Pause" : "Play"}</button><IconButton label="Shuffle artist" onClick={() => { toggleShuffle(); play(); }}><Shuffle size={21} /></IconButton><button className={`follow-button ${following ? "is-following" : ""}`} onClick={() => { setFollowing(!following); toast(following ? `Unfollowed ${artist.name}` : `Following ${artist.name}`); }}><Bell size={17} />{following ? "Following" : "Follow"}</button></div>
      <section className="artist-top-songs"><SectionHeader title="Top songs" /><div>{playableSongs.slice(0, 5).map((song, index) => <SongRow key={song.id} song={song} index={index} queueIds={playableSongs.map((item) => item.id)} showAlbum />)}</div></section>
      <section className="artist-releases"><SectionHeader title="Releases" /><div className="media-grid">{artistCollections.map((collection) => <CollectionCard key={collection.id} collection={collection} />)}</div></section>
      <section className="artist-about"><div className="artist-about-art">{artist.image ? <Image src={artist.image} alt="" width={600} height={600} /> : <Artwork variant={artist.cover} title="" />}</div><div><span className="eyebrow">ABOUT THE ARTIST</span><h2>{artist.genre}</h2><p>{artist.bio}</p><span>{artist.listeners}</span></div></section>
      <section><SectionHeader title="Fans also like" /><div className="artist-grid">{artists.filter((item) => item.id !== artist.id).slice(0, 6).map((item) => <ArtistCard key={item.id} artistId={item.id} />)}</div></section>
    </div>
  </main>;
}
