"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowDownToLine, ArrowRight, Cloud, CloudOff, Grid2X2, Heart, Library as LibraryIcon, List, Music2, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Artwork } from "./artwork";
import { SongRow } from "./media";
import { PageHeader } from "./page-header";
import { usePlayer } from "./player-provider";
import { collections, moods, songs } from "@/lib/data";
import { EmptyState, IconButton, SectionHeader } from "./ui";
import { ImportDialog, PlaylistShelf } from "./media-manager";

const tabs = ["All", "Local", "History", "Genres", "Imported", "Playlists"] as const;

export function LibraryPage() {
  const [tab, setTab] = useState<(typeof tabs)[number]>("All");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"list" | "grid">("list");
  const [sort, setSort] = useState("Recently played");
  const [likedOnly, setLikedOnly] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const { liked, toast, allSongs, history, backendReady, backendError, playSong, refreshLibrary } = usePlayer();
  const importedSongs = allSongs.filter((song) => song.mediaKind === "local");
  const visibleSongs = useMemo(() => {
    let list = likedOnly ? allSongs.filter((song) => liked.has(song.id)) : allSongs;
    if (tab === "Imported") list = importedSongs;
    if (tab === "Local") list = songs;
    if (tab === "History") {
      const seen = new Set<string>();
      list = history.map((entry) => allSongs.find((song) => song.id === entry.songId)).filter((song) => {
        if (!song || seen.has(song.id)) return false;
        seen.add(song.id); return true;
      }).filter((song): song is NonNullable<typeof song> => Boolean(song));
    }
    if (query) list = list.filter((song) => `${song.title} ${song.artist} ${song.album}`.toLowerCase().includes(query.toLowerCase()));
    if (sort === "Title") list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "Artist") list = [...list].sort((a, b) => a.artist.localeCompare(b.artist));
    if (sort === "Recently played" && tab !== "History") {
      const rank = new Map(history.map((entry, index) => [entry.songId, index]));
      list = [...list].sort((a, b) => (rank.get(a.id) ?? 1000) - (rank.get(b.id) ?? 1000));
    }
    return list;
  }, [allSongs, history, importedSongs, liked, likedOnly, query, sort, tab]);
  const likedSongs = allSongs.filter((song) => liked.has(song.id));

  const selectTab = (value: (typeof tabs)[number]) => { setTab(value); setQuery(""); setLikedOnly(false); };

  return <main className="page-content library-page">
    <PageHeader title="Library"><span className={`backend-status ${backendReady ? "is-ready" : ""}`} title={backendError ?? "This server's SQLite library is available"}>{backendReady ? <Cloud size={16} /> : <CloudOff size={16} />}{backendReady ? "Saved locally" : "Local save unavailable"}</span><IconButton label="Library display options" onClick={() => toast("Use the view and sort controls below")}><SlidersHorizontal size={19} /></IconButton></PageHeader>
    <div className="library-search"><Search size={18} /><input placeholder="Search your library" aria-label="Search your library" value={query} onChange={(event) => setQuery(event.target.value)} />{query && <IconButton label="Clear library search" onClick={() => setQuery("")}><X size={16} /></IconButton>}</div>
    <div className="chip-row" role="tablist" aria-label="Library sections">{tabs.map((item) => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? "is-active" : ""} onClick={() => selectTab(item)}>{item}</button>)}</div>

    <AnimatePresence mode="wait"><motion.div key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .25 }}>
      {tab === "Genres" ? <section className="library-tab-content"><SectionHeader title="Your genres" eyebrow="A LIBRARY WITH A PULSE" /><div className="genre-library-grid">{moods.map((mood) => <button key={mood.name} onClick={() => { selectTab("All"); setQuery(mood.name === "Energy" ? "Royalty" : mood.name === "Dreamy" ? "Soft" : mood.name === "Feel good" ? "Golden" : mood.name === "Late night" ? "Night" : ""); }} style={{ "--mood-color": mood.color } as React.CSSProperties}><Artwork variant={mood.cover} title="" rounded /><span><strong>{mood.name}</strong><small>{mood.detail}</small></span><ArrowRight size={18} /></button>)}</div></section> : tab === "Playlists" ? <PlaylistShelf expanded /> : <>
        {tab === "All" && !query && !likedOnly && <>
          <section className="pinned-section"><SectionHeader title="Pinned" href="/collection/late-night" /><div className="pinned-grid">
            <button className="pinned-liked" onClick={() => setLikedOnly(true)}><span><Heart size={24} fill="currentColor" /></span><strong>Liked Songs</strong><small>{likedSongs.length} songs</small></button>
            {collections.slice(3, 8).map((collection) => <button key={collection.id} onClick={() => playSong(collection.songIds[0], collection.songIds)}><Artwork variant={collection.cover} title="" rounded /><strong>{collection.title}</strong><small>{collection.type}</small></button>)}
          </div></section>
          <PlaylistShelf />
        </>}
        {(tab === "All" || tab === "Imported") && <ImportCard onImport={() => setImportOpen(true)} />}
        <section className="library-songs">
          <div className="library-list-header"><div><span className="eyebrow">{tab === "History" ? "YOUR RECENT PLAYS" : tab === "Local" ? "ORIGINAL MEDIA ON THIS SERVER" : tab === "Imported" ? "YOUR UPLOADED FILES" : "IN YOUR LIBRARY"}</span><h2>{likedOnly ? "Liked songs" : query ? `Results for “${query}”` : tab === "All" ? "Your songs" : tab === "Local" ? "Demo soundscapes" : tab}</h2></div><div className="list-controls">{tab === "History" && history.length > 0 && <button className="text-button" onClick={() => { if (window.confirm("Clear all listening history? This also resets Stats and Recap.")) void fetch("/api/history", { method: "DELETE" }).then((response) => { if (!response.ok) throw new Error("Could not clear history"); return refreshLibrary(); }).then(() => toast("Listening history cleared")).catch((error) => toast(error instanceof Error ? error.message : "Could not clear history")); }}>Clear history</button>}<select aria-label="Sort songs" value={sort} onChange={(event) => setSort(event.target.value)}><option>Recently played</option><option>Title</option><option>Artist</option></select><IconButton label={view === "list" ? "Grid view" : "List view"} onClick={() => setView(view === "list" ? "grid" : "list")}>{view === "list" ? <Grid2X2 size={18} /> : <List size={19} />}</IconButton></div></div>
          {visibleSongs.length === 0 ? <EmptyState icon={<Music2 size={28} />} title={tab === "History" ? "No plays recorded yet" : tab === "Imported" ? "Import your first track" : "Nothing found here"} body={query ? "Try another title, artist, or album." : tab === "History" ? "Play a song and its server-side history entry will appear here." : tab === "Imported" ? "Choose an audio file, or a video containing audio. It remains in this server's private storage." : "This shelf is ready for some music."} action={tab === "Imported" ? <button className="primary-button" onClick={() => setImportOpen(true)}><Plus size={17} />Import media</button> : undefined} /> : view === "list" ? <div>{visibleSongs.map((song) => <SongRow key={song.id} song={song} queueIds={visibleSongs.map((item) => item.id)} showAlbum />)}</div> : <div className="library-song-grid">{visibleSongs.map((song) => <button className="library-song-tile" key={song.id} onClick={() => playSong(song.id, visibleSongs.map((item) => item.id))}><Artwork variant={song.cover} title="" rounded /><strong>{song.title}</strong><small>{song.artist}</small></button>)}</div>}
        </section>
      </>}
    </motion.div></AnimatePresence>
    <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} onImported={() => selectTab("Imported")} />
  </main>;
}

function ImportCard({ onImport }: { onImport: () => void }) {
  return <section className="import-card"><div className="import-icons"><span><Music2 size={22} /></span><span><ArrowDownToLine size={22} /></span><span><LibraryIcon size={22} /></span></div><div><h3>Your music, on this server.</h3><p>Import audio or video with an audio track. Real files, persistent library, no external account.</p></div><button onClick={onImport}><Plus size={18} />Import media</button></section>;
}
