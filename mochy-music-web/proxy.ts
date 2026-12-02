import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return NextResponse.next();
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  const host = request.headers.get("host");
  if (fetchSite === "cross-site" || (origin && new URL(origin).host !== host)) {
    return NextResponse.json({ error: { code: "CROSS_SITE_REQUEST", message: "Cross-site library changes are not allowed." } }, { status: 403 });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
