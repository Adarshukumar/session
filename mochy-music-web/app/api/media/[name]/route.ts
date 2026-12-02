import { stat } from "node:fs/promises";
import path from "node:path";
import { mediaResponse } from "@/lib/server/media-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const allowed = /^(?:ambient-[1-4]\.mp3|visual-[1-4]-(?:360|720)\.webm)$/;
const mime = (name: string) => name.endsWith(".mp3") ? "audio/mpeg" : "video/webm";

async function serve(request: Request, name: string) {
  if (!allowed.test(name)) return new Response("Media not found", { status: 404 });
  try {
    const filePath = path.join(process.cwd(), "public", "media", name);
    const info = await stat(filePath);
    const downloadName = new URL(request.url).searchParams.has("download") ? `Nocturne demo ${name.replace(/\.[^.]+$/, "")}` : undefined;
    return mediaResponse(request, filePath, info, mime(name), { immutable: true, downloadName });
  } catch { return new Response("Media not found", { status: 404 }); }
}

type Context = { params: Promise<{ name: string }> };
export async function GET(request: Request, context: Context) { return serve(request, (await context.params).name); }
export async function HEAD(request: Request, context: Context) { return serve(request, (await context.params).name); }
