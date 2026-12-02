"use client";

import Link from "next/link";
import { ArrowLeft, Check, CircleAlert, ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { NocturneLogo } from "./nocturne-logo";

const groups = [
  { title: "Identity & interface", items: ["Nocturne name and supplied pixel SVG", "Navigation rail and floating transport dock", "Adaptive artwork themes and reduced-motion support", "Desktop and 390px mobile layouts", "Route, tab, dialog, player, and Cover Flow animation"] },
  { title: "Discovery & collections", items: ["Live Home shelves and provider retry", "Full-track/preview source labels", "Grouped Songs/Albums/Artists/Playlists search", "Real Apple album track-list lookup", "Catalog-driven artist pages", "Play, shuffle, save, select, and filter collections"] },
  { title: "Library", items: ["3D Cover Flow with drag and keyboard controls", "Album grid and title/artist/release sorting", "Songs, Liked, History, and Imports shelves", "Real playlist create/play/delete", "IndexedDB full-length audio/video imports"] },
  { title: "Player", items: ["Now Playing, Lyrics, Video, Comments, Queue, Similar tabs", "LRCLib → BetterLyrics → LyricsPlus fallback", "Synchronized active lyric line and click-to-seek", "Optional Google Translate with original preserved", "Synchronized video, fit, fullscreen, and Picture in Picture", "Provider comments plus private on-device listener notes", "Real similar-artist/genre catalog search", "Seek, volume, shuffle, repeat, Media Session, and shortcuts"] },
  { title: "Audio & settings", items: ["Two-deck crossfade and seven-band Web Audio EQ", "Effects, analyser, tempo, and Player Studio", "Functional source/plugin cards", "Validated JSON backup and restore", "No-code appearance pack installation", "Storage measurement and TV keyboard mode"] },
  { title: "Source honesty", items: ["No unrelated audio substituted for requested recordings", "Apple previews never presented as full tracks", "Unavailable video/lyrics/accounts shown explicitly", "No fake comment counts, streaming accounts, or cloud sync", "External provider failures preserve other sources"] },
];
const boundaries = ["YouTube Music or Apple subscription playback", "Spotify/Tidal account imports", "Last.fm/Libre.fm/ListenBrainz scrobbling", "Discord Rich Presence and Shazam recognition", "Dropbox/OneDrive/WebDAV synchronization", "DeepL/Mistral/OpenRouter account calls", "Android source modules, Widevine, Android Auto, and native casting"];

export function FeatureGuide() {
  const router = useRouter();
  const count = groups.reduce((total, group) => total + group.items.length, 0);
  return <main className="noct-page noct-feature-guide"><header><button onClick={() => router.push("/settings")}><ArrowLeft size={18} />Settings</button><NocturneLogo /><span>NOCTURNE BLUEPRINT</span><h1>What works, what doesn’t,<br />in plain sight.</h1><p>{count} product checkpoints across the rebuild. These describe implemented web capabilities; deployment verification is reported separately.</p></header><div className="noct-feature-grid">{groups.map((group, index) => <section key={group.title}><span>0{index + 1}</span><h2>{group.title}</h2>{group.items.map((item) => <p key={item}><Check size={15} />{item}</p>)}</section>)}</div><section className="noct-native-boundaries"><CircleAlert size={24} /><div><span>REQUIRES NATIVE CODE, CREDENTIALS, OR AN ACCOUNT</span><h2>Not simulated as connected</h2><div>{boundaries.map((item) => <p key={item}>{item}</p>)}</div></div></section><footer><a href="https://github.com/Adarshukumar/session/blob/arena/81cf6b82-session/mochy-music-web/docs/FEATURE_BLUEPRINT.md" target="_blank" rel="noreferrer">Read the acceptance blueprint<ExternalLink size={15} /></a><Link href="/settings">Back to plugins</Link></footer></main>;
}
