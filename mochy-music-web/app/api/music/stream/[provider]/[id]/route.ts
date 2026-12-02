import { applePreviewUrl } from "@/lib/server/music";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ provider: string; id: string }> };
const responseHeaders = ["accept-ranges", "content-length", "content-range", "content-type", "etag", "last-modified"];

async function stream(request: Request, provider: string, id: string) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
  let source: URL;
  if (provider === "audius") {
    if (!/^[A-Za-z0-9_-]{2,40}$/.test(id)) return new Response("Invalid Audius track ID", { status: 400 });
    source = new URL(`https://api.audius.co/v1/tracks/${encodeURIComponent(id)}/stream?app_name=MochyMusic`);
  } else if (provider === "apple") {
    try { source = await applePreviewUrl(id); }
    catch (error) { return new Response(error instanceof Error ? error.message : "Preview unavailable", { status: 404 }); }
  } else return new Response("Unknown music provider", { status: 404 });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  try {
    const headers = new Headers({ "User-Agent": "MochyMusic/2.0", Accept: "audio/*,*/*;q=0.8" });
    const range = request.headers.get("range");
    const conditional = request.headers.get("if-none-match");
    if (range) headers.set("Range", range);
    if (conditional) headers.set("If-None-Match", conditional);
    const upstream = await fetch(source, { headers, redirect: "follow", signal: controller.signal, cache: "no-store" });
    const contentType = upstream.headers.get("content-type") ?? "";
    if (!upstream.ok || (!/^(?:audio|video)\//.test(contentType) && !contentType.includes("application/octet-stream"))) {
      await upstream.body?.cancel();
      return new Response(`Music source unavailable (${upstream.status})`, { status: upstream.ok ? 502 : upstream.status });
    }
    const output = new Headers({ "Cache-Control": "private, max-age=0, must-revalidate", "X-Content-Type-Options": "nosniff", "X-Music-Provider": provider });
    responseHeaders.forEach((name) => { const value = upstream.headers.get(name); if (value) output.set(name, value); });
    if (!output.has("accept-ranges")) output.set("accept-ranges", "bytes");
    return new Response(request.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers: output });
  } catch (error) {
    return new Response(error instanceof Error && error.name === "AbortError" ? "Music provider timed out" : "Music provider connection failed", { status: 502 });
  } finally { clearTimeout(timeout); }
}

export async function GET(request: Request, context: Context) {
  const { provider, id } = await context.params;
  return stream(request, provider, id);
}

export async function HEAD(request: Request, context: Context) {
  const { provider, id } = await context.params;
  return stream(request, provider, id);
}
