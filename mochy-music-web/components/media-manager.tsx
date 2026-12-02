"use client";

import { useRef, useState } from "react";
import { Check, FileAudio, FileVideo, ListMusic, LoaderCircle, Plus, Trash2, Upload } from "lucide-react";
import { formatTime, type Song } from "@/lib/data";
import { usePlayer } from "./player-provider";
import { EmptyState, IconButton, Sheet } from "./ui";

const maximumBytes = 200 * 1024 * 1024;

function inspectInBrowser(file: File) {
  return new Promise<number>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const media = document.createElement(file.type.startsWith("video/") ? "video" : "audio");
    const timeout = window.setTimeout(() => finish(new Error("Browser metadata inspection timed out")), 15_000);
    const finish = (error?: Error) => {
      const inspectedDuration = media.duration;
      window.clearTimeout(timeout);
      URL.revokeObjectURL(url);
      media.removeAttribute("src");
      media.load();
      if (error) reject(error); else resolve(inspectedDuration);
    };
    media.preload = "metadata";
    media.onloadedmetadata = () => {
      if (!Number.isFinite(media.duration) || media.duration <= 0 || media.duration > 43_200) finish(new Error("The media duration is invalid or longer than 12 hours"));
      else finish();
    };
    media.onerror = () => finish(new Error("This browser cannot decode the selected media"));
    media.src = url;
  });
}

export function ImportDialog({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: () => void }) {
  const { importMedia } = usePlayer();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const choose = async (selected: File | undefined) => {
    setError("");
    setFile(null);
    if (!selected) return;
    if (selected.size > maximumBytes) { setError("Media imports are limited to 200 MB"); return; }
    if (!selected.type.startsWith("audio/") && !selected.type.startsWith("video/")) { setError("Choose an audio file, or a video with an audio track"); return; }
    setBusy(true);
    try {
      const value = await inspectInBrowser(selected);
      setFile(selected);
      setDuration(value);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The selected file could not be inspected"); }
    finally { setBusy(false); }
  };
  const submit = async () => {
    if (!file) return;
    setBusy(true); setError("");
    try { await importMedia(file); setFile(null); onImported(); onClose(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Import failed"); }
    finally { setBusy(false); }
  };
  return <Sheet open={open} onClose={() => { if (!busy) onClose(); }} title="Import local media" className="import-dialog">
    <div className="import-dialog-intro"><Upload size={28} /><div><h3>Add music you own</h3><p>The file is uploaded to this Nocturne web server and stored in its private local library. It is not sent to a third-party provider.</p></div></div>
    <input ref={inputRef} className="visually-hidden" type="file" aria-label="Choose media file" accept="audio/*,video/*" onChange={(event) => void choose(event.target.files?.[0])} />
    <button className="file-drop-button" disabled={busy} onClick={() => inputRef.current?.click()}>
      {busy && !file ? <LoaderCircle className="spin" size={28} /> : file?.type.startsWith("video/") ? <FileVideo size={28} /> : <FileAudio size={28} />}
      <span><strong>{busy && !file ? "Checking browser compatibility…" : file ? file.name : "Choose an audio or video file"}</strong><small>{file ? `${formatTime(duration)} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : "Up to 200 MB · browser-decodable media · video must include audio"}</small></span>
    </button>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="import-privacy"><Check size={16} /><span>FFprobe validates the container, duration, and audio stream before the track is added.</span></div>
    <button className="primary-button import-submit" disabled={!file || busy} onClick={() => void submit()}>{busy ? <LoaderCircle size={17} className="spin" /> : <Upload size={17} />}{busy ? "Importing…" : "Import to this server"}</button>
  </Sheet>;
}

export function PlaylistPicker({ song, onClose }: { song: Song; onClose: () => void }) {
  const { playlists, createPlaylist, updatePlaylist, toast } = usePlayer();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (operation: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await operation(); onClose(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Playlist update failed"); }
    finally { setBusy(false); }
  };
  return <Sheet open onClose={onClose} title={`Add “${song.title}” to playlist`} className="playlist-picker">
    <form onSubmit={(event) => { event.preventDefault(); if (name.trim()) void run(() => createPlaylist(name, [song.id])); }} className="new-playlist-form">
      <input aria-label="New playlist name" placeholder="New playlist name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
      <button className="primary-button" disabled={!name.trim() || busy}><Plus size={17} />Create</button>
    </form>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="playlist-picker-list">{playlists.length ? playlists.map((playlist) => {
      const included = playlist.songIds.includes(song.id);
      return <button key={playlist.id} disabled={busy || included} onClick={() => void run(async () => { await updatePlaylist(playlist.id, { songIds: [...playlist.songIds, song.id] }); toast(`Added to “${playlist.name}”`); })}><ListMusic size={21} /><span><strong>{playlist.name}</strong><small>{playlist.songIds.length} songs</small></span>{included ? <Check size={18} /> : <Plus size={18} />}</button>;
    }) : <EmptyState icon={<ListMusic size={27} />} title="No playlists yet" body="Name a playlist above. This song will be its first track." />}</div>
  </Sheet>;
}

export function PlaylistShelf({ expanded = false }: { expanded?: boolean }) {
  const { playlists, playSong, createPlaylist, deletePlaylist, updatePlaylist, allSongs } = usePlayer();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const create = async () => {
    if (!name.trim()) return;
    setError("");
    try { await createPlaylist(name); setName(""); setCreating(false); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not create playlist"); }
  };
  return <section className={`playlist-shelf ${expanded ? "playlist-shelf--expanded" : ""}`}>
    <div className="library-list-header"><div><span className="eyebrow">PERSISTENT COLLECTIONS</span><h2>Your playlists</h2></div><button className="secondary-button" onClick={() => setCreating((value) => !value)}><Plus size={17} />New playlist</button></div>
    {creating && <form className="new-playlist-form" onSubmit={(event) => { event.preventDefault(); void create(); }}><input autoFocus aria-label="Playlist name" placeholder="Playlist name" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} /><button className="primary-button" disabled={!name.trim()}>Create playlist</button></form>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {playlists.length ? <div className="playlist-grid">{playlists.map((playlist) => {
      const first = allSongs.find((song) => song.id === playlist.songIds[0]);
      return <article className="playlist-card" key={playlist.id}><div><ListMusic size={25} /><span><strong>{playlist.name}</strong><small>{playlist.songIds.length} songs · {first ? `Starts with ${first.title}` : "Empty playlist"}</small></span></div><div><button disabled={!playlist.songIds.length} onClick={() => playSong(playlist.songIds[0], playlist.songIds)}>Play</button><button onClick={() => { const nextName = window.prompt("Rename playlist", playlist.name); if (nextName?.trim()) void updatePlaylist(playlist.id, { name: nextName }).catch((reason) => setError(reason instanceof Error ? reason.message : "Rename failed")); }}>Rename</button><IconButton label={`Delete ${playlist.name}`} onClick={() => { if (window.confirm(`Delete “${playlist.name}”? Imported songs will remain in your library.`)) void deletePlaylist(playlist.id).catch((reason) => setError(reason instanceof Error ? reason.message : "Delete failed")); }}><Trash2 size={16} /></IconButton></div></article>;
    })}</div> : <EmptyState icon={<ListMusic size={28} />} title="Build a collection" body="Create a playlist here, or use Add to playlist from any song menu. Playlists persist in SQLite on this server." action={<button className="primary-button" onClick={() => setCreating(true)}><Plus size={17} />Create playlist</button>} />}
  </section>;
}
