import { NextResponse } from "next/server";
import { getHomeCatalog } from "@/lib/server/music";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const catalog = await getHomeCatalog();
    return NextResponse.json(catalog, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" } });
  } catch (error) {
    return NextResponse.json({ sections: [], warnings: [error instanceof Error ? error.message : "Catalog unavailable"], generatedAt: new Date().toISOString() }, { status: 503 });
  }
}
