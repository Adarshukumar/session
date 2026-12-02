import { NextResponse } from "next/server";
import { z } from "zod";
import { getState, restoreLibrary } from "@/lib/server/database";
import { handleApiError, parseJson } from "@/lib/server/api";
import { preferencesSchema } from "@/lib/contracts";

const backupSchema = z.object({
  version: z.literal(1),
  favorites: z.array(z.string().min(1).max(160)).max(5000),
  history: z.array(z.object({
    id: z.number().int().nonnegative(), songId: z.string().min(1).max(160), playedAt: z.string().max(60),
    position: z.number().min(0).max(43_200), completed: z.boolean(), listenedSeconds: z.number().min(0).max(43_200),
  })).max(1000),
  playlists: z.array(z.object({
    id: z.string().min(1).max(160), name: z.string().trim().min(1).max(80),
    songIds: z.array(z.string().min(1).max(160)).max(500), createdAt: z.string().max(60), updatedAt: z.string().max(60),
  })).max(500),
  preferences: preferencesSchema,
});

export async function GET() {
  const state = getState();
  return NextResponse.json({ version: 1, application: "Nocturne", exportedAt: new Date().toISOString(), favorites: state.favorites, history: state.history, playlists: state.playlists, preferences: state.preferences }, {
    headers: { "Content-Disposition": `attachment; filename="nocturne-backup-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  try {
    const backup = await parseJson(request, backupSchema);
    const state = restoreLibrary(backup);
    return NextResponse.json(state);
  } catch (error) { return handleApiError(error); }
}
