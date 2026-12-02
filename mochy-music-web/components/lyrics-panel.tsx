"use client";

import { AlertCircle, Check, Languages, LoaderCircle, LocateFixed, Music2, Pause, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LyricsResult } from "@/lib/data";
import { parseLyrics } from "@/lib/client/lyrics";
import { usePlayer } from "./player-provider";

const languages = [
  ["en", "English"], ["hi", "Hindi"], ["es", "Spanish"], ["fr", "French"], ["de", "German"],
  ["pt", "Portuguese"], ["ja", "Japanese"], ["ko", "Korean"], ["zh-CN", "Chinese"], ["ar", "Arabic"],
  ["bn", "Bengali"], ["pa", "Punjabi"], ["ta", "Tamil"], ["te", "Telugu"], ["id", "Indonesian"], ["ru", "Russian"],
] as const;

export function LyricsPanel() {
  const { currentSong, progress, seek, isPlaying, togglePlay } = usePlayer();
  const [result, setResult] = useState<LyricsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [target, setTarget] = useState("en");
  const [translated, setTranslated] = useState<string[] | null>(null);
  const [translating, setTranslating] = useState(false);
  const [translationError, setTranslationError] = useState("");
  const [follow, setFollow] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const instrumental = currentSong.mediaKind === "demo";

  useEffect(() => {
    if (instrumental) { const timer = window.setTimeout(() => { setLoading(false); setResult(null); setError(""); }, 0); return () => window.clearTimeout(timer); }
    const controller = new AbortController();
    const timer = window.setTimeout(() => { setLoading(true); setError(""); setResult(null); setTranslated(null); setTranslationError("");
    const parameters = new URLSearchParams({ title: currentSong.title, artist: currentSong.artist, album: currentSong.album, duration: String(currentSong.originalDuration ?? currentSong.duration) });
    fetch(`/api/music/lyrics?${parameters}`, { signal: controller.signal, cache: "no-store" }).then(async (response) => {
      const payload = await response.json() as LyricsResult & { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "Lyrics could not be loaded.");
      setResult(payload);
    }).catch((reason: unknown) => {
      if (reason instanceof Error && reason.name === "AbortError") return;
      setError(reason instanceof Error ? reason.message : "Lyrics could not be loaded.");
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); }); }, 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [attempt, currentSong.id, currentSong.title, currentSong.artist, currentSong.album, currentSong.originalDuration, currentSong.duration, instrumental]);

  const lines = useMemo(() => parseLyrics(result?.syncedLyrics, result?.plainLyrics), [result]);
  const timed = lines.some((line) => line.time !== null);
  const activeIndex = useMemo(() => {
    if (!timed) return -1;
    let active = 0;
    lines.forEach((line, index) => { if ((line.time ?? 0) <= progress + 0.12) active = index; });
    return active;
  }, [lines, progress, timed]);

  useEffect(() => {
    if (!follow || activeIndex < 0 || !activeRef.current || !containerRef.current) return;
    const container = containerRef.current;
    const line = activeRef.current;
    container.scrollTo({ top: Math.max(0, line.offsetTop - container.clientHeight * 0.42), behavior: "smooth" });
  }, [activeIndex, follow]);

  const translate = async () => {
    if (!lines.length) return;
    if (translated) { setTranslated(null); return; }
    setTranslating(true); setTranslationError("");
    try {
      const response = await fetch("/api/music/translate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ target, lines: lines.map((line) => line.text) }) });
      const payload = await response.json() as { lines?: string[]; error?: { message?: string } };
      if (!response.ok || payload.lines?.length !== lines.length) throw new Error(payload.error?.message ?? "Translation failed.");
      setTranslated(payload.lines);
    } catch (reason) { setTranslationError(reason instanceof Error ? reason.message : "Translation failed."); }
    finally { setTranslating(false); }
  };

  return <section className="noct-lyrics" aria-label={`Lyrics for ${currentSong.title}`}>
    <div className="noct-lyrics-toolbar">
      <div><span className="noct-eyebrow">LYRICS</span><h2>{currentSong.title}</h2><p>{currentSong.artist}{result ? ` · ${result.provider}` : ""}</p></div>
      <div className="noct-lyrics-actions">
        {timed && <button className={follow ? "is-active" : ""} onClick={() => setFollow((value) => !value)} aria-pressed={follow}><LocateFixed size={16} />{follow ? "Following" : "Follow"}</button>}
        <select aria-label="Translation language" value={target} onChange={(event) => { setTarget(event.target.value); setTranslated(null); }}>{languages.map(([code, name]) => <option value={code} key={code}>{name}</option>)}</select>
        <button disabled={!lines.length || translating} onClick={() => void translate()}>{translating ? <LoaderCircle className="spin" size={16} /> : translated ? <Check size={16} /> : <Languages size={16} />}{translated ? "Original" : "Translate"}</button>
      </div>
    </div>
    {translationError && <p className="noct-inline-error" role="alert">{translationError}</p>}
    <div className={`noct-lyrics-scroll ${timed ? "is-timed" : ""}`} ref={containerRef} onPointerDown={() => setFollow(false)}>
      {instrumental ? <div className="noct-player-empty"><Music2 size={38} /><h3>An original instrumental.</h3><p>This bundled Nocturne soundscape has no vocal lyrics.</p></div> :
        loading ? <div className="noct-player-empty"><LoaderCircle className="spin" size={32} /><h3>Finding the right words…</h3><p>Searching LRCLib, BetterLyrics, and LyricsPlus.</p></div> :
        error ? <div className="noct-player-empty"><AlertCircle size={34} /><h3>No verified lyrics found</h3><p>{error} Nocturne never fills this space with invented lyrics.</p><button className="noct-button" onClick={() => setAttempt((value) => value + 1)}><RefreshCw size={16} />Try again</button></div> :
        lines.length ? <div className="noct-lyric-lines">{lines.map((line, index) => {
          const active = index === activeIndex;
          const past = activeIndex >= 0 && index < activeIndex;
          return <button ref={active ? activeRef : undefined} key={`${line.time}-${index}`} className={`${active ? "is-active" : ""} ${past ? "is-past" : ""}`} onClick={() => { if (line.time !== null) { seek(line.time); setFollow(true); } }} disabled={line.time === null} aria-label={line.time === null ? line.text : `Seek to ${line.text}`}>
            <span>{translated?.[index] ?? line.text}</span>{active && <i>{isPlaying ? "NOW SINGING" : "PAUSED"}</i>}
          </button>;
        })}</div> : <div className="noct-player-empty"><Music2 size={34} /><h3>No lyric lines supplied</h3><p>The provider answered without usable lyric text.</p></div>}
    </div>
    <div className="noct-lyrics-footer"><span>{timed ? "Select any line to seek" : "Plain lyrics · no timing supplied"}</span><button onClick={togglePlay}>{isPlaying ? <Pause size={15} /> : <Music2 size={15} />}{isPlaying ? "Pause" : "Play"}</button></div>
  </section>;
}
