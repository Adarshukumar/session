import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getLibraryCounts } from "@/lib/server/database";
import { handleApiError } from "@/lib/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const directory = path.join(process.cwd(), "public", "media");
    const names = (await readdir(directory)).filter((name) => /\.(?:mp3|webm)$/.test(name));
    const sizes = await Promise.all(names.map(async (name) => (await stat(path.join(directory, name))).size));
    const demoMediaBytes = sizes.reduce((total, size) => total + size, 0);
    const counts = getLibraryCounts();
    return NextResponse.json({ ...counts, demoMediaBytes, demoFileCount: names.length, totalBytes: counts.databaseBytes + counts.importedBytes + demoMediaBytes }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return handleApiError(error); }
}
