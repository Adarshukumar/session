import { NextResponse } from "next/server";
import { getAppleCollection } from "@/lib/server/music";
import { youtubeAlbum } from "@/lib/server/youtube";
import { getDeezerCollection } from "@/lib/server/deezer";
import type { CollectionDetail } from "@/lib/data";

async function youtubeCollection(id: string): Promise<CollectionDetail> {
  const album = await youtubeAlbum(id);
  return {
    id: album.id, title: album.title, artist: album.artist,
    artistId: album.songs[0]?.artistId ?? "youtube-artist-unknown",
    year: /^\d{4}$/.test(album.subtitle.split(" · ")[0]) ? album.subtitle.split(" · ")[0] : "YouTube Music",
    artworkUrl: album.artworkUrl, cover: "static", accent: "#ff655f",
    description: "Album metadata and full-track playback resolved from YouTube Music. Availability is controlled by YouTube for each item.",
    songs: album.songs, sourceLabel: "YouTube Music · Full-track catalog",
  };
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^apple-collection-\d{1,20}$/.test(id) && !/^deezer-collection-\d{1,20}$/.test(id) && !/^youtube-collection-MPR[A-Za-z0-9_-]{5,100}$/.test(id)) {
    return NextResponse.json({ error: { code: "COLLECTION_NOT_FOUND", message: "This provider collection is not available through the web API." } }, { status: 404 });
  }
  try {
    const collection = id.startsWith("deezer-collection-")
      ? await getDeezerCollection(id.slice("deezer-collection-".length))
      : id.startsWith("youtube-collection-")
      ? await youtubeCollection(id.slice("youtube-collection-".length))
      : await getAppleCollection(id.slice("apple-collection-".length));
    return NextResponse.json(collection, { headers: { "Cache-Control": "public, max-age=0, s-maxage=900, stale-while-revalidate=3600" } });
  } catch (error) {
    return NextResponse.json({ error: { code: "COLLECTION_UNAVAILABLE", message: error instanceof Error ? error.message : "The album could not be loaded." } }, { status: 502 });
  }
}
