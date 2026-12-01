"use client";

import { AnimatePresence, motion } from "motion/react";
import { Activity, ArrowLeft, AudioLines, AudioWaveform, CircleGauge, Headphones, RotateCcw, Sparkles, Waves, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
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
  const [eqOn, setEqOn] = useState(true);
  const [preset, setPreset] = useState("Late night");
  const [bands, setBands] = useState(presets["Late night"]);
  const [tab, setTab] = useState<"Graph" | "Bands" | "AutoEQ">("Graph");
  const [effects, setEffects] = useState<Record<string, boolean>>({ Stage: true, Reverb: false, Loudness: true, Spatial: false });
  const [crossfade, setCrossfade] = useState(6);
  const { toast } = usePlayer();
  const points = useMemo(() => bands.map((value, index) => `${30 + index * 65},${110 - value * 7}`).join(" "), [bands]);

  const choosePreset = (name: string) => { setPreset(name); setBands([...presets[name]]); setEqOn(true); };
  const updateBand = (index: number, value: number) => { setBands((old) => old.map((band, bandIndex) => bandIndex === index ? value : band)); setPreset("Custom"); };

  return <main className="audio-lab-page">
    <div className="audio-lab-backdrop" />
    <div className="audio-lab-content">
      <header className="audio-lab-header"><IconButton label="Back to settings" onClick={() => router.push("/settings")}><ArrowLeft size={21} /></IconButton><span className="eyebrow">MAKE IT SOUND LIKE YOU</span><h1>Audio<br />Lab</h1><p>A living control room for your listening.</p></header>
      <div className="audio-lab-sheet">
        <section className="lab-overview-grid">
          <button className="lab-hero-card" onClick={() => document.getElementById("equalizer")?.scrollIntoView({ behavior: "smooth" })}><div><span className={`lab-status ${eqOn ? "is-on" : ""}`}>● {eqOn ? preset.toUpperCase() : "OFF"}</span><h2>Equalizer</h2><p>Seven bands. Infinite characters.</p></div><EqIllustration values={bands} /></button>
          <button className="lab-hero-card" onClick={() => document.getElementById("effects")?.scrollIntoView({ behavior: "smooth" })}><div><span className="lab-status is-on">● {Object.values(effects).filter(Boolean).length} ACTIVE</span><h2>Audio FX</h2><p>More space. More presence.</p></div><FxIllustration /></button>
        </section>
        <div className="lab-mini-grid"><button onClick={() => toast("Quality is set to Auto · High in this demo")}><span><strong>Audio Quality</strong><small>AUTO · HIGH</small></span><AudioWaveform size={31} /></button><button onClick={() => document.getElementById("transitions")?.scrollIntoView({ behavior: "smooth" })}><span><strong>Transitions</strong><small>CROSSFADE · {crossfade}s</small></span><Waves size={31} /></button><button onClick={() => toast("Audio Pass requires a Web Audio graph connected to a real media source")}><span><strong>Audio Pass</strong><small>DEMO TRANSPORT</small></span><CircleGauge size={31} /></button></div>

        <section className="lab-section" id="equalizer"><div className="lab-section-heading"><div><span className="eyebrow">FREQUENCY, MEET FEELING</span><h2>Equalizer</h2></div><Toggle checked={eqOn} onChange={setEqOn} label="Enable equalizer" /></div>
          <div className="eq-panel">
            <div className="eq-tabs" role="tablist">{(["Graph", "Bands", "AutoEQ"] as const).map((item) => <button role="tab" aria-selected={tab === item} className={tab === item ? "is-active" : ""} key={item} onClick={() => setTab(item)}>{item}</button>)}</div>
            <AnimatePresence mode="wait"><motion.div key={tab} initial={{ opacity: 0, x: 15 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -15 }} transition={{ duration: .22 }}>
              {tab === "Graph" && <div className={`eq-graph ${!eqOn ? "is-disabled" : ""}`}><div className="eq-grid-lines" /><svg viewBox="0 0 450 220" preserveAspectRatio="none" aria-label="Equalizer response graph"><defs><linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#d6ceff" stopOpacity=".3" /><stop offset="1" stopColor="#d6ceff" stopOpacity="0" /></linearGradient></defs><path d={`M30,110 L${points.replaceAll(" ", " L")} L420,190 L30,190Z`} fill="url(#eqFill)" /><polyline points={points} fill="none" stroke="#ded7ff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />{bands.map((value, index) => <circle key={index} cx={30 + index * 65} cy={110 - value * 7} r="5" fill="#111" stroke="#eee" strokeWidth="2" />)}</svg><div className="eq-frequencies">{frequencies.map((frequency) => <span key={frequency}>{frequency >= 1000 ? `${frequency / 1000}k` : frequency}</span>)}</div></div>}
              {tab === "Bands" && <div className={`eq-bands ${!eqOn ? "is-disabled" : ""}`}>{bands.map((value, index) => <label key={frequencies[index]}><span>{value > 0 ? "+" : ""}{value} dB</span><input aria-label={`${frequencies[index]} hertz`} type="range" min={-8} max={8} step={1} value={value} disabled={!eqOn} onChange={(event) => updateBand(index, Number(event.target.value))} style={{ "--seek-progress": `${(value + 8) / 16 * 100}%` } as React.CSSProperties} /><strong>{frequencies[index] >= 1000 ? `${frequencies[index] / 1000}k` : frequencies[index]}Hz</strong></label>)}</div>}
              {tab === "AutoEQ" && <div className="autoeq-panel"><Sparkles size={32} /><h3>Tune for your headphones</h3><p>Choose a profile to preview the AutoEQ interface. Real calibration requires a connected audio graph.</p><select aria-label="Headphone profile" onChange={() => choosePreset("Vocal")}><option>Choose your headphones</option><option>Apple AirPods Pro</option><option>Sony WH-1000XM5</option><option>Nothing Ear</option></select></div>}
            </motion.div></AnimatePresence>
            <div className="preset-row">{Object.keys(presets).map((name) => <button className={preset === name ? "is-active" : ""} key={name} onClick={() => choosePreset(name)}>{name}</button>)}<button aria-label="Reset equalizer" onClick={() => choosePreset("Flat")}><RotateCcw size={15} /></button></div>
          </div>
        </section>

        <section className="lab-section" id="effects"><div className="lab-section-heading"><div><span className="eyebrow">SPACE & CHARACTER</span><h2>Audio FX</h2></div><span className="lab-section-count">{Object.values(effects).filter(Boolean).length} on</span></div><div className="fx-grid">{[
          { name: "Stage", description: "A wider, more open stereo stage", icon: AudioLines },
          { name: "Reverb", description: "A sense of space around each note", icon: Waves },
          { name: "Loudness", description: "Presence at lower listening volumes", icon: Zap },
          { name: "Spatial", description: "A three-dimensional headphone preview", icon: Headphones },
        ].map(({ name, description, icon: Icon }) => <div className={`fx-card ${effects[name] ? "is-on" : ""}`} key={name}><div className="fx-illustration"><Icon size={45} strokeWidth={1} /><span /><span /><span /></div><div><strong>{name}</strong><p>{description}</p></div><Toggle checked={effects[name]} onChange={(value) => setEffects((old) => ({ ...old, [name]: value }))} label={`Enable ${name}`} /></div>)}</div></section>

        <section className="lab-section" id="transitions"><div className="lab-section-heading"><div><span className="eyebrow">BETWEEN THE SONGS</span><h2>Transitions</h2></div></div><div className="transition-panel"><div className="transition-copy"><Waves size={26} /><div><strong>Crossfade</strong><p>Let the next song arrive before the last one leaves.</p></div><span>{crossfade}s</span></div><input type="range" aria-label="Crossfade seconds" min={0} max={20} value={crossfade} onChange={(event) => setCrossfade(Number(event.target.value))} style={{ "--seek-progress": `${crossfade / 20 * 100}%` } as React.CSSProperties} /><div className="transition-labels"><span>Off</span><span>20 seconds</span></div></div></section>
        <div className="lab-footer"><Activity size={17} /><span>Visual controls are functional; real-time DSP needs a Web Audio provider.</span></div>
      </div>
    </div>
  </main>;
}

function EqIllustration({ values }: { values: number[] }) {
  return <div className="eq-illustration">{values.slice(0, 5).map((value, index) => <span key={index} style={{ "--eq-y": `${45 - value * 3}%` } as React.CSSProperties}><i /><b /></span>)}</div>;
}
function FxIllustration() { return <div className="fx-big-letter">FX<span /></div>; }
