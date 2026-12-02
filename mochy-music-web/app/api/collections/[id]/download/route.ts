import { readFile } from "node:fs/promises";
import path from "node:path";
import { zipSync, strToU8 } from "fflate";
import { collections, songs } from "@/lib/data";
import { jsonError, handleApiError } from "@/lib/server/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
const safeName = (value: string) => value.replace(/[^a-zA-Z0-9 _.-]/g, "_").slice(0, 80);

export async function GET(_request: Request, context: Context) {
  try {
    const id = (await context.params).id;
    const collection = collections.find((item) => item.id === id);
    if (!collection) return jsonError(404, "Collection not found.", "NOT_FOUND");
    const files: Record<string, Uint8Array> = {};
    const used = new Set<string>();
    const tracks = [];
    for (const songId of collection.songIds) {
      const song = songs.find((item) => item.id === songId);
      if (!song) continue;
      const basename = path.basename(song.audioUrl);
      if (!/^ambient-[1-4]\.mp3$/.test(basename)) continue;
      let name = `${safeName(song.title)}.mp3`;
      let suffix = 2;
      while (used.has(name)) { name = `${safeName(song.title)}-${suffix}.mp3`; suffix += 1; }
      used.add(name);
      files[name] = await readFile(path.join(process.cwd(), "public", "media", basename));
      tracks.push({ file: name, title: song.title, catalogArtist: song.artist, notice: "Original synthesized soundscape preview; not a recording by the catalog artist." });
    }
    files["collection.json"] = strToU8(JSON.stringify({ title: collection.title, type: collection.type, generatedAt: new Date().toISOString(), license: "CC0 1.0 for generated demo media", tracks }, null, 2));
    const archive = zipSync(files, { level: 0 });
    return new Response(Buffer.from(archive), { headers: {
      "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${safeName(collection.title)}.zip"`,
      "Content-Length": String(archive.byteLength), "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) { return handleApiError(error); }
}
