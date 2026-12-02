import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export async function GET() {
  return NextResponse.json({
    local: {
      persistentLibrary: true, imports: true, audioPlayback: true, videoPlayback: true,
      rangeStreaming: true, downloads: true, webAudio: true, mediaSession: true,
    },
    external: {
      youtube: { configured: false, reason: "No YouTube provider, API credentials, or licensed stream relay is configured." },
      spotify: { configured: false, reason: "No Spotify OAuth credentials or playback SDK session is configured." },
      discord: { configured: false, reason: "Discord Rich Presence is a native desktop integration, not browser playback." },
      lastFm: { configured: false, reason: "No Last.fm API key or user session is configured." },
      cloudSync: { configured: false, reason: "State is persisted in this web server's local SQLite database, not a synchronized account." },
    },
    browserDependent: ["pictureInPicture", "fullscreen", "nativeShare", "audioProcessing"],
  }, { headers: { "Cache-Control": "no-store" } });
}
