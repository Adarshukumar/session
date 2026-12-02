import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createPlaylist, getPlaylists } from "@/lib/server/database";
import { playlistInputSchema } from "@/lib/contracts";
import { handleApiError, parseJson } from "@/lib/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() { return NextResponse.json({ playlists: getPlaylists() }, { headers: { "Cache-Control": "no-store" } }); }
export async function POST(request: Request) {
  try {
    const body = await parseJson(request, playlistInputSchema);
    return NextResponse.json({ playlists: createPlaylist(randomUUID(), body.name, body.songIds) }, { status: 201 });
  } catch (error) { return handleApiError(error); }
}
