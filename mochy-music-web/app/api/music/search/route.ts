import { NextResponse } from "next/server";
import { searchMusic, type SearchScope } from "@/lib/server/music";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = url.searchParams.get("q")?.trim() ?? "";
  const requestedScope = url.searchParams.get("scope") ?? "all";
  const scopes: SearchScope[] = ["all", "youtube", "videos", "audius", "deezer", "apple"];
  const scope = scopes.includes(requestedScope as SearchScope) ? requestedScope as SearchScope : "all";
  if (!query) return NextResponse.json({ error: { code: "QUERY_REQUIRED", message: "Enter a song or artist to search." } }, { status: 400 });
  if (query.length > 120) return NextResponse.json({ error: { code: "QUERY_TOO_LONG", message: "Keep searches under 120 characters." } }, { status: 400 });
  try {
    const result = await searchMusic(query, scope);
    return NextResponse.json(result, { headers: { "Cache-Control": "private, max-age=0, must-revalidate" } });
  } catch (error) {
    return NextResponse.json({ error: { code: "SEARCH_UNAVAILABLE", message: error instanceof Error ? error.message : "Music search is unavailable." } }, { status: 503 });
  }
}
