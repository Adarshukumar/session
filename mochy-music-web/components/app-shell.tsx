"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Compass, Heart, Home, Library, ListMusic, Pause, Play, Repeat, Repeat1, Search, Settings, Shuffle, SkipBack, SkipForward, UserRound, Volume2, VolumeX } from "lucide-react";
import type { ReactNode } from "react";
import { Artwork } from "./artwork";
import { NocturneLogo } from "./nocturne-logo";
import { usePlayer } from "./player-provider";
import { FullPlayer } from "./full-player";
import { SongMenu } from "./song-menu";
import { ToastViewport } from "./toast-viewport";
import { IconButton, PlayingBars } from "./ui";
import { formatTime } from "@/lib/data";

const navigation = [
  { href: "/", label: "Home", icon: Home },
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/library", label: "Library", icon: Library },
  { href: "/search", label: "Search", icon: Search },
];
function activeRoute(pathname: string, href: string) { return href === "/" ? pathname === "/" : pathname.startsWith(href); }

function NavigationRail() {
  const pathname = usePathname();
  const { preferences } = usePlayer();
  return <aside className="noct-rail">
    <div className="noct-window-dots" aria-hidden="true"><i /><i /><i /></div>
    <Link href="/" className="noct-rail-brand" aria-label="Nocturne home"><NocturneLogo /><span>NOCTURNE</span></Link>
    <nav aria-label="Main navigation">{navigation.map(({ href, label, icon: Icon }) => <Link key={href} href={href} title={label} aria-label={label} className={activeRoute(pathname, href) ? "is-active" : ""} aria-current={activeRoute(pathname, href) ? "page" : undefined}><Icon size={21} strokeWidth={1.7} /><span>{label}</span></Link>)}</nav>
    <div className="noct-rail-bottom"><Link href="/settings" title="Settings" aria-label="Settings" className={pathname.startsWith("/settings") ? "is-active" : ""}><Settings size={21} strokeWidth={1.7} /><span>Settings</span></Link><Link href="/profile" title="Profile" aria-label="Profile" className={`noct-profile-link ${pathname.startsWith("/profile") ? "is-active" : ""}`}><span className="noct-avatar">{preferences.displayName.charAt(0).toUpperCase() || <UserRound size={17} />}</span><span>{preferences.displayName}</span></Link></div>
  </aside>;
}

function PlayerDock() {
  const { currentSong, isPlaying, togglePlay, previous, next, progress, seek, openPlayer, setPlayerPage, volume, setVolume, toggleMute, liked, toggleLike, shuffle, repeat, toggleShuffle, cycleRepeat, mediaError, playbackStatus } = usePlayer();
  return <div className="noct-player-dock" data-playing={isPlaying}>
    <div className="noct-dock-track"><button className="noct-dock-open" onClick={() => { setPlayerPage("cover"); openPlayer(); }} aria-label={`Open player for ${currentSong.title}`}><span className="noct-dock-art"><Artwork variant={currentSong.cover} src={currentSong.artworkUrl} title="" rounded /></span><span className="noct-dock-copy"><strong>{currentSong.title}</strong><span>{mediaError ?? currentSong.artist}</span></span>{isPlaying && <PlayingBars active />}</button><button className={`noct-dock-like ${liked.has(currentSong.id) ? "is-liked" : ""}`} aria-label={liked.has(currentSong.id) ? "Unlike current song" : "Like current song"} onClick={() => toggleLike()}><Heart size={17} fill={liked.has(currentSong.id) ? "currentColor" : "none"} /></button></div>
    <div className="noct-dock-seek"><input aria-label="Playback position" type="range" min={0} max={Math.max(1, currentSong.duration)} step={0.1} value={Math.min(progress, Math.max(1, currentSong.duration))} onChange={(event) => seek(Number(event.target.value))} style={{ "--seek-progress": `${Math.min(100, progress / Math.max(1, currentSong.duration) * 100)}%` } as React.CSSProperties} /><span>{formatTime(progress)}</span><span>{playbackStatus === "loading" ? "Loading…" : formatTime(currentSong.duration)}</span></div>
    <div className="noct-dock-controls"><IconButton label={shuffle ? "Disable shuffle" : "Enable shuffle"} className={shuffle ? "is-active" : ""} onClick={toggleShuffle}><Shuffle size={18} /></IconButton><IconButton label="Previous song" onClick={previous}><SkipBack size={20} fill="currentColor" /></IconButton><button className="noct-dock-play" aria-label={isPlaying ? "Pause" : "Play"} onClick={togglePlay}>{isPlaying ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />}</button><IconButton label="Next song" onClick={next}><SkipForward size={20} fill="currentColor" /></IconButton><IconButton label={`Repeat ${repeat}`} className={repeat !== "off" ? "is-active" : ""} onClick={cycleRepeat}>{repeat === "one" ? <Repeat1 size={18} /> : <Repeat size={18} />}</IconButton></div>
    <div className="noct-dock-extras"><button aria-label={volume ? "Mute" : "Unmute"} onClick={toggleMute}>{volume ? <Volume2 size={18} /> : <VolumeX size={18} />}</button><input aria-label="Volume" type="range" min={0} max={1} step={0.01} value={volume} onChange={(event) => setVolume(Number(event.target.value))} style={{ "--seek-progress": `${volume * 100}%` } as React.CSSProperties} /><IconButton label="Open queue" onClick={() => { setPlayerPage("queue"); openPlayer(); }}><ListMusic size={19} /></IconButton></div>
  </div>;
}

function MobileNavigation() {
  const pathname = usePathname();
  return <nav className="noct-mobile-nav" aria-label="Mobile navigation">{navigation.filter((item) => item.href !== "/discover").map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={activeRoute(pathname, href) ? "is-active" : ""}><Icon size={20} /><span>{label}</span></Link>)}<Link href="/settings" className={pathname.startsWith("/settings") ? "is-active" : ""}><Settings size={20} /><span>Settings</span></Link></nav>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { currentSong, preferences } = usePlayer();
  const immersive = pathname.startsWith("/onboarding") || pathname.startsWith("/recap") || pathname.startsWith("/rewrap") || pathname.startsWith("/tv");
  if (immersive) return <>{children}<FullPlayer /><SongMenu /><ToastViewport /></>;
  return <div className="noct-app" style={{ "--noct-accent": preferences.accent, "--page-accent": currentSong.accent } as React.CSSProperties}>
    <NavigationRail /><div className="noct-workspace"><AnimatePresence mode="wait"><motion.div key={pathname} className="noct-route" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: .2, ease: "easeOut" }}>{children}</motion.div></AnimatePresence></div>
    <PlayerDock /><MobileNavigation /><FullPlayer /><SongMenu /><ToastViewport />
  </div>;
}
