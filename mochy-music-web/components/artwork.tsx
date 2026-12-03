"use client";

import { useEffect, useId, useState } from "react";
import type { CoverVariant } from "@/lib/data";
import { cleanedArtworkCache, cleanArtworkBars } from "@/lib/client/artwork-cleanup";

type Props = {
  variant: CoverVariant;
  title?: string;
  className?: string;
  rounded?: boolean;
  src?: string;
};

const palettes: Record<CoverVariant, [string, string, string]> = {
  "after-hours": ["#190307", "#a41528", "#f15a56"],
  starboy: ["#070707", "#313131", "#e7d7ad"],
  royalty: ["#080816", "#322968", "#9e8aff"],
  midnight: ["#101635", "#375ea5", "#f09b9c"],
  nightcall: ["#090d1c", "#35283e", "#c0808c"],
  solaris: ["#e7d5b8", "#d47a3c", "#ffe2a0"],
  verdant: ["#15271d", "#52725b", "#b2c28c"],
  velvet: ["#220d18", "#78394f", "#da8a9d"],
  gravity: ["#111214", "#57585b", "#d5d0c9"],
  blue: ["#0b1a32", "#346bb0", "#8fc1e2"],
  soft: ["#624451", "#d19caa", "#f5d8ce"],
  static: ["#060606", "#262626", "#e5e5e5"],
  golden: ["#554115", "#c79732", "#f2d782"],
  echo: ["#0b262c", "#347d82", "#9bd4ce"],
  rick: ["#0b536e", "#258eae", "#d3c4a2"],
  verity: ["#dfe7ec", "#778b98", "#20272c"],
};

export function Artwork({ variant, title = "Album artwork", className = "", rounded = false, src }: Props) {
  const uid = useId().replaceAll(":", "");
  const [dark, mid, light] = palettes[variant];
  const [failedSrc, setFailedSrc] = useState<string>();
  const [cleaned, setCleaned] = useState<{ source: string; result: string } | null>(null);
  useEffect(() => {
    if (!src || cleanedArtworkCache(src)) return;
    let active = true;
    void cleanArtworkBars(src).then((result) => { if (active && result !== src) setCleaned({ source: src, result }); });
    return () => { active = false; };
  }, [src]);

  if (src && failedSrc === src) return <Artwork variant="static" title="Artwork unavailable" className={className} rounded={rounded} />;
  if (src) {
    const displaySrc = cleaned?.source === src ? cleaned.result : cleanedArtworkCache(src) ?? src;
    return <div className={`artwork ${rounded ? "artwork--rounded" : ""} ${className}`}>
      {/* Cleanup only removes verified video bars. Failure always retains this exact recording's original artwork. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={displaySrc} alt={title} loading="lazy" referrerPolicy="no-referrer" draggable={false} onError={() => { if (displaySrc !== src) setCleaned({ source: src, result: src }); else setFailedSrc(src); }} />
    </div>;
  }

  if (variant === "rick" || variant === "verity") {
    return (
      <div className={`artwork ${rounded ? "artwork--rounded" : ""} ${className}`}>
        {/* Local assets copied from the original app's tutorial resources. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={variant === "rick" ? "/images/rick.webp" : "/images/verity.webp"} alt={title} draggable={false} />
      </div>
    );
  }

  return (
    <div className={`artwork ${rounded ? "artwork--rounded" : ""} ${className}`}>
      <svg viewBox="0 0 400 400" role="img" aria-label={title || undefined} aria-hidden={!title} preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={`bg${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor={dark} />
            <stop offset=".56" stopColor={mid} />
            <stop offset="1" stopColor={dark} />
          </linearGradient>
          <radialGradient id={`glow${uid}`}>
            <stop stopColor={light} stopOpacity=".9" />
            <stop offset="1" stopColor={light} stopOpacity="0" />
          </radialGradient>
          <filter id={`blur${uid}`}><feGaussianBlur stdDeviation="22" /></filter>
          <filter id={`soft${uid}`}><feGaussianBlur stdDeviation="7" /></filter>
          <pattern id={`grid${uid}`} width="28" height="28" patternUnits="userSpaceOnUse">
            <path d="M28 0H0V28" fill="none" stroke={light} strokeOpacity=".18" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="400" height="400" fill={`url(#bg${uid})`} />

        {variant === "after-hours" && <>
          <circle cx="200" cy="186" r="170" fill={`url(#glow${uid})`} opacity=".62" />
          <path d="M0 280C105 225 286 354 400 245V400H0Z" fill="#090103" opacity=".82" />
          <circle cx="200" cy="146" r="60" fill="#080102" />
          <path d="M113 400c4-128 25-193 88-193s93 73 93 193" fill="#080102" />
          <text x="28" y="52" fill="#f7c6ba" fontFamily="Inter, sans-serif" fontWeight="700" fontSize="17" letterSpacing="8">THE WEEKND</text>
          <text x="28" y="356" fill="#f6d4c8" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="38" letterSpacing="-2">AFTER HOURS</text>
        </>}

        {variant === "starboy" && <>
          <path d="m200 44 20 113 113-42-91 84 113 42-135-20-20 135-20-135-135 20 113-42-91-84 113 42Z" fill={light} opacity=".9" />
          <circle cx="200" cy="200" r="78" fill="#090909" />
          <text x="200" y="216" textAnchor="middle" fill="#f4ead1" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="49" letterSpacing="-3">STARBOY</text>
          <text x="200" y="245" textAnchor="middle" fill="#f4ead1" fontFamily="Inter, sans-serif" fontSize="12" letterSpacing="7">THE WEEKND</text>
        </>}

        {variant === "royalty" && <>
          <g filter={`url(#blur${uid})`} opacity=".8">
            <circle cx="95" cy="110" r="92" fill="#8e76e5" /><circle cx="308" cy="126" r="104" fill="#493ca3" />
            <circle cx="180" cy="310" r="112" fill="#7161bd" /><circle cx="362" cy="338" r="64" fill="#c2b4ff" />
          </g>
          <g fill="none" stroke="#b9abff" strokeLinecap="round">
            <path d="m87 0 35 83-27 23 54 78-28 34 42 69" strokeWidth="4" />
            <path d="m318 0-38 92 31 27-58 72 31 41-58 96" strokeWidth="3" />
            <path d="m165 0 13 54-24 32 31 35" strokeWidth="2" opacity=".65" />
          </g>
          <rect x="25" y="25" width="350" height="350" rx="4" fill="none" stroke="#d4ccff" strokeOpacity=".22" />
          <text x="200" y="177" textAnchor="middle" fill="#d7d0f4" fontFamily="Inter, sans-serif" fontSize="17" letterSpacing="5">EGZOD &amp; MAESTRO CHIVES</text>
          <text x="200" y="238" textAnchor="middle" fill="#f1edff" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="64" letterSpacing="2">ROYALTY</text>
          <text x="200" y="270" textAnchor="middle" fill="#d7d0f4" fontFamily="Inter, sans-serif" fontSize="14" letterSpacing="6">FEAT. NEONI</text>
        </>}

        {variant === "midnight" && <>
          <circle cx="200" cy="158" r="94" fill="#f4a9a2" opacity=".88" filter={`url(#soft${uid})`} />
          <rect y="228" width="400" height="172" fill="#080e26" />
          <path d="M0 264h47v-61h31v41h44v-98h52v95h36v-48h43v73h42v-121h51v97h54v158H0Z" fill="#111a3c" />
          <g fill="#edbc99" opacity=".75">{Array.from({ length: 16 }, (_, i) => <rect key={i} x={28 + (i % 8) * 47} y={280 + Math.floor(i / 8) * 42} width="8" height="13" />)}</g>
          <text x="26" y="65" fill="#d6ddf8" fontFamily="Inter, sans-serif" fontWeight="700" fontSize="20" letterSpacing="8">M83</text>
          <text x="26" y="365" fill="#f1dfe0" fontFamily="Inter, sans-serif" fontWeight="700" fontSize="35" letterSpacing="-1">MIDNIGHT CITY</text>
        </>}

        {variant === "nightcall" && <>
          <rect width="400" height="400" fill={`url(#grid${uid})`} />
          <circle cx="205" cy="129" r="93" fill={`url(#glow${uid})`} opacity=".45" />
          <path d="M154 400 190 188h20l40 212" fill="#090b14" stroke={light} strokeOpacity=".4" />
          <path d="m201 214-3 45m-3 28-3 47" stroke="#d4a6a9" strokeWidth="4" />
          <text x="200" y="100" textAnchor="middle" fill="#e6c4ca" fontFamily="Inter, sans-serif" fontWeight="300" fontSize="56" letterSpacing="10">NIGHTCALL</text>
          <text x="200" y="134" textAnchor="middle" fill="#e6c4ca" fontFamily="Inter, sans-serif" fontSize="14" letterSpacing="9">KAVINSKY</text>
        </>}

        {variant === "solaris" && <>
          <rect width="400" height="400" fill="#e7d5b8" />
          <circle cx="205" cy="190" r="126" fill="#c96332" />
          <circle cx="205" cy="190" r="92" fill="#f2ac5c" />
          <path d="M0 302c78-44 143-44 214 0s124 39 186 3v95H0Z" fill="#6d713f" />
          <path d="M0 329c88-33 137-25 203 12s127 31 197 1v58H0Z" fill="#343d27" />
          <text x="30" y="58" fill="#493922" fontFamily="Inter, sans-serif" fontSize="16" letterSpacing="8">LUMEN</text>
          <text x="200" y="210" textAnchor="middle" fill="#fff1cf" fontFamily="Inter, sans-serif" fontWeight="700" fontSize="54" letterSpacing="4">SOLARIS</text>
        </>}

        {variant === "verdant" && <>
          <g fill="none" stroke={light} strokeWidth="3" opacity=".8">
            <path d="M200 410c-9-115-2-225 43-343M207 298c-88-48-109-124-99-196 75 22 119 91 99 196ZM221 226c74-37 100-100 98-163-65 12-107 73-98 163Z" />
            <path d="M180 354c-69-25-103-75-110-133 63 2 111 49 110 133Z" />
          </g>
          <circle cx="290" cy="308" r="77" fill={`url(#glow${uid})`} opacity=".28" />
          <text x="28" y="57" fill="#dce2c8" fontFamily="Inter, sans-serif" fontSize="14" letterSpacing="6">ALIA</text>
          <text x="28" y="370" fill="#edf1dd" fontFamily="Inter, sans-serif" fontWeight="600" fontSize="39">SLOW BLOOM</text>
        </>}

        {variant === "velvet" && <>
          <path d="M-40 38C82 119 95 8 210 75s126 35 225-3M-51 183c108-66 169 67 270 9s145-23 218 41M-37 356c127-95 174 35 287-24s139-20 184 13" fill="none" stroke={light} strokeWidth="54" opacity=".42" filter={`url(#soft${uid})`} />
          <path d="M-40 38C82 119 95 8 210 75s126 35 225-3M-51 183c108-66 169 67 270 9s145-23 218 41M-37 356c127-95 174 35 287-24s139-20 184 13" fill="none" stroke="#f0b4c1" strokeWidth="2" opacity=".55" />
          <text x="200" y="195" textAnchor="middle" fill="#ffe3e8" fontFamily="Inter, sans-serif" fontWeight="700" fontSize="51">VELVET</text>
          <text x="200" y="246" textAnchor="middle" fill="#ffe3e8" fontFamily="Inter, sans-serif" fontWeight="300" fontSize="46" letterSpacing="9">STATIC</text>
        </>}

        {variant === "gravity" && <>
          <circle cx="200" cy="190" r="90" fill={`url(#glow${uid})`} opacity=".62" />
          <circle cx="200" cy="190" r="69" fill="#1e1f22" stroke="#d5d0c9" strokeOpacity=".55" />
          <ellipse cx="200" cy="190" rx="165" ry="48" fill="none" stroke="#d5d0c9" strokeWidth="2" transform="rotate(-20 200 190)" />
          <circle cx="349" cy="133" r="10" fill="#d5d0c9" />
          <text x="200" y="337" textAnchor="middle" fill="#dedbd7" fontFamily="Inter, sans-serif" fontWeight="300" fontSize="42" letterSpacing="13">GRAVITY</text>
          <text x="200" y="365" textAnchor="middle" fill="#a7a5a2" fontFamily="Inter, sans-serif" fontSize="11" letterSpacing="7">MONOCLUB</text>
        </>}

        {variant === "blue" && <>
          <g fill={light} opacity=".2" stroke="#b9ddf4" strokeOpacity=".45">
            <rect x="30" y="65" width="148" height="245" rx="26" transform="rotate(-12 30 65)" />
            <rect x="182" y="27" width="156" height="289" rx="26" transform="rotate(14 182 27)" />
            <rect x="97" y="120" width="196" height="223" rx="26" />
          </g>
          <circle cx="206" cy="177" r="80" fill={`url(#glow${uid})`} opacity=".4" />
          <text x="200" y="206" textAnchor="middle" fill="#e2f3ff" fontFamily="Inter, sans-serif" fontWeight="300" fontSize="53">BLUE HOUR</text>
          <text x="200" y="239" textAnchor="middle" fill="#d1e8fa" fontFamily="Inter, sans-serif" fontSize="12" letterSpacing="9">OREN</text>
        </>}

        {variant === "soft" && <>
          <g filter={`url(#blur${uid})`}><circle cx="90" cy="92" r="120" fill="#f4c4c9" /><circle cx="323" cy="147" r="130" fill="#ac7998" /><circle cx="183" cy="344" r="145" fill="#e7b8a5" /></g>
          <text x="200" y="195" textAnchor="middle" fill="#fff5f2" fontFamily="Inter, sans-serif" fontWeight="300" fontSize="52">soft focus</text>
          <text x="200" y="230" textAnchor="middle" fill="#fff5f2" fontFamily="Inter, sans-serif" fontSize="12" letterSpacing="8">SORA</text>
        </>}

        {variant === "static" && <>
          {Array.from({ length: 18 }, (_, i) => <rect key={i} x={i * 24} y={(i * 47) % 280} width={7 + (i % 4) * 3} height={90 + (i % 5) * 25} fill="#eee" opacity={0.08 + (i % 4) * 0.13} />)}
          <text x="24" y="190" fill="#f5f5f5" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="82" letterSpacing="-5">NO</text>
          <text x="24" y="267" fill="#f5f5f5" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="82" letterSpacing="-5">SIGNAL</text>
          <text x="28" y="310" fill="#aaa" fontFamily="Inter, sans-serif" fontSize="12" letterSpacing="8">MONOCLUB</text>
        </>}

        {variant === "golden" && <>
          <rect width="400" height="400" fill={`url(#grid${uid})`} />
          <circle cx="200" cy="200" r="137" fill="#f2d782" opacity=".9" />
          <path d="M200 63v274M63 200h274" stroke="#6a521c" strokeWidth="2" />
          <circle cx="200" cy="200" r="77" fill="#a87c25" />
          <text x="200" y="193" textAnchor="middle" fill="#fff0ba" fontFamily="Inter, sans-serif" fontWeight="700" fontSize="37">GOLDEN</text>
          <text x="200" y="233" textAnchor="middle" fill="#fff0ba" fontFamily="Inter, sans-serif" fontWeight="300" fontSize="37">HOUR</text>
        </>}

        {variant === "echo" && <>
          <g fill="none" stroke="#a7e2dc" strokeOpacity=".6">{Array.from({ length: 9 }, (_, i) => <circle key={i} cx="200" cy="200" r={28 + i * 24} strokeWidth={i % 3 === 0 ? 3 : 1} />)}</g>
          <circle cx="200" cy="200" r="31" fill="#b6e4dd" opacity=".8" />
          <rect x="38" y="167" width="324" height="76" fill="#102f34" opacity=".85" />
          <text x="200" y="215" textAnchor="middle" fill="#d9f4ef" fontFamily="Inter, sans-serif" fontWeight="500" fontSize="38" letterSpacing="5">ECHOES</text>
        </>}
      </svg>
    </div>
  );
}
