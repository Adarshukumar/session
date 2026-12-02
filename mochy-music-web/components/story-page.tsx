"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Download, Pause, Play, Share2, Sparkles, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Artwork } from "./artwork";
import { MochyLogo } from "./mochy-logo";
import { usePlayer } from "./player-provider";
import type { HistoryEntry } from "@/lib/contracts";
import { formatDuration, summarizeHistory } from "@/lib/listening";
import { IconButton, Sheet } from "./ui";

type Chapter = { id: string; eyebrow: string; title: string; body?: string; duration: number; songId?: string; stat?: string };
const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function buildChapters(yearly: boolean, summary: ReturnType<typeof summarizeHistory>, year: number, month: number): Chapter[] {
  const label = yearly ? String(year) : monthNames[month];
  const chapters: Chapter[] = [
    { id: "intro", eyebrow: `${label.toUpperCase()} · LOCAL HISTORY`, title: summary.plays ? "You made time for music." : "Your story starts with one play.", body: `${summary.plays} recorded ${summary.plays === 1 ? "play" : "plays"}, stored only in this Nocturne server library.`, duration: 7 },
    { id: "minutes", eyebrow: "MEASURED LISTENING", title: `${formatDuration(summary.totalSeconds)} with a soundtrack.`, body: "Measured from active media sessions. Background estimates and third-party tracking are not included.", duration: 7, stat: String(Math.round(summary.totalSeconds / 60)) },
  ];
  const topSong = summary.topSongs[0];
  if (topSong) chapters.push({ id: "song", eyebrow: "THE ONE YOU KEPT CLOSE", title: topSong.song.title, body: `${topSong.plays} ${topSong.plays === 1 ? "play" : "plays"} · ${formatDuration(topSong.seconds)} measured listening.`, duration: 8, songId: topSong.song.id });
  const topArtist = summary.topArtists[0];
  if (topArtist) chapters.push({ id: "artist", eyebrow: "YOUR TOP ARTIST", title: topArtist.name, body: `${topArtist.plays} plays · ${formatDuration(topArtist.seconds)} in this period.`, duration: 7, songId: summary.topSongs.find((item) => item.song.artistId === topArtist.id)?.song.id });
  if (summary.genres.length) chapters.push({ id: "genres", eyebrow: "YOUR PERIOD HAD RANGE", title: summary.genres.slice(0, 3).map((genre) => genre.name).join(". ") + ".", body: summary.genres.slice(0, 3).map((genre) => `${genre.percent}% ${genre.name}`).join(" · "), duration: 8 });
  if (summary.goldenHour !== "—") chapters.push({ id: "night", eyebrow: "YOUR GOLDEN HOUR", title: `${summary.goldenHour} stood out.`, body: summary.topDay === "—" ? "Based on this period's local play history." : `${summary.topDay} was your strongest listening day.`, duration: 7, songId: topSong?.song.id });
  chapters.push({ id: "outro", eyebrow: "THE NEXT CHAPTER IS LOCAL TOO", title: summary.plays ? "Keep listening. Keep becoming." : "Press play and begin your Recap.", body: "New measured sessions will appear in Stats and in this story.", duration: 30 });
  return chapters;
}

export function StoryPage({ yearly = false }: { yearly?: boolean }) {
  const router = useRouter();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const storyLabel = yearly ? `${year} REWRAP` : `${monthNames[month].toUpperCase()} RECAP`;
  const [remoteHistory, setRemoteHistory] = useState<HistoryEntry[] | null>(null);
  const [index, setIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [guide, setGuide] = useState(true);
  const [shareOpen, setShareOpen] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { isPlaying, togglePlay, toast, allSongs, history } = usePlayer();
  const resumeOnExit = useRef(isPlaying);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/history?limit=1000", { cache: "no-store" }).then((response) => response.ok ? response.json() : Promise.reject(new Error("History unavailable"))).then((data: { history: HistoryEntry[] }) => { if (!cancelled) setRemoteHistory(data.history); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const summary = useMemo(() => summarizeHistory(remoteHistory ?? history, allSongs, { year, month: yearly ? null : month }), [allSongs, history, month, remoteHistory, year, yearly]);
  const chapters = useMemo(() => buildChapters(yearly, summary, year, month), [month, summary, year, yearly]);
  const chapter = chapters[Math.min(index, chapters.length - 1)];
  const chapterSong = chapter.songId ? allSongs.find((song) => song.id === chapter.songId) : undefined;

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
    const escapeXml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&apos;" })[character] ?? character);
    const safeEyebrow = escapeXml(chapter.eyebrow);
    const safeTitle = escapeXml(chapter.title);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920"><defs><linearGradient id="b" x2="1" y2="1"><stop stop-color="#173d3a"/><stop offset=".5" stop-color="#7d5067"/><stop offset="1" stop-color="#df9d7b"/></linearGradient></defs><rect width="1080" height="1920" fill="url(#b)"/><text x="90" y="160" fill="white" font-family="Inter,Arial" font-size="30" letter-spacing="8">NOCTURNE · ${storyLabel} · LOCAL HISTORY</text><text x="90" y="850" fill="white" font-family="Inter,Arial" font-size="72" font-weight="700">${safeEyebrow}</text><foreignObject x="90" y="920" width="900" height="600"><div xmlns="http://www.w3.org/1999/xhtml" style="font-family:Inter,Arial;font-size:100px;line-height:1.05;font-weight:800;letter-spacing:-5px;color:white">${safeTitle}</div></foreignObject><text x="90" y="1770" fill="white" opacity=".7" font-family="Inter,Arial" font-size="28">Made with Nocturne</text></svg>`;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `mochy-${yearly ? "rewrap" : "recap"}-${chapter.id}.svg`; anchor.click(); URL.revokeObjectURL(url);
    toast("Story card saved as SVG");
  };

  return <motion.main className={`story-page story-chapter--${chapter.id} ${yearly ? "is-yearly" : ""}`} drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: .5 }} onDragEnd={(_, info) => { if (info.offset.y > 96 || info.velocity.y > 800) close(); }}>
    <div className="story-fluid-bg" /><div className="story-noise" />
    <header className="story-header"><div className="story-progress">{chapters.map((item, chapterIndex) => <button key={item.id} aria-label={`Open chapter ${chapterIndex + 1}`} onClick={() => { setIndex(chapterIndex); setElapsed(0); setGuide(false); }}><span><i style={{ transform: `scaleX(${chapterIndex < index ? 1 : chapterIndex === index ? elapsed / chapter.duration : 0})` }} /></span></button>)}</div><div className="story-topline"><div><MochyLogo /><span>{storyLabel} · LOCAL HISTORY</span></div><div><IconButton label={paused ? "Resume story" : "Pause story"} onClick={() => setPaused(!paused)}>{paused ? <Play size={18} fill="currentColor" /> : <Pause size={18} fill="currentColor" />}</IconButton><IconButton label="Share story" onClick={() => { setPaused(true); setShareOpen(true); }}><Share2 size={18} /></IconButton><IconButton label="Close story" onClick={close}><X size={20} /></IconButton></div></div></header>
    <button className="story-tap-back" aria-label="Previous chapter" onClick={previous} /><button className="story-tap-forward" aria-label="Next chapter" onClick={next} />
    <div className="story-stage" onDoubleClick={() => setPaused((value) => !value)} onPointerDown={pointerDown} onPointerUp={pointerUp} onPointerCancel={pointerUp}>
      <AnimatePresence mode="wait"><motion.div className="story-chapter" key={`${yearly}-${index}`} initial={{ opacity: 0, y: 45, filter: "blur(15px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -35, filter: "blur(12px)" }} transition={{ duration: yearly ? .75 : .68 }}>
        {chapterSong && <motion.div className="story-cover-stack" initial={{ rotate: -12, scale: .75 }} animate={{ rotate: 0, scale: 1 }}><div /><div /><Artwork variant={chapterSong.cover} title={chapterSong.album} rounded /></motion.div>}
        {chapter.stat && <motion.strong className="story-big-stat" initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>{chapter.stat}<span>minutes</span></motion.strong>}
        {chapter.id === "genres" && <div className="story-genre-orbs">{summary.genres.slice(0, 3).map((genre) => <span key={genre.name}>{genre.name.toUpperCase()}</span>)}</div>}
        {chapter.id === "night" && <div className="story-moon">{summary.goldenHour.replace(" ", "")}<span>LOCAL</span></div>}
        <div className="story-copy"><span>{chapter.eyebrow}</span><h1>{chapter.title}</h1><p>{chapter.body}</p></div>
      </motion.div></AnimatePresence>
    </div>
    <footer className="story-footer"><span>{String(index + 1).padStart(2, "0")} / {String(chapters.length).padStart(2, "0")}</span><div><button aria-label="Previous story chapter" onClick={previous}><ArrowLeft size={17} /></button><button aria-label="Next story chapter" onClick={next}><ArrowRight size={17} /></button></div><span>{paused ? "PAUSED" : "PLAYING"}</span></footer>
    <AnimatePresence>{guide && <motion.div className="story-guide" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><div><Sparkles size={28} /><h2>Your story, at your pace.</h2><p><strong>Tap</strong> to move · <strong>Double-tap</strong> to pause<br /><strong>Hold</strong> to share · <strong>Swipe down</strong> to leave</p><button className="primary-button" onClick={() => setGuide(false)}>Begin<ArrowRight size={17} /></button></div></motion.div>}</AnimatePresence>
    <Sheet open={shareOpen} onClose={() => setShareOpen(false)} title="Share this chapter" className="story-share-sheet"><div className="share-story-preview"><span>{chapter.eyebrow}</span><h3>{chapter.title}</h3><MochyLogo /></div><p>Save a clean story card without the playback controls or progress bars.</p><button className="primary-button" onClick={saveCard}><Download size={17} />Save story card</button><button className="secondary-button" onClick={() => { navigator.clipboard?.writeText(`${chapter.title} — my Nocturne ${yearly ? "Rewrap" : "Recap"}`); toast("Story caption copied"); }}><Share2 size={17} />Copy caption</button></Sheet>
  </motion.main>;
}
