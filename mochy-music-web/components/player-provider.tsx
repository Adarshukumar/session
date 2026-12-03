"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject, type SyntheticEvent } from "react";
import { MotionConfig } from "motion/react";
import { getVideoUrl, songs, type CatalogResponse, type CatalogSection, type Song, type VideoChoice } from "@/lib/data";
import { defaultPreferences, preferencesSchema, type HistoryEntry, type LibraryState, type Playlist, type Preferences } from "@/lib/contracts";
import { AudioEngine } from "@/lib/client/audio-engine";
import { createLocalImport, listImportedMedia, removeImportedMedia, saveImportedMedia } from "@/lib/client/media-vault";
import { YouTubeEngine, type YouTubeHandle } from "./youtube-engine";

export type PlayerStyle = Preferences["playerStyle"];
export type PlayerPage = "cover" | "lyrics" | "queue" | "video" | "comments" | "similar";
export type RepeatMode = Preferences["repeat"];
export type CoverStyle = Preferences["coverStyle"];
export type BackgroundStyle = Preferences["backgroundStyle"];
export type VideoQuality = Preferences["videoQuality"];
export type VideoFit = Preferences["videoFit"];
type Toast = { id: number; message: string };
type PlaybackStatus = "idle" | "loading" | "playing" | "paused" | "error";

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => null) as T & { error?: { message?: string } };
  if (!response.ok) throw new Error(data?.error?.message ?? `Request failed (${response.status})`);
  return data;
}

type PlayerContextValue = {
  currentSong: Song;
  allSongs: Song[];
  homeSections: CatalogSection[];
  catalogLoading: boolean;
  catalogError: string | null;
  refreshCatalog: () => Promise<void>;
  registerTracks: (tracks: Song[]) => void;
  playTrack: (song: Song, queue?: Song[]) => void;
  queue: string[];
  isPlaying: boolean;
  buffering: boolean;
  playbackStatus: PlaybackStatus;
  mediaError: string | null;
  progress: number;
  volume: number;
  previousVolume: number;
  liked: Set<string>;
  history: HistoryEntry[];
  playlists: Playlist[];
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
  preferences: Preferences;
  updatePreference: (patch: Partial<Preferences>) => void;
  backendReady: boolean;
  backendError: string | null;
  playbackRate: number;
  eqEnabled: boolean;
  eqBands: number[];
  effects: Preferences["effects"];
  crossfade: number;
  videoQuality: VideoQuality;
  videoFit: VideoFit;
  videoBuffering: boolean;
  videoError: string | null;
  currentVideoChoice: VideoChoice | null;
  selectVideoChoice: (choice: VideoChoice) => void;
  setYouTubeMount: (node: HTMLElement | null) => void;
  videoRef: RefObject<HTMLVideoElement | null>;
  setVideoRef: (node: HTMLVideoElement | null) => void;
  analyser: () => AnalyserNode | null;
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
  removeFromQueue: (id: string) => void;
  toast: (message: string) => void;
  setMotionEnabled: (enabled: boolean) => void;
  setPlaybackRate: (value: number) => void;
  setEqEnabled: (enabled: boolean) => void;
  setEqBands: (bands: number[]) => void;
  setEffect: (name: keyof Preferences["effects"], enabled: boolean) => void;
  setCrossfade: (seconds: number) => void;
  setVideoQuality: (quality: VideoQuality) => void;
  setVideoFit: (fit: VideoFit) => void;
  requestPictureInPicture: () => Promise<boolean>;
  refreshLibrary: () => Promise<void>;
  importMedia: (file: File) => Promise<void>;
  removeImportedSong: (id: string) => Promise<void>;
  createPlaylist: (name: string, songIds?: string[]) => Promise<void>;
  updatePlaylist: (id: string, input: { name?: string; songIds?: string[] }) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [currentId, setCurrentId] = useState(songs[0].id);
  const [activeDeck, setActiveDeck] = useState<0 | 1>(0);
  const [queue, setQueue] = useState<string[]>(songs.map((song) => song.id));
  const [importedSongs, setImportedSongs] = useState<Song[]>([]);
  const [catalogSongs, setCatalogSongs] = useState<Song[]>([]);
  const [homeSections, setHomeSections] = useState<CatalogSection[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [isPlaying, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [playbackStatus, setPlaybackStatus] = useState<PlaybackStatus>("idle");
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [mediaDuration, setMediaDuration] = useState(0);
  const [previousVolume, setPreviousVolume] = useState(0.72);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [playerPage, setPlayerPage] = useState<PlayerPage>("cover");
  const [studioOpen, setStudioOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [menuSongId, setMenuSongId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);
  const [ready, setReady] = useState(false);
  const [backendReady, setBackendReady] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [videoBuffering, setVideoBuffering] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [autoQuality, setAutoQuality] = useState<360 | 720>(720);
  const [youtubeChoice, setYoutubeChoice] = useState<VideoChoice | null>(null);
  const [youtubeMount, setYouTubeMount] = useState<HTMLElement | null>(null);
  const [youtubeRevision, setYoutubeRevision] = useState(0);
  const youtubeRef = useRef<YouTubeHandle>(null);
  const youtubeReadyRef = useRef(false);
  const youtubeNeedsRetryRef = useRef(false);
  const attemptedVideoIdsRef = useRef(new Set<string>());
  const youtubePlayingRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const secondaryAudioRef = useRef<HTMLAudioElement>(null);
  const activeDeckRef = useRef<0 | 1>(0);
  const crossfadeRef = useRef<{ from: 0 | 1; to: 0 | 1; seconds: number; started: boolean } | null>(null);
  const crossfadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null);
  const setVideoRef = useCallback((node: HTMLVideoElement | null) => { videoRef.current = node; setVideoElement(node); }, []);
  const engineRef = useRef<AudioEngine | null>(null);
  const catalogRef = useRef<Song[]>([]);
  const vaultSongsRef = useRef<Song[]>([]);
  const pendingPlayRef = useRef(false);
  const pendingSeekRef = useRef(0);
  const recordedTrackRef = useRef("");
  const historyIdRef = useRef<number | null>(null);
  const historyIdsRef = useRef(new Map<number, number>());
  const playSessionRef = useRef(0);
  const listenedSecondsRef = useRef(0);
  const lastListeningWallRef = useRef<number | null>(null);
  const historyQueueRef = useRef<Promise<void>>(Promise.resolve());
  const lastPositionSaveRef = useRef(0);
  const preferenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const preferenceQueueRef = useRef<Promise<void>>(Promise.resolve());
  const preferencesRef = useRef(preferences);
  const preferenceRevisionRef = useRef(0);
  const queueRef = useRef(queue);
  const currentIdRef = useRef(currentId);
  const progressRef = useRef(0);
  useEffect(() => { queueRef.current = queue; }, [queue]);
  useEffect(() => { progressRef.current = progress; }, [progress]);
  useEffect(() => { currentIdRef.current = currentId; }, [currentId]);

  const getDeckAudio = useCallback((deck: 0 | 1) => deck === 0 ? audioRef.current : secondaryAudioRef.current, []);
  const getAudio = useCallback(() => getDeckAudio(activeDeckRef.current), [getDeckAudio]);
  const cancelCrossfade = useCallback(() => {
    if (crossfadeTimerRef.current) clearTimeout(crossfadeTimerRef.current);
    crossfadeTimerRef.current = null;
    crossfadeRef.current = null;
    getDeckAudio(activeDeckRef.current === 0 ? 1 : 0)?.pause();
    engineRef.current?.resetDeck(activeDeckRef.current);
  }, [getDeckAudio]);

  const registerTracks = useCallback((tracks: Song[]) => {
    const merged = new Map(catalogRef.current.map((song) => [song.id, song]));
    tracks.forEach((song) => merged.set(song.id, song));
    catalogRef.current = [...merged.values()].slice(-250);
    setCatalogSongs(catalogRef.current);
    try { window.localStorage.setItem("mochy-music-catalog", JSON.stringify(catalogRef.current.slice(-100))); } catch { /* Catalog caching is optional. */ }
  }, []);

  const allSongs = useMemo(() => {
    const merged = new Map<string, Song>();
    [...importedSongs, ...catalogSongs, ...songs].forEach((song) => { if (!merged.has(song.id)) merged.set(song.id, song); });
    return [...merged.values()];
  }, [catalogSongs, importedSongs]);
  const findSong = useCallback((id: string) => allSongs.find((song) => song.id === id) ?? songs[0], [allSongs]);
  const baseSong = findSong(currentId);
  const youtubeActive = baseSong.mediaKind === "youtube";
  const fallbackVideoChoice = useMemo<VideoChoice | null>(() => youtubeActive ? baseSong.videoChoices?.[0] ?? {
    id: baseSong.id.replace(/^youtube:/, ""), title: baseSong.title, artist: baseSong.artist,
    duration: baseSong.originalDuration ?? baseSong.duration, artworkUrl: baseSong.artworkUrl,
    externalUrl: baseSong.externalUrl ?? `https://www.youtube.com/watch?v=${baseSong.id.replace(/^youtube:/, "")}`,
    official: baseSong.sourceLabel?.includes("official video") ?? false,
  } : null, [baseSong, youtubeActive]);
  const currentVideoChoice = youtubeActive ? youtubeChoice ?? fallbackVideoChoice : null;
  const currentYoutubeId = currentVideoChoice?.id ?? "";
  const getPosition = useCallback(() => {
    if (youtubeActive) {
      const position = youtubeRef.current?.currentTime();
      return position ?? progressRef.current;
    }
    const position = getAudio()?.currentTime;
    return typeof position === "number" && Number.isFinite(position) ? position : progressRef.current;
  }, [getAudio, youtubeActive]);
  const currentSong = useMemo(() => ({ ...baseSong, duration: mediaDuration > 0 ? mediaDuration : baseSong.duration }), [baseSong, mediaDuration]);
  const volume = preferences.volume;

  const toast = useCallback((message: string) => {
    const id = Date.now() + Math.random();
    setToasts((items) => [...items.slice(-2), { id, message }]);
    window.setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 3200);
  }, []);

  const schedulePreferenceSave = useCallback(() => {
    if (preferenceTimerRef.current) clearTimeout(preferenceTimerRef.current);
    preferenceTimerRef.current = setTimeout(() => {
      preferenceTimerRef.current = null;
      const save = async () => {
        try {
          await requestJson("/api/state", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preferences: preferencesRef.current }) });
          setBackendReady(true);
          setBackendError(null);
        } catch (error) {
          setBackendReady(false);
          setBackendError(error instanceof Error ? error.message : "Could not save preferences");
        }
      };
      preferenceQueueRef.current = preferenceQueueRef.current.then(save, save);
    }, 350);
  }, []);

  const updatePreferences = useCallback((patch: Partial<Preferences>) => {
    preferenceRevisionRef.current += 1;
    const old = preferencesRef.current;
    const next = { ...old, ...patch, effects: { ...old.effects, ...patch.effects } };
    preferencesRef.current = next;
    setPreferences(next);
    schedulePreferenceSave();
  }, [schedulePreferenceSave]);

  const applyLibraryState = useCallback((state: LibraryState) => {
    const mergedImports = new Map<string, Song>(state.importedSongs.map((song) => [song.id, song]));
    vaultSongsRef.current.forEach((song) => mergedImports.set(song.id, song));
    setImportedSongs([...mergedImports.values()]);
    setLiked(new Set(state.favorites));
    setHistory(state.history);
    setPlaylists(state.playlists);
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const catalog = await requestJson<CatalogResponse>("/api/music/home");
      setHomeSections(catalog.sections);
      registerTracks(catalog.sections.flatMap((section) => section.songs));
      if (catalog.warnings.length) setCatalogError(catalog.warnings.join(" "));
      const first = catalog.sections.find((section) => section.id === "trending")?.songs[0] ?? catalog.sections[0]?.songs[0];
      if (first && currentIdRef.current === "royalty" && !pendingPlayRef.current && !(getAudio()?.currentTime)) {
        currentIdRef.current = first.id;
        setCurrentId(first.id);
        setQueue(catalog.sections[0].songs.map((song) => song.id));
      }
    } catch (error) {
      setCatalogError(error instanceof Error ? error.message : "The music catalog is unavailable");
    } finally { setCatalogLoading(false); }
  }, [getAudio, registerTracks]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void refreshCatalog(); }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshCatalog]);

  useEffect(() => {
    let cancelled = false;
    try {
      const cached = JSON.parse(window.localStorage.getItem("mochy-music-catalog") ?? "[]") as Song[];
      if (Array.isArray(cached)) registerTracks(cached.filter((song) => song && typeof song.id === "string" && typeof song.audioUrl === "string"));
    } catch { /* Ignore malformed catalog cache. */ }
    const restore = window.setTimeout(() => {
      const local = window.localStorage.getItem("mochy-web-settings");
      if (local) {
        try {
          const parsed = preferencesSchema.partial().safeParse(JSON.parse(local));
          if (parsed.success) setPreferences((old) => ({ ...old, ...parsed.data, effects: { ...old.effects, ...parsed.data.effects } }));
        } catch { /* The server remains authoritative when local JSON is malformed. */ }
      } else if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setPreferences((old) => ({ ...old, motion: false }));
      }
    }, 0);
    const preferenceRevision = preferenceRevisionRef.current;
    requestJson<LibraryState>("/api/state").then(async (state) => {
      vaultSongsRef.current = await listImportedMedia();
      if (cancelled) return;
      applyLibraryState(state);
      if (preferenceRevisionRef.current === preferenceRevision) {
        setPreferences(state.preferences);
        preferencesRef.current = state.preferences;
      }
      const available = new Set([...songs.map((song) => song.id), ...state.importedSongs.map((song) => song.id), ...vaultSongsRef.current.map((song) => song.id), ...catalogRef.current.map((song) => song.id)]);
      const restoredQueue = state.playback.queue.filter((id) => available.has(id));
      if (restoredQueue.length) setQueue(restoredQueue);
      if (state.playback.currentSongId && available.has(state.playback.currentSongId)) setCurrentId(state.playback.currentSongId);
      pendingSeekRef.current = state.playback.currentTime;
      setProgress(state.playback.currentTime);
      setBackendReady(true);
      setBackendError(null);
    }).catch((error: unknown) => {
      if (cancelled) return;
      setBackendReady(false);
      setBackendError(error instanceof Error ? error.message : "Persistent library is unavailable");
    }).finally(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; window.clearTimeout(restore); };
  }, [applyLibraryState, registerTracks]);

  useEffect(() => {
    const flushPreferences = () => {
      if (!preferenceTimerRef.current) return;
      clearTimeout(preferenceTimerRef.current); preferenceTimerRef.current = null;
      const preferences = preferencesRef.current;
      const save = () => fetch("/api/state", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preferences }), keepalive: true }).then(() => undefined).catch(() => undefined);
      preferenceQueueRef.current = preferenceQueueRef.current.then(save, save);
    };
    window.addEventListener("pagehide", flushPreferences);
    return () => window.removeEventListener("pagehide", flushPreferences);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("mochy-web-settings", JSON.stringify(preferences));
    document.documentElement.dataset.motion = preferences.motion ? "on" : "off";
    document.documentElement.dataset.blur = preferences.blur ? "on" : "off";
    document.documentElement.dataset.font = preferences.font;
    document.documentElement.dataset.marquee = preferences.marquee ? "on" : "off";
    document.documentElement.style.setProperty("--accent", preferences.accent);
  }, [preferences]);

  useEffect(() => {
    engineRef.current?.update(preferences);
    [audioRef.current, secondaryAudioRef.current].forEach((audio) => {
      if (audio) { audio.playbackRate = preferences.playbackRate; audio.preservesPitch = true; }
    });
    if (videoRef.current) videoRef.current.playbackRate = preferences.playbackRate;
    youtubeRef.current?.setVolume(preferences.volume);
    youtubeRef.current?.setPlaybackRate(preferences.playbackRate);
  }, [preferences]);

  const persistPlayback = useCallback((currentTime?: number) => {
    if (!ready) return;
    const body = { playback: { queue: queueRef.current, currentSongId: currentIdRef.current, currentTime: currentTime ?? getPosition() } };
    fetch("/api/state", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true })
      .then((response) => { if (!response.ok) throw new Error("Playback state was not saved"); setBackendReady(true); })
      .catch(() => { setBackendReady(false); setBackendError("Playback state could not be saved"); });
  }, [getPosition, ready]);

  const recordListening = useCallback((completed: boolean, keepClock = false) => {
    const songId = currentIdRef.current;
    if (recordedTrackRef.current !== songId) return;
    const now = performance.now();
    if (lastListeningWallRef.current !== null) listenedSecondsRef.current = Math.min(43_200, listenedSecondsRef.current + Math.min(2.5, Math.max(0, (now - lastListeningWallRef.current) / 1000)));
    lastListeningWallRef.current = keepClock ? now : null;
    const session = playSessionRef.current;
    const snapshot = { songId, position: getPosition(), completed, listenedSeconds: Math.round(listenedSecondsRef.current * 10) / 10 };
    historyQueueRef.current = historyQueueRef.current.then(async () => {
      try {
        const result = await requestJson<{ id: number; history: HistoryEntry[] }>("/api/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...snapshot, id: historyIdsRef.current.get(session) }) });
        historyIdsRef.current.set(session, result.id);
        if (historyIdsRef.current.size > 30) historyIdsRef.current.delete(historyIdsRef.current.keys().next().value ?? session);
        if (playSessionRef.current === session) historyIdRef.current = result.id;
        setHistory(result.history);
      } catch { setBackendError("Listening history could not be saved"); }
    });
  }, [getPosition]);

  const selectTrack = useCallback((id: string, autoplay: boolean, queueIds?: string[], completed = false) => {
    recordListening(completed);
    playSessionRef.current += 1;
    historyIdRef.current = null;
    listenedSecondsRef.current = 0;
    lastListeningWallRef.current = null;
    cancelCrossfade();
    currentIdRef.current = id;
    if (queueIds?.length) queueRef.current = [...new Set(queueIds)];
    pendingPlayRef.current = autoplay;
    pendingSeekRef.current = 0;
    recordedTrackRef.current = "";
    setPlaying(autoplay);
    setPlaybackStatus(autoplay ? "loading" : "paused");
    setMediaError(null);
    setVideoError(null);
    if (queueIds?.length) setQueue([...new Set(queueIds)]);
    setCurrentId(id);
    setProgress(0);
    setMediaDuration(0);
    setPlayerPage("cover");
    setYoutubeChoice(null);
    youtubePlayingRef.current = false;
    youtubeReadyRef.current = false;
    youtubeNeedsRetryRef.current = false;
    attemptedVideoIdsRef.current = new Set([id.replace(/^youtube:/, "")]);
  }, [cancelCrossfade, recordListening]);

  const getFollowingId = useCallback((automatic: boolean) => {
    const activeQueue = queueRef.current.length ? queueRef.current : songs.map((song) => song.id);
    const id = currentIdRef.current;
    const index = activeQueue.indexOf(id);
    if (automatic && (activeQueue.length < 2 || (preferencesRef.current.repeat === "off" && !preferencesRef.current.shuffle && index === activeQueue.length - 1))) return null;
    if (preferencesRef.current.shuffle) {
      const choices = activeQueue.filter((songId) => songId !== id);
      return choices[Math.floor(Math.random() * choices.length)] ?? activeQueue[0] ?? null;
    }
    return activeQueue[(index + 1 + activeQueue.length) % activeQueue.length] ?? null;
  }, []);

  const beginCrossfade = useCallback((id: string, seconds: number) => {
    if (crossfadeRef.current || findSong(id).mediaKind === "youtube") return;
    recordListening(true);
    playSessionRef.current += 1;
    historyIdRef.current = null;
    listenedSecondsRef.current = 0;
    lastListeningWallRef.current = null;
    const from = activeDeckRef.current;
    const to = from === 0 ? 1 : 0;
    crossfadeRef.current = { from, to, seconds, started: false };
    activeDeckRef.current = to;
    setActiveDeck(to);
    currentIdRef.current = id;
    pendingSeekRef.current = 0;
    pendingPlayRef.current = true;
    recordedTrackRef.current = "";
    setCurrentId(id);
    setProgress(0);
    setMediaDuration(0);
    setPlaying(true);
    setPlaybackStatus("loading");
    setMediaError(null);
    setVideoError(null);
    setPlayerPage("cover");
    setYoutubeChoice(null);
    youtubePlayingRef.current = false;
    youtubeReadyRef.current = false;
    youtubeNeedsRetryRef.current = false;
    attemptedVideoIdsRef.current = new Set([id.replace(/^youtube:/, "")]);
  }, [findSong, recordListening]);

  const next = useCallback(() => {
    const nextId = getFollowingId(false);
    if (nextId) selectTrack(nextId, isPlaying);
  }, [getFollowingId, isPlaying, selectTrack]);

  const seek = useCallback((value: number) => {
    const audio = getAudio();
    const duration = youtubeActive ? currentSong.duration : audio?.duration || currentSong.duration;
    const safe = Math.max(0, Math.min(Number.isFinite(value) ? value : 0, duration));
    if (youtubeActive) youtubeRef.current?.seek(safe);
    else if (audio && audio.readyState >= 1) audio.currentTime = safe;
    pendingSeekRef.current = safe;
    setProgress(safe);
    persistPlayback(safe);
    if (crossfadeRef.current) cancelCrossfade();
  }, [cancelCrossfade, currentSong.duration, getAudio, persistPlayback, youtubeActive]);

  const previous = useCallback(() => {
    if (getPosition() > 5) { seek(0); return; }
    const activeQueue = queueRef.current;
    const index = activeQueue.indexOf(currentIdRef.current);
    const previousId = activeQueue[(index - 1 + activeQueue.length) % activeQueue.length] ?? songs[0].id;
    selectTrack(previousId, isPlaying);
  }, [getPosition, isPlaying, seek, selectTrack]);

  const startPlayback = useCallback(async () => {
    if (youtubeActive) {
      setPlaybackStatus("loading");
      setMediaError(null);
      setVideoError(null);
      if (youtubeNeedsRetryRef.current) {
        youtubeNeedsRetryRef.current = false;
        youtubeReadyRef.current = false;
        setYoutubeRevision((value) => value + 1);
        return;
      }
      if (!youtubeReadyRef.current) return;
      youtubeRef.current?.setVolume(preferencesRef.current.volume);
      youtubeRef.current?.setPlaybackRate(preferencesRef.current.playbackRate);
      youtubeRef.current?.play();
      return;
    }
    const audio = getAudio();
    if (!audio) return;
    try {
      setPlaybackStatus("loading");
      setMediaError(null);
      if (!engineRef.current) engineRef.current = new AudioEngine(audioRef.current ?? audio);
      if (audioRef.current) engineRef.current.attachDeck(audioRef.current, 0);
      if (secondaryAudioRef.current) engineRef.current.attachDeck(secondaryAudioRef.current, 1);
      await engineRef.current.ensure();
      engineRef.current.update(preferencesRef.current);
      if (!crossfadeRef.current) engineRef.current.resetDeck(activeDeckRef.current);
      audio.playbackRate = preferencesRef.current.playbackRate;
      await audio.play();
    } catch (error) {
      pendingPlayRef.current = false;
      setPlaying(false);
      setPlaybackStatus("error");
      const message = error instanceof Error && error.name === "NotAllowedError" ? "Browser autoplay was blocked. Press Play again." : "This media could not be played. Try another file.";
      setMediaError(message);
      toast(message);
    }
  }, [getAudio, toast, youtubeActive]);

  const togglePlay = useCallback(() => {
    if (youtubeActive) {
      if (isPlaying || pendingPlayRef.current) { pendingPlayRef.current = false; youtubeRef.current?.pause(); }
      else { pendingPlayRef.current = true; void startPlayback(); }
      return;
    }
    const audio = getAudio();
    if (!audio) return;
    if (!audio.paused || crossfadeRef.current) { pendingPlayRef.current = false; cancelCrossfade(); audio.pause(); }
    else { pendingPlayRef.current = true; void startPlayback(); }
  }, [cancelCrossfade, getAudio, isPlaying, startPlayback, youtubeActive]);

  useEffect(() => {
    const listener = () => {
      if (document.hidden && preferences.pauseWhenHidden && (youtubeActive ? isPlaying : getAudio() && !getAudio()?.paused)) togglePlay();
    };
    document.addEventListener("visibilitychange", listener);
    return () => document.removeEventListener("visibilitychange", listener);
  }, [getAudio, isPlaying, preferences.pauseWhenHidden, togglePlay, youtubeActive]);

  useEffect(() => {
    if (!preferences.haptics || !("vibrate" in navigator)) return;
    const feedback = (event: PointerEvent) => { if ((event.target as HTMLElement | null)?.closest("button, a")) navigator.vibrate(8); };
    window.addEventListener("pointerdown", feedback);
    return () => window.removeEventListener("pointerdown", feedback);
  }, [preferences.haptics]);

  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    if (preferences.keepAwake && expanded && playerPage === "lyrics" && "wakeLock" in navigator) {
      navigator.wakeLock.request("screen").then((sentinel) => { if (cancelled) void sentinel.release(); else lock = sentinel; }).catch(() => undefined);
    }
    return () => { cancelled = true; if (lock) void lock.release(); };
  }, [expanded, playerPage, preferences.keepAwake]);

  const playSong = useCallback((id: string, queueIds?: string[]) => {
    if (id === currentIdRef.current) { togglePlay(); return; }
    selectTrack(id, true, queueIds);
  }, [selectTrack, togglePlay]);

  const playTrack = useCallback((song: Song, trackQueue: Song[] = [song]) => {
    if (!song.audioUrl || song.playbackType === "unavailable") { toast(`No playable source is available for “${song.title}”.`); return; }
    const tracks = (trackQueue.length ? trackQueue : [song]).filter((track) => track.audioUrl && track.playbackType !== "unavailable");
    registerTracks(tracks);
    playSong(song.id, tracks.map((track) => track.id));
  }, [playSong, registerTracks, toast]);

  const toggleLike = useCallback((id = currentIdRef.current) => {
    const favorite = !liked.has(id);
    setLiked((old) => { const nextLiked = new Set(old); if (favorite) nextLiked.add(id); else nextLiked.delete(id); return nextLiked; });
    requestJson<{ favorites: string[] }>(`/api/favorites/${encodeURIComponent(id)}`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ favorite }),
    }).then((result) => setLiked(new Set(result.favorites))).catch((error: unknown) => {
      setLiked((old) => { const rollback = new Set(old); if (favorite) rollback.delete(id); else rollback.add(id); return rollback; });
      toast(error instanceof Error ? error.message : "Could not update Liked Songs");
    });
  }, [liked, toast]);

  const handleEnded = useCallback(() => {
    const audio = getAudio();
    if (preferencesRef.current.repeat === "one" && (audio || youtubeActive)) {
      recordListening(true);
      playSessionRef.current += 1;
      historyIdRef.current = null;
      listenedSecondsRef.current = 0;
      lastListeningWallRef.current = null;
      recordedTrackRef.current = "";
      if (youtubeActive) youtubeRef.current?.seek(0);
      else if (audio) audio.currentTime = 0;
      pendingPlayRef.current = true;
      void startPlayback();
      return;
    }
    const nextId = getFollowingId(true);
    if (!nextId) {
      recordListening(true);
      setPlaying(false);
      setPlaybackStatus("paused");
      setProgress(0);
      persistPlayback(0);
      return;
    }
    selectTrack(nextId, true, undefined, true);
  }, [getAudio, getFollowingId, persistPlayback, recordListening, selectTrack, startPlayback, youtubeActive]);

  const selectVideoChoice = useCallback((choice: VideoChoice) => {
    if (!youtubeActive || !/^[A-Za-z0-9_-]{11}$/.test(choice.id)) return;
    const choices = baseSong.videoChoices?.length ? baseSong.videoChoices : fallbackVideoChoice ? [fallbackVideoChoice] : [];
    if (!choices.some((item) => item.id === choice.id) || currentVideoChoice?.id === choice.id) return;
    const resume = isPlaying || pendingPlayRef.current;
    pendingPlayRef.current = resume;
    youtubePlayingRef.current = false;
    pendingSeekRef.current = Math.min(progressRef.current, Math.max(0, choice.duration - 0.1));
    youtubePlayingRef.current = false;
    youtubeReadyRef.current = false;
    youtubeNeedsRetryRef.current = false;
    attemptedVideoIdsRef.current.add(choice.id);
    setYoutubeChoice(choice);
    setMediaDuration(choice.duration);
    setMediaError(null);
    setVideoError(null);
    setPlaying(resume);
    setBuffering(resume);
    setPlaybackStatus(resume ? "loading" : "paused");
    toast(`Switched to ${choice.official ? "the official" : "another matched"} video version`);
  }, [baseSong.videoChoices, currentVideoChoice?.id, fallbackVideoChoice, isPlaying, toast, youtubeActive]);

  const handleYouTubeReady = useCallback(() => {
    youtubeReadyRef.current = true;
    youtubeNeedsRetryRef.current = false;
    setBuffering(false);
    setVideoBuffering(false);
    youtubeRef.current?.setVolume(preferencesRef.current.volume);
    youtubeRef.current?.setPlaybackRate(preferencesRef.current.playbackRate);
    if (pendingSeekRef.current > 0) youtubeRef.current?.seek(pendingSeekRef.current);
    if (pendingPlayRef.current) void startPlayback();
    else setPlaybackStatus("paused");
  }, [startPlayback]);

  const handleYouTubePlaying = useCallback(() => {
    pendingPlayRef.current = false;
    youtubePlayingRef.current = true;
    setPlaying(true);
    setBuffering(false);
    setVideoBuffering(false);
    setPlaybackStatus("playing");
    lastListeningWallRef.current = performance.now();
    if (recordedTrackRef.current !== currentIdRef.current) {
      recordedTrackRef.current = currentIdRef.current;
      recordListening(false, true);
    }
  }, [recordListening]);

  const handleYouTubeTime = useCallback((time: number) => {
    const now = performance.now();
    if (youtubePlayingRef.current && lastListeningWallRef.current !== null) listenedSecondsRef.current = Math.min(43_200, listenedSecondsRef.current + Math.min(2.5, Math.max(0, (now - lastListeningWallRef.current) / 1000)));
    if (youtubePlayingRef.current) lastListeningWallRef.current = now;
    setProgress(time);
    if (time - lastPositionSaveRef.current >= 15 || time < lastPositionSaveRef.current) {
      lastPositionSaveRef.current = time;
      persistPlayback(time);
      recordListening(false, true);
    }
    // Crossfade requires two native audio decks and is intentionally disabled for YouTube.
  }, [persistPlayback, recordListening]);

  const handleYouTubePause = useCallback(() => {
    youtubePlayingRef.current = false;
    if (!pendingPlayRef.current) { setPlaying(false); setPlaybackStatus("paused"); }
    setVideoBuffering(false);
    recordListening(false);
    persistPlayback();
  }, [persistPlayback, recordListening]);

  const handleYouTubeError = useCallback((code: number) => {
    const resume = youtubePlayingRef.current || pendingPlayRef.current;
    youtubePlayingRef.current = false;
    attemptedVideoIdsRef.current.add(currentYoutubeId);
    youtubeReadyRef.current = false;
    setBuffering(false);
    setVideoBuffering(false);
    recordListening(false);
    if ([100, 101, 150].includes(code)) {
      const alternative = (baseSong.videoChoices ?? []).find((choice) => !attemptedVideoIdsRef.current.has(choice.id));
      if (alternative) {
        pendingPlayRef.current = resume;
        selectVideoChoice(alternative);
        return;
      }
    }
    youtubeNeedsRetryRef.current = true;
    pendingPlayRef.current = false;
    setPlaying(false);
    setPlaybackStatus("error");
    const message = code === 153 ? "YouTube could not verify this browser’s playback identity. Open the matched release directly or retry."
      : code === 101 || code === 150 ? "The rights holder disabled embedded playback for every matched version. Open the release on YouTube."
      : code === 100 ? "This matched release is no longer available. Retry or open the source."
      : code === -2 ? "YouTube could not be reached. Check the connection or content blocker, then press Play to retry."
      : "YouTube could not start this release. Press Play to retry, choose another matched version, or open the source.";
    setMediaError(message);
    setVideoError(message);
  }, [baseSong.videoChoices, currentYoutubeId, recordListening, selectVideoChoice]);

  useEffect(() => {
    const audio = getAudio();
    if (!audio) return;
    if (youtubeActive) {
      audioRef.current?.pause();
      secondaryAudioRef.current?.pause();
      return;
    }
    if (audio.getAttribute("src") !== currentSong.audioUrl) audio.src = currentSong.audioUrl;
    audio.load();
  }, [currentId, currentSong.audioUrl, getAudio, youtubeActive]);

  useEffect(() => {
    if (!ready) return;
    persistPlayback();
  }, [currentId, queue, ready, persistPlayback]);

  useEffect(() => {
    const flush = () => persistPlayback();
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [persistPlayback]);

  useEffect(() => {
    const resize = () => setAutoQuality(window.innerWidth < 700 ? 360 : 720);
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);

  const videoEnabled = expanded && currentSong.mediaKind !== "youtube" && (preferences.playerStyle === "video" || playerPage === "video") && Boolean(currentSong.videoUrl);
  useEffect(() => {
    const video = videoRef.current;
    const audio = getAudio();
    if (!video || !audio || !videoEnabled || !currentSong.videoUrl) { video?.pause(); return; }
    const quality = preferences.videoQuality === "auto" ? autoQuality : Number(preferences.videoQuality) as 360 | 720;
    const source = getVideoUrl(currentSong, quality);
    if (!source) return;
    if (video.getAttribute("src") !== source) { video.src = source; video.load(); }
    video.muted = true;
    video.loop = currentSong.mediaKind === "demo";
    video.playbackRate = preferences.playbackRate;
    const sync = (force = false) => {
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      const target = currentSong.mediaKind === "demo" ? audio.currentTime % video.duration : Math.min(audio.currentTime, Math.max(0, video.duration - 0.04));
      const drift = Math.abs(video.currentTime - target);
      if (drift > (force ? 0.045 : 0.32)) {
        try { video.currentTime = target; } catch { /* Metadata is not seekable yet. */ }
      }
      video.playbackRate = preferencesRef.current.playbackRate;
    };
    const syncPlayback = () => {
      sync();
      if (isPlaying && !audio.paused) void video.play().catch(() => undefined);
      else video.pause();
    };
    const loaded = () => { setVideoError(null); setVideoBuffering(false); syncPlayback(); };
    const waiting = () => setVideoBuffering(true);
    const playing = () => { setVideoBuffering(false); sync(true); };
    const seeked = () => sync(true);
    const failed = () => { setVideoBuffering(false); setVideoError("The visual stream could not be decoded. Audio can continue independently."); };
    video.addEventListener("loadedmetadata", loaded);
    video.addEventListener("canplay", loaded);
    video.addEventListener("waiting", waiting);
    video.addEventListener("playing", playing);
    video.addEventListener("seeked", seeked);
    video.addEventListener("error", failed);
    syncPlayback();
    const timer = window.setInterval(syncPlayback, 250);
    return () => {
      window.clearInterval(timer);
      video.removeEventListener("loadedmetadata", loaded);
      video.removeEventListener("canplay", loaded);
      video.removeEventListener("waiting", waiting);
      video.removeEventListener("playing", playing);
      video.removeEventListener("seeked", seeked);
      video.removeEventListener("error", failed);
      video.pause();
    };
  }, [autoQuality, currentSong, getAudio, isPlaying, preferences.playbackRate, preferences.videoQuality, videoElement, videoEnabled]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: currentSong.title, artist: currentSong.artist, album: currentSong.album, artwork: currentSong.artworkUrl ? [{ src: currentSong.artworkUrl, sizes: "600x600" }] : undefined });
    navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
    const handlers: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ["play", () => { pendingPlayRef.current = true; void startPlayback(); }],
      ["pause", togglePlay],
      ["previoustrack", previous], ["nexttrack", next],
      ["seekto", (details) => { if (details.seekTime !== undefined) seek(details.seekTime); }],
    ];
    handlers.forEach(([action, handler]) => { try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* Unsupported action. */ } });
    return () => { handlers.forEach(([action]) => { try { navigator.mediaSession.setActionHandler(action, null); } catch { /* Unsupported action. */ } }); };
  }, [currentSong, isPlaying, next, previous, seek, startPlayback, togglePlay]);

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.ctrlKey || event.metaKey || event.altKey || target?.matches("input, textarea, select, [contenteditable=true]")) return;
      if (/^\/(recap|rewrap)/.test(window.location.pathname)) return;
      if (event.code === "Space") { event.preventDefault(); togglePlay(); }
      if (event.key.toLowerCase() === "n") next();
      if (event.key.toLowerCase() === "p") previous();
      if (event.key.toLowerCase() === "m") {
        if (volume > 0) { setPreviousVolume(volume); updatePreferences({ volume: 0 }); }
        else updatePreferences({ volume: previousVolume || 0.72 });
      }
      if (event.key.toLowerCase() === "f") { setExpanded((value) => !value); setPlayerPage("cover"); }
      if (!expanded && event.key.toLowerCase() === "l") toggleLike();
      if (event.key === "Escape") {
        if (menuSongId) setMenuSongId(null);
        else if (editorOpen) setEditorOpen(false);
        else if (studioOpen) setStudioOpen(false);
        else if (expanded && playerPage !== "cover") setPlayerPage("cover");
        else if (expanded) setExpanded(false);
      }
      if (expanded && event.key === "ArrowRight") seek(progress + 10);
      if (expanded && event.key === "ArrowLeft") seek(progress - 10);
      if (expanded && event.key.toLowerCase() === "l") setPlayerPage(playerPage === "lyrics" ? "cover" : "lyrics");
      if (expanded && event.key.toLowerCase() === "q") setPlayerPage(playerPage === "queue" ? "cover" : "queue");
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [editorOpen, expanded, menuSongId, next, playerPage, preferences.motion, previous, previousVolume, progress, seek, studioOpen, toggleLike, togglePlay, updatePreferences, volume]);

  useEffect(() => {
    document.body.style.overflow = expanded || menuSongId ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [expanded, menuSongId]);

  const refreshLibrary = useCallback(async () => {
    const state = await requestJson<LibraryState>("/api/state");
    applyLibraryState(state);
    preferencesRef.current = state.preferences;
    setPreferences(state.preferences);
    setBackendReady(true);
    setBackendError(null);
  }, [applyLibraryState]);

  const importMedia = useCallback(async (file: File) => {
    const localSong = await saveImportedMedia(await createLocalImport(file), file);
    vaultSongsRef.current = [...vaultSongsRef.current.filter((song) => song.id !== localSong.id), localSong];
    setImportedSongs((current) => [...current.filter((song) => song.id !== localSong.id), localSong]);
    toast(`Saved “${file.name}” on this device`);
    const form = new FormData();
    form.append("file", file);
    form.append("id", localSong.id);
    try {
      const state = await requestJson<LibraryState>("/api/import", { method: "POST", body: form });
      const serverSong = state.importedSongs.find((song) => song.id === localSong.id);
      if (serverSong) {
        const hydrated = await saveImportedMedia(serverSong, file);
        vaultSongsRef.current = [...vaultSongsRef.current.filter((song) => song.id !== hydrated.id), hydrated];
      }
      applyLibraryState(state);
    } catch { toast("Device import is ready; the temporary server backup was unavailable"); }
  }, [applyLibraryState, toast]);

  const removeImportedSong = useCallback(async (id: string) => {
    vaultSongsRef.current = vaultSongsRef.current.filter((song) => song.id !== id);
    await removeImportedMedia(id);
    let state: LibraryState;
    try { state = await requestJson<LibraryState>(`/api/import/${encodeURIComponent(id)}`, { method: "DELETE" }); }
    catch (error) {
      if (!(error instanceof Error) || !/404|Imported track not found/i.test(error.message)) throw error;
      state = await requestJson<LibraryState>("/api/state");
    }
    applyLibraryState(state);
    setQueue((old) => old.filter((songId) => songId !== id));
    if (currentIdRef.current === id) selectTrack(songs[0].id, false);
    toast("Imported track removed");
  }, [applyLibraryState, selectTrack, toast]);

  const createPlaylist = useCallback(async (name: string, songIds: string[] = []) => {
    const result = await requestJson<{ playlists: Playlist[] }>("/api/playlists", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, songIds }) });
    setPlaylists(result.playlists);
    toast(`Created “${name}”`);
  }, [toast]);
  const updatePlaylist = useCallback(async (id: string, input: { name?: string; songIds?: string[] }) => {
    const result = await requestJson<{ playlists: Playlist[] }>(`/api/playlists/${encodeURIComponent(id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
    setPlaylists(result.playlists);
  }, []);
  const deletePlaylist = useCallback(async (id: string) => {
    const result = await requestJson<{ playlists: Playlist[] }>(`/api/playlists/${encodeURIComponent(id)}`, { method: "DELETE" });
    setPlaylists(result.playlists);
    toast("Playlist deleted");
  }, [toast]);

  const requestPictureInPicture = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled || !video.requestPictureInPicture) { toast("Picture in Picture is not available in this browser"); return false; }
    try { await video.requestPictureInPicture(); return true; }
    catch { toast("Start the video before opening Picture in Picture"); return false; }
  }, [toast]);

  const getAnalyser = useCallback(() => engineRef.current?.analyser ?? null, []);

  const audioEventHandlers = {
    onLoadStart: (event: SyntheticEvent<HTMLAudioElement>) => {
      if (event.currentTarget !== getAudio()) return;
      setBuffering(true); setPlaybackStatus((old) => old === "idle" ? "loading" : old);
    },
    onLoadedMetadata: (event: SyntheticEvent<HTMLAudioElement>) => {
      if (event.currentTarget !== getAudio()) return;
      const audio = event.currentTarget;
      const duration = Number.isFinite(audio.duration) ? audio.duration : baseSong.duration;
      setMediaDuration(duration);
      if (pendingSeekRef.current > 0 && pendingSeekRef.current < duration) audio.currentTime = pendingSeekRef.current;
      else if (pendingSeekRef.current >= duration) audio.currentTime = 0;
      audio.playbackRate = preferencesRef.current.playbackRate;
      setBuffering(false);
      if (audio.paused && !pendingPlayRef.current) setPlaybackStatus("paused");
    },
    onCanPlay: (event: SyntheticEvent<HTMLAudioElement>) => {
      if (event.currentTarget !== getAudio()) return;
      setBuffering(false); if (pendingPlayRef.current) void startPlayback();
      else if (event.currentTarget.paused) setPlaybackStatus("paused");
    },
    onPlay: (event: SyntheticEvent<HTMLAudioElement>) => {
      if (event.currentTarget !== getAudio()) return;
      setPlaying(true); setPlaybackStatus("loading");
    },
    onPlaying: (event: SyntheticEvent<HTMLAudioElement>) => {
      if (event.currentTarget !== getAudio()) return;
      pendingPlayRef.current = false;
      setPlaying(true);
      setBuffering(false);
      setPlaybackStatus("playing");
      const crossfade = crossfadeRef.current;
      if (crossfade && !crossfade.started) {
        crossfade.started = true;
        engineRef.current?.crossfade(crossfade.from, crossfade.to, crossfade.seconds);
        const outgoing = getDeckAudio(crossfade.from);
        crossfadeTimerRef.current = setTimeout(() => {
          outgoing?.pause();
          engineRef.current?.resetDeck(crossfade.to);
          crossfadeRef.current = null;
          crossfadeTimerRef.current = null;
        }, crossfade.seconds * 1000);
      }
      lastListeningWallRef.current = performance.now();
      if (recordedTrackRef.current !== currentIdRef.current) {
        recordedTrackRef.current = currentIdRef.current;
        recordListening(false, true);
      }
    },
    onPause: (event: SyntheticEvent<HTMLAudioElement>) => {
      if (event.currentTarget !== getAudio()) return;
      if (!pendingPlayRef.current) { setPlaying(false); setPlaybackStatus("paused"); }
      recordListening(false); persistPlayback(); videoRef.current?.pause();
    },
    onWaiting: (event: SyntheticEvent<HTMLAudioElement>) => { if (event.currentTarget === getAudio()) setBuffering(true); },
    onTimeUpdate: (event: SyntheticEvent<HTMLAudioElement>) => {
      if (event.currentTarget !== getAudio()) return;
      const audio = event.currentTarget;
      const time = audio.currentTime;
      const now = performance.now();
      if (lastListeningWallRef.current !== null) listenedSecondsRef.current = Math.min(43_200, listenedSecondsRef.current + Math.min(2.5, Math.max(0, (now - lastListeningWallRef.current) / 1000)));
      lastListeningWallRef.current = now;
      setProgress(time);
      if (time - lastPositionSaveRef.current >= 15 || time < lastPositionSaveRef.current) { lastPositionSaveRef.current = time; persistPlayback(time); recordListening(false, true); }
      const fade = preferencesRef.current.crossfade;
      const remaining = audio.duration - time;
      if (fade > 0 && preferencesRef.current.repeat !== "one" && !crossfadeRef.current && Number.isFinite(remaining) && remaining <= fade && remaining > 0.08) {
        const nextId = getFollowingId(true);
        if (nextId) beginCrossfade(nextId, Math.max(0.1, remaining));
      }
    },
    onEnded: (event: SyntheticEvent<HTMLAudioElement>) => { if (event.currentTarget === getAudio()) handleEnded(); },
    onError: (event: SyntheticEvent<HTMLAudioElement>) => {
      if (event.currentTarget !== getAudio() || !currentSong.audioUrl) return;
      pendingPlayRef.current = false; setPlaying(false); setBuffering(false); setPlaybackStatus("error"); setMediaError("The audio source is unavailable or unsupported in this browser.");
    },
  };

  const value = useMemo<PlayerContextValue>(() => ({
    currentSong, allSongs, homeSections, catalogLoading, catalogError, refreshCatalog, registerTracks, playTrack, queue, isPlaying, buffering, playbackStatus, mediaError, progress, volume, previousVolume,
    liked, history, playlists, shuffle: preferences.shuffle, repeat: preferences.repeat, expanded, playerPage,
    playerStyle: preferences.playerStyle, coverStyle: preferences.coverStyle, backgroundStyle: preferences.backgroundStyle,
    studioOpen, editorOpen, menuSong: menuSongId ? findSong(menuSongId) : null, toasts, motionEnabled: preferences.motion,
    preferences, updatePreference: updatePreferences,
    backendReady, backendError, playbackRate: preferences.playbackRate, eqEnabled: preferences.eqEnabled,
    eqBands: preferences.eqBands, effects: preferences.effects, crossfade: preferences.crossfade,
    videoQuality: preferences.videoQuality, videoFit: preferences.videoFit, videoBuffering, videoError, currentVideoChoice, selectVideoChoice, setYouTubeMount, videoRef, setVideoRef,
    analyser: getAnalyser,
    playSong, togglePlay, next, previous, seek,
    setVolume: (value) => updatePreferences({ volume: Math.max(0, Math.min(1, value)) }),
    toggleMute: () => {
      if (volume > 0) { setPreviousVolume(volume); updatePreferences({ volume: 0 }); }
      else updatePreferences({ volume: previousVolume || 0.72 });
    },
    toggleLike, toggleShuffle: () => updatePreferences({ shuffle: !preferences.shuffle }),
    cycleRepeat: () => updatePreferences({ repeat: preferences.repeat === "off" ? "all" : preferences.repeat === "all" ? "one" : "off" }),
    openPlayer: () => setExpanded(true),
    closePlayer: () => { setExpanded(false); setPlayerPage("cover"); setStudioOpen(false); setEditorOpen(false); },
    setPlayerPage,
    setPlayerStyle: (style) => { updatePreferences({ playerStyle: style }); setStudioOpen(false); toast(`${style === "bedside-tiles" ? "Bedside Tiles" : style[0].toUpperCase() + style.slice(1)} player selected`); },
    setCoverStyle: (style) => updatePreferences({ coverStyle: style }),
    setBackgroundStyle: (style) => updatePreferences({ backgroundStyle: style }),
    setStudioOpen, setEditorOpen, openSongMenu: setMenuSongId, closeSongMenu: () => setMenuSongId(null),
    playNext: (id) => {
      setQueue((old) => { const without = old.filter((songId) => songId !== id); const index = without.indexOf(currentIdRef.current); without.splice(index + 1, 0, id); return without; });
      toast(`“${findSong(id).title}” will play next`);
    },
    removeFromQueue: (id) => setQueue((old) => old.filter((songId) => songId !== id)),
    toast, setMotionEnabled: (enabled) => updatePreferences({ motion: enabled }),
    setPlaybackRate: (value) => updatePreferences({ playbackRate: value }),
    setEqEnabled: (enabled) => updatePreferences({ eqEnabled: enabled }),
    setEqBands: (bands) => { if (bands.length === 7) updatePreferences({ eqBands: bands.map((value) => Math.max(-12, Math.min(12, value))) }); },
    setEffect: (name, enabled) => updatePreferences({ effects: { ...preferences.effects, [name]: enabled } }),
    setCrossfade: (seconds) => updatePreferences({ crossfade: seconds }),
    setVideoQuality: (quality) => updatePreferences({ videoQuality: quality }),
    setVideoFit: (fit) => updatePreferences({ videoFit: fit }),
    requestPictureInPicture, refreshLibrary, importMedia, removeImportedSong, createPlaylist, updatePlaylist, deletePlaylist,
  }), [allSongs, backendError, backendReady, buffering, catalogError, catalogLoading, createPlaylist, currentSong, currentVideoChoice, deletePlaylist, editorOpen, expanded, findSong, getAnalyser, history, homeSections, importMedia, isPlaying, liked, mediaError, menuSongId, next, playSong, playTrack, playerPage, playlists, playbackStatus, preferences, previous, previousVolume, progress, queue, refreshCatalog, registerTracks, refreshLibrary, removeImportedSong, requestPictureInPicture, seek, selectVideoChoice, setVideoRef, studioOpen, toast, toasts, toggleLike, togglePlay, updatePlaylist, updatePreferences, videoBuffering, videoError, volume]);

  return <PlayerContext.Provider value={value}>
    <MotionConfig reducedMotion={preferences.motion ? "user" : "always"}>
      {children}
      <audio ref={audioRef} data-deck="0" data-active={activeDeck === 0 ? "true" : "false"} preload="metadata" {...audioEventHandlers} />
      <audio ref={secondaryAudioRef} data-deck="1" data-active={activeDeck === 1 ? "true" : "false"} preload="metadata" {...audioEventHandlers} />
      {youtubeActive && /^[A-Za-z0-9_-]{11}$/.test(currentYoutubeId) && <div className="youtube-engine-host">
        <YouTubeEngine key={`${currentYoutubeId}:${youtubeRevision}`} ref={youtubeRef} videoId={currentYoutubeId} title={`${baseSong.artist} — ${baseSong.title}`} mount={youtubeMount}
          onReady={handleYouTubeReady} onTime={handleYouTubeTime} onDuration={setMediaDuration} onPlay={handleYouTubePlaying} onPause={handleYouTubePause}
          onEnded={() => { setVideoBuffering(false); handleEnded(); }} onBuffering={() => { setBuffering(true); setVideoBuffering(true); }}
          onBlocked={() => { youtubePlayingRef.current = false; pendingPlayRef.current = false; setPlaying(false); setPlaybackStatus("paused"); setMediaError("Browser autoplay was blocked. Press Play again."); }}
          onError={handleYouTubeError} />
      </div>}
    </MotionConfig>
  </PlayerContext.Provider>;
}

export function usePlayer() {
  const value = useContext(PlayerContext);
  if (!value) throw new Error("usePlayer must be used inside PlayerProvider");
  return value;
}
