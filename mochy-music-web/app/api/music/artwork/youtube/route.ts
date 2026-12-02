export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("url");
  if (!raw) return new Response("Artwork URL required", { status: 400 });
  let source: URL;
  try { source = new URL(raw); } catch { return new Response("Invalid artwork URL", { status: 400 }); }
  if (source.protocol !== "https:" || !["i.ytimg.com", "lh3.googleusercontent.com"].includes(source.hostname) || source.username || source.password) {
    return new Response("Untrusted artwork host", { status: 400 });
  }
  try {
    const upstream = await fetch(source, {
      headers: { Accept: "image/avif,image/webp,image/*", "User-Agent": "Adu/1.0" },
      signal: AbortSignal.timeout(10_000),
      next: { revalidate: 86_400 },
    });
    const type = upstream.headers.get("content-type") ?? "";
    if (!upstream.ok || !/^image\/(?:jpeg|png|webp|avif)$/.test(type)) {
      await upstream.body?.cancel();
      return new Response("Artwork unavailable", { status: 502 });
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
