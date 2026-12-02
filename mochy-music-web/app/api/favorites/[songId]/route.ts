import { NextResponse } from "next/server";
import { z } from "zod";
import { setFavorite } from "@/lib/server/database";
import { handleApiError, jsonError, parseJson } from "@/lib/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const input = z.object({ favorite: z.boolean() }).strict();
type Context = { params: Promise<{ songId: string }> };

export async function PUT(request: Request, context: Context) {
  try {
    const songId = (await context.params).songId;
    if (songId.length > 160) return jsonError(400, "Invalid song id.", "VALIDATION_ERROR");
    const body = await parseJson(request, input);
    return NextResponse.json({ favorites: setFavorite(songId, body.favorite) });
  } catch (error) { return handleApiError(error); }
}
