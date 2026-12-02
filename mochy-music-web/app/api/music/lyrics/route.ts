import { NextResponse } from "next/server";
import { findLyrics } from "@/lib/server/lyrics";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const title = (url.searchParams.get("title") ?? "").trim().slice(0, 180);
  const artist = (url.searchParams.get("artist") ?? "").trim().slice(0, 180);
  const album = (url.searchParams.get("album") ?? "").trim().slice(0, 180) || undefined;
  const rawDuration = Number(url.searchParams.get("duration") ?? 0);
  const duration = Number.isFinite(rawDuration) && rawDuration > 0 && rawDuration <= 43_200 ? rawDuration : undefined;
  if (!title || !artist) return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Song title and artist are required." } }, { status: 400 });
  try {
    const { result, errors } = await findLyrics({ title, artist, album, duration });
    if (!result) return NextResponse.json({ error: { code: "LYRICS_NOT_FOUND", message: "No lyrics provider has a confident match for this track.", providers: errors } }, { status: 404, headers: { "Cache-Control": "no-store" } });
    return NextResponse.json({ ...result, providerErrors: errors }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch (error) {
    return NextResponse.json({ error: { code: "LYRICS_UNAVAILABLE", message: error instanceof Error ? error.message : "Lyrics are temporarily unavailable." } }, { status: 502 });
  }
}
