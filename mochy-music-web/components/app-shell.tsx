"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, Library, Repeat, Repeat1, Search, Shuffle, SkipForward } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Artwork } from "./artwork";
import { MochyLogo } from "./mochy-logo";
import { usePlayer } from "./player-provider";
import { FullPlayer } from "./full-player";
import { SongMenu } from "./song-menu";
import { ToastViewport } from "./toast-viewport";
import { IconButton, PlayingBars } from "./ui";

const navigation = [
  { href: "/", label: "Home", icon: Home },
  { href: "/search", label: "Search", icon: Search },
  { href: "/library", label: "Library", icon: Library },
  { href: "/profile", label: "Mochy", icon: null },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/collection") || pathname.startsWith("/artist");
  if (href === "/profile") return pathname.startsWith("/profile") || pathname.startsWith("/settings") || pathname.startsWith("/stats");
  return pathname.startsWith(href);
}

function MiniPlayer() {
  const { currentSong, isPlaying, togglePlay, next, openPlayer, progress } = usePlayer();
  return <div className="mini-player">
    <button className="mini-open" onClick={openPlayer} aria-label={`Open player for ${currentSong.title}`}>
      <div className="mini-art"><Artwork variant={currentSong.cover} title="" rounded /></div>
      <span className="mini-copy"><strong>{currentSong.title}</strong><span>{currentSong.artist}</span></span>
      {isPlaying && <PlayingBars />}
    </button>
    <div className="mini-actions">
      <IconButton label={isPlaying ? "Pause" : "Play"} onClick={togglePlay}>{isPlaying ? <span className="pause-glyph" /> : <span className="play-glyph" />}</IconButton>
      <IconButton label="Next song" onClick={next}><SkipForward size={23} fill="currentColor" /></IconButton>
    </div>
    <span className="mini-progress" style={{ transform: `scaleX(${progress / currentSong.duration})` }} />
  </div>;
}

function BottomChrome() {
  const pathname = usePathname();
  const { shuffle, repeat, toggleShuffle, cycleRepeat } = usePlayer();
  return <div className="bottom-chrome">
    <MiniPlayer />
    <nav className="bottom-nav" aria-label="Main navigation">
      {navigation.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return <Link key={href} href={href} className={`nav-item ${active ? "is-active" : ""}`} aria-current={active ? "page" : undefined}>
          <span className="nav-icon">{Icon ? <Icon size={23} strokeWidth={active ? 2.5 : 1.8} fill={active && href !== "/search" ? "currentColor" : "none"} /> : <MochyLogo />}</span>
          <span className="nav-label">{label}</span>
        </Link>;
      })}
    </nav>
    <div className="wide-extras">
      <IconButton label={shuffle ? "Disable shuffle" : "Enable shuffle"} className={shuffle ? "is-active" : ""} onClick={toggleShuffle}><Shuffle size={19} />{shuffle && <i />}</IconButton>
      <IconButton label={`Repeat: ${repeat}`} className={repeat !== "off" ? "is-active" : ""} onClick={cycleRepeat}>{repeat === "one" ? <Repeat1 size={19} /> : <Repeat size={19} />}{repeat !== "off" && <i />}</IconButton>
    </div>
  </div>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { preferences, backendReady } = usePlayer();
  const restored = useRef(false);
  useEffect(() => {
    if (!backendReady || restored.current) return;
    restored.current = true;
    const last = window.localStorage.getItem("mochy-last-route");
    if (preferences.restoreLastTab && pathname === "/" && last && last !== "/" && !/^\/(onboarding|recap|rewrap|tv)/.test(last)) {
      router.replace(last);
      return;
    }
    if (!/^\/(onboarding|recap|rewrap|tv)/.test(pathname)) window.localStorage.setItem("mochy-last-route", pathname);
  }, [backendReady, pathname, preferences.restoreLastTab, router]);
  useEffect(() => {
    if (backendReady && restored.current && !/^\/(onboarding|recap|rewrap|tv)/.test(pathname)) window.localStorage.setItem("mochy-last-route", pathname);
  }, [backendReady, pathname]);
  const immersive = pathname.startsWith("/onboarding") || pathname.startsWith("/recap") || pathname.startsWith("/rewrap") || pathname.startsWith("/tv");
  if (immersive) return <>{children}<FullPlayer /><SongMenu /><ToastViewport /></>;
  return <div className="app-shell">
    <div className="route-content">{children}</div>
    <BottomChrome />
    <FullPlayer />
    <SongMenu />
    <ToastViewport />
  </div>;
}
