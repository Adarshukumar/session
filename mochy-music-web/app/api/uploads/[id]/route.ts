import { stat } from "node:fs/promises";
import path from "node:path";
import { getImportedMedia, uploadsDirectory } from "@/lib/server/database";
import { mediaResponse } from "@/lib/server/media-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
async function serve(request: Request, id: string) {
  const media = getImportedMedia(id);
  if (!media) return new Response("Media not found", { status: 404 });
  try {
    const filePath = path.join(uploadsDirectory, path.basename(media.audio_path));
    const info = await stat(filePath);
    const download = new URL(request.url).searchParams.has("download");
    return mediaResponse(request, filePath, info, media.mime_type, { downloadName: download ? media.title : undefined });
  } catch { return new Response("Media not found", { status: 404 }); }
}
export async function GET(request: Request, context: Context) { return serve(request, (await context.params).id); }
export async function HEAD(request: Request, context: Context) { return serve(request, (await context.params).id); }
