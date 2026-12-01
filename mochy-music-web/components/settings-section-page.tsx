"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ChevronRight, CircleAlert, Cloud, Database, ExternalLink, Laptop, MonitorSpeaker, Puzzle, RotateCcw, Sparkles, Tv } from "lucide-react";
import { notFound, useRouter } from "next/navigation";
import { useState } from "react";
import { AudioLabPage } from "./audio-lab-page";
import { usePlayer } from "./player-provider";
import { SettingsIcon } from "./settings-icons";
import { getSettingsSection, type SettingRow } from "@/lib/settings";
import { IconButton, Toggle } from "./ui";

export function SettingsSectionPage({ id }: { id: string }) {
  if (id === "audio-lab") return <AudioLabPage />;
  const section = getSettingsSection(id);
  if (!section) notFound();
  return <main className="page-content settings-subpage">
    <SubpageHeader title={section.title} subtitle={section.description} icon={section.icon} />
    {id === "integrations" ? <Integrations /> : id === "modules" ? <Modules /> : id === "devices" ? <Devices /> : <>
      {id === "storage" && <StorageOverview />}
      <div className="settings-group">{section.rows.map((row) => <SettingItem key={row.id} row={row} section={id} />)}</div>
      {id === "now-playing" && <PlayerShortcut />}
      {id === "customisation" && <AccentPicker />}
      <div className="settings-native-note"><CircleAlert size={18} /><p>These controls update the web interface where supported. Native playback features require a connected audio service.</p></div>
    </>}
  </main>;
}

function SubpageHeader({ title, subtitle, icon }: { title: string; subtitle: string; icon: string }) {
  const router = useRouter();
  return <header className="subpage-header"><IconButton label="Back to settings" onClick={() => router.push("/settings")}><ArrowLeft size={20} /></IconButton><div className="subpage-title-icon"><SettingsIcon name={icon} size={26} /></div><div><h1>{title}</h1><p>{subtitle}</p></div></header>;
}

function SettingItem({ row, section }: { row: SettingRow; section: string }) {
  const [enabled, setEnabled] = useState(!["wifi", "background"].includes(row.id));
  const [value, setValue] = useState(row.value ?? 6);
  const [choice, setChoice] = useState(row.options?.[section === "customisation" && row.id === "speed" ? 2 : 0]);
  const { motionEnabled, setMotionEnabled, toast } = usePlayer();
  const actualEnabled = row.id === "motion" ? motionEnabled : enabled;
  const changeToggle = (next: boolean) => { setEnabled(next); if (row.id === "motion") setMotionEnabled(next); };
  return <div className="setting-row"><div className="setting-row-copy"><strong>{row.title}</strong><p>{row.description}</p>{row.type === "slider" && <div className="setting-slider"><input type="range" aria-label={row.title} min={0} max={20} value={value} onChange={(event) => setValue(Number(event.target.value))} style={{ "--seek-progress": `${value / 20 * 100}%` } as React.CSSProperties} /><span>{value}s</span></div>}{row.type === "action" && <button className="setting-action" onClick={() => toast("Local demo artwork cache cleared")}><RotateCcw size={14} />Clear cache</button>}</div>{row.type === "toggle" && <Toggle checked={actualEnabled} onChange={changeToggle} label={row.title} />}{row.type === "select" && <select aria-label={row.title} value={choice} onChange={(event) => setChoice(event.target.value)}>{row.options?.map((option) => <option key={option}>{option}</option>)}</select>}</div>;
}

function PlayerShortcut() {
  const { openPlayer, setStudioOpen } = usePlayer();
  return <button className="settings-player-shortcut" onClick={() => { openPlayer(); setStudioOpen(true); }}><div><Sparkles size={22} /><span><strong>Open Player Studio</strong><small>Try all nine web player styles and edit the current one.</small></span></div><ArrowRight size={19} /></button>;
}

function AccentPicker() {
  const [accent, setAccent] = useState("Mochy");
  const choices = [{ name: "Mochy", value: "#d9d4ff" }, { name: "Peach", value: "#f0b89f" }, { name: "Sage", value: "#b4c7a4" }, { name: "Sky", value: "#a7c9e8" }];
  return <div className="accent-picker"><span className="eyebrow">INTERFACE ACCENT</span><h3>A little more you.</h3><div>{choices.map((choice) => <button key={choice.name} className={accent === choice.name ? "is-active" : ""} onClick={() => { setAccent(choice.name); document.documentElement.style.setProperty("--accent", choice.value); }}><span style={{ background: choice.value }}>{accent === choice.name && <Check size={16} />}</span>{choice.name}</button>)}</div></div>;
}

function StorageOverview() {
  return <div className="storage-overview"><div><Database size={25} /><span><strong>18.4 MB</strong><small>Web preview storage</small></span></div><div className="storage-bar"><span /></div><div className="storage-legend"><span><i />Artwork & fonts <strong>14.8 MB</strong></span><span><i />Preferences <strong>3.6 MB</strong></span></div></div>;
}

const integrations = [
  { id: "youtube", name: "YouTube Music", description: "Streaming and library provider", mark: "▶", color: "#f33" },
  { id: "spotify", name: "Spotify", description: "Import playlists and library", mark: "≋", color: "#1ed760" },
  { id: "lastfm", name: "Last.fm", description: "Scrobble your listening history", mark: "L", color: "#e13439" },
  { id: "discord", name: "Discord", description: "Share what you're listening to", mark: "D", color: "#6878e8" },
];

function Integrations() {
  const [connected, setConnected] = useState<Set<string>>(new Set());
  const { toast } = usePlayer();
  return <><div className="integration-list">{integrations.map((integration) => <div className="integration-card" key={integration.id}><span className="integration-mark" style={{ color: integration.color }}>{integration.mark}</span><div><strong>{integration.name}</strong><p>{integration.description}</p><span className={connected.has(integration.id) ? "connected" : ""}>{connected.has(integration.id) ? "● Connected for demo" : "Not connected"}</span></div><button onClick={() => { setConnected((old) => { const next = new Set(old); if (next.has(integration.id)) next.delete(integration.id); else next.add(integration.id); return next; }); toast(connected.has(integration.id) ? `${integration.name} disconnected` : `${integration.name} demo connection enabled`); }}>{connected.has(integration.id) ? "Disconnect" : "Connect"}</button></div>)}</div><div className="settings-native-note"><Cloud size={18} /><p>These are interface-only demo connections. OAuth and provider APIs must be configured on a secure Next.js backend before real accounts can be used.</p></div></>;
}

function Devices() {
  return <><div className="current-device"><span><Laptop size={28} /></span><div><small>THIS DEVICE</small><h3>Web browser</h3><p>Next.js interface · Demo transport</p></div><i /></div><div className="device-grid"><Link href="/tv" className="device-card"><Tv size={30} /><span><strong>Mochy TV</strong><small>Keyboard and remote-friendly layout</small></span><ArrowRight size={18} /></Link><button className="device-card" onClick={() => alert("Browser audio output selection is platform dependent. Use your system audio settings to choose an output.")}><MonitorSpeaker size={30} /><span><strong>Audio output</strong><small>System default</small></span><ChevronRight size={18} /></button></div><div className="settings-group"><SettingItem section="devices" row={{ id: "remote", title: "Remote keyboard controls", description: "Use arrows, Enter, and playback keys in TV mode.", type: "toggle" }} /><SettingItem section="devices" row={{ id: "wifi", title: "Same-network discovery", description: "Reserved for a future local device adapter.", type: "toggle" }} /></div></>;
}

function Modules() {
  return <><div className="modules-hero"><Puzzle size={34} /><span className="eyebrow">MOCHY MODULES</span><h2>Built to be more than one app.</h2><p>Android modules can replace native routes, themes, players, and menus. They cannot execute in a browser and are intentionally not emulated here.</p></div><div className="module-placeholder-grid">{["Module Store", "Installed Modules", "Module Repository"].map((name) => <div key={name}><Puzzle size={22} /><strong>{name}</strong><span>Native Android only</span></div>)}</div><a className="secondary-button module-source-link" href="https://github.com/realidkroo/Mochy-Music" target="_blank" rel="noreferrer">Explore the original project<ExternalLink size={16} /></a></>;
}
