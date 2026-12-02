"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Headphones, Pause, Play, Search, Sparkles, Upload } from "lucide-react";
import { Artwork } from "./artwork";
import { usePlayer } from "./player-provider";
import { MusicLoading, MusicNotice, SourceBadge, TrackCardGrid } from "./music-ui";
import { SongRow } from "./media";

export function HomePage() {
  const { homeSections, catalogLoading, catalogError, refreshCatalog, playTrack, currentSong, isPlaying, history, allSongs, preferences } = usePlayer();
  const featured = homeSections.find((section) => section.id === "trending")?.songs[0] ?? homeSections.flatMap((section) => section.songs).find((song) => song.playbackType === "full") ?? homeSections[0]?.songs[0];
  const featuredQueue = homeSections.find((section) => section.songs.some((song) => song.id === featured?.id))?.songs ?? (featured ? [featured] : []);
  const recent = history.map((entry) => allSongs.find((song) => song.id === entry.songId)).filter((song, index, list): song is NonNullable<typeof song> => Boolean(song) && list.findIndex((item) => item?.id === song?.id) === index).slice(0, 4);
  const quickPicks = homeSections.find((section) => section.id === "trending")?.songs.slice(0, 6) ?? [];
  const fullCount = homeSections.reduce((total, section) => total + section.songs.filter((song) => song.playbackType === "full").length, 0);
  const active = featured?.id === currentSong.id && isPlaying;

  return <main className="noct-page noct-home">
    <header className="noct-home-header"><div><span className="noct-eyebrow">YOUR MUSIC, IN A NEW LIGHT</span><h1>Good evening, {preferences.displayName}.</h1><p>Find a feeling. Press play. Stay a while.</p></div><Link href="/search" className="noct-header-search"><Search size={19} /><span>What do you want to hear?</span><kbd>⌘ K</kbd></Link></header>
    {catalogError && <MusicNotice retry={() => void refreshCatalog()}>{catalogError}</MusicNotice>}
    {catalogLoading && !featured ? <MusicLoading label="Curating your listening space…" /> : featured ? <>
      <motion.section className="noct-hero" style={{ "--hero-accent": featured.accent } as React.CSSProperties} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
        <div className="noct-hero-wash"><Artwork variant={featured.cover} src={featured.artworkUrl} title="" /></div>
        <div className="noct-hero-copy"><span className="noct-hero-label"><Sparkles size={14} />ADU SELECTS</span><h2>{featured.title}</h2><p>{featured.artist}</p><div className="noct-hero-meta"><SourceBadge song={featured} /><span>{featured.genre ?? featured.album}</span></div><div className="noct-hero-actions"><button className="noct-button noct-button-light" onClick={() => playTrack(featured, featuredQueue)}>{active ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}{active ? "Pause" : featured.playbackType === "preview" ? "Play preview" : "Play now"}</button>{featured.collectionId.startsWith("apple-collection-") || featured.collectionId.startsWith("deezer-collection-") || featured.collectionId.startsWith("youtube-collection-") ? <Link className="noct-button noct-button-glass" href={`/collection/${featured.collectionId}`}>Open album<ArrowRight size={16} /></Link> : <Link className="noct-button noct-button-glass" href="/discover">Explore more<ArrowRight size={16} /></Link>}</div></div>
        <motion.button className="noct-hero-art" onClick={() => playTrack(featured, featuredQueue)} aria-label={`Play ${featured.title}`} whileHover={{ rotate: 0, scale: 1.02 }} transition={{ type: "spring", stiffness: 220, damping: 20 }}><Artwork variant={featured.cover} src={featured.artworkUrl} title={`${featured.album} cover`} rounded /><span>{active ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}</span></motion.button>
      </motion.section>
      <div className="noct-source-note"><span><Headphones size={16} /><strong>{fullCount} full tracks</strong> on Home</span><span>Deezer + Apple items are 30-second previews</span><Link href="/library"><Upload size={14} />Import your music</Link></div>
      {quickPicks.length > 0 && <section className="noct-section"><div className="noct-section-heading"><div><span>START HERE</span><h2>Quick picks</h2></div><Link href="/discover">View all<ArrowRight size={14} /></Link></div><div className="noct-quick-grid">{quickPicks.map((song, index) => <SongRow key={song.id} song={song} index={index} queueIds={quickPicks.map((item) => item.id)} compact />)}</div></section>}
      {recent.length > 0 && <section className="noct-section"><div className="noct-section-heading"><div><span>BACK TO YOURS</span><h2>Recently played</h2></div><Link href="/library">Library<ArrowRight size={14} /></Link></div><div className="noct-quick-grid">{recent.map((song) => <SongRow key={song.id} song={song} queueIds={recent.map((item) => item.id)} compact />)}</div></section>}
      {homeSections.map((section, sectionIndex) => <section className="noct-section" key={section.id} data-section-id={section.id}><div className="noct-section-heading"><div><span>{sectionIndex < 2 ? "FULL-LENGTH DISCOVERY" : sectionIndex < 4 ? "DEEZER PREVIEWS" : "APPLE PREVIEWS"}</span><h2>{section.title}</h2><p>{section.subtitle}</p></div><span className="noct-section-count">{section.songs.length} tracks</span></div><TrackCardGrid songs={section.songs.slice(0, 10)} ranked={sectionIndex === 0} /></section>)}
    </> : <MusicNotice retry={() => void refreshCatalog()}>No catalog sections arrived. Retry the providers or import your own music.</MusicNotice>}
  </main>;
}
