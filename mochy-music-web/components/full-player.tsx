"use client";

import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, ChevronLeft, Expand, Heart, ListMusic, ListVideo, LoaderCircle, Maximize, MessageCircle, MoreHorizontal, Pause, PictureInPicture2, Play, Repeat, Repeat1, RotateCcw, Settings2, Shuffle, SkipBack, SkipForward, SlidersHorizontal, Sparkles, Video, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Artwork } from "./artwork";
import { MochyLogo } from "./mochy-logo";
import { usePlayer, type PlayerStyle } from "./player-provider";
import { formatTime, getSong } from "@/lib/data";
import { IconButton, PlayingBars, Sheet } from "./ui";
import { LyricsPanel as RealLyricsPanel } from "./lyrics-panel";
import { ListenerComments } from "./listener-comments";
import { SimilarPanel } from "./similar-panel";

function SeekControl({ light = false }: { light?: boolean }) {
  const { currentSong, progress, seek } = usePlayer();
  return <div className={`seek-control ${light ? "seek-control--light" : ""}`}>
    <div className="seek-track-wrap">
      <input aria-label="Song position" type="range" min={0} max={currentSong.duration} step={1} value={progress} onChange={(event) => seek(Number(event.target.value))} style={{ "--seek-progress": `${(progress / currentSong.duration) * 100}%` } as React.CSSProperties} />
    </div>
    <div className="seek-times"><span>{formatTime(progress)}</span><span>−{formatTime(currentSong.duration - progress)}</span></div>
  </div>;
}

function Transport({ compact = false }: { compact?: boolean }) {
  const { isPlaying, togglePlay, previous, next, shuffle, repeat, toggleShuffle, cycleRepeat } = usePlayer();
  return <div className={`transport ${compact ? "transport--compact" : ""}`}>
    <IconButton label={shuffle ? "Disable shuffle" : "Enable shuffle"} className={`transport-secondary ${shuffle ? "is-active" : ""}`} onClick={toggleShuffle}><Shuffle size={19} /></IconButton>
    <IconButton label="Previous song" className="transport-skip" onClick={previous}><SkipBack size={compact ? 25 : 34} fill="currentColor" /></IconButton>
    <IconButton label={isPlaying ? "Pause" : "Play"} className="transport-play" onClick={togglePlay}>{isPlaying ? <Pause size={compact ? 25 : 32} fill="currentColor" /> : <Play size={compact ? 25 : 32} fill="currentColor" />}</IconButton>
    <IconButton label="Next song" className="transport-skip" onClick={next}><SkipForward size={compact ? 25 : 34} fill="currentColor" /></IconButton>
    <IconButton label={`Repeat ${repeat}`} className={`transport-secondary ${repeat !== "off" ? "is-active" : ""}`} onClick={cycleRepeat}>{repeat === "one" ? <Repeat1 size={19} /> : <Repeat size={19} />}</IconButton>
  </div>;
}

function SongMeta() {
  const { currentSong, liked, toggleLike, openSongMenu, preferences } = usePlayer();
  return <div className="full-song-meta">
    <div><span className={`source-badge source-badge--${currentSong.playbackType ?? "full"}`}>{currentSong.sourceLabel ?? (currentSong.mediaKind === "local" ? "YOUR LOCAL IMPORT" : "ORIGINAL ADU SOUNDSCAPE")}</span><h2 className={preferences.marquee && currentSong.title.length > 24 ? "is-marquee" : ""}>{currentSong.title}</h2><p>{currentSong.artist}</p></div>
    <div className="full-song-actions"><IconButton label={liked.has(currentSong.id) ? "Unlike song" : "Like song"} className={liked.has(currentSong.id) ? "is-liked" : ""} onClick={() => toggleLike()}><Heart size={22} fill={liked.has(currentSong.id) ? "currentColor" : "none"} /></IconButton><IconButton label="Song options" onClick={() => openSongMenu(currentSong.id)}><MoreHorizontal size={22} /></IconButton></div>
  </div>;
}

function PlayerCover() {
  const { currentSong, coverStyle, next, previous, togglePlay, setStudioOpen, preferences } = usePlayer();
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearHold = () => { if (holdTimer.current) clearTimeout(holdTimer.current); };
  return <motion.div
    className={`full-player-cover cover--${coverStyle}`}
    drag={preferences.swipeArtwork ? "x" : false}
    dragConstraints={{ left: 0, right: 0 }}
    dragElastic={0.32}
    onDragEnd={(_, info) => { if (info.offset.x < -85 || info.velocity.x < -550) next(); else if (info.offset.x > 85 || info.velocity.x > 550) previous(); }}
    onDoubleClick={togglePlay}
    onPointerDown={() => { clearHold(); if (preferences.holdForStyles) holdTimer.current = setTimeout(() => setStudioOpen(true), 550); }}
    onPointerUp={clearHold}
    onPointerCancel={clearHold}
    onPointerLeave={clearHold}
    whileTap={{ scale: 0.975, rotate: 0.5 }}
  >
    <Artwork variant={currentSong.cover} src={currentSong.artworkUrl} title={`${currentSong.album} artwork`} rounded={coverStyle !== "edge"} />
    {coverStyle === "disc" && <span className="disc-hole" />}
    {preferences.holdForStyles && <span className="cover-gesture-hint">Hold to customize</span>}
  </motion.div>;
}

function FlagshipPlayer() {
  const { playerStyle, currentSong, liked, toggleLike, openSongMenu, setPlayerPage, setStudioOpen } = usePlayer();
  if (playerStyle === "turntable") return <div className="flagship-layout is-turntable"><div className="flagship-art-zone"><PlayerCover /><div className="turntable-arm"><span /></div></div><div className="flagship-controls"><SongMeta /><SeekControl /><Transport /><VolumeControl /></div></div>;
  return <div className="noct-now-playing">
    <div className="noct-now-copy">
      <span className="noct-now-from">From {currentSong.album}</span>
      <span className={`source-badge source-badge--${currentSong.playbackType ?? "full"}`}>{currentSong.sourceLabel ?? "Your music"}</span>
      <h1>{currentSong.title}</h1><p className="noct-now-artist">{currentSong.artist}</p>
      <div className="noct-now-rule" />
      <div className="noct-now-actions"><IconButton label={liked.has(currentSong.id) ? "Unlike song" : "Like song"} className={liked.has(currentSong.id) ? "is-liked" : ""} onClick={() => toggleLike()}><Heart size={20} fill={liked.has(currentSong.id) ? "currentColor" : "none"} /></IconButton><IconButton label="Song options" onClick={() => openSongMenu(currentSong.id)}><MoreHorizontal size={20} /></IconButton><button onClick={() => setStudioOpen(true)}><SlidersHorizontal size={17} />Player style</button></div>
      <SeekControl /><Transport /><VolumeControl />
      <div className="noct-now-shortcuts"><button onClick={() => setPlayerPage("lyrics")}><ListMusic size={17} />Lyrics</button><button onClick={() => setPlayerPage("video")}><Video size={17} />Video</button><button onClick={() => setPlayerPage("comments")}><MessageCircle size={17} />Comments</button></div>
    </div>
    <div className="noct-now-art"><div className="noct-now-art-glow" /><PlayerCover /><div className="noct-art-reflection"><Artwork variant={currentSong.cover} src={currentSong.artworkUrl} title="" /></div></div>
  </div>;
}

function VolumeControl() {
  const { volume, setVolume, toggleMute } = usePlayer();
  return <div className="volume-control"><IconButton label={volume ? "Mute" : "Unmute"} onClick={toggleMute}>{volume ? <Volume2 size={17} /> : <VolumeX size={17} />}</IconButton><input aria-label="Volume" type="range" min={0} max={1} step={0.01} value={volume} onChange={(event) => setVolume(Number(event.target.value))} style={{ "--seek-progress": `${volume * 100}%` } as React.CSSProperties} /></div>;
}

function QueuePanel() {
  const { queue, currentSong, setPlayerPage } = usePlayer();
  const currentIndex = queue.indexOf(currentSong.id);
  const ordered = [...queue.slice(currentIndex), ...queue.slice(0, currentIndex)];
  return <motion.div className="player-page queue-page" initial={{ opacity: 0, x: 35 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }}>
    <div className="player-page-header"><div><span className="eyebrow">Playing from</span><h2>Your queue</h2></div><IconButton label="Close queue" onClick={() => setPlayerPage("cover")}><X size={21} /></IconButton></div>
    <div className="queue-label"><span>Now playing</span><PlayingBars /></div>
    <QueueRow id={ordered[0]} current />
    <div className="queue-label"><span>Up next</span><small>{ordered.length - 1} songs</small></div>
    <div className="queue-list">{ordered.slice(1).map((id, index) => <QueueRow key={id} id={id} index={index + 1} />)}</div>
  </motion.div>;
}

function QueueRow({ id, current = false, index }: { id: string; current?: boolean; index?: number }) {
  const { playSong, queue, isPlaying, allSongs, removeFromQueue } = usePlayer();
  const song = allSongs.find((item) => item.id === id) ?? getSong(id);
  return <div className={`queue-row ${current ? "is-current" : ""}`}>
    <button className="queue-row-play" onClick={() => playSong(id, queue)} aria-label={`Play ${song.title} from queue`}><span className="queue-index">{current ? <PlayingBars active={isPlaying} /> : index}</span><Artwork variant={song.cover} src={song.artworkUrl} title="" rounded /><span><strong>{song.title}</strong><small>{song.artist}</small></span><Play size={17} /></button>
    {!current && <IconButton label={`Remove ${song.title} from queue`} onClick={() => removeFromQueue(id)}><X size={16} /></IconButton>}
  </div>;
}

const playerStyles: { id: PlayerStyle; name: string; detail: string }[] = [
  { id: "flagship", name: "Flagship", detail: "The Adu flagship layout" },
  { id: "turntable", name: "Turntable", detail: "Analog soul, digital control" },
  { id: "poster", name: "Poster", detail: "Big art and bigger words" },
  { id: "timeline", name: "Timeline", detail: "Time becomes the interface" },
  { id: "lyrics", name: "Type Stage", detail: "Your track, writ large" },
  { id: "ipod", name: "iPod", detail: "A little pocket nostalgia" },
  { id: "bedside", name: "Bedside", detail: "Your nightstand companion" },
  { id: "bedside-tiles", name: "Bedside Tiles", detail: "Music and ambient information" },
  { id: "video", name: "Full Video", detail: "An immersive landscape canvas" },
];

function StyleStudio() {
  const { studioOpen, setStudioOpen, playerStyle, setPlayerStyle, setEditorOpen, currentSong } = usePlayer();
  return <AnimatePresence>{studioOpen && <motion.div className="style-studio" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    <header><IconButton label="Close styles" onClick={() => setStudioOpen(false)}><ChevronLeft size={22} /></IconButton><div><h2>Styles</h2><p>Make the player yours</p></div><MochyLogo /></header>
    <div className="style-cards">{playerStyles.map((style, index) => <motion.button key={style.id} className={`style-card style-card--${style.id} ${playerStyle === style.id ? "is-selected" : ""}`} onClick={() => setPlayerStyle(style.id)} initial={{ opacity: 0, y: 45 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.035 }}>
      <div className="style-preview"><Artwork variant={currentSong.cover} src={currentSong.artworkUrl} title="" rounded /><div className="style-preview-copy"><span>{currentSong.title}</span><i /><i /></div>{style.id === "ipod" && <div className="mini-click-wheel" />}{style.id === "bedside" && <strong className="preview-clock">10:24</strong>}{style.id === "timeline" && <strong className="preview-time">01:24</strong>}</div>
      <div className="style-card-label"><span><strong>{style.name}</strong><small>{style.detail}</small></span>{playerStyle === style.id && <span className="selected-dot" />}</div>
    </motion.button>)}</div>
    <div className="studio-actions"><button onClick={() => { setStudioOpen(false); setEditorOpen(true); }}><SlidersHorizontal size={18} />Edit current style</button><button className="primary-button" onClick={() => setStudioOpen(false)}>Done</button></div>
  </motion.div>}</AnimatePresence>;
}

function PlayerEditor() {
  const { editorOpen, setEditorOpen, coverStyle, setCoverStyle, backgroundStyle, setBackgroundStyle, playerStyle, toast } = usePlayer();
  return <Sheet open={editorOpen} onClose={() => setEditorOpen(false)} title="Edit player" className="player-editor-sheet">
    <div className="editor-current"><Sparkles size={20} /><div><strong>{playerStyles.find((style) => style.id === playerStyle)?.name}</strong><span>Changes apply instantly</span></div></div>
    <fieldset className="editor-group"><legend>Cover style</legend><div className="segmented-control">{(["square", "disc", "edge"] as const).map((style) => <button key={style} className={coverStyle === style ? "is-active" : ""} onClick={() => setCoverStyle(style)}>{style === "edge" ? "Edge to edge" : style[0].toUpperCase() + style.slice(1)}</button>)}</div></fieldset>
    <fieldset className="editor-group"><legend>Background</legend><div className="background-options">{(["gradient", "blur", "plain"] as const).map((style) => <button key={style} className={`${backgroundStyle === style ? "is-active" : ""} bg-option--${style}`} onClick={() => setBackgroundStyle(style)}><span />{style[0].toUpperCase() + style.slice(1)}</button>)}</div></fieldset>
    <fieldset className="editor-group"><legend>Player gestures</legend><div className="editor-info"><Expand size={18} /><span>Swipe artwork to change songs. Double-tap to play or pause. Hold to open Styles.</span></div></fieldset>
    <button className="editor-reset" onClick={() => { setCoverStyle("square"); setBackgroundStyle("gradient"); toast("Player appearance reset"); }}><RotateCcw size={17} />Reset appearance</button>
  </Sheet>;
}

function PosterPlayer({ lyricsStage = false }: { lyricsStage?: boolean }) {
  const { currentSong } = usePlayer();
  return <div className={`poster-player ${lyricsStage ? "lyrics-stage" : ""}`}>
    <div className="poster-art"><PlayerCover /></div>
    <div className="poster-words"><span>NOW PLAYING</span><AnimatePresence mode="wait"><motion.h2 key={currentSong.id} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>{lyricsStage ? currentSong.title : currentSong.artist}</motion.h2></AnimatePresence></div>
    <div className="poster-bottom"><SongMeta /><SeekControl /><Transport compact /></div>
  </div>;
}

function TimelinePlayer() {
  const { currentSong, progress } = usePlayer();
  return <div className="timeline-player" style={{ "--played": `${(progress / currentSong.duration) * 100}%` } as React.CSSProperties}>
    <div className="timeline-ruler"><span>NOW</span><i /><span>{formatTime(currentSong.duration)}</span></div>
    <div className="timeline-times"><motion.strong key={Math.floor(progress)}>{formatTime(progress)}</motion.strong><span>of</span><strong>{formatTime(currentSong.duration)}</strong></div>
    <div className="timeline-track"><i /><span style={{ left: `${(progress / currentSong.duration) * 100}%` }} /></div>
    <div className="timeline-info"><SongMeta /><SeekControl /><Transport /></div>
  </div>;
}

function IpodPlayer() {
  const { currentSong, isPlaying, togglePlay, previous, next, setStudioOpen } = usePlayer();
  return <div className="ipod-stage"><div className="ipod-device">
    <div className="ipod-screen"><div className="ipod-status"><span>iPod</span><span>{isPlaying ? "▶" : "Ⅱ"} ▰</span></div><div className="ipod-screen-body"><Artwork variant={currentSong.cover} title="" /><div><small>Now Playing</small><h2>{currentSong.title}</h2><p>{currentSong.artist}</p><SeekControl /></div></div></div>
    <div className="click-wheel"><button className="wheel-menu" onClick={() => setStudioOpen(true)}>MENU</button><button className="wheel-prev" aria-label="Previous" onClick={previous}><SkipBack size={20} fill="currentColor" /></button><button className="wheel-next" aria-label="Next" onClick={next}><SkipForward size={20} fill="currentColor" /></button><button className="wheel-play" aria-label="Play or pause" onClick={togglePlay}>{isPlaying ? <Pause size={20} /> : <Play size={20} />}</button><button className="wheel-center" aria-label="Play or pause" onClick={togglePlay} /></div>
  </div><p className="ipod-caption">Click the wheel. Feel the nostalgia.</p></div>;
}

function BedsidePlayer({ tiles = false }: { tiles?: boolean }) {
  const { currentSong } = usePlayer();
  const [time, setTime] = useState("--:--");
  const [date, setDate] = useState("");
  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTime(new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit", hour12: false }).format(now));
      setDate(new Intl.DateTimeFormat("en", { weekday: "long", month: "long", day: "numeric" }).format(now));
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <div className={`bedside-player ${tiles ? "bedside-player--tiles" : ""}`}>
    <div className="bedside-clock"><span>ADU · NIGHT MODE</span><strong>{time}</strong><p>{date}</p></div>
    {tiles && <div className="bedside-info-tile"><span>LOCAL AMBIENCE</span><strong>{currentSong.mediaKind === "local" ? "MY MEDIA" : "OFFLINE"}</strong><p>Clock and playback · no weather service connected</p></div>}
    <div className="bedside-music"><Artwork variant={currentSong.cover} title="" rounded /><SongMeta /><Transport compact /><SeekControl /></div>
  </div>;
}

function NativeVideoPlayer() {
  const { currentSong, isPlaying, togglePlay, videoRef, setVideoRef, videoQuality, setVideoQuality, videoFit, setVideoFit,
    videoBuffering, videoError, requestPictureInPicture, seek, progress, setPlayerPage, playerPage, toast } = usePlayer();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => { if (isPlaying) setControlsVisible(false); }, 3500);
  }, [isPlaying]);
  useEffect(() => {
    const start = setTimeout(revealControls, 0);
    return () => { clearTimeout(start); if (hideTimer.current) clearTimeout(hideTimer.current); };
  }, [revealControls]);
  useEffect(() => {
    let frame = 0;
    let previous = 0;
    const draw = (time: number) => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState >= 2 && time - previous > 120) {
        const context = canvas.getContext("2d");
        if (context) {
          if (canvas.width !== 160 || canvas.height !== 90) { canvas.width = 160; canvas.height = 90; }
          try { context.drawImage(video, 0, 0, canvas.width, canvas.height); } catch { /* The frame is not ready. */ }
        }
        previous = time;
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [videoRef]);
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (containerRef.current?.requestFullscreen) await containerRef.current.requestFullscreen();
      else toast("Fullscreen is not available in this browser");
    } catch { toast("The browser declined the fullscreen request"); }
  };
  if (!currentSong.videoUrl) return <div className="noct-player-empty noct-video-empty"><Video size={40} /><h3>No video was supplied for this source</h3><p>{currentSong.sourceLabel ?? "This catalog"} provides audio only in Adu. Import a video from Library, or choose an original Adu visual—never an unrelated clip.</p>{currentSong.externalUrl && <a className="noct-button" href={currentSong.externalUrl} target="_blank" rel="noreferrer">Open the official source</a>}</div>;
  return <div className={`video-player ${controlsVisible ? "controls-visible" : "controls-hidden"}`} ref={containerRef} onPointerMove={revealControls} onPointerDown={revealControls} onFocusCapture={revealControls}>
    <div className="video-canvas" onDoubleClick={(event) => {
      const bounds = event.currentTarget.getBoundingClientRect();
      seek(progress + (event.clientX - bounds.left < bounds.width / 2 ? -10 : 10));
    }}>
      <canvas ref={canvasRef} className="video-ambient" aria-hidden="true" />
      <video ref={setVideoRef} className={`video-surface video-fit--${videoFit}`} muted playsInline preload="auto" aria-label={`${currentSong.title} synchronized visual`} onClick={togglePlay} />
      {!isPlaying && <button className="video-center-play" onClick={togglePlay} aria-label="Play video"><Play size={38} fill="currentColor" /></button>}
      {videoBuffering && <span className="video-buffering"><LoaderCircle size={20} className="spin" /> Buffering visual</span>}
      <span className="video-demo-label">{currentSong.mediaKind === "demo" ? "ORIGINAL LOCAL VISUAL · AUDIO SYNC" : currentSong.mediaKind === "youtube" ? currentSong.sourceLabel?.includes("official video") ? "YOUTUBE MUSIC · OFFICIAL VIDEO" : "YOUTUBE MUSIC · VIDEO" : "IMPORTED VIDEO · AUDIO SYNC"}</span>
      {videoError && <span className="video-error" role="alert">{videoError}</span>}
      <div className="video-utility-controls">
        <select aria-label="Video quality" value={videoQuality} onChange={(event) => setVideoQuality(event.target.value as typeof videoQuality)}><option value="auto">Auto · {typeof window !== "undefined" && window.innerWidth < 700 ? "360p" : "720p"}</option><option value="360">360p</option><option value="720">720p</option></select>
        <button onClick={() => setVideoFit(videoFit === "contain" ? "cover" : "contain")} aria-label={`Video fit ${videoFit}`}>{videoFit === "contain" ? "Fit" : "Fill"}</button>
        <IconButton label="Picture in Picture" onClick={() => void requestPictureInPicture()}><PictureInPicture2 size={19} /></IconButton>
        <IconButton label="Toggle fullscreen" onClick={() => void fullscreen()}><Maximize size={19} /></IconButton>
      </div>
    </div>
    <div className="video-controls"><SongMeta /><SeekControl light /><Transport compact /><div className="video-pane-controls"><button onClick={() => setPlayerPage(playerPage === "lyrics" ? "cover" : "lyrics")}><ListMusic size={17} />Lyrics</button><button onClick={() => setPlayerPage(playerPage === "queue" ? "cover" : "queue")}><ListVideo size={17} />Queue</button><span>Double-click either side to seek ±10s</span></div></div>
  </div>;
}

function YouTubeVideoPlayer() {
  const { currentSong, currentVideoChoice, selectVideoChoice, isPlaying, togglePlay, videoBuffering, videoError,
    youtubeEngine, seek, progress, setPlayerPage, playerPage, toast } = usePlayer();
  const containerRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const clickTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const choices = useMemo(() => {
    const all = currentSong.videoChoices ?? [];
    return currentVideoChoice && !all.some((choice) => choice.id === currentVideoChoice.id) ? [currentVideoChoice, ...all] : all;
  }, [currentSong.videoChoices, currentVideoChoice]);
  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => { if (isPlaying) setControlsVisible(false); }, 3500);
  }, [isPlaying]);
  useEffect(() => {
    const start = setTimeout(revealControls, 0);
    return () => { clearTimeout(start); if (hideTimer.current) clearTimeout(hideTimer.current); if (clickTimer.current) clearTimeout(clickTimer.current); };
  }, [revealControls]);
  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (containerRef.current?.requestFullscreen) await containerRef.current.requestFullscreen();
      else toast("Fullscreen is not available in this browser");
    } catch { toast("The browser declined the fullscreen request"); }
  };
  const seekSide = (clientX: number) => {
    const bounds = surfaceRef.current?.getBoundingClientRect();
    if (!bounds) return;
    seek(progress + (clientX - bounds.left < bounds.width / 2 ? -10 : 10));
  };
  return <div className={`video-player youtube-video-player ${controlsVisible ? "controls-visible" : "controls-hidden"}`} ref={containerRef} onPointerMove={revealControls} onFocusCapture={revealControls}>
    <div className="video-canvas youtube-video-canvas">
      <div ref={surfaceRef} className="youtube-video-mount" aria-label={`${currentSong.title} audio and video player`}>{youtubeEngine}</div>
      <div className="youtube-video-gesture-layer" onClick={() => {
        if (clickTimer.current) clearTimeout(clickTimer.current);
        clickTimer.current = setTimeout(() => { clickTimer.current = null; togglePlay(); }, 220);
      }} onDoubleClick={(event) => {
        if (clickTimer.current) { clearTimeout(clickTimer.current); clickTimer.current = null; }
        seekSide(event.clientX);
      }} aria-hidden="true" />
      {!isPlaying && <button className="video-center-play" onClick={togglePlay} aria-label="Play video"><Play size={38} fill="currentColor" /></button>}
      {videoBuffering && <span className="video-buffering"><LoaderCircle size={20} className="spin" /> Buffering audio + video</span>}
      <span className="video-demo-label">{currentVideoChoice?.official ? "YOUTUBE · OFFICIAL VIDEO" : "YOUTUBE · MATCHED RECORDING"} · ONE PLAYER / ONE CLOCK</span>
      {videoError && <span className="video-error" role="alert">{videoError}</span>}
      <div className="video-utility-controls youtube-video-utilities">
        <label className="video-version-select"><span>Version</span><select aria-label="Video version" value={currentVideoChoice?.id ?? ""} onChange={(event) => {
          const choice = choices.find((item) => item.id === event.target.value);
          if (choice) selectVideoChoice(choice);
        }}>{choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.official ? "Official" : "Matched"} · {choice.title.slice(0, 58)}</option>)}</select></label>
        <IconButton label="Toggle fullscreen" onClick={() => void fullscreen()}><Maximize size={19} /></IconButton>
      </div>
    </div>
    <div className="youtube-version-detail">
      <span><strong>{currentVideoChoice?.title ?? currentSong.title}</strong><small>{currentVideoChoice?.artist ?? currentSong.artist} · {formatTime(currentVideoChoice?.duration ?? currentSong.duration)}</small></span>
      {currentVideoChoice && <a href={currentVideoChoice.externalUrl} target="_blank" rel="noreferrer">Open this release ↗</a>}
    </div>
    <div className="video-controls"><SongMeta /><SeekControl light /><Transport compact /><div className="video-pane-controls"><button onClick={() => setPlayerPage(playerPage === "lyrics" ? "cover" : "lyrics")}><ListMusic size={17} />Lyrics</button><button onClick={() => setPlayerPage(playerPage === "queue" ? "cover" : "queue")}><ListVideo size={17} />Queue</button><span>Click to play/pause · double-click either side to seek ±10s</span></div></div>
  </div>;
}

function VideoPlayer() {
  const { currentSong } = usePlayer();
  return currentSong.mediaKind === "youtube" ? <YouTubeVideoPlayer /> : <NativeVideoPlayer />;
}

function ActivePlayerStyle() {
  const { playerStyle } = usePlayer();
  if (playerStyle === "poster") return <PosterPlayer />;
  if (playerStyle === "lyrics") return <PosterPlayer lyricsStage />;
  if (playerStyle === "timeline") return <TimelinePlayer />;
  if (playerStyle === "ipod") return <IpodPlayer />;
  if (playerStyle === "bedside") return <BedsidePlayer />;
  if (playerStyle === "bedside-tiles") return <BedsidePlayer tiles />;
  if (playerStyle === "video") return <VideoPlayer />;
  return <FlagshipPlayer />;
}

const playerPages = [
  { id: "cover", label: "Now Playing", icon: Play },
  { id: "lyrics", label: "Lyrics", icon: ListMusic },
  { id: "video", label: "Video", icon: Video },
  { id: "comments", label: "Comments", icon: MessageCircle },
  { id: "queue", label: "Queue", icon: ListVideo },
  { id: "similar", label: "Similar", icon: Sparkles },
] as const;

export function FullPlayer() {
  const { expanded, closePlayer, currentSong, playerPage, setPlayerPage, backgroundStyle, setStudioOpen, playerStyle, progress, mediaError } = usePlayer();
  const youtubeVideoVisible = currentSong.mediaKind === "youtube" && (playerPage === "video" || (playerPage === "cover" && playerStyle === "video"));
  // Keep the shell and YouTube view alive off-screen. Unmounting or reparenting
  // an official iframe reloads its browsing context and resets real playback.
  return <motion.div
    className={`full-player noct-full-player player-style--${playerStyle} bg--${backgroundStyle}`}
    style={{ "--player-accent": currentSong.accent, pointerEvents: expanded ? "auto" : "none" } as React.CSSProperties}
    initial={{ y: "100%", borderRadius: 28 }} animate={{ y: expanded ? 0 : "100%", borderRadius: expanded ? 0 : 28 }}
    transition={{ type: "spring", damping: 30, stiffness: 260 }}
    aria-hidden={!expanded} inert={!expanded} data-expanded={expanded ? "true" : "false"}
  >
    <div className="full-player-background" aria-hidden="true"><Artwork variant={currentSong.cover} src={currentSong.artworkUrl} title="" /><div /></div>
    <header className="noct-player-header"><div className="noct-player-header-leading"><IconButton label="Close player" onClick={closePlayer}><ChevronDown size={24} /></IconButton><div><span>FROM YOUR LIBRARY</span><strong>{currentSong.album}</strong></div></div>
      <nav className="noct-player-tabs" aria-label="Player views">{playerPages.map(({ id, label, icon: Icon }) => <button key={id} aria-label={label} className={playerPage === id ? "is-active" : ""} aria-current={playerPage === id ? "page" : undefined} onClick={() => setPlayerPage(id)}><Icon size={15} /><span>{label}</span></button>)}</nav>
      <IconButton label="Open player styles" onClick={() => setStudioOpen(true)}><Settings2 size={20} /></IconButton>
    </header>
    {mediaError && <div className="full-player-media-error" role="alert">{mediaError} Choose another track or retry.</div>}
    <div className="noct-player-stage">
      <div className="noct-player-page youtube-persistent-page" hidden={!youtubeVideoVisible}>{currentSong.mediaKind === "youtube" && <YouTubeVideoPlayer />}</div>
      <AnimatePresence mode="wait">{!youtubeVideoVisible && <motion.div className="noct-player-page" key={`${playerPage}-${playerStyle}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: .22 }}>
        {playerPage === "cover" && <ActivePlayerStyle />}{playerPage === "lyrics" && <RealLyricsPanel />}{playerPage === "video" && currentSong.mediaKind !== "youtube" && <VideoPlayer />}{playerPage === "comments" && <ListenerComments />}{playerPage === "queue" && <QueuePanel />}{playerPage === "similar" && <SimilarPanel />}
      </motion.div>}</AnimatePresence>
    </div>
    <div className="player-global-progress" style={{ transform: `scaleX(${progress / Math.max(1, currentSong.duration)})` }} />
    <StyleStudio /><PlayerEditor />
  </motion.div>;
}
