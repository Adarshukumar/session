"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ChevronRight, Home, Library, Pause, Play, Search, Settings2, SkipForward, UserRound } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { Artwork } from "./artwork";
import { MochyLogo } from "./mochy-logo";
import { usePlayer } from "./player-provider";
import { collections } from "@/lib/data";
import { IconButton, PlayingBars } from "./ui";

const tvSections = [{ id: "home", label: "Home", icon: Home }, { id: "search", label: "Search", icon: Search }, { id: "library", label: "Library", icon: Library }, { id: "profile", label: "Nocturne", icon: UserRound }];

export function TvPage() {
  const [section, setSection] = useState("home");
  const [heroIndex, setHeroIndex] = useState(0);
  const [focusIndex, setFocusIndex] = useState(0);
  const [query, setQuery] = useState("");
  const { currentSong, isPlaying, togglePlay, next, playSong, openPlayer, expanded, allSongs, history, preferences } = usePlayer();
  const hero = collections[heroIndex % 5];

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target?.matches("input") || expanded) return;
      if (["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(event.key)) {
        const railItems = [...document.querySelectorAll<HTMLElement>(".tv-rail button, .tv-rail a")];
        const railIndex = railItems.indexOf(target);
        if (railIndex >= 0 && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
          event.preventDefault();
          railItems[(railIndex + (event.key === "ArrowDown" ? 1 : -1) + railItems.length) % railItems.length]?.focus();
          return;
        }
        if (railIndex < 0) {
          const candidates = [...document.querySelectorAll<HTMLElement>(".tv-content button, .tv-content a, .tv-rail button, .tv-rail a")].filter((element) => element.getBoundingClientRect().width > 0);
          const origin = target.getBoundingClientRect();
          const direction = event.key;
          const nearest = candidates.filter((element) => element !== target).map((element) => {
            const rect = element.getBoundingClientRect();
            const x = rect.left + rect.width / 2 - (origin.left + origin.width / 2);
            const y = rect.top + rect.height / 2 - (origin.top + origin.height / 2);
            const valid = direction === "ArrowRight" ? x > 8 : direction === "ArrowLeft" ? x < -8 : direction === "ArrowDown" ? y > 8 : y < -8;
            const primary = direction === "ArrowRight" || direction === "ArrowLeft" ? Math.abs(x) : Math.abs(y);
            const cross = direction === "ArrowRight" || direction === "ArrowLeft" ? Math.abs(y) : Math.abs(x);
            return { element, valid, score: primary + cross * 3 };
          }).filter((item) => item.valid).sort((a, b) => a.score - b.score)[0];
          if (nearest) { event.preventDefault(); nearest.element.focus(); return; }
        }
      }
      if (section === "home" && target === document.body && event.key === "ArrowRight") { setHeroIndex((value) => Math.min(4, value + 1)); setFocusIndex((value) => Math.min(4, value + 1)); }
      if (section === "home" && target === document.body && event.key === "ArrowLeft") { setHeroIndex((value) => Math.max(0, value - 1)); setFocusIndex((value) => Math.max(0, value - 1)); }
      if (event.key === "Enter" && target === document.body) playSong(hero.songIds[0], hero.songIds);
      if (event.key === "Backspace") setSection("home");
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [expanded, hero, playSong, section]);

  const results = allSongs.filter((song) => `${song.title} ${song.artist}`.toLowerCase().includes(query.toLowerCase()));

  return <main className="tv-page">
    <header className="tv-topbar"><Link href="/" className="tv-brand"><MochyLogo /><span>nocturne<span>tv</span></span></Link><div className="tv-now-playing"><button className="tv-now-open" onClick={openPlayer} aria-label={`Open TV player for ${currentSong.title}`}><Artwork variant={currentSong.cover} title="" rounded /><span><small>NOW PLAYING</small><strong>{currentSong.title}</strong></span><PlayingBars active={isPlaying} /></button><IconButton label={isPlaying ? "Pause" : "Play"} onClick={togglePlay}>{isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</IconButton><IconButton label="Next" onClick={next}><SkipForward size={20} fill="currentColor" /></IconButton></div><Link href="/" className="tv-exit"><ArrowLeft size={18} />Exit TV</Link></header>
    <nav className="tv-rail" aria-label="TV navigation">{tvSections.map(({ id, label, icon: Icon }) => <button key={id} className={section === id ? "is-active" : ""} onClick={() => setSection(id)}><Icon size={24} fill={section === id && id === "home" ? "currentColor" : "none"} /><span>{label}</span></button>)}<div /><Link href="/settings"><Settings2 size={23} /><span>Settings</span></Link></nav>
    <div className="tv-content"><AnimatePresence mode="wait">
      {section === "home" && <motion.div key="home" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <section className="tv-hero"><AnimatePresence mode="wait"><motion.div className="tv-hero-art" key={hero.id} initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}><Artwork variant={hero.cover} title="" /></motion.div></AnimatePresence><div className="tv-hero-shade" /><div className="tv-hero-copy"><span className="eyebrow">FEATURED FOR YOU · 0{heroIndex + 1}</span><h1>{hero.title}</h1><p>{hero.description}</p><div><button className="primary-button" autoFocus onClick={() => playSong(hero.songIds[0], hero.songIds)}><Play size={19} fill="currentColor" />Play now</button><button className="secondary-button" onClick={() => setSection("library")}>View collection<ChevronRight size={18} /></button></div></div><div className="tv-hero-dots">{collections.slice(0, 5).map((collection, index) => <button aria-label={`Focus ${collection.title}`} className={index === heroIndex ? "is-active" : ""} key={collection.id} onFocus={() => setHeroIndex(index)} onClick={() => setHeroIndex(index)} />)}</div></section>
        <TvShelf title="Jump back in" items={collections.slice(0, 6)} focusIndex={focusIndex} onFocus={setFocusIndex} />
        <TvShelf title="Made for your night" items={collections.slice(3, 9).reverse()} />
      </motion.div>}
      {section === "search" && <motion.section className="tv-search" key="search" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}><span className="eyebrow">WHAT DO YOU WANT TO HEAR?</span><h1>Search the big screen.</h1><div className="tv-search-field"><Search size={25} /><input autoFocus placeholder="Songs, artists, albums" value={query} onChange={(event) => setQuery(event.target.value)} /></div><h2>{query ? `${results.length} results` : "Trending now"}</h2><div className="tv-song-grid">{(query ? results : allSongs.slice(0, 8)).map((song) => <button key={song.id} onClick={() => playSong(song.id, (query ? results : allSongs).map((item) => item.id))}><Artwork variant={song.cover} title="" rounded /><strong>{song.title}</strong><span>{song.artist}</span></button>)}</div></motion.section>}
      {section === "library" && <motion.section className="tv-library" key="library" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}><span className="eyebrow">EVERYTHING YOU&apos;VE SAVED</span><h1>Your library.</h1><div className="tv-collection-grid">{collections.map((collection) => <button key={collection.id} onClick={() => playSong(collection.songIds[0], collection.songIds)}><Artwork variant={collection.cover} title="" rounded /><strong>{collection.title}</strong><span>{collection.subtitle}</span></button>)}</div><h2>Local and imported tracks</h2><div className="tv-song-grid">{allSongs.map((song) => <button key={song.id} onClick={() => playSong(song.id, allSongs.map((item) => item.id))}><Artwork variant={song.cover} title="" rounded /><strong>{song.title}</strong><span>{song.artist}</span></button>)}</div></motion.section>}
      {section === "profile" && <motion.section className="tv-profile" key="profile" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}><div><span className="eyebrow">HELLO AGAIN, {preferences.displayName.toUpperCase()}</span><h1>Your music looks<br />good up here.</h1><p>{history.length} recorded play events · {allSongs.length} local and imported songs</p><div><Link className="primary-button" href="/stats">View listening stats</Link><Link className="secondary-button" href="/recap">Open Recap</Link></div></div><Image src="/images/tv_mascot.webp" alt="Nocturne TV mascot" width={600} height={600} /></motion.section>}
    </AnimatePresence></div>
    <footer className="tv-help"><span><kbd>←</kbd><kbd>→</kbd>Browse</span><span><kbd>Enter</kbd>Select</span><span><kbd>Space</kbd>Play / pause</span><span><kbd>Backspace</kbd>Home</span></footer>
  </main>;
}

function TvShelf({ title, items, focusIndex, onFocus }: { title: string; items: typeof collections; focusIndex?: number; onFocus?: (index: number) => void }) {
  const { playSong } = usePlayer();
  return <section className="tv-shelf"><h2>{title}</h2><div>{items.map((collection, index) => <button className={focusIndex === index ? "is-focused" : ""} key={collection.id} onFocus={() => onFocus?.(index)} onClick={() => playSong(collection.songIds[0], collection.songIds)}><Artwork variant={collection.cover} title="" rounded /><strong>{collection.title}</strong><span>{collection.subtitle}</span></button>)}</div></section>;
}
