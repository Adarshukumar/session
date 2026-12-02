import { NextResponse } from "next/server";
import { deleteHistory, getHistory, recordHistory } from "@/lib/server/database";
import { historySchema } from "@/lib/contracts";
import { handleApiError, parseJson } from "@/lib/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) { const limit = Number(new URL(request.url).searchParams.get("limit") ?? 100); return NextResponse.json({ history: getHistory(Number.isFinite(limit) ? limit : 100) }, { headers: { "Cache-Control": "no-store" } }); }
export async function POST(request: Request) {
  try {
    const body = await parseJson(request, historySchema);
    return NextResponse.json(recordHistory(body), { status: body.id ? 200 : 201 });
  } catch (error) { return handleApiError(error); }
}
export async function DELETE(request: Request) {
  try {
    const value = new URL(request.url).searchParams.get("id");
    const id = value === null ? undefined : Number(value);
    if (id !== undefined && (!Number.isSafeInteger(id) || id < 1)) return NextResponse.json({ error: { code: "INVALID_HISTORY_ID", message: "History id must be a positive integer." } }, { status: 400 });
    return NextResponse.json(deleteHistory(id));
  } catch (error) { return handleApiError(error); }
}
