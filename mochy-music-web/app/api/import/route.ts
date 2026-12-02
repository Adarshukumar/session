import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { NextResponse } from "next/server";
import ffprobe from "@ffprobe-installer/ffprobe";
import { getState, insertImportedSong, uploadsDirectory } from "@/lib/server/database";
import { handleApiError, jsonError } from "@/lib/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const execute = promisify(execFile);
const maximumBytes = 200 * 1024 * 1024;

type Probe = {
  streams?: Array<{ codec_type?: string }>;
  format?: { duration?: string; format_name?: string; tags?: Record<string, string> };
};

function cleanText(value: FormDataEntryValue | null, fallback: string, max: number) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : fallback;
}

export async function POST(request: Request) {
  let temporaryPath = "";
  let finalPath = "";
  try {
    if (Number(request.headers.get("content-length") ?? 0) > maximumBytes + 1_000_000) throw new Error("IMPORT_TOO_LARGE");
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return jsonError(400, "Choose a media file to import.", "FILE_REQUIRED");
    if (file.size > maximumBytes) throw new Error("IMPORT_TOO_LARGE");
    const requestedId = cleanText(form.get("id"), "", 80);
    const id = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedId) ? requestedId : randomUUID();
    await mkdir(uploadsDirectory, { recursive: true, mode: 0o700 });
    temporaryPath = path.join(uploadsDirectory, `.${id}.upload`);
    await writeFile(temporaryPath, Buffer.from(await file.arrayBuffer()), { mode: 0o600, flag: "wx" });

    let probe: Probe;
    try {
      const { stdout } = await execute(ffprobe.path, ["-v", "error", "-show_entries", "format=duration,format_name:stream=codec_type:format_tags", "-of", "json", temporaryPath], { timeout: 20_000, maxBuffer: 2 * 1024 * 1024 });
      probe = JSON.parse(stdout) as Probe;
    } catch { throw new Error("INVALID_MEDIA"); }
    const hasAudio = probe.streams?.some((stream) => stream.codec_type === "audio");
    const hasVideo = probe.streams?.some((stream) => stream.codec_type === "video");
    const duration = Number(probe.format?.duration);
    if (!hasAudio || !Number.isFinite(duration) || duration <= 0 || duration > 43_200) throw new Error("INVALID_MEDIA");
    const format = probe.format?.format_name ?? "";
    const extension = format.includes("mp3") || format.includes("mpeg") ? ".mp3" : format.includes("ogg") ? ".ogg" : format.includes("wav") ? ".wav" : format.includes("flac") ? ".flac" : format.includes("webm") || format.includes("matroska") ? ".webm" : hasVideo ? ".mp4" : ".m4a";
    const mediaType = hasVideo ? "video" : "audio";
    const mimeType = extension === ".mp3" ? "audio/mpeg" : extension === ".ogg" ? "audio/ogg" : extension === ".wav" ? "audio/wav" : extension === ".flac" ? "audio/flac" : extension === ".webm" ? (hasVideo ? "video/webm" : "audio/webm") : hasVideo ? "video/mp4" : "audio/mp4";
    const tags = Object.fromEntries(Object.entries(probe.format?.tags ?? {}).map(([key, value]) => [key.toLowerCase(), value]));
    const fallbackTitle = file.name.replace(/\.[^.]+$/, "").replace(/[ _-]+/g, " ").trim() || "Imported track";
    finalPath = path.join(uploadsDirectory, `${id}${extension}`);
    await rename(temporaryPath, finalPath);
    temporaryPath = "";
    insertImportedSong({
      id, title: cleanText(form.get("title"), tags.title || fallbackTitle, 160),
      artist: cleanText(form.get("artist"), tags.artist || "Local import", 160),
      album: cleanText(form.get("album"), tags.album || "Imported media", 160), duration,
      audioPath: path.basename(finalPath), mediaType, mimeType, size: file.size,
    });
    return NextResponse.json(getState(), { status: 201 });
  } catch (error) {
    if (temporaryPath) await unlink(temporaryPath).catch(() => undefined);
    if (finalPath) await unlink(finalPath).catch(() => undefined);
    return handleApiError(error);
  }
}
