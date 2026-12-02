"use client";

import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BarChart3, ChevronRight, Code2, ExternalLink, Info, Rotate3D, Settings, Tv } from "lucide-react";
import { useState } from "react";
import { MochyLogo } from "./mochy-logo";
import { Artwork } from "./artwork";
import { PageHeader } from "./page-header";
import { usePlayer } from "./player-provider";
import { collections } from "@/lib/data";
import { Sheet } from "./ui";

export function ProfilePage() {
  const [flipped, setFlipped] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const rotateX = useSpring(useTransform(pointerY, [-0.5, 0.5], [7, -7]), { stiffness: 220, damping: 25 });
  const rotateY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-8, 8]), { stiffness: 220, damping: 25 });
  const { preferences, allSongs, history, playlists } = usePlayer();
  const monthLabel = new Intl.DateTimeFormat("en", { month: "long" }).format(new Date());

  return <main className="page-content profile-page">
    <PageHeader><Link href="/settings" className="profile-settings-link"><Settings size={17} />Settings</Link></PageHeader>
    <div className="profile-greeting"><span className="eyebrow">YOUR CORNER OF THE MUSIC</span><h1>Hello again,<br />{preferences.displayName}!</h1></div>
    <section className="profile-card-stage" onPointerMove={(event) => { const rect = event.currentTarget.getBoundingClientRect(); pointerX.set((event.clientX - rect.left) / rect.width - .5); pointerY.set((event.clientY - rect.top) / rect.height - .5); }} onPointerLeave={() => { pointerX.set(0); pointerY.set(0); }}>
      <div className="profile-dot-grid" /><span className="profile-background-name">NOCTURNE</span>
      <motion.div className="profile-card-perspective" style={{ rotateX, rotateY }}>
        <motion.div className="profile-id-card" animate={{ rotateY: flipped ? 180 : 0 }} transition={{ duration: .8, ease: [0.2, 0.7, 0.2, 1] }}>
          <div className="profile-card-front"><div className="profile-card-top"><span>PROFILE · LOCAL LIBRARY</span><MochyLogo /></div><div className="profile-card-main"><Image src="/images/avatar.webp" alt="Adarsh's profile" width={99} height={99} /><div><span>ID CARD OF</span><h2>{preferences.displayName}</h2><p>local web profile</p></div></div><span className="profile-card-side">{preferences.displayName.toUpperCase()}&apos;S CARD</span><div className="profile-card-bottom"><span>LISTENING IS A PERSONAL THING.</span><i /></div></div>
          <div className="profile-card-back"><MochyLogo /><span>YOUR MUSIC, YOUR DATA</span><div className="profile-back-stats"><div><strong>{allSongs.length}</strong><small>songs</small></div><div><strong>{history.length}</strong><small>play events</small></div><div><strong>{playlists.length}</strong><small>playlists</small></div></div><div className="fake-qr" aria-hidden="true">{Array.from({ length: 49 }, (_, index) => <i key={index} className={(index * 7 + index % 3) % 5 < 2 ? "filled" : ""} />)}</div><p>LOCAL ONLY · NO PUBLIC PROFILE URL</p></div>
        </motion.div>
      </motion.div>
      <button className="flip-card-button" onClick={() => setFlipped(!flipped)}><Rotate3D size={17} />{flipped ? "Show front" : "Flip card"}</button>
    </section>

    <div className="profile-dashboard-grid">
      <Link href="/stats" className="listening-card"><span className="eyebrow">RECORDED PLAY EVENTS</span><div className="listening-time"><strong>{history.length}<span>plays</span></strong><BarChart3 size={37} /></div><div className="profile-card-link">View your stats<ArrowRight size={17} /></div></Link>
      <Link href="/recap" className="monthly-recap-card"><div className="recap-mini-covers">{collections.slice(0, 3).map((collection) => <Artwork key={collection.id} variant={collection.cover} title="" rounded />)}</div><span className="eyebrow">{monthLabel.toUpperCase()} RECAP · LOCAL DATA</span><h3>Your month had a sound.</h3><p>Top songs, late nights, and everything in between.</p><div className="profile-card-link">Open Recap<ArrowRight size={17} /></div></Link>
      <div className="version-card"><span className="eyebrow">VERSION & ABOUT</span><h3>8.5.1 <span>/ web 0.1</span></h3><p>A source-honest Nocturne web music player.</p><button onClick={() => setAboutOpen(true)}>About this port<Info size={16} /></button></div>
      <Link href="/settings" className="profile-settings-card"><span><Settings size={24} /></span><div><h3>Tune everything.</h3><p>Audio, playback, appearance, and more.</p></div><ChevronRight size={20} /></Link>
    </div>

    <section className="profile-more"><div className="profile-more-grid"><a href="https://github.com/realidkroo/Mochy-Music" target="_blank" rel="noreferrer" className="developer-card"><Code2 size={25} /><div><span className="eyebrow">ORIGINAL PROJECT</span><h3>Explore the original project.</h3><p>Explore the Android source and releases.</p></div><ExternalLink size={17} /></a><Link href="/settings/integrations" className="discord-card"><span className="discord-mark">D</span><div><span className="eyebrow">NATIVE BRIDGE REQUIRED</span><h3>Mochy on Discord</h3><p>Rich Presence is not configured in this browser build.</p></div><ArrowRight size={17} /></Link></div></section>
    <Link href="/tv" className="profile-tv-link"><Tv size={21} /><span>Try the big-screen experience</span><ArrowRight size={17} /></Link>

    <Sheet open={aboutOpen} onClose={() => setAboutOpen(false)} title="About this web port">
      <div className="about-port"><MochyLogo /><h3>Nocturne, rebuilt for music after dark.</h3><p>This is an independent Next.js frontend rebuild based on Mochy Music 8.5.1 source snapshot <code>fda4661f</code>. It is not a direct Kotlin transpilation or the official Android app.</p><div><span>Next.js App Router</span><span>React + TypeScript</span><span>Motion</span><span>Local SVG artwork</span></div><p>This port includes real local audio/video playback, synchronized visuals, two-deck Web Audio crossfade and DSP, persistent SQLite library state, imports, downloads, and measured listening history. External streaming accounts, native modules, device discovery, and cloud sync require separate platform or service adapters.</p><small>Original assets retain their licenses. Inter is bundled under SIL OFL. The original project is GPL-3.0; its license is included in this folder.</small></div>
    </Sheet>
  </main>;
}
