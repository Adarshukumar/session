"use client";

import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Clock3, Search, Sparkles, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Artwork } from "./artwork";
import { ArtistCard, CollectionCard, SongRow } from "./media";
import { PageHeader } from "./page-header";
import { artists, collections, moods, songs } from "@/lib/data";
import { EmptyState, IconButton, SectionHeader } from "./ui";
import { usePlayer } from "./player-provider";

export function SearchPage() {
  const { allSongs, playlists, playSong } = usePlayer();
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState(["The Weeknd", "Late night", "Royalty"]);
  const normalized = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!normalized) return { songs: [], collections: [], artists: [], playlists: [] };
    return {
      songs: allSongs.filter((song) => `${song.title} ${song.artist} ${song.album}`.toLowerCase().includes(normalized)),
      collections: collections.filter((collection) => `${collection.title} ${collection.subtitle}`.toLowerCase().includes(normalized)),
      artists: artists.filter((artist) => `${artist.name} ${artist.genre}`.toLowerCase().includes(normalized)),
      playlists: playlists.filter((playlist) => playlist.name.toLowerCase().includes(normalized)),
    };
  }, [allSongs, normalized, playlists]);
  const resultCount = results.songs.length + results.collections.length + results.artists.length + results.playlists.length;

  return <main className="page-content search-page">
    <PageHeader title="Search" />
    <div className="search-field-wrap"><Search size={20} /><input autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Songs, artists, albums, or moods" aria-label="Search music" />{query && <IconButton label="Clear search" onClick={() => setQuery("")}><X size={17} /></IconButton>}<kbd>⌘ K</kbd></div>
    <AnimatePresence mode="wait">
      {normalized ? <motion.div className="search-results" key="results" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
        <div className="results-summary"><span>{resultCount} results for</span><h2>“{query}”</h2></div>
        {resultCount === 0 ? <EmptyState icon={<Search size={28} />} title="No matches yet" body="Try a song title, artist, album, or something a little less specific." action={<button className="secondary-button" onClick={() => setQuery("")}>Explore moods</button>} /> : <>
          {results.songs.length > 0 && <section><SectionHeader title="Songs" /><div className="search-song-results">{results.songs.map((song) => <SongRow key={song.id} song={song} showAlbum queueIds={results.songs.map((item) => item.id)} />)}</div></section>}
          {results.collections.length > 0 && <section><SectionHeader title="Albums & playlists" /><div className="media-grid">{results.collections.map((collection) => <CollectionCard key={collection.id} collection={collection} />)}</div></section>}
          {results.artists.length > 0 && <section><SectionHeader title="Artists" /><div className="artist-grid">{results.artists.map((artist) => <ArtistCard key={artist.id} artistId={artist.id} />)}</div></section>}
          {results.playlists.length > 0 && <section><SectionHeader title="Your playlists" /><div className="playlist-picker-list">{results.playlists.map((playlist) => <button key={playlist.id} disabled={!playlist.songIds.length} onClick={() => playSong(playlist.songIds[0], playlist.songIds)}><span><strong>{playlist.name}</strong><small>{playlist.songIds.length} songs</small></span><ArrowUpRight size={18} /></button>)}</div></section>}
        </>}
      </motion.div> : <motion.div key="browse" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <div className="recent-searches"><div className="recent-label"><Clock3 size={15} />Suggested</div><div>{recent.map((item) => <button key={item} onClick={() => setQuery(item)}>{item}<ArrowUpRight size={13} /></button>)}<button className="clear-recent" onClick={() => setRecent([])}>Clear</button></div></div>
        <section className="browse-section"><SectionHeader title="Find your frequency" eyebrow="BROWSE BY MOOD" /><div className="mood-grid">{moods.map((mood, index) => <motion.button key={mood.name} className="mood-card" style={{ "--mood-color": mood.color } as React.CSSProperties} onClick={() => setQuery(mood.name === "Late night" ? "night" : mood.name === "Energy" ? "royalty" : mood.name === "Feel good" ? "golden" : mood.name === "Dreamy" ? "soft" : mood.name === "Focus" ? "gravity" : "bloom")} whileTap={{ scale: .97 }} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * .05 }}><div><span>{mood.detail}</span><h3>{mood.name}</h3><ArrowUpRight size={19} /></div><Artwork variant={mood.cover} title="" rounded /></motion.button>)}</div></section>
        <section className="browse-section"><SectionHeader title="Local catalog" eyebrow="BUILT-IN ORIGINAL PREVIEWS" /><div className="trending-list">{songs.slice(0, 6).map((song, index) => <SongRow key={song.id} song={song} index={index} queueIds={songs.slice(0, 6).map((item) => item.id)} showAlbum />)}</div></section>
        <section className="search-discovery-card"><Sparkles size={25} /><div><span className="eyebrow">DAILY DISCOVERY</span><h2>Your next favorite is probably in here.</h2><p>Explore original local previews and your own imported media. No recommendation service is contacted.</p></div><button className="primary-button" onClick={() => setQuery("Mochy")}>Explore picks</button></section>
      </motion.div>}
    </AnimatePresence>
  </main>;
}
