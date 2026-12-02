import { NextResponse } from "next/server";

const languages = new Set(["en", "hi", "es", "fr", "de", "it", "pt", "ja", "ko", "zh-CN", "ar", "bn", "pa", "ta", "te", "ur", "id", "ru"]);

async function translate(text: string, target: string) {
  if (!text.trim()) return text;
  const parameters = new URLSearchParams({ client: "gtx", sl: "auto", tl: target, dt: "t", q: text });
  const response = await fetch(`https://translate.googleapis.com/translate_a/single?${parameters}`, {
    headers: { Accept: "application/json", "User-Agent": "NocturneMusic/1.0" }, signal: AbortSignal.timeout(12_000), cache: "no-store",
  });
  if (!response.ok) throw new Error(`Google Translate returned ${response.status}`);
  const payload = await response.json() as unknown;
  if (!Array.isArray(payload) || !Array.isArray(payload[0])) throw new Error("Unexpected translation response");
  return (payload[0] as unknown[]).map((segment) => Array.isArray(segment) && typeof segment[0] === "string" ? segment[0] : "").join("");
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as { lines?: unknown; target?: unknown };
    if (!Array.isArray(body.lines) || body.lines.length > 160 || body.lines.some((line) => typeof line !== "string" || line.length > 2000)) {
      return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Send up to 160 valid lyric lines." } }, { status: 400 });
    }
    const lines = body.lines as string[];
    if (lines.join("\n").length > 24_000) return NextResponse.json({ error: { code: "PAYLOAD_TOO_LARGE", message: "The translation request is too large." } }, { status: 413 });
    const target = typeof body.target === "string" ? body.target : "";
    if (!languages.has(target)) return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Choose a supported target language." } }, { status: 400 });
    let translated = (await translate(lines.join("\n"), target)).split("\n");
    if (translated.length !== lines.length) {
      translated = new Array(lines.length).fill("");
      let cursor = 0;
      const workers = Array.from({ length: Math.min(5, lines.length) }, async () => {
        while (cursor < lines.length) {
          const index = cursor++;
          translated[index] = await translate(lines[index], target);
        }
      });
      await Promise.all(workers);
    }
    return NextResponse.json({ provider: "Google Translate", target, lines: translated }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: { code: "TRANSLATION_UNAVAILABLE", message: error instanceof Error ? error.message : "Translation is temporarily unavailable." } }, { status: 502 });
  }
}
