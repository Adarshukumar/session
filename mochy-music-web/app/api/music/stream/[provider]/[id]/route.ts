import { applePreviewUrl, audiusStreamSources } from "@/lib/server/music";
import { youtubeStream } from "@/lib/server/youtube";
import { deezerPreviewUrl, deezerStreamHeaders } from "@/lib/server/deezer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ provider: string; id: string }> };
const responseHeaders = ["accept-ranges", "content-length", "content-range", "content-type", "etag", "last-modified"];

async function stream(request: Request, provider: string, id: string) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
  let sources: URL[];
  let providerHeaders: Record<string, string> = {};
  try {
    if (provider === "audius") {
      if (!/^[A-Za-z0-9_-]{2,40}$/.test(id)) return new Response("Invalid Audius track ID", { status: 400 });
      sources = await audiusStreamSources(id);
    } else if (provider === "deezer") {
      sources = [await deezerPreviewUrl(id)];
      providerHeaders = deezerStreamHeaders();
    }
    else if (provider === "apple") sources = [await applePreviewUrl(id)];
    else if (provider === "youtube") {
      const kind = new URL(request.url).searchParams.get("kind") === "video" ? "video" : "audio";
      const quality = Number(new URL(request.url).searchParams.get("quality"));
      const resolved = await youtubeStream(id, kind, quality);
      sources = [resolved.url];
      providerHeaders = resolved.headers;
    } else return new Response("Unknown music provider", { status: 404 });
  } catch (error) {
    return new Response(error instanceof Error ? error.message : "Music source unavailable", { status: 503 });
  }

  const probe = new URL(request.url).searchParams.get("probe") === "1";
  const range = probe ? "bytes=0-0" : request.headers.get("range");
  const conditional = request.headers.get("if-none-match");
  let lastStatus = 503;
  for (const source of sources) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const headers = new Headers({ "User-Agent": "Adu/1.0", Accept: "audio/*,video/*,*/*;q=0.8", ...providerHeaders });
      if (range) headers.set("Range", range);
      if (conditional) headers.set("If-None-Match", conditional);
      const upstream = await fetch(source, { headers, redirect: "follow", signal: controller.signal, cache: "no-store", method: probe ? "GET" : request.method });
      const contentType = upstream.headers.get("content-type") ?? "";
      if (!upstream.ok || (!/^(?:audio|video)\//.test(contentType) && !contentType.includes("application/octet-stream"))) {
        lastStatus = upstream.ok ? 502 : upstream.status;
        await upstream.body?.cancel();
        continue;
      }
      if (probe) {
        const result = { provider, available: true, upstreamStatus: upstream.status, contentType, contentRange: upstream.headers.get("content-range"), acceptRanges: upstream.headers.get("accept-ranges"), contentLength: upstream.headers.get("content-length") };
        await upstream.body?.cancel();
        return Response.json(result, { headers: { "Cache-Control": "no-store" } });
      }
      const output = new Headers({ "Cache-Control": "private, max-age=0, must-revalidate", "X-Content-Type-Options": "nosniff", "X-Music-Provider": provider });
      responseHeaders.forEach((name) => { const value = upstream.headers.get(name); if (value) output.set(name, value); });
      if (!output.has("accept-ranges")) output.set("accept-ranges", "bytes");
      return new Response(request.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers: output });
    } catch {
      lastStatus = 502;
    } finally { clearTimeout(timeout); }
  }
  return new Response(`Music source unavailable (${lastStatus})`, { status: lastStatus });
}

export async function GET(request: Request, context: Context) {
  const { provider, id } = await context.params;
  return stream(request, provider, id);
}

export async function HEAD(request: Request, context: Context) {
  const { provider, id } = await context.params;
  return stream(request, provider, id);
}
