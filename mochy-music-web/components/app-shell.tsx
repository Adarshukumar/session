"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Heart, Home, Library, Pause, Play, Search, Settings, SkipBack, SkipForward, UserRound, Volume2, VolumeX } from "lucide-react";
import type { ReactNode } from "react";
import { Artwork } from "./artwork";
import { MochyLogo } from "./mochy-logo";
import { usePlayer } from "./player-provider";
import { FullPlayer } from "./full-player";
import { SongMenu } from "./song-menu";
import { ToastViewport } from "./toast-viewport";
import { IconButton, PlayingBars } from "./ui";
import { SourceBadge } from "./music-ui";
import { formatTime } from "@/lib/data";

const navigation = [
  { href: "/", label: "Home", icon: Home },
  { href: "/search", label: "Search", icon: Search },
  { href: "/library", label: "Your library", icon: Library },
  { href: "/stats", label: "Listening stats", icon: BarChart3 },
];
const mobileNavigation = [navigation[0], navigation[1], navigation[2], { href: "/profile", label: "Profile", icon: UserRound }];

function activeRoute(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function Sidebar() {
  const pathname = usePathname();
  return <aside className="studio-sidebar">
    <Link href="/" className="studio-brand"><MochyLogo /><span>mochy<span>music</span></span></Link>
    <nav aria-label="Main navigation">{navigation.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={activeRoute(pathname, href) ? "is-active" : ""} aria-current={activeRoute(pathname, href) ? "page" : undefined}><Icon size={20} /><span>{label}</span></Link>)}</nav>
    <div className="sidebar-divider" />
    <span className="sidebar-label">YOUR SPACE</span>
    <Link href="/settings" className={pathname.startsWith("/settings") ? "is-active" : ""}><Settings size={20} /><span>Settings & audio lab</span></Link>
    <Link href="/profile" className={pathname.startsWith("/profile") ? "is-active" : ""}><UserRound size={20} /><span>Profile</span></Link>
    <div className="sidebar-source-card"><span>REAL MUSIC SOURCES</span><p><strong>Audius</strong> for full tracks</p><p><strong>Apple</strong> for 30s previews</p><small>No misleading demo substitutions.</small></div>
    <div className="sidebar-footer"><span className="status-dot" />Playback engine ready</div>
  </aside>;
}

function NowPlayingPanel() {
  const { currentSong, isPlaying, togglePlay, previous, next, progress, seek, openPlayer, volume, setVolume, toggleMute, liked, toggleLike } = usePlayer();
  return <aside className="now-playing-panel">
    <div className="now-panel-heading"><span>NOW PLAYING</span>{isPlaying && <PlayingBars active />}</div>
    <button className="now-panel-art" onClick={openPlayer} aria-label={`Open player for ${currentSong.title}`}><Artwork variant={currentSong.cover} src={currentSong.artworkUrl} title={`${currentSong.album} cover`} rounded /></button>
    <SourceBadge song={currentSong} />
    <h2>{currentSong.title}</h2><p>{currentSong.artist}</p>
    <div className="now-panel-like"><button className={liked.has(currentSong.id) ? "is-liked" : ""} onClick={() => toggleLike()}><Heart size={18} fill={liked.has(currentSong.id) ? "currentColor" : "none"} />{liked.has(currentSong.id) ? "Liked" : "Add to liked"}</button></div>
    <div className="now-panel-seek"><input aria-label="Now playing position" type="range" min={0} max={currentSong.duration || 1} step={0.1} value={Math.min(progress, currentSong.duration || 1)} onChange={(event) => seek(Number(event.target.value))} style={{ "--seek-progress": `${Math.min(100, progress / (currentSong.duration || 1) * 100)}%` } as React.CSSProperties} /><div><span>{formatTime(progress)}</span><span>{formatTime(currentSong.duration)}</span></div></div>
    <div className="now-panel-transport"><IconButton label="Previous song" onClick={previous}><SkipBack size={22} fill="currentColor" /></IconButton><button className="now-panel-play" aria-label={isPlaying ? "Pause" : "Play"} onClick={togglePlay}>{isPlaying ? <Pause size={23} fill="currentColor" /> : <Play size={23} fill="currentColor" />}</button><IconButton label="Next song" onClick={next}><SkipForward size={22} fill="currentColor" /></IconButton></div>
    <div className="now-panel-volume"><button aria-label={volume ? "Mute" : "Unmute"} onClick={toggleMute}>{volume ? <Volume2 size={17} /> : <VolumeX size={17} />}</button><input aria-label="Now playing volume" type="range" min={0} max={1} step={0.01} value={volume} onChange={(event) => setVolume(Number(event.target.value))} /></div>
    <p className="now-panel-source">{currentSong.sourceLabel ?? "Your local music"}</p>
  </aside>;
}

function PlayerBar() {
  const { currentSong, isPlaying, togglePlay, next, openPlayer, progress, mediaError, playbackStatus } = usePlayer();
  return <div className="studio-player-bar">
    <div className="mini-player">
      <button className="mini-open" onClick={openPlayer} aria-label={`Open player for ${currentSong.title}`}><div className="mini-art"><Artwork variant={currentSong.cover} src={currentSong.artworkUrl} title="" rounded /></div><span className="mini-copy"><strong>{currentSong.title}</strong><span>{mediaError ?? currentSong.artist}</span></span>{isPlaying && <PlayingBars active />}</button>
      <div className="mini-actions"><IconButton label={isPlaying ? "Pause" : "Play"} onClick={togglePlay}>{isPlaying ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}</IconButton><IconButton label="Next song" onClick={next}><SkipForward size={21} fill="currentColor" /></IconButton></div>
      <span className="mini-progress" style={{ transform: `scaleX(${Math.min(1, progress / (currentSong.duration || 1))})` }} />
    </div>
    <span className="player-bar-status">{isPlaying && playbackStatus === "loading" ? "Loading stream…" : currentSong.sourceLabel}</span>
  </div>;
}

function MobileNavigation() {
  const pathname = usePathname();
  return <nav className="studio-mobile-nav" aria-label="Mobile navigation">{mobileNavigation.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={activeRoute(pathname, href) ? "is-active" : ""}><Icon size={21} /><span>{label === "Your library" ? "Library" : label}</span></Link>)}</nav>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const immersive = pathname.startsWith("/onboarding") || pathname.startsWith("/recap") || pathname.startsWith("/rewrap") || pathname.startsWith("/tv");
  if (immersive) return <>{children}<FullPlayer /><SongMenu /><ToastViewport /></>;
  return <div className="music-app"><Sidebar /><div className="music-workspace"><div className="route-content">{children}</div></div><NowPlayingPanel /><PlayerBar /><MobileNavigation /><FullPlayer /><SongMenu /><ToastViewport /></div>;
}
