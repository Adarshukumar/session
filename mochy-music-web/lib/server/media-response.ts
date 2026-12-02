import { createReadStream, type Stats } from "node:fs";
import { Readable } from "node:stream";
import { basename } from "node:path";

function contentDisposition(title: string, extension: string) {
  const fallback = basename(title).replace(/[^a-zA-Z0-9 _.-]/g, "_").slice(0, 90) || "nocturne-media";
  return `attachment; filename="${fallback}${extension}"; filename*=UTF-8''${encodeURIComponent(`${title}${extension}`)}`;
}

export function mediaResponse(request: Request, filePath: string, stat: Stats, mimeType: string, options?: { downloadName?: string; immutable?: boolean }) {
  const range = request.headers.get("range");
  let start = 0;
  let end = stat.size - 1;
  let status = 200;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!match || (!match[1] && !match[2]) || stat.size === 0) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
    }
    if (match[1]) {
      start = Number(match[1]);
      end = match[2] ? Math.min(Number(match[2]), end) : end;
    } else {
      const suffix = Number(match[2]);
      if (suffix <= 0) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
      start = Math.max(0, stat.size - suffix);
    }
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= stat.size) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${stat.size}` } });
    }
    status = 206;
  }
  const headers = new Headers({
    "Content-Type": mimeType,
    "Accept-Ranges": "bytes",
    "Content-Length": String(end - start + 1),
    "Cache-Control": options?.immutable ? "public, max-age=31536000, immutable" : "private, max-age=0, must-revalidate",
    "X-Content-Type-Options": "nosniff",
  });
  if (status === 206) headers.set("Content-Range", `bytes ${start}-${end}/${stat.size}`);
  if (options?.downloadName) headers.set("Content-Disposition", contentDisposition(options.downloadName, extensionForMime(mimeType)));
  if (request.method === "HEAD") return new Response(null, { status, headers });
  const nodeStream = createReadStream(filePath, { start, end });
  return new Response(Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>, { status, headers });
}

function extensionForMime(mime: string) {
  return ({ "audio/mpeg": ".mp3", "audio/mp4": ".m4a", "audio/ogg": ".ogg", "audio/wav": ".wav", "video/webm": ".webm", "video/mp4": ".mp4" } as Record<string, string>)[mime] ?? "";
}
