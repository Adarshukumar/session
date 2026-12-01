"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { getSong, songs, type Song } from "@/lib/data";

export type PlayerStyle = "flagship" | "turntable" | "poster" | "timeline" | "lyrics" | "ipod" | "bedside" | "bedside-tiles" | "video";
export type PlayerPage = "cover" | "lyrics" | "queue";
export type RepeatMode = "off" | "all" | "one";
export type CoverStyle = "square" | "disc" | "edge";
export type BackgroundStyle = "gradient" | "blur" | "plain";

type Toast = { id: number; message: string };

type PlayerContextValue = {
  currentSong: Song;
  queue: string[];
  isPlaying: boolean;
  progress: number;
  volume: number;
  previousVolume: number;
  liked: Set<string>;
  shuffle: boolean;
  repeat: RepeatMode;
  expanded: boolean;
  playerPage: PlayerPage;
  playerStyle: PlayerStyle;
  coverStyle: CoverStyle;
  backgroundStyle: BackgroundStyle;
  studioOpen: boolean;
  editorOpen: boolean;
  menuSong: Song | null;
  toasts: Toast[];
  motionEnabled: boolean;
  playSong: (id: string, queueIds?: string[]) => void;
  togglePlay: () => void;
  next: () => void;
  previous: () => void;
  seek: (value: number) => void;
  setVolume: (value: number) => void;
  toggleMute: () => void;
  toggleLike: (id?: string) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  openPlayer: () => void;
  closePlayer: () => void;
  setPlayerPage: (page: PlayerPage) => void;
  setPlayerStyle: (style: PlayerStyle) => void;
  setCoverStyle: (style: CoverStyle) => void;
  setBackgroundStyle: (style: BackgroundStyle) => void;
  setStudioOpen: (open: boolean) => void;
  setEditorOpen: (open: boolean) => void;
  openSongMenu: (id: string) => void;
  closeSongMenu: () => void;
  playNext: (id: string) => void;
  toast: (message: string) => void;
  setMotionEnabled: (enabled: boolean) => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [currentId, setCurrentId] = useState("royalty");
  const [queue, setQueue] = useState<string[]>(songs.map((song) => song.id));
  const [isPlaying, setPlaying] = useState(false);
  const [progress, setProgress] = useState(46);
  const [volume, setVolumeState] = useState(0.72);
  const [previousVolume, setPreviousVolume] = useState(0.72);
  const [liked, setLiked] = useState<Set<string>>(new Set(["royalty", "midnight-city", "slow-bloom"]));
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [expanded, setExpanded] = useState(false);
  const [playerPage, setPlayerPage] = useState<PlayerPage>("cover");
  const [playerStyle, setPlayerStyleState] = useState<PlayerStyle>("flagship");
  const [coverStyle, setCoverStyle] = useState<CoverStyle>("square");
  const [backgroundStyle, setBackgroundStyle] = useState<BackgroundStyle>("gradient");
  const [studioOpen, setStudioOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [menuSongId, setMenuSongId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [motionEnabled, setMotionEnabledState] = useState(true);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);

  const currentSong = getSong(currentId);

  const toast = useCallback((message: string) => {
    const id = Date.now() + Math.random();
    setToasts((items) => [...items.slice(-2), { id, message }]);
    window.setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 2800);
  }, []);

  const next = useCallback(() => {
    if (shuffle) {
      const choices = queue.filter((id) => id !== currentId);
      const randomId = choices[Math.floor(Math.random() * choices.length)] ?? queue[0];
      if (randomId) setCurrentId(randomId);
    } else {
      const index = queue.indexOf(currentId);
      const nextId = queue[(index + 1 + queue.length) % queue.length] ?? songs[0].id;
      setCurrentId(nextId);
    }
    setProgress(0);
    setPlayerPage("cover");
  }, [currentId, queue, shuffle]);

  const previous = useCallback(() => {
    if (progress > 5) {
      setProgress(0);
      return;
    }
    const index = queue.indexOf(currentId);
    const previousId = queue[(index - 1 + queue.length) % queue.length] ?? songs[0].id;
    setCurrentId(previousId);
    setProgress(0);
    setPlayerPage("cover");
  }, [currentId, progress, queue]);

  const playSong = useCallback((id: string, queueIds?: string[]) => {
    if (queueIds?.length) setQueue(queueIds);
    if (id === currentId) {
      setPlaying((value) => !value);
      return;
    }
    setCurrentId(id);
    setProgress(0);
    setPlaying(true);
    setPlayerPage("cover");
  }, [currentId]);

  const togglePlay = useCallback(() => setPlaying((value) => !value), []);

  const toggleLike = useCallback((id = currentId) => {
    setLiked((old) => {
      const nextLiked = new Set(old);
      if (nextLiked.has(id)) nextLiked.delete(id);
      else nextLiked.add(id);
      return nextLiked;
    });
  }, [currentId]);

  const cycleRepeat = useCallback(() => {
    setRepeat((value) => value === "off" ? "all" : value === "all" ? "one" : "off");
  }, []);

  const toggleMute = useCallback(() => {
    if (volume > 0) {
      setPreviousVolume(volume);
      setVolumeState(0);
    } else {
      setVolumeState(previousVolume || 0.72);
    }
  }, [previousVolume, volume]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      if (progress + 1 < currentSong.duration) {
        setProgress(progress + 1);
      } else if (repeat === "one") {
        setProgress(0);
      } else if (repeat === "off" && queue.indexOf(currentId) === queue.length - 1 && !shuffle) {
        setPlaying(false);
        setProgress(0);
      } else {
        next();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [currentId, currentSong.duration, isPlaying, next, progress, queue, repeat, shuffle]);

  useEffect(() => {
    const restore = window.setTimeout(() => {
      const saved = window.localStorage.getItem("mochy-web-settings");
      if (saved) {
        try {
          const parsed = JSON.parse(saved) as { style?: PlayerStyle; motion?: boolean; cover?: CoverStyle };
          if (parsed.style) setPlayerStyleState(parsed.style);
          if (typeof parsed.motion === "boolean") setMotionEnabledState(parsed.motion);
          if (parsed.cover) setCoverStyle(parsed.cover);
        } catch { /* Ignore malformed local demo preferences. */ }
      } else if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setMotionEnabledState(false);
      }
      setPreferencesLoaded(true);
    }, 0);
    return () => window.clearTimeout(restore);
  }, []);

  useEffect(() => {
    if (!preferencesLoaded) return;
    window.localStorage.setItem("mochy-web-settings", JSON.stringify({ style: playerStyle, motion: motionEnabled, cover: coverStyle }));
    document.documentElement.dataset.motion = motionEnabled ? "on" : "off";
  }, [coverStyle, motionEnabled, playerStyle, preferencesLoaded]);

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.ctrlKey || event.metaKey || event.altKey || target?.matches("input, textarea, select, [contenteditable=true]")) return;
      if (/^\/(recap|rewrap)/.test(window.location.pathname)) return;
      if (event.code === "Space") { event.preventDefault(); togglePlay(); }
      if (event.key.toLowerCase() === "n") next();
      if (event.key.toLowerCase() === "p") previous();
      if (event.key.toLowerCase() === "m") toggleMute();
      if (event.key.toLowerCase() === "f") { setExpanded((value) => !value); setPlayerPage("cover"); }
      if (!expanded && event.key.toLowerCase() === "l") toggleLike();
      if (event.key === "Escape") {
        if (menuSongId) setMenuSongId(null);
        else if (editorOpen) setEditorOpen(false);
        else if (studioOpen) setStudioOpen(false);
        else if (expanded && playerPage !== "cover") setPlayerPage("cover");
        else if (expanded) setExpanded(false);
      }
      if (expanded && event.key === "ArrowRight") setProgress((value) => Math.min(currentSong.duration, value + 10));
      if (expanded && event.key === "ArrowLeft") setProgress((value) => Math.max(0, value - 10));
      if (expanded && event.key.toLowerCase() === "l") setPlayerPage(playerPage === "lyrics" ? "cover" : "lyrics");
      if (expanded && event.key.toLowerCase() === "q") setPlayerPage(playerPage === "queue" ? "cover" : "queue");
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [currentSong.duration, editorOpen, expanded, menuSongId, next, playerPage, previous, studioOpen, toggleLike, toggleMute, togglePlay]);

  useEffect(() => {
    document.body.style.overflow = expanded || menuSongId ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [expanded, menuSongId]);

  const value = useMemo<PlayerContextValue>(() => ({
    currentSong, queue, isPlaying, progress, volume, previousVolume, liked, shuffle, repeat,
    expanded, playerPage, playerStyle, coverStyle, backgroundStyle, studioOpen, editorOpen,
    menuSong: menuSongId ? getSong(menuSongId) : null, toasts, motionEnabled,
    playSong, togglePlay, next, previous,
    seek: setProgress,
    setVolume: setVolumeState,
    toggleMute, toggleLike, toggleShuffle: () => setShuffle((value) => !value), cycleRepeat,
    openPlayer: () => setExpanded(true),
    closePlayer: () => { setExpanded(false); setPlayerPage("cover"); setStudioOpen(false); setEditorOpen(false); },
    setPlayerPage,
    setPlayerStyle: (style) => { setPlayerStyleState(style); setStudioOpen(false); toast(`${style === "bedside-tiles" ? "Bedside Tiles" : style[0].toUpperCase() + style.slice(1)} player selected`); },
    setCoverStyle, setBackgroundStyle, setStudioOpen, setEditorOpen,
    openSongMenu: setMenuSongId,
    closeSongMenu: () => setMenuSongId(null),
    playNext: (id) => {
      setQueue((old) => {
        const without = old.filter((songId) => songId !== id);
        const index = without.indexOf(currentId);
        without.splice(index + 1, 0, id);
        return without;
      });
      toast(`“${getSong(id).title}” will play next`);
    },
    toast,
    setMotionEnabled: setMotionEnabledState,
  }), [backgroundStyle, coverStyle, currentId, currentSong, cycleRepeat, editorOpen, expanded, isPlaying, liked, menuSongId, motionEnabled, next, playerPage, playerStyle, playSong, previous, previousVolume, progress, queue, repeat, shuffle, studioOpen, toast, toasts, toggleLike, toggleMute, togglePlay, volume]);

  return <PlayerContext.Provider value={value}><MotionConfig reducedMotion={motionEnabled ? "user" : "always"}>{children}</MotionConfig></PlayerContext.Provider>;
}

export function usePlayer() {
  const value = useContext(PlayerContext);
  if (!value) throw new Error("usePlayer must be used inside PlayerProvider");
  return value;
}
