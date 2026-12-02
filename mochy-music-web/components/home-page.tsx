"use client";

import Link from "next/link";
import { ArrowRight, Headphones, Pause, Play, Search, Sparkles, Upload } from "lucide-react";
import { Artwork } from "./artwork";
import { usePlayer } from "./player-provider";
import { MusicLoading, MusicNotice, SourceBadge, TrackCardGrid } from "./music-ui";
import { SongRow } from "./media";

export function HomePage() {
  const { homeSections, catalogLoading, catalogError, refreshCatalog, playTrack, currentSong, isPlaying, history, allSongs, preferences } = usePlayer();
  const featured = homeSections.find((section) => section.id === "trending")?.songs[0] ?? homeSections[0]?.songs[0];
  const featuredQueue = homeSections.find((section) => section.songs.some((song) => song.id === featured?.id))?.songs ?? (featured ? [featured] : []);
  const recent = history.map((entry) => allSongs.find((song) => song.id === entry.songId)).filter((song, index, list): song is NonNullable<typeof song> => Boolean(song) && list.findIndex((item) => item?.id === song?.id) === index).slice(0, 4);
  const fullCount = homeSections.reduce((total, section) => total + section.songs.filter((song) => song.playbackType === "full").length, 0);

  return <main className="studio-page home-studio">
    <header className="studio-page-header">
      <div><span className="studio-kicker">YOUR MUSIC, WITHOUT THE DEAD ENDS</span><h1>Good to see you, {preferences.displayName}.</h1><p>Search real artists. Play full tracks and honest previews.</p></div>
      <Link href="/search" className="header-search-link"><Search size={19} /><span>What do you want to hear?</span><kbd>⌘ K</kbd></Link>
    </header>

    {catalogError && <MusicNotice retry={() => void refreshCatalog()}>{catalogError}</MusicNotice>}
    {catalogLoading && !featured ? <MusicLoading label="Loading full tracks and previews…" /> : featured ? <>
      <section className="featured-music" style={{ "--featured-accent": featured.accent } as React.CSSProperties}>
        <div className="featured-background"><Artwork variant={featured.cover} src={featured.artworkUrl} title="" /></div>
        <div className="featured-copy">
          <span className="featured-label"><Sparkles size={14} />{featured.mediaKind === "audius" ? "FEATURED ON AUDIUS" : featured.mediaKind === "apple" ? "APPLE PREVIEW PICK" : "ORIGINAL OFFLINE PICK"}</span>
          <h2>{featured.title}</h2>
          <p>{featured.artist}</p>
          <div className="featured-meta"><SourceBadge song={featured} /><span>{featured.genre ?? "Independent music"}</span></div>
          <div className="featured-actions">
            <button className="studio-primary" onClick={() => playTrack(featured, featuredQueue)}>{currentSong.id === featured.id && isPlaying ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}{currentSong.id === featured.id && isPlaying ? "Pause" : "Play full track"}</button>
            <Link className="studio-secondary" href="/search">Find another song<ArrowRight size={17} /></Link>
          </div>
        </div>
        <div className="featured-art"><Artwork variant={featured.cover} src={featured.artworkUrl} title={`${featured.album} cover`} rounded /></div>
      </section>

      <div className="playback-explainer">
        <span><Headphones size={17} /><strong>{fullCount} full tracks</strong> ready on this page</span>
        <span>Apple results are clearly marked 30-second previews</span>
        <Link href="/library"><Upload size={15} />Import your full music</Link>
      </div>

      {recent.length > 0 && <section className="music-section"><div className="music-section-heading"><div><span>YOUR ROTATION</span><h2>Recently played</h2></div><Link href="/library">Open library<ArrowRight size={15} /></Link></div><div className="recent-track-list">{recent.map((song) => <SongRow key={song.id} song={song} queueIds={recent.map((item) => item.id)} />)}</div></section>}

      {homeSections.map((section, sectionIndex) => <section className="music-section" key={section.id} data-section-id={section.id}>
        <div className="music-section-heading"><div><span>{sectionIndex < 2 ? "PLAY THE WHOLE THING" : "DISCOVER SOMETHING NEW"}</span><h2>{section.title}</h2><p>{section.subtitle}</p></div><span className="section-count">{section.songs.length} tracks</span></div>
        {sectionIndex < 2 ? <TrackCardGrid songs={section.songs.slice(0, 10)} ranked={sectionIndex === 0} /> : <div className="studio-track-list">{section.songs.slice(0, 8).map((song) => <SongRow key={song.id} song={song} queueIds={section.songs.map((item) => item.id)} showAlbum />)}</div>}
      </section>)}
    </> : <MusicNotice retry={() => void refreshCatalog()}>No catalog sections arrived. Retry the providers or import your own music.</MusicNotice>}
  </main>;
}
