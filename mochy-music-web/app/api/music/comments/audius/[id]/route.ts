import { NextResponse } from "next/server";

type CommentRecord = {
  id?: string | number; message?: string; body?: string; created_at?: string; createdAt?: string;
  like_count?: number; likes?: number; user?: { id?: string | number; name?: string; handle?: string };
  user_id?: string | number;
};

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid Audius track ID." } }, { status: 400 });
  try {
    const response = await fetch(`https://api.audius.co/v1/tracks/${encodeURIComponent(id)}/comments?app_name=NocturneMusic&limit=50`, { headers: { Accept: "application/json", "User-Agent": "NocturneMusic/1.0" }, signal: AbortSignal.timeout(10_000), next: { revalidate: 60 } });
    if (!response.ok) throw new Error(`Audius comments returned ${response.status}`);
    const payload = await response.json() as { data?: CommentRecord[] };
    const comments = (payload.data ?? []).filter((comment) => (comment.message ?? comment.body)?.trim()).map((comment) => ({
      id: String(comment.id ?? `${comment.user_id ?? "audius"}-${comment.created_at ?? comment.createdAt ?? ""}`),
      body: (comment.message ?? comment.body ?? "").slice(0, 2000),
      author: comment.user?.name ?? comment.user?.handle ?? "Audius listener",
      createdAt: comment.createdAt ?? comment.created_at ?? "",
      likes: Math.max(0, comment.like_count ?? comment.likes ?? 0),
    }));
    return NextResponse.json({ provider: "Audius", comments });
  } catch (error) {
    return NextResponse.json({ provider: "Audius", comments: [], warning: error instanceof Error ? error.message : "Provider comments are unavailable." }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
}
