"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Shuffle, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Artwork } from "./artwork";
import { MochyLogo } from "./mochy-logo";
import { ArtistCard, CollectionCard, SongRow } from "./media";
import { usePlayer } from "./player-provider";
import { collections, getCollection, songs } from "@/lib/data";
import { IconButton, SectionHeader } from "./ui";

const heroSlides = [
  { id: "after-hours", kicker: "BECAUSE YOU LISTEN TO THE WEEKND", title: "After Hours", subtitle: "Neon lights. Midnight feelings.", accent: "#a92234" },
  { id: "royalty", kicker: "YOUR DAILY DISCOVERY", title: "Royalty", subtitle: "Egzod, Maestro Chives, Neoni", accent: "#6453ba" },
  { id: "late-night", kicker: "MADE FOR YOUR NIGHT", title: "Late Night Frequencies", subtitle: "Synths for the city after dark.", accent: "#3b56a0" },
  { id: "speed-dial", kicker: "NOT SURE WHAT TO PLAY?", title: "Leave it to chance", subtitle: "Nine covers. One very good decision.", accent: "#755b9c" },
];

function SpeedDialArt() {
  return <div className="speed-dial-art" aria-hidden="true">{songs.slice(3, 12).map((song, index) => <div key={song.id} style={{ "--tile-index": index } as React.CSSProperties}><Artwork variant={song.cover} title="" rounded /></div>)}</div>;
}

function Hero() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const { playSong, isPlaying, togglePlay, currentSong } = usePlayer();
  const slide = heroSlides[active];
  const collection = slide.id === "speed-dial" ? null : getCollection(slide.id);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => setActive((value) => (value + 1) % heroSlides.length), 5500);
    return () => window.clearInterval(timer);
  }, [paused]);

  const playHero = () => {
    if (collection) playSong(collection.songIds[0], collection.songIds);
    else {
      const song = songs[Math.floor(Math.random() * songs.length)];
      playSong(song.id);
    }
  };

  return <section className="home-hero" style={{ "--hero-accent": slide.accent } as React.CSSProperties} onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}>
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.div className="hero-art" key={slide.id} initial={{ opacity: 0, scale: 1.07, x: 30 }} animate={{ opacity: 1, scale: 1, x: 0 }} exit={{ opacity: 0, scale: 0.98, x: -35 }} transition={{ duration: 1.05, ease: [0.32, 0, 0.15, 1] }}>
        {slide.id === "speed-dial" ? <SpeedDialArt /> : collection?.id === "after-hours" ? <div className="hero-weeknd"><Image src="/images/weeknd.webp" alt="The Weeknd" fill priority sizes="100vw" /></div> : <Artwork variant={collection?.cover ?? "midnight"} title="" />}
      </motion.div>
    </AnimatePresence>
    <div className="hero-shade" />
    <header className="home-topbar"><Link href="/" className="brand-mark" aria-label="Mochy home"><MochyLogo /></Link><div className="home-top-actions"><Link href="/onboarding" className="web-preview-pill"><span />WEB PREVIEW</Link><Link href="/profile" className="home-avatar"><Image src="/images/avatar.webp" alt="Your profile" width={40} height={40} /></Link></div></header>
    <div className="hero-content">
      <AnimatePresence mode="wait" initial={false}><motion.div key={slide.id} initial={{ opacity: 0, y: 32, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -20, filter: "blur(8px)" }} transition={{ duration: 0.5 }}>
        <span className="hero-kicker">{slide.kicker}</span><h1>{slide.title}</h1><p>{slide.subtitle}</p>
        <div className="hero-actions"><button className="hero-primary" onClick={playHero}>{collection ? "Play" : "Surprise me"}<Play size={17} fill="currentColor" /></button>{collection ? <Link href={`/collection/${collection.id}`} className="hero-secondary">View<ArrowRight size={17} /></Link> : <button className="hero-secondary" onClick={() => setActive((value) => (value + 1) % heroSlides.length)}>Shuffle covers<Shuffle size={16} /></button>}</div>
      </motion.div></AnimatePresence>
    </div>
    <div className="hero-pagination"><IconButton label="Previous hero" onClick={() => setActive((active - 1 + heroSlides.length) % heroSlides.length)}><ChevronLeft size={18} /></IconButton><div>{heroSlides.map((item, index) => <button key={item.id} className={index === active ? "is-active" : ""} onClick={() => setActive(index)} aria-label={`Show ${item.title}`}><span /></button>)}</div><IconButton label="Next hero" onClick={() => setActive((active + 1) % heroSlides.length)}><ChevronRight size={18} /></IconButton></div>
    {currentSong.id === collection?.songIds[0] && <button className="hero-playing" onClick={togglePlay}>{isPlaying ? <Pause size={14} /> : <Play size={14} />}Live</button>}
  </section>;
}

function JumpBackIn() {
  const { playSong } = usePlayer();
  return <div className="jump-grid">{collections.slice(0, 6).map((collection) => <div className="jump-card" key={collection.id}><Link href={`/collection/${collection.id}`}><Artwork variant={collection.cover} title="" rounded /><span><strong>{collection.title}</strong><small>{collection.subtitle}</small></span></Link><button aria-label={`Play ${collection.title}`} onClick={() => playSong(collection.songIds[0], collection.songIds)}><Play size={17} fill="currentColor" /></button></div>)}</div>;
}

function RewrapBanner() {
  return <Link href="/rewrap" className="rewrap-banner"><div className="rewrap-fluid" /><div className="rewrap-copy"><span>YOUR YEAR IN MUSIC</span><h2>26</h2><p>You made this year sound like you.</p><strong>See your Rewrap <ArrowRight size={17} /></strong></div><div className="rewrap-covers">{collections.slice(0, 4).map((collection, index) => <div key={collection.id} style={{ "--cover-index": index } as React.CSSProperties}><Artwork variant={collection.cover} title="" rounded /></div>)}</div></Link>;
}

export function HomePage() {
  return <main className="home-page">
    <Hero />
    <div className="home-sections">
      <motion.section initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}><SectionHeader title="Jump back in" /><JumpBackIn /></motion.section>
      <motion.section initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}><SectionHeader title="Recently played" href="/library" /><div className="media-grid">{collections.slice(3, 8).map((collection) => <CollectionCard key={collection.id} collection={collection} />)}</div></motion.section>
      <motion.section initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}><SectionHeader title="Quick picks" eyebrow="BASED ON YOUR ROTATION" /><div className="quick-picks-grid">{songs.slice(0, 9).map((song) => <SongRow key={song.id} song={song} queueIds={songs.map((item) => item.id)} compact />)}</div></motion.section>
      <motion.section initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}><RewrapBanner /></motion.section>
      <motion.section initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}><SectionHeader title="Made for you" eyebrow="UNAPOLOGETICALLY YOURS" /><div className="media-grid">{collections.slice(0, 5).map((collection) => <CollectionCard key={collection.id} collection={collection} large />)}</div></motion.section>
      <motion.section initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}><SectionHeader title="Your heavy rotation" /><div className="artist-grid">{["the-weeknd", "m83", "egzod", "lumen", "alia", "monoclub"].map((id) => <ArtistCard key={id} artistId={id} />)}</div></motion.section>
      <motion.section className="home-endnote" initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}><Sparkles size={22} /><h2>More music. Less noise.</h2><p>Built-in entries play original local soundscape previews, not commercial recordings. Import your own media to make the library yours.</p><Link href="/library">Explore your library <ArrowRight size={16} /></Link></motion.section>
    </div>
  </main>;
}
