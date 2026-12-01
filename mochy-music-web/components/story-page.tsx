"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Download, Pause, Play, Share2, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Artwork } from "./artwork";
import { MochyLogo } from "./mochy-logo";
import { usePlayer } from "./player-provider";
import { songs } from "@/lib/data";
import { IconButton, Sheet } from "./ui";

type Chapter = { id: string; eyebrow: string; title: string; body?: string; duration: number; cover?: number; stat?: string };
const monthlyChapters: Chapter[] = [
  { id: "intro", eyebrow: "YOUR NOVEMBER", title: "You made time for music.", body: "And music made a little more of the month yours.", duration: 7 },
  { id: "minutes", eyebrow: "ALL THOSE LITTLE MOMENTS", title: "42 hours. 18 minutes.", body: "That's 2,538 minutes with a soundtrack.", duration: 7, stat: "2,538" },
  { id: "song", eyebrow: "THE ONE YOU COULDN'T LEAVE ALONE", title: "Blinding Lights", body: "38 plays. One very good decision, again and again.", duration: 8, cover: 0 },
  { id: "artist", eyebrow: "YOUR TOP ARTIST", title: "The Weeknd", body: "4 hours and 12 minutes in the after hours.", duration: 7, cover: 0 },
  { id: "genres", eyebrow: "YOUR MONTH HAD RANGE", title: "A little pop. A little electronic. A lot you.", body: "36% R&B / Pop · 27% Electronic · 21% Indie", duration: 8 },
  { id: "night", eyebrow: "WHEN THE WORLD WENT QUIET", title: "11 PM was your golden hour.", body: "Late Night Frequencies kept you company.", duration: 7, cover: 3 },
  { id: "outro", eyebrow: "SAME YOU. NEW MONTH.", title: "Let's see what December sounds like.", body: "Your next favorite song is already out there.", duration: 30 },
];
const yearlyChapters: Chapter[] = [
  { id: "intro", eyebrow: "YOUR 2026", title: "A year only you could sound like.", body: "Twelve months. Thousands of moments. One Rewrap.", duration: 7 },
  { id: "minutes", eyebrow: "THE BIG NUMBER", title: "286 hours of music.", body: "That's almost twelve full days of listening.", duration: 7, stat: "286" },
  { id: "song", eyebrow: "YOUR SONG OF THE YEAR", title: "Blinding Lights", body: "Some songs never really leave you.", duration: 8, cover: 0 },
  { id: "artist", eyebrow: "YOUR ARTIST OF THE YEAR", title: "The Weeknd", body: "The soundtrack to more of your 2026 than anyone else.", duration: 7, cover: 0 },
  { id: "genres", eyebrow: "YOU CONTAINED MULTITUDES", title: "42 genres. Zero rules.", body: "From ambient mornings to electronic after-hours.", duration: 8 },
  { id: "night", eyebrow: "YOUR SIGNATURE MOMENT", title: "Saturday nights. Late-night frequencies.", body: "A ritual worth keeping.", duration: 7, cover: 3 },
  { id: "outro", eyebrow: "THAT WAS YOUR REWRAP", title: "Here comes another year of you.", body: "Keep listening. Keep becoming.", duration: 30 },
];

export function StoryPage({ yearly = false }: { yearly?: boolean }) {
  const router = useRouter();
  const chapters = yearly ? yearlyChapters : monthlyChapters;
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [guide, setGuide] = useState(true);
  const [shareOpen, setShareOpen] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { isPlaying, togglePlay, toast } = usePlayer();
  const resumeOnExit = useRef(isPlaying);
  const chapter = chapters[index];

  const close = useCallback(() => {
    if (resumeOnExit.current && !isPlaying) togglePlay();
    router.push("/profile");
  }, [isPlaying, router, togglePlay]);
  const next = useCallback(() => {
    setGuide(false);
    if (index < chapters.length - 1) { setIndex((value) => value + 1); setElapsed(0); }
    else setPaused(true);
  }, [chapters.length, index]);
  const previous = useCallback(() => {
    setGuide(false);
    if (elapsed > 1.5) setElapsed(0);
    else if (index > 0) { setIndex((value) => value - 1); setElapsed(0); }
  }, [elapsed, index]);

  useEffect(() => {
    if (isPlaying) togglePlay();
    // Capture the transport once when the immersive story opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (paused || guide || shareOpen) return;
    const timer = window.setTimeout(() => {
      if (elapsed + .05 >= chapter.duration) {
        if (index < chapters.length - 1) next();
        else { setElapsed(chapter.duration); setPaused(true); }
      } else setElapsed(elapsed + .05);
    }, 50);
    return () => window.clearTimeout(timer);
  }, [chapter.duration, chapters.length, elapsed, guide, index, next, paused, shareOpen]);
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") next();
      if (event.key === "ArrowLeft") previous();
      if (event.key === "Escape") { if (shareOpen) setShareOpen(false); else close(); }
      if (event.code === "Space") { event.preventDefault(); setPaused((value) => !value); }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [close, next, previous, shareOpen]);

  const pointerDown = () => {
    holdTimer.current = setTimeout(() => { setPaused(true); setShareOpen(true); setGuide(false); }, 650);
  };
  const pointerUp = () => { if (holdTimer.current) clearTimeout(holdTimer.current); };

  const saveCard = () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920"><defs><linearGradient id="b" x2="1" y2="1"><stop stop-color="#173d3a"/><stop offset=".5" stop-color="#7d5067"/><stop offset="1" stop-color="#df9d7b"/></linearGradient></defs><rect width="1080" height="1920" fill="url(#b)"/><text x="90" y="160" fill="white" font-family="Inter,Arial" font-size="30" letter-spacing="8">MOCHY · ${yearly ? "2026 REWRAP" : "NOVEMBER RECAP"}</text><text x="90" y="850" fill="white" font-family="Inter,Arial" font-size="72" font-weight="700">${chapter.eyebrow}</text><foreignObject x="90" y="920" width="900" height="600"><div xmlns="http://www.w3.org/1999/xhtml" style="font-family:Inter,Arial;font-size:100px;line-height:1.05;font-weight:800;letter-spacing:-5px;color:white">${chapter.title}</div></foreignObject><text x="90" y="1770" fill="white" opacity=".7" font-family="Inter,Arial" font-size="28">Made with Mochy Music Web</text></svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `mochy-${yearly ? "rewrap" : "recap"}-${chapter.id}.svg`; anchor.click(); URL.revokeObjectURL(url);
    toast("Story card saved as SVG");
  };

  return <motion.main className={`story-page story-chapter--${chapter.id} ${yearly ? "is-yearly" : ""}`} drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: .5 }} onDragEnd={(_, info) => { if (info.offset.y > 96 || info.velocity.y > 800) close(); }}>
    <div className="story-fluid-bg" /><div className="story-noise" />
    <header className="story-header"><div className="story-progress">{chapters.map((item, chapterIndex) => <button key={item.id} aria-label={`Open chapter ${chapterIndex + 1}`} onClick={() => { setIndex(chapterIndex); setElapsed(0); setGuide(false); }}><span><i style={{ transform: `scaleX(${chapterIndex < index ? 1 : chapterIndex === index ? elapsed / chapter.duration : 0})` }} /></span></button>)}</div><div className="story-topline"><div><MochyLogo /><span>{yearly ? "2026 REWRAP" : "NOVEMBER RECAP"}</span></div><div><IconButton label={paused ? "Resume story" : "Pause story"} onClick={() => setPaused(!paused)}>{paused ? <Play size={18} fill="currentColor" /> : <Pause size={18} fill="currentColor" />}</IconButton><IconButton label="Share story" onClick={() => { setPaused(true); setShareOpen(true); }}><Share2 size={18} /></IconButton><IconButton label="Close story" onClick={close}><X size={20} /></IconButton></div></div></header>
    <button className="story-tap-back" aria-label="Previous chapter" onClick={previous} /><button className="story-tap-forward" aria-label="Next chapter" onClick={next} />
    <div className="story-stage" onDoubleClick={() => setPaused((value) => !value)} onPointerDown={pointerDown} onPointerUp={pointerUp} onPointerCancel={pointerUp}>
      <AnimatePresence mode="wait"><motion.div className="story-chapter" key={`${yearly}-${index}`} initial={{ opacity: 0, y: 45, filter: "blur(15px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -35, filter: "blur(12px)" }} transition={{ duration: yearly ? .75 : .68 }}>
        {chapter.cover !== undefined && <motion.div className="story-cover-stack" initial={{ rotate: -12, scale: .75 }} animate={{ rotate: 0, scale: 1 }}><div /><div /><Artwork variant={songs[chapter.cover].cover} title={songs[chapter.cover].album} rounded /></motion.div>}
        {chapter.stat && <motion.strong className="story-big-stat" initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>{chapter.stat}<span>minutes</span></motion.strong>}
        {chapter.id === "genres" && <div className="story-genre-orbs"><span>R&B</span><span>ELECTRONIC</span><span>INDIE</span></div>}
        {chapter.id === "night" && <div className="story-moon">11<span>PM</span></div>}
        <div className="story-copy"><span>{chapter.eyebrow}</span><h1>{chapter.title}</h1><p>{chapter.body}</p></div>
      </motion.div></AnimatePresence>
    </div>
    <footer className="story-footer"><span>{String(index + 1).padStart(2, "0")} / {String(chapters.length).padStart(2, "0")}</span><div><button onClick={previous}><ArrowLeft size={17} /></button><button onClick={next}><ArrowRight size={17} /></button></div><span>{paused ? "PAUSED" : "PLAYING"}</span></footer>
    <AnimatePresence>{guide && <motion.div className="story-guide" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><div><Sparkles size={28} /><h2>Your story, at your pace.</h2><p><strong>Tap</strong> to move · <strong>Double-tap</strong> to pause<br /><strong>Hold</strong> to share · <strong>Swipe down</strong> to leave</p><button className="primary-button" onClick={() => setGuide(false)}>Begin<ArrowRight size={17} /></button></div></motion.div>}</AnimatePresence>
    <Sheet open={shareOpen} onClose={() => setShareOpen(false)} title="Share this chapter" className="story-share-sheet"><div className="share-story-preview"><span>{chapter.eyebrow}</span><h3>{chapter.title}</h3><MochyLogo /></div><p>Save a clean story card without the playback controls or progress bars.</p><button className="primary-button" onClick={saveCard}><Download size={17} />Save story card</button><button className="secondary-button" onClick={() => { navigator.clipboard?.writeText(`${chapter.title} — my Mochy ${yearly ? "Rewrap" : "Recap"}`); toast("Story caption copied"); }}><Share2 size={17} />Copy caption</button></Sheet>
  </motion.main>;
}
