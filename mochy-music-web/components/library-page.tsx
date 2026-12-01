"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { ArrowDownToLine, ArrowRight, Grid2X2, Heart, Import, Library as LibraryIcon, List, Music2, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Artwork } from "./artwork";
import { CollectionCard, SongRow } from "./media";
import { PageHeader } from "./page-header";
import { usePlayer } from "./player-provider";
import { collections, moods, songs } from "@/lib/data";
import { EmptyState, IconButton, SectionHeader } from "./ui";

const tabs = ["All", "Local", "Cached", "History", "Genres", "Imported"] as const;

export function LibraryPage() {
  const [tab, setTab] = useState<(typeof tabs)[number]>("All");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"list" | "grid">("list");
  const [sort, setSort] = useState("Recently played");
  const [likedOnly, setLikedOnly] = useState(false);
  const { liked, toast } = usePlayer();
  const visibleSongs = useMemo(() => {
    let list = likedOnly ? songs.filter((song) => liked.has(song.id)) : songs;
    if (tab === "History") list = [...songs].reverse();
    if (tab === "Cached") list = songs.slice(0, 7);
    if (tab === "Local") list = songs.filter((_, index) => index % 2 === 0);
    if (query) list = list.filter((song) => `${song.title} ${song.artist} ${song.album}`.toLowerCase().includes(query.toLowerCase()));
    if (sort === "Title") list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "Artist") list = [...list].sort((a, b) => a.artist.localeCompare(b.artist));
    return list;
  }, [liked, likedOnly, query, sort, tab]);
  const likedSongs = songs.filter((song) => liked.has(song.id));

  const selectTab = (value: (typeof tabs)[number]) => { setTab(value); setQuery(""); setLikedOnly(false); };

  return <main className="page-content library-page">
    <PageHeader title="Library"><IconButton label="Library display options" onClick={() => toast("Use the view and sort controls below")}><SlidersHorizontal size={19} /></IconButton></PageHeader>
    <div className="library-search"><Search size={18} /><input placeholder="Search your library" aria-label="Search your library" value={query} onChange={(event) => setQuery(event.target.value)} />{query && <IconButton label="Clear library search" onClick={() => setQuery("")}><X size={16} /></IconButton>}</div>
    <div className="chip-row" role="tablist" aria-label="Library sections">{tabs.map((item) => <button key={item} role="tab" aria-selected={tab === item} className={tab === item ? "is-active" : ""} onClick={() => selectTab(item)}>{item}</button>)}</div>

    <AnimatePresence mode="wait"><motion.div key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .25 }}>
      {tab === "Genres" ? <section className="library-tab-content"><SectionHeader title="Your genres" eyebrow="A LIBRARY WITH A PULSE" /><div className="genre-library-grid">{moods.map((mood) => <button key={mood.name} onClick={() => { selectTab("All"); setQuery(mood.name === "Energy" ? "Royalty" : mood.name === "Dreamy" ? "Soft" : mood.name === "Feel good" ? "Golden" : mood.name === "Late night" ? "Night" : ""); }} style={{ "--mood-color": mood.color } as React.CSSProperties}><Artwork variant={mood.cover} title="" rounded /><span><strong>{mood.name}</strong><small>{mood.detail}</small></span><ArrowRight size={18} /></button>)}</div></section> : tab === "Imported" ? <section className="library-tab-content"><ImportCard /><EmptyState icon={<Import size={28} />} title="Bring your music with you" body="Import playlists and local libraries through a web adapter. Your original Android data is not modified." action={<Link className="primary-button" href="/settings/integrations">Open import integrations</Link>} /></section> : <>
        {tab === "All" && !query && !likedOnly && <>
          <section className="pinned-section"><SectionHeader title="Pinned" href="/collection/late-night" /><div className="pinned-grid">
            <button className="pinned-liked" onClick={() => setLikedOnly(true)}><span><Heart size={24} fill="currentColor" /></span><strong>Liked Songs</strong><small>{likedSongs.length} songs</small></button>
            {collections.slice(3, 8).map((collection) => <Link key={collection.id} href={`/collection/${collection.id}`}><Artwork variant={collection.cover} title="" rounded /><strong>{collection.title}</strong><small>{collection.type}</small></Link>)}
          </div></section>
          <ImportCard />
        </>}
        <section className="library-songs">
          <div className="library-list-header"><div><span className="eyebrow">{tab === "History" ? "YOUR RECENT PLAYS" : tab === "Cached" ? "AVAILABLE OFFLINE" : "IN YOUR LIBRARY"}</span><h2>{likedOnly ? "Liked songs" : query ? `Results for “${query}”` : tab === "All" ? "Your songs" : tab}</h2></div><div className="list-controls"><select aria-label="Sort songs" value={sort} onChange={(event) => setSort(event.target.value)}><option>Recently played</option><option>Title</option><option>Artist</option></select><IconButton label={view === "list" ? "Grid view" : "List view"} onClick={() => setView(view === "list" ? "grid" : "list")}>{view === "list" ? <Grid2X2 size={18} /> : <List size={19} />}</IconButton></div></div>
          {visibleSongs.length === 0 ? <EmptyState icon={<Music2 size={28} />} title="Nothing found here" body={query ? "Try another title, artist, or album." : "This shelf is ready for some music."} /> : view === "list" ? <div>{visibleSongs.map((song) => <SongRow key={song.id} song={song} queueIds={visibleSongs.map((item) => item.id)} showAlbum />)}</div> : <div className="library-song-grid">{visibleSongs.map((song) => <CollectionCard key={song.id} collection={{ ...collections.find((item) => item.id === song.collectionId)!, id: song.collectionId, title: song.album, cover: song.cover }} />)}</div>}
        </section>
      </>}
    </motion.div></AnimatePresence>
  </main>;
}

function ImportCard() {
  const { toast } = usePlayer();
  return <section className="import-card"><div className="import-icons"><span><Music2 size={22} /></span><span><ArrowDownToLine size={22} /></span><span><LibraryIcon size={22} /></span></div><div><h3>Your music, everywhere.</h3><p>Import playlists or connect a library provider.</p></div><button onClick={() => toast("Choose an import provider in Settings → Integrations")}><Plus size={18} />Import music</button></section>;
}
