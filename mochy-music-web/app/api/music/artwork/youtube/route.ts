export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const raw = requestUrl.searchParams.get("url");
  const probe = requestUrl.searchParams.get("probe") === "1";
  if (!raw) return new Response("Artwork URL required", { status: 400 });
  let source: URL;
  try { source = new URL(raw); } catch { return new Response("Invalid artwork URL", { status: 400 }); }
  if (source.protocol !== "https:" || !["i.ytimg.com", "lh3.googleusercontent.com", "yt3.ggpht.com"].includes(source.hostname) || source.username || source.password) {
    return new Response("Untrusted artwork host", { status: 400 });
  }
  try {
    const upstream = await fetch(source, {
      headers: { Accept: "image/avif,image/webp,image/*", "User-Agent": "Adu/1.0", ...(probe ? { Range: "bytes=0-0" } : {}) },
      signal: AbortSignal.timeout(10_000),
      next: { revalidate: 86_400 },
    });
    const type = upstream.headers.get("content-type") ?? "";
    if (!upstream.ok || !/^image\/(?:jpeg|png|webp|avif)$/.test(type)) {
      await upstream.body?.cancel();
      return new Response("Artwork unavailable", { status: 502 });
    }
    if (probe) {
      const result = { available: true, upstreamStatus: upstream.status, contentType: type, contentRange: upstream.headers.get("content-range"), contentLength: upstream.headers.get("content-length") };
      await upstream.body?.cancel();
      return Response.json(result, { headers: { "Cache-Control": "no-store" } });
    }
    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
      },
    });
  } catch { return new Response("Artwork unavailable", { status: 502 }); }
}
