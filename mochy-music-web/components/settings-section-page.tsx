"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ChevronRight, CircleAlert, Cloud, Database, ExternalLink, Laptop, MonitorSpeaker, Puzzle, RefreshCw, Sparkles, Tv } from "lucide-react";
import { notFound, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AudioLabPage } from "./audio-lab-page";
import { FeatureGuide } from "./feature-guide";
import { usePlayer } from "./player-provider";
import { SettingsIcon } from "./settings-icons";
import { getSettingsSection, type SettingRow } from "@/lib/settings";
import { IconButton, Toggle } from "./ui";

export function SettingsSectionPage({ id }: { id: string }) {
  if (id === "audio-lab") return <AudioLabPage />;
  if (id === "features") return <FeatureGuide />;
  const section = getSettingsSection(id);
  if (!section) notFound();
  return <main className="page-content settings-subpage">
    <SubpageHeader title={section.title} subtitle={section.description} icon={section.icon} />
    {id === "integrations" ? <Integrations /> : id === "modules" ? <Modules /> : id === "devices" ? <Devices /> : <>
      {id === "storage" && <StorageOverview />}
      {section.rows.length > 0 && <div className="settings-group">{section.rows.map((row) => <SettingItem key={row.id} row={row} />)}</div>}
      {id === "now-playing" && <PlayerShortcut />}
      {id === "customisation" && <AccentPicker />}
      <div className="settings-native-note"><CircleAlert size={18} /><p>These controls apply to local web playback and interface behavior. They do not imply external streaming accounts, Android platform services, or cloud synchronization.</p></div>
    </>}
  </main>;
}

function SubpageHeader({ title, subtitle, icon }: { title: string; subtitle: string; icon: string }) {
  const router = useRouter();
  return <header className="subpage-header"><IconButton label="Back to settings" onClick={() => router.push("/settings")}><ArrowLeft size={20} /></IconButton><div className="subpage-title-icon"><SettingsIcon name={icon} size={26} /></div><div><h1>{title}</h1><p>{subtitle}</p></div></header>;
}

function SettingItem({ row }: { row: SettingRow }) {
  const { preferences, updatePreference, setEffect, crossfade, setCrossfade, playbackRate, setPlaybackRate, setVideoQuality } = usePlayer();
  const toggles: Record<string, boolean> = {
    motion: preferences.motion, blur: preferences.blur, swipe: preferences.swipeArtwork, hold: preferences.holdForStyles,
    lyrics: preferences.keepAwake, marquee: preferences.marquee, remember: preferences.restoreLastTab,
    background: preferences.pauseWhenHidden, haptics: preferences.haptics, normalize: preferences.effects.Loudness,
  };
  const changeToggle = (value: boolean) => {
    if (row.id === "normalize") { setEffect("Loudness", value); return; }
    const keys: Record<string, keyof typeof preferences> = { motion: "motion", blur: "blur", swipe: "swipeArtwork", hold: "holdForStyles", lyrics: "keepAwake", marquee: "marquee", remember: "restoreLastTab", background: "pauseWhenHidden", haptics: "haptics" };
    const key = keys[row.id]; if (key) updatePreference({ [key]: value });
  };
  const choice = row.id === "quality" ? (preferences.videoQuality === "auto" ? "Auto" : `${preferences.videoQuality}p`) : row.id === "speed" ? `${playbackRate}×` : row.id === "font" ? (preferences.font === "inter" ? "Inter" : "System default") : row.options?.[0];
  const changeChoice = (value: string) => {
    if (row.id === "quality") setVideoQuality(value === "Auto" ? "auto" : value === "360p" ? "360" : "720");
    if (row.id === "speed") setPlaybackRate(Number(value.replace("×", "")));
    if (row.id === "font") updatePreference({ font: value === "Inter" ? "inter" : "system" });
  };
  return <div className="setting-row"><div className="setting-row-copy"><strong>{row.title}</strong><p>{row.description}</p>
    {row.type === "slider" && <div className="setting-slider"><input type="range" aria-label={row.title} min={0} max={12} value={crossfade} onChange={(event) => setCrossfade(Number(event.target.value))} style={{ "--seek-progress": `${crossfade / 12 * 100}%` } as React.CSSProperties} /><span>{crossfade}s</span></div>}
  </div>{row.type === "toggle" && <Toggle checked={toggles[row.id] ?? false} onChange={changeToggle} label={row.title} />}{row.type === "select" && <select aria-label={row.title} value={choice} onChange={(event) => changeChoice(event.target.value)}>{row.options?.map((option) => <option key={option}>{option}</option>)}</select>}</div>;
}

function PlayerShortcut() {
  const { openPlayer, setStudioOpen } = usePlayer();
  return <button className="settings-player-shortcut" onClick={() => { openPlayer(); setStudioOpen(true); }}><div><Sparkles size={22} /><span><strong>Open Player Studio</strong><small>Try all nine web player styles and edit the current one.</small></span></div><ArrowRight size={19} /></button>;
}

function AccentPicker() {
  const { preferences, updatePreference } = usePlayer();
  const choices = [{ name: "Adu", value: "#4a6bff" }, { name: "Peach", value: "#f0b89f" }, { name: "Sage", value: "#b4c7a4" }, { name: "Sky", value: "#a7c9e8" }];
  return <div className="accent-picker"><span className="eyebrow">INTERFACE ACCENT</span><h3>A little more you.</h3><div>{choices.map((choice) => <button key={choice.name} className={preferences.accent === choice.value ? "is-active" : ""} onClick={() => updatePreference({ accent: choice.value })}><span style={{ background: choice.value }}>{preferences.accent === choice.value && <Check size={16} />}</span>{choice.name}</button>)}</div></div>;
}

type StorageData = { importedCount: number; importedBytes: number; favoriteCount: number; historyCount: number; playlistCount: number; databaseBytes: number; demoMediaBytes: number; demoFileCount: number; totalBytes: number };
const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;
function StorageOverview() {
  const [data, setData] = useState<StorageData | null>(null);
  const [error, setError] = useState("");
  const load = async () => {
    setError("");
    try { const response = await fetch("/api/storage", { cache: "no-store" }); if (!response.ok) throw new Error("Storage measurement failed"); setData(await response.json() as StorageData); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Storage measurement failed"); }
  };
  useEffect(() => { const timer = setTimeout(() => void load(), 0); return () => clearTimeout(timer); }, []);
  return <><div className="storage-overview"><div><Database size={25} /><span><strong>{data ? megabytes(data.totalBytes) : "Measuring…"}</strong><small>Measured on this server · no cache estimate</small></span><IconButton label="Refresh storage measurement" onClick={() => void load()}><RefreshCw size={17} /></IconButton></div><div className="storage-bar"><span style={{ width: data ? `${Math.min(100, Math.max(3, data.totalBytes / (200 * 1024 * 1024) * 100))}%` : "3%" }} /></div><div className="storage-legend"><span><i />Demo media <strong>{data ? `${megabytes(data.demoMediaBytes)} · ${data.demoFileCount} files` : "—"}</strong></span><span><i />Imports <strong>{data ? `${megabytes(data.importedBytes)} · ${data.importedCount} tracks` : "—"}</strong></span><span><i />SQLite <strong>{data ? megabytes(data.databaseBytes) : "—"}</strong></span></div></div>{error && <p className="form-error" role="alert">{error}</p>}{data && <div className="settings-native-note"><CircleAlert size={18} /><p>{data.favoriteCount} favorites, {data.historyCount} history events, and {data.playlistCount} playlists are stored in the local SQLite library. Downloads saved to your device are not counted here.</p></div>}</>;
}

const integrations = [
  { id: "youtube", name: "YouTube Music", description: "Public catalog, embedded full-length releases, albums, and matched music videos", mark: "▶", color: "#f33", reason: "The public catalog is active. Personal YouTube accounts, private libraries, likes, and account-only sessions are not connected." },
  { id: "spotify", name: "Spotify", description: "Playlist import and library provider", mark: "≋", color: "#1ed760", reason: "Spotify OAuth and a playback SDK session are not configured." },
  { id: "lastfm", name: "Last.fm", description: "Scrobble listening history", mark: "L", color: "#e13439", reason: "A Last.fm API key and authenticated user session are required." },
  { id: "discord", name: "Discord", description: "Share what you're listening to", mark: "D", color: "#6878e8", reason: "Discord Rich Presence requires a native desktop bridge; it is not available in this browser port." },
];
function Integrations() {
  const { toast } = usePlayer();
  return <><div className="integration-list">{integrations.map((integration) => <div className="integration-card" key={integration.id}><span className="integration-mark" style={{ color: integration.color }}>{integration.mark}</span><div><strong>{integration.name}</strong><p>{integration.description}</p><span>{integration.id === "youtube" ? "Catalog active · account not connected" : "Not configured"}</span></div><button onClick={() => toast(integration.reason)}>{integration.id === "youtube" ? "Details" : "Requirements"}</button></div>)}</div><div className="settings-native-note"><Cloud size={18} /><p>YouTube Music public catalog and official embedded playback are available without a personal account; individual upload owners may disable embedding. Audius and Apple previews also work without OAuth. Spotify, Last.fm, Discord, private libraries, and cloud accounts remain unconnected.</p></div></>;
}

function Devices() {
  const { toast, playbackStatus } = usePlayer();
  return <><div className="current-device"><span><Laptop size={28} /></span><div><small>THIS DEVICE</small><h3>Web browser</h3><p>Native Web Audio + official YouTube embed · {playbackStatus}</p></div><i /></div><div className="device-grid"><Link href="/tv" className="device-card"><Tv size={30} /><span><strong>Adu TV</strong><small>Keyboard and remote-friendly layout</small></span><ArrowRight size={18} /></Link><button className="device-card" onClick={() => toast("Use your operating system's audio output settings. Per-device browser output selection is not configured in this build.")}><MonitorSpeaker size={30} /><span><strong>Audio output</strong><small>System default</small></span><ChevronRight size={18} /></button></div><div className="settings-native-note"><CircleAlert size={18} /><p>TV mode supports arrow keys, Enter, Space, and Backspace. Same-network discovery, Chromecast, and native remote pairing are not available in this browser build.</p></div></>;
}

function Modules() {
  const active = [
    ["YouTube Music", "Search · albums · full tracks · official videos"],
    ["Audius", "Search · open full-track playback · comments"],
    ["Apple Preview", "Catalog · albums · official 30-second previews"],
    ["Local Music", "Audio/video imports · persistent device vault"],
    ["Lyrics & Translation", "LRCLib → BetterLyrics → LyricsPlus fallback"],
  ];
  return <><div className="modules-hero"><Puzzle size={34} /><span className="eyebrow">ADU PROVIDER MODULES</span><h2>One player. Real sources.</h2><p>Adu routes search, collections, playback, lyrics, and video through the providers below. Combined search prefers a full YouTube Music match, then Audius, while Apple remains clearly labelled as preview-only.</p></div><div className="settings-group">{active.map(([name, detail]) => <div className="setting-row" key={name}><div className="setting-row-copy"><strong>{name}</strong><p>{detail}</p></div><span className="source-full">Active</span></div>)}</div><div className="modules-hero"><span className="eyebrow">NATIVE MODULE BOUNDARY</span><h2>Android code is not browser code.</h2><p>Native Android modules can replace routes, themes, players, and menus. They cannot execute in this web app. Monochrome, JioSaavn, Apple Music account streaming, Spotify Canvas, Widevine, and private-account modules are not simulated as connected.</p></div><div className="module-placeholder-grid">{["Module Store", "Native Android Modules", "Module Repository"].map((name) => <div key={name}><Puzzle size={22} /><strong>{name}</strong><span>Unavailable on web</span></div>)}</div><a className="secondary-button module-source-link" href="https://github.com/realidkroo/Mochy-Music" target="_blank" rel="noreferrer">Explore the original project<ExternalLink size={16} /></a></>;
}
