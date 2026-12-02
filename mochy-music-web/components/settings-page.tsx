"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, AudioLines, Check, ChevronRight, CircleAlert, CloudDownload, Database, ExternalLink, FileJson, FolderInput, Keyboard, Library, LoaderCircle, Music2, Play, Puzzle, RefreshCw, Settings2, ShieldCheck, Upload, Video } from "lucide-react";
import { useRef, useState } from "react";
import { AduLogo } from "./nocturne-logo";
import { usePlayer } from "./player-provider";
import { settingsSections } from "@/lib/settings";
import { Toggle } from "./ui";

type SettingsTab = "general" | "shortcuts" | "plugins" | "mcp" | "about";

export function SettingsPage() {
  const { preferences, updatePreference, allSongs, homeSections, refreshCatalog, catalogLoading, openPlayer, setPlayerPage, refreshLibrary, toast } = usePlayer();
  const router = useRouter();
  const [tab, setTab] = useState<SettingsTab>("plugins");
  const [source, setSource] = useState("library");
  const [pluginView, setPluginView] = useState<"installed" | "official">("installed");
  const [restoring, setRestoring] = useState(false);
  const [themeName, setThemeName] = useState("Adu");
  const restoreRef = useRef<HTMLInputElement>(null);
  const themeRef = useRef<HTMLInputElement>(null);
  const imports = allSongs.filter((song) => song.mediaKind === "local");
  const providerTracks = homeSections.reduce((count, section) => count + section.songs.length, 0);
  const nav = [{ id: "general", label: "General", icon: Settings2 }, { id: "shortcuts", label: "Shortcuts", icon: Keyboard }, { id: "plugins", label: "Plugins", icon: Puzzle }, { id: "mcp", label: "MCP", icon: AudioLines }, { id: "about", label: "About", icon: CircleAlert }] as const;

  const restore = async (file?: File) => {
    if (!file) return; setRestoring(true);
    try {
      const response = await fetch("/api/backup", { method: "POST", headers: { "Content-Type": "application/json" }, body: await file.text() });
      const payload = await response.json() as { error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message ?? "Backup restore failed");
      await refreshLibrary(); toast("Library, playlists, history, and settings restored. Media files were not changed.");
    } catch (error) { toast(error instanceof Error ? error.message : "Backup restore failed"); }
    finally { setRestoring(false); if (restoreRef.current) restoreRef.current.value = ""; }
  };
  const installTheme = async (file?: File) => {
    if (!file) return;
    try {
      const value = JSON.parse(await file.text()) as { name?: unknown; accent?: unknown };
      if (typeof value.name !== "string" || !value.name.trim() || typeof value.accent !== "string" || !/^#[0-9a-fA-F]{6}$/.test(value.accent)) throw new Error("Use a Adu theme JSON with name and a six-digit hex accent.");
      updatePreference({ accent: value.accent }); setThemeName(value.name.slice(0, 40)); toast(`Installed “${value.name}” appearance pack`);
    } catch (error) { toast(error instanceof Error ? error.message : "Theme installation failed"); }
    finally { if (themeRef.current) themeRef.current.value = ""; }
  };

  return <main className="noct-page noct-settings-page"><header className="noct-settings-heading"><h1>Settings</h1><span>Adu for web</span></header><div className="noct-settings-layout"><nav className="noct-settings-nav" aria-label="Settings sections">{nav.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? "is-active" : ""} onClick={() => setTab(id)}><Icon size={17} /><span>{label}</span><ChevronRight size={14} /></button>)}</nav><div className="noct-settings-content">
    {tab === "plugins" && <section><div className="noct-plugin-title"><div><h2>Plugins</h2><p>Real sources and capabilities in this browser build.</p></div><button className="noct-button noct-button-light" onClick={() => themeRef.current?.click()}><PlusIcon />Install appearance</button><input ref={themeRef} hidden type="file" accept="application/json,.json" onChange={(event) => void installTheme(event.target.files?.[0])} /></div>
      <div className="noct-source-picker"><span>Music Source</span>{[{ id: "library", name: "Local Music", icon: Music2 }, { id: "youtube", name: "YouTube Music", icon: Video }, { id: "audius", name: "Audius Full Tracks", icon: AudioLines }, { id: "deezer", name: "Deezer Previews", icon: Play }, { id: "apple", name: "Apple Previews", icon: Play }].map(({ id, name, icon: Icon }) => <button key={id} className={source === id ? "is-active" : ""} onClick={() => { setSource(id); if (id === "library") router.push("/library"); if (id === "apple" || id === "deezer" || id === "youtube") router.push("/search"); if (id === "audius") void refreshCatalog().then(() => toast("Catalog reload finished. Check Home for provider status.")); }}><i>{source === id && <span />}</i><Icon size={17} />{name}</button>)}</div>
      <div className="noct-plugin-toolbar"><div><button className={pluginView === "installed" ? "is-active" : ""} onClick={() => setPluginView("installed")}>Installed <sup>7</sup></button><button className={pluginView === "official" ? "is-active" : ""} onClick={() => setPluginView("official")}>Official <sup>5</sup></button></div><div><Link href="/settings/modules"><FolderInput size={15} />Module guide</Link><button onClick={() => { void refreshCatalog().then(() => toast("Catalog reload finished. Check source status for any unavailable providers.")); }} disabled={catalogLoading}><RefreshCw size={15} className={catalogLoading ? "spin" : ""} />Reload</button></div></div>
      <div className="noct-plugin-grid">
        <PluginCard icon={<Video />} color="#e34b4b" name="YouTube Music" version="v1" author="YouTube / InnerTube" description="Search full tracks and official music videos, open albums, and play provider-permitted media." status="Catalog active" footer="No personal account connection" action={<Link href="/search">Search YouTube</Link>} />
        {pluginView === "installed" && <PluginCard icon={<Music2 />} color="#202225" name="Local Music" version="Built-in" author="Adu" description="Play audio and video files stored in this browser's media vault." status="Active" footer={`${imports.length} imported item${imports.length === 1 ? "" : "s"}`} action={<Link href="/library">Open library</Link>} />}
        <PluginCard icon={<AudioLines />} color="#4a6bff" name="Audius" version="v1" author="Open catalog" description="Search and stream full-length independent/provider-supplied tracks." status="Active" footer={`${providerTracks} Home rows across sources`} action={<button disabled={catalogLoading} onClick={() => void refreshCatalog()}>Reload catalog</button>} />
        <PluginCard icon={<Play />} color="#e85870" name="Apple Preview" version="v1" author="Apple metadata" description="Familiar artists, real albums, artwork, and official 30-second previews." status="Preview only" footer="Never labelled as full tracks" action={<Link href="/search">Search Apple</Link>} />
        <PluginCard icon={<FileJson />} color="#2a9c89" name="Lyric Finder" version="v1.1" author="Adu providers" description="LRCLib, BetterLyrics and LyricsPlus fallback with synced seeking." status="Active" footer="Translation available on demand" action={<button onClick={() => { setPlayerPage("lyrics"); openPlayer(); }}>Open lyrics</button>} />
        <PluginCard icon={<Video />} color="#8a674c" name="Video Engine" version="v1" author="Adu" description="Synchronized official YouTube music videos, local video, original visuals, fit, fullscreen and PiP." status="Active" footer="Requires a source that supplies video" action={<button onClick={() => { setPlayerPage("video"); openPlayer(); }}>Open video</button>} />
        {pluginView === "installed" && <PluginCard icon={<Database />} color="#59606d" name="Backup & Restore" version="v1" author="Adu" description="Export and restore validated library metadata, history and preferences." status="Local JSON" footer="Media blobs are not included" action={<a href="/api/backup" download>Export backup</a>} />}
      </div>
      <div className="noct-plugin-note"><ShieldCheck size={18} /><p>Android code modules cannot execute in a browser. Appearance packs accept a small local JSON file; they are not remote code and never run scripts. Example: <code>{`{"name":"Midnight","accent":"#4a6bff"}`}</code></p></div>
    </section>}

    {tab === "general" && <section><div className="noct-plugin-title"><div><h2>General</h2><p>Playback, appearance, storage, and connected capabilities.</p></div></div><div className="noct-general-profile"><span>{preferences.displayName.charAt(0).toUpperCase()}</span><label>Display name<input value={preferences.displayName} maxLength={24} onChange={(event) => updatePreference({ displayName: event.target.value || "Listener" })} /></label><div><strong>{themeName}</strong><small>Current appearance</small></div></div><div className="noct-general-toggles"><label><span><strong>Interface motion</strong><small>Route, player, Cover Flow and lyric transitions</small></span><Toggle label="Interface motion" checked={preferences.motion} onChange={(value) => updatePreference({ motion: value })} /></label><label><span><strong>Artwork blur</strong><small>Adaptive ambient backgrounds</small></span><Toggle label="Artwork blur" checked={preferences.blur} onChange={(value) => updatePreference({ blur: value })} /></label></div><div className="noct-settings-links">{settingsSections.map((section) => <Link href={`/settings/${section.id}`} key={section.id}><span><strong>{section.title}</strong><small>{section.description}</small></span><ArrowRight size={17} /></Link>)}</div></section>}

    {tab === "shortcuts" && <section><div className="noct-plugin-title"><div><h2>Keyboard shortcuts</h2><p>Control playback without leaving the keyboard.</p></div></div><div className="noct-shortcut-list">{[["Play / pause", "Space"], ["Next / previous", "N / P"], ["Mute / unmute", "M"], ["Like current song", "L"], ["Open / close player", "F"], ["Seek in player", "← / →"], ["Lyrics in player", "L"], ["Queue in player", "Q"], ["Search", "⌘ / Ctrl + K"], ["Close top surface", "Escape"]].map(([label, key]) => <div key={label}><span>{label}</span><kbd>{key}</kbd></div>)}</div></section>}

    {tab === "mcp" && <section><div className="noct-plugin-title"><div><h2>MCP & automation</h2><p>No automation bridge is connected.</p></div></div><div className="noct-empty-settings"><AudioLines size={38} /><h3>Browser playback is local to this tab</h3><p>This build does not expose an MCP server, remote-control credentials, or a pretend connected endpoint. Media Session and keyboard controls are the working system integrations.</p><button className="noct-button" onClick={() => setTab("shortcuts")}>View keyboard controls</button></div></section>}

    {tab === "about" && <section><div className="noct-about-card"><AduLogo /><span>ADU</span><h2>Music after dark.</h2><p>A source-honest web music player shaped by the supplied Adu references and the original Mochy Music feature set.</p><small>Version 2.0 · Web rebuild</small></div><div className="noct-about-links"><Link href="/settings/features"><Check size={18} /><span><strong>Feature checkpoints</strong><small>Inspect the working blueprint and native boundaries</small></span><ArrowRight size={17} /></Link><Link href="/settings/storage"><CloudDownload size={18} /><span><strong>Storage & backup</strong><small>Measure local data and export your library</small></span><ArrowRight size={17} /></Link><a href="https://github.com/realidkroo/Mochy-Music" target="_blank" rel="noreferrer"><Library size={18} /><span><strong>Original Mochy Music</strong><small>Upstream Android project and provider credits</small></span><ExternalLink size={16} /></a></div><div className="noct-restore-box"><div><strong>Restore a Adu backup</strong><p>Restores validated likes, playlists, history, and preferences. Does not upload or replace media files.</p></div><button className="noct-button" disabled={restoring} onClick={() => restoreRef.current?.click()}>{restoring ? <LoaderCircle className="spin" size={16} /> : <Upload size={16} />}Choose backup</button><input ref={restoreRef} hidden type="file" accept="application/json,.json" onChange={(event) => void restore(event.target.files?.[0])} /></div></section>}
  </div></div></main>;
}

function PluginCard({ icon, color, name, version, author, description, status, footer, action }: { icon: React.ReactNode; color: string; name: string; version: string; author: string; description: string; status: string; footer: string; action: React.ReactNode }) {
  return <article className="noct-plugin-card"><div className="noct-plugin-card-head"><span className="noct-plugin-icon" style={{ background: color }}>{icon}</span><div><h3>{name}<sup>{version}</sup><span>{status}</span></h3><p>{author}</p></div></div><p className="noct-plugin-description">{description}</p><footer><span>{footer}</span><span className="noct-plugin-action">{action}</span></footer></article>;
}
function PlusIcon() { return <Puzzle size={16} />; }
