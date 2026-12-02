import { NextResponse } from "next/server";
import { getAppleCollection } from "@/lib/server/music";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^apple-collection-\d{1,20}$/.test(id)) {
    return NextResponse.json({ error: { code: "COLLECTION_NOT_FOUND", message: "This provider collection is not available through the web API." } }, { status: 404 });
  }
  try {
    const collection = await getAppleCollection(id.slice("apple-collection-".length));
    return NextResponse.json(collection, { headers: { "Cache-Control": "public, max-age=0, s-maxage=900, stale-while-revalidate=3600" } });
  } catch (error) {
    return NextResponse.json({ error: { code: "COLLECTION_UNAVAILABLE", message: error instanceof Error ? error.message : "The album could not be loaded." } }, { status: 502 });
  }
}
