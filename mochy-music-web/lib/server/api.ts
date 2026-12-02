import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";

export function jsonError(status: number, message: string, code = "REQUEST_FAILED") {
  return NextResponse.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function parseJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 1_000_000) throw new Error("PAYLOAD_TOO_LARGE");
  let body: unknown;
  try {
    if (!request.body) throw new Error("INVALID_JSON");
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > 1_000_000) { await reader.cancel(); throw new Error("PAYLOAD_TOO_LARGE"); }
      chunks.push(value);
    }
    const merged = new Uint8Array(received);
    let offset = 0;
    chunks.forEach((chunk) => { merged.set(chunk, offset); offset += chunk.byteLength; });
    body = JSON.parse(new TextDecoder().decode(merged));
  } catch (error) { if (error instanceof Error && ["INVALID_JSON", "PAYLOAD_TOO_LARGE"].includes(error.message)) throw error; throw new Error("INVALID_JSON"); }
  return schema.parse(body);
}

export function handleApiError(error: unknown) {
  if (error instanceof ZodError) return jsonError(400, "The request contains invalid or out-of-range fields.", "VALIDATION_ERROR");
  if (error instanceof Error) {
    if (error.message === "INVALID_JSON") return jsonError(400, "Send a valid JSON request body.", error.message);
    if (error.message === "PAYLOAD_TOO_LARGE") return jsonError(413, "The request body is too large.", error.message);
    if (error.message === "PLAYLIST_NOT_FOUND") return jsonError(404, "Playlist not found.", error.message);
    if (error.message === "IMPORT_TOO_LARGE") return jsonError(413, "Media imports are limited to 200 MB.", error.message);
    if (error.message === "UNSUPPORTED_MEDIA") return jsonError(415, "Choose a supported audio or video file.", error.message);
    if (error.message === "INVALID_MEDIA") return jsonError(422, "The media could not be probed or has no playable audio stream.", error.message);
  }
  console.error("API request failed", error instanceof Error ? error.message : "Unknown error");
  return jsonError(500, "The operation could not be completed. Try again.", "INTERNAL_ERROR");
}
