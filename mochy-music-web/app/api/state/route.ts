import { NextResponse } from "next/server";
import { getState, patchState } from "@/lib/server/database";
import { statePatchSchema } from "@/lib/contracts";
import { handleApiError, parseJson } from "@/lib/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try { return NextResponse.json(getState(), { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return handleApiError(error); }
}

export async function PATCH(request: Request) {
  try { return NextResponse.json(patchState(await parseJson(request, statePatchSchema)), { headers: { "Cache-Control": "no-store" } }); }
  catch (error) { return handleApiError(error); }
}
