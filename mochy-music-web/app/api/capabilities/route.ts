import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json({
    buildRevision: process.env.MOCHY_BUILD_REVISION || "local",
    local: {
      persistentLibrary: true, imports: true, audioPlayback: true, videoPlayback: true,
      rangeStreaming: true, downloads: true, webAudio: true, mediaSession: true,
    },
    catalog: {
      youtubeMusic: { configured: true, default: false, playback: "Official embedded player, one audio/video clock; opt-in search only; not used on Home; availability varies by upload", source: "YouTube Music / InnerTube catalog and official YouTube IFrame API", video: true, albums: true, accountFeatures: false },
      audius: { configured: true, default: true, playback: "full", source: "Open Audio Protocol tracks marked streamable by Audius" },
      deezer: { configured: true, default: true, playback: "preview", durationSeconds: 30, source: "Deezer public track API previews" },
      apple: { configured: true, default: true, playback: "preview", durationSeconds: 30, source: "Official iTunes Search API previews" },
      commercialSubstitutions: false,
      serverPersistence: "SQLite and imports use the runtime filesystem; Vercel storage is ephemeral, not cloud sync",
    },
    external: {
      youtubeAccount: { configured: false, reason: "Adu does not connect a personal YouTube account, private library, or account-only playback session." },
      spotify: { configured: false, reason: "No Spotify OAuth credentials or playback SDK session is configured." },
      discord: { configured: false, reason: "Discord Rich Presence is a native desktop integration, not browser playback." },
      lastFm: { configured: false, reason: "No Last.fm API key or user session is configured." },
      cloudSync: { configured: false, reason: "State is persisted in this web server's local SQLite database, not a synchronized account." },
    },
    browserDependent: ["pictureInPicture", "fullscreen", "nativeShare", "audioProcessing"],
  }, { headers: { "Cache-Control": "no-store" } });
}
