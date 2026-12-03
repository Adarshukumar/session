"use client";

import { AnimatePresence, motion } from "motion/react";
import { Activity, ArrowLeft, AudioLines, AudioWaveform, CircleGauge, Gauge, Headphones, RotateCcw, Sparkles, Waves, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { usePlayer } from "./player-provider";
import { IconButton, Toggle } from "./ui";

const presets: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0],
  "Late night": [-2, -1, 0, 1, 2, 1, -1],
  Vocal: [-2, -1, 2, 4, 3, 0, -2],
  Bass: [6, 4, 2, 0, -1, 0, 1],
  Electronic: [4, 2, -1, 1, 3, 4, 5],
};
const frequencies = [60, 150, 400, 1000, 2400, 6000, 15000];

export function AudioLabPage() {
  const router = useRouter();
  const { toast, currentSong, isPlaying, playbackStatus, eqEnabled, eqBands, setEqEnabled, setEqBands,
    effects, setEffect, crossfade, setCrossfade, playbackRate, setPlaybackRate, analyser } = usePlayer();
  const embedded = currentSong.mediaKind === "youtube";
  const [preset, setPreset] = useState("Late night");
  const [tab, setTab] = useState<"Graph" | "Bands" | "AutoEQ">("Graph");
  const points = useMemo(() => eqBands.map((value, index) => `${30 + index * 65},${110 - value * 7}`).join(" "), [eqBands]);

  const choosePreset = (name: string) => { setPreset(name); setEqBands([...presets[name]]); setEqEnabled(true); };
  const updateBand = (index: number, value: number) => { setEqBands(eqBands.map((band, bandIndex) => bandIndex === index ? value : band)); setPreset("Custom"); };

  return <main className="audio-lab-page">
    <div className="audio-lab-backdrop" />
    <div className="audio-lab-content">
      <header className="audio-lab-header"><IconButton label="Back to settings" onClick={() => router.push("/settings")}><ArrowLeft size={21} /></IconButton><span className="eyebrow">MAKE IT SOUND LIKE YOU</span><h1>Audio<br />Lab</h1><p>A real-time Web Audio control room for your listening.</p></header>
      <div className="audio-lab-sheet">
        <section className="lab-overview-grid">
          <button className="lab-hero-card" onClick={() => document.getElementById("equalizer")?.scrollIntoView({ behavior: "smooth" })}><div><span className={`lab-status ${eqEnabled ? "is-on" : ""}`}>● {eqEnabled ? preset.toUpperCase() : "OFF"}</span><h2>Equalizer</h2><p>Seven bands. Infinite characters.</p></div><EqIllustration values={eqBands} /></button>
          <button className="lab-hero-card" onClick={() => document.getElementById("effects")?.scrollIntoView({ behavior: "smooth" })}><div><span className="lab-status is-on">● {Object.values(effects).filter(Boolean).length} ACTIVE</span><h2>Audio FX</h2><p>More space. More presence.</p></div><FxIllustration /></button>
        </section>
        <div className="lab-mini-grid">
          <button onClick={() => toast(currentSong.mediaKind === "demo" ? "Original demo preview · 80 kbps MP3 · locally streamed" : embedded ? "YouTube embedded release · official player" : currentSong.mediaKind === "local" ? `Imported source · ${currentSong.mimeType ?? "browser-decoded media"}` : `${currentSong.sourceLabel ?? "Provider"} · native browser stream`)}><span><strong>Audio Source</strong><small>{currentSong.mediaKind === "demo" ? "LOCAL · 80 KBPS MP3" : embedded ? "YOUTUBE · IFRAME" : currentSong.mediaKind === "local" ? "LOCAL IMPORT" : "PROVIDER STREAM"}</small></span><AudioWaveform size={31} /></button>
          <button onClick={() => document.getElementById("transitions")?.scrollIntoView({ behavior: "smooth" })}><span><strong>Transitions</strong><small>{crossfade ? `CROSSFADE · ${crossfade}s` : "CROSSFADE · OFF"}</small></span><Waves size={31} /></button>
          <button onClick={() => embedded ? toast("YouTube owns this audio; cross-origin embeds cannot enter Adu’s Web Audio graph") : isPlaying ? toast("Web Audio graph is processing the active media element") : toast("Start playback to activate the Web Audio graph")}><span><strong>Audio Pass</strong><small>{playbackStatus === "playing" ? embedded ? "YOUTUBE PLAYER · ACTIVE" : "WEB AUDIO · ACTIVE" : playbackStatus === "error" ? "SOURCE ERROR" : "READY ON PLAYBACK"}</small></span><CircleGauge size={31} /></button>
        </div>

        {embedded && <div className="settings-native-note"><AudioLines size={18} /><p>YouTube’s official player owns this recording’s audio and video. Volume and tempo are sent to that player; EQ, effects, waveform analysis, and crossfade apply only to native/local sources.</p></div>}
        <LiveAnalyser analyser={analyser} active={isPlaying && !embedded} />

        <section className="lab-section" id="equalizer"><div className="lab-section-heading"><div><span className="eyebrow">FREQUENCY, MEET FEELING</span><h2>Equalizer</h2></div><Toggle checked={eqEnabled} onChange={setEqEnabled} label="Enable equalizer" /></div>
          <div className="eq-panel">
            <div className="eq-tabs" role="tablist">{(["Graph", "Bands", "AutoEQ"] as const).map((item) => <button role="tab" aria-selected={tab === item} className={tab === item ? "is-active" : ""} key={item} onClick={() => setTab(item)}>{item}</button>)}</div>
            <AnimatePresence mode="wait"><motion.div key={tab} initial={{ opacity: 0, x: 15 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -15 }} transition={{ duration: .22 }}>
              {tab === "Graph" && <div className={`eq-graph ${!eqEnabled ? "is-disabled" : ""}`}><div className="eq-grid-lines" /><svg viewBox="0 0 450 220" preserveAspectRatio="none" aria-label="Equalizer response graph"><defs><linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#d6ceff" stopOpacity=".3" /><stop offset="1" stopColor="#d6ceff" stopOpacity="0" /></linearGradient></defs><path d={`M30,110 L${points.replaceAll(" ", " L")} L420,190 L30,190Z`} fill="url(#eqFill)" /><polyline points={points} fill="none" stroke="#ded7ff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />{eqBands.map((value, index) => <circle key={index} cx={30 + index * 65} cy={110 - value * 7} r="5" fill="#111" stroke="#eee" strokeWidth="2" />)}</svg><div className="eq-frequencies">{frequencies.map((frequency) => <span key={frequency}>{frequency >= 1000 ? `${frequency / 1000}k` : frequency}</span>)}</div></div>}
              {tab === "Bands" && <div className={`eq-bands ${!eqEnabled ? "is-disabled" : ""}`}>{eqBands.map((value, index) => <label key={frequencies[index]}><span>{value > 0 ? "+" : ""}{value} dB</span><input aria-label={`${frequencies[index]} hertz`} type="range" min={-8} max={8} step={1} value={value} disabled={!eqEnabled} onChange={(event) => updateBand(index, Number(event.target.value))} style={{ "--seek-progress": `${(value + 8) / 16 * 100}%` } as React.CSSProperties} /><strong>{frequencies[index] >= 1000 ? `${frequencies[index] / 1000}k` : frequencies[index]}Hz</strong></label>)}</div>}
              {tab === "AutoEQ" && <div className="autoeq-panel"><Sparkles size={32} /><h3>Headphone-inspired profiles</h3><p>These are generic EQ presets, not measured headphone calibration. Selecting one applies the Vocal preset.</p><select aria-label="Headphone profile" defaultValue="" onChange={() => choosePreset("Vocal")}><option value="" disabled>Choose a profile</option><option>Apple AirPods Pro · generic</option><option>Sony WH-1000XM5 · generic</option><option>Nothing Ear · generic</option></select></div>}
            </motion.div></AnimatePresence>
            <div className="preset-row">{Object.keys(presets).map((name) => <button className={preset === name ? "is-active" : ""} key={name} onClick={() => choosePreset(name)}>{name}</button>)}<button aria-label="Reset equalizer" onClick={() => choosePreset("Flat")}><RotateCcw size={15} /></button></div>
          </div>
        </section>

        <section className="lab-section" id="effects"><div className="lab-section-heading"><div><span className="eyebrow">SPACE & CHARACTER</span><h2>Audio FX</h2></div><span className="lab-section-count">{Object.values(effects).filter(Boolean).length} on</span></div><div className="fx-grid">{[
          { name: "Stage", description: "Stereo micro-delay for a wider stage", icon: AudioLines },
          { name: "Reverb", description: "A generated 1.7-second convolution space", icon: Waves },
          { name: "Loudness", description: "Dynamic compression for low-volume presence", icon: Zap },
          { name: "Spatial", description: "HRTF headphone positioning", icon: Headphones },
        ].map(({ name, description, icon: Icon }) => <div className={`fx-card ${effects[name as keyof typeof effects] ? "is-on" : ""}`} key={name}><div className="fx-illustration"><Icon size={45} strokeWidth={1} /><span /><span /><span /></div><div><strong>{name}</strong><p>{description}</p></div><Toggle checked={effects[name as keyof typeof effects]} onChange={(value) => setEffect(name as keyof typeof effects, value)} label={`Enable ${name}`} /></div>)}</div></section>

        <section className="lab-section" id="transitions"><div className="lab-section-heading"><div><span className="eyebrow">BETWEEN THE SONGS</span><h2>Transitions & tempo</h2></div></div>
          <div className="transition-panel"><div className="transition-copy"><Waves size={26} /><div><strong>Crossfade</strong><p>Overlap the outgoing and incoming local sources.</p></div><span>{crossfade}s</span></div><input type="range" aria-label="Crossfade seconds" min={0} max={12} value={crossfade} onChange={(event) => setCrossfade(Number(event.target.value))} style={{ "--seek-progress": `${crossfade / 12 * 100}%` } as React.CSSProperties} /><div className="transition-labels"><span>Off</span><span>12 seconds</span></div></div>
          <div className="transition-panel tempo-panel"><div className="transition-copy"><Gauge size={26} /><div><strong>Tempo</strong><p>Playback speed with browser pitch preservation.</p></div><span>{playbackRate.toFixed(2)}×</span></div><input type="range" aria-label="Playback speed" min={0.5} max={2} step={0.05} value={playbackRate} onChange={(event) => setPlaybackRate(Number(event.target.value))} style={{ "--seek-progress": `${(playbackRate - .5) / 1.5 * 100}%` } as React.CSSProperties} /><div className="transition-labels"><span>0.5×</span><button onClick={() => setPlaybackRate(1)}>Reset</button><span>2×</span></div></div>
        </section>
        <div className="lab-footer"><Activity size={17} /><span>{embedded ? "Cross-origin YouTube audio cannot enter Adu’s Web Audio graph. Native EQ and effects remain saved for native/local playback." : "EQ, stereo stage, convolution reverb, compression, HRTF, and tempo control the active Web Audio graph. Independent pitch shifting is not claimed."}</span></div>
      </div>
    </div>
  </main>;
}

function LiveAnalyser({ analyser, active }: { analyser: () => AnalyserNode | null; active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      const context = canvas?.getContext("2d");
      const node = analyser();
      if (canvas && context) {
        const width = canvas.width = canvas.clientWidth * Math.min(window.devicePixelRatio, 2);
        const height = canvas.height = 180;
        context.clearRect(0, 0, width, height);
        const gradient = context.createLinearGradient(0, 0, width, 0);
        gradient.addColorStop(0, "#8e7cc3"); gradient.addColorStop(.5, "#e3d9ff"); gradient.addColorStop(1, "#8e7cc3");
        context.strokeStyle = gradient; context.lineWidth = 2; context.beginPath();
        if (node) {
          const data = new Uint8Array(node.fftSize);
          node.getByteTimeDomainData(data);
          data.forEach((value, index) => { const x = index / (data.length - 1) * width; const y = value / 255 * height; if (index === 0) context.moveTo(x, y); else context.lineTo(x, y); });
        } else { context.moveTo(0, height / 2); context.lineTo(width, height / 2); }
        context.stroke();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [analyser]);
  return <section className="live-analyser"><div><span className="eyebrow">REAL-TIME OUTPUT</span><h2>{active ? "Signal monitor" : "Monitor standing by"}</h2><p>{active ? "Waveform measured after the active effects chain." : "Start a song to create the audio graph and inspect its output."}</p></div><canvas ref={canvasRef} aria-label="Live audio waveform" /></section>;
}

function EqIllustration({ values }: { values: number[] }) { return <div className="eq-illustration">{values.slice(0, 5).map((value, index) => <span key={index} style={{ "--eq-y": `${45 - value * 3}%` } as React.CSSProperties}><i /><b /></span>)}</div>; }
function FxIllustration() { return <div className="fx-big-letter">FX<span /></div>; }
