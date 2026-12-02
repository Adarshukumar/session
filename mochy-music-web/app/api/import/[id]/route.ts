import { unlink } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { deleteImportedSong, getState, uploadsDirectory } from "@/lib/server/database";
import { handleApiError, jsonError } from "@/lib/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export async function DELETE(_request: Request, context: Context) {
  try {
    const media = deleteImportedSong((await context.params).id);
    if (!media) return jsonError(404, "Imported track not found.", "NOT_FOUND");
    await unlink(path.join(uploadsDirectory, path.basename(media.audio_path))).catch(() => undefined);
    return NextResponse.json(getState());
  } catch (error) { return handleApiError(error); }
}
