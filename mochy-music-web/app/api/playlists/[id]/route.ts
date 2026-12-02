import { NextResponse } from "next/server";
import { deletePlaylist, updatePlaylist } from "@/lib/server/database";
import { playlistPatchSchema } from "@/lib/contracts";
import { handleApiError, parseJson } from "@/lib/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const body = await parseJson(request, playlistPatchSchema);
    return NextResponse.json({ playlists: updatePlaylist(id, body) });
  } catch (error) { return handleApiError(error); }
}
export async function DELETE(_request: Request, context: Context) {
  try { return NextResponse.json({ playlists: deletePlaylist((await context.params).id) }); }
  catch (error) { return handleApiError(error); }
}
