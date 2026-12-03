"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

type YouTubePlayer = {
  destroy: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getIframe: () => HTMLIFrameElement;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  pauseVideo: () => void;
  playVideo: () => void;
  setVolume: (volume: number) => void;
  setPlaybackRate: (rate: number) => void;
  unMute: () => void;
  mute: () => void;
};
type PlayerConstructor = new (element: HTMLElement, options: Record<string, unknown>) => YouTubePlayer;
declare global { interface Window { YT?: { Player: PlayerConstructor }; onYouTubeIframeAPIReady?: () => void } }

let apiPromise: Promise<void> | undefined;
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve();
  if (!apiPromise) apiPromise = new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => { apiPromise = undefined; reject(new Error("YouTube is taking too long to respond")); }, 12_000);
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { window.clearTimeout(timeout); previous?.(); resolve(); };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => { window.clearTimeout(timeout); apiPromise = undefined; reject(new Error("YouTube could not be reached")); };
    document.head.appendChild(script);
  });
  return apiPromise;
}

export type YouTubeHandle = {
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  setPlaybackRate: (rate: number) => void;
  currentTime: () => number | null;
};

type Props = {
  videoId: string;
  title: string;
  mount: HTMLElement | null;
  onReady: () => void;
  onTime: (time: number) => void;
  onDuration: (duration: number) => void;
  onPlay: () => void;
  onPause: () => void;
  onEnded: () => void;
  onBuffering: () => void;
  onBlocked: () => void;
  onError: (code: number) => void;
};

/** One official YouTube player owns sound, picture, duration and seeking. */
export const YouTubeEngine = forwardRef<YouTubeHandle, Props>(function YouTubeEngine(props, ref) {
  const homeRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const callbacksRef = useRef(props);
  const [ready, setReady] = useState(false);
  useEffect(() => { callbacksRef.current = props; });

  useImperativeHandle(ref, () => ({
    play: () => playerRef.current?.playVideo(),
    pause: () => playerRef.current?.pauseVideo(),
    seek: (seconds) => playerRef.current?.seekTo(Math.max(0, seconds), true),
    setVolume: (volume) => {
      const player = playerRef.current;
      if (!player) return;
      player.setVolume(Math.max(0, Math.min(100, volume * 100)));
      if (volume <= 0) player.mute(); else player.unMute();
    },
    setPlaybackRate: (rate) => playerRef.current?.setPlaybackRate(rate),
    currentTime: () => { const time = playerRef.current?.getCurrentTime(); return typeof time === "number" && Number.isFinite(time) ? time : null; },
  }), []);

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let startup: ReturnType<typeof setTimeout> | undefined;
    setReady(false);
    const host = homeRef.current;
    const fail = (code: number) => {
      if (disposed) return;
      if (startup) clearTimeout(startup);
      callbacksRef.current.onError(code);
    };
    void loadYouTubeApi().then(() => {
      if (disposed || !host || !window.YT) return;
      const frame = document.createElement("iframe");
      frame.id = `adu-youtube-${props.videoId}`;
      frame.title = callbacksRef.current.title;
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      frame.allowFullscreen = true;
      frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(props.videoId)}?${new URLSearchParams({
        enablejsapi: "1", autoplay: "0", controls: "0", disablekb: "1", fs: "0", playsinline: "1", rel: "0", iv_load_policy: "3",
        origin: window.location.origin, widget_referrer: window.location.href,
      })}`;
      host.replaceChildren(frame);
      playerRef.current = new window.YT.Player(frame, { events: {
        onReady: () => {
          if (disposed) return;
          if (startup) clearTimeout(startup);
          setReady(true);
          callbacksRef.current.onReady();
          timer = setInterval(() => {
            if (disposed || !playerRef.current) return;
            const now = playerRef.current.getCurrentTime();
            const duration = playerRef.current.getDuration();
            if (Number.isFinite(now)) callbacksRef.current.onTime(now);
            if (Number.isFinite(duration) && duration > 0) callbacksRef.current.onDuration(duration);
          }, 200);
        },
        onStateChange: (event: { data: number }) => {
          if (disposed) return;
          if (event.data === 1) callbacksRef.current.onPlay();
          else if (event.data === 2) callbacksRef.current.onPause();
          else if (event.data === 0) callbacksRef.current.onEnded();
          else if (event.data === 3) callbacksRef.current.onBuffering();
        },
        onAutoplayBlocked: () => { if (!disposed) callbacksRef.current.onBlocked(); },
        onError: (event: { data: number }) => fail(event.data),
      } });
      startup = setTimeout(() => fail(-1), 18_000);
    }).catch(() => fail(-2));
    return () => {
      disposed = true;
      if (timer) clearInterval(timer);
      if (startup) clearTimeout(startup);
      try { playerRef.current?.destroy(); } catch { /* The iframe may already be detached. */ }
      playerRef.current = null;
      host?.replaceChildren();
    };
  }, [props.videoId]);

  useEffect(() => {
    const player = playerRef.current;
    const home = homeRef.current;
    if (!ready || !player || !home) return;
    const frame = player.getIframe();
    const destination = props.mount ?? home;
    if (frame.parentElement !== destination) destination.appendChild(frame);
    frame.classList.toggle("youtube-engine-frame--visible", Boolean(props.mount));
  }, [props.mount, ready]);

  return <div ref={homeRef} className="youtube-engine-home" aria-hidden={Boolean(props.mount)} />;
});
