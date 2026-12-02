import { chromium as playwrightChromium } from "@playwright/test";
import Chromium from "@sparticuz/chromium";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const base = (process.env.BASE_URL ?? "https://mochy-music.vercel.app").replace(/\/$/, "");
const reportDirectory = new URL("../docs/reports/", import.meta.url);
const fixture = await readFile(new URL("../public/media/ambient-1.mp3", import.meta.url));
const results = [];
const cleanupErrors = [];
const cleanupWarnings = [];
let snapshot;
let importedId = "";
let browser;

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function api(path, init = {}) {
  const response = await fetch(`${base}${path}`, { cache: "no-store", ...init });
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  if (!response.ok) throw new Error(`${init.method ?? "GET"} ${path}: ${response.status} ${text.slice(0, 500)}`);
  return { response, body };
}

async function check(name, operation) {
  try {
    const detail = await operation();
    results.push({ name, status: "passed", ...(detail === undefined ? {} : { detail }) });
    console.log(`PASS ${name}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    results.push({ name, status: "failed", error: message });
    console.error(`FAIL ${name}: ${message}`);
  }
}

async function restoreState() {
  if (!snapshot) return;
  await api("/api/state", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ preferences: snapshot.preferences, playback: snapshot.playback }),
  });
  const { body } = await api("/api/history?limit=1000");
  const originalIds = new Set(snapshot.history.map((entry) => entry.id));
  for (const entry of body.history) {
    if (!originalIds.has(entry.id)) await api(`/api/history?id=${entry.id}`, { method: "DELETE" });
  }
}

async function removeSmokeImports() {
  for (let round = 0; round < 5; round += 1) {
    const { body } = await api("/api/state");
    const tracks = body.importedSongs.filter((song) => song.title === "Vercel external smoke" && song.artist === "Automated verification");
    if (!tracks.length) {
      if (round >= 2) return;
    } else {
      for (const song of tracks) {
        const response = await fetch(`${base}/api/import/${song.id}`, { method: "DELETE", cache: "no-store" });
        if (response.status === 404) cleanupWarnings.push(`Import ${song.id} was already absent during cleanup (ephemeral serverless storage).`);
        else if (!response.ok) throw new Error(`DELETE smoke import ${song.id}: ${response.status} ${(await response.text()).slice(0, 300)}`);
      }
    }
    await sleep(150);
  }
}

try {
  await check("public production UI", async () => {
    const response = await fetch(`${base}/`, { cache: "no-store" });
    const html = await response.text();
    if (!response.ok || !html.includes("Mochy Music") || !html.includes("Jump back in")) throw new Error(`Unexpected production response: ${response.status}`);
    return { status: response.status };
  });

  await check("state, capabilities, and storage APIs", async () => {
    const state = await api("/api/state");
    snapshot = state.body;
    const capabilities = await api("/api/capabilities");
    const storage = await api("/api/storage");
    if (!capabilities.body.local?.rangeStreaming || !capabilities.body.local?.audioPlayback) throw new Error("Local playback capabilities are unavailable");
    if (storage.body.demoFileCount !== 12 || storage.body.databaseBytes <= 0) throw new Error(JSON.stringify(storage.body));
    return { revision: snapshot.revision, demoFiles: storage.body.demoFileCount, databaseBytes: storage.body.databaseBytes };
  });

  await check("bundled MP3 HEAD and exact byte ranges", async () => {
    const head = await fetch(`${base}/api/media/ambient-1.mp3`, { method: "HEAD", cache: "no-store" });
    if (!head.ok || head.headers.get("accept-ranges") !== "bytes" || !head.headers.get("content-type")?.includes("audio/mpeg")) {
      throw new Error(`HEAD failed: ${head.status}; type=${head.headers.get("content-type")}; ranges=${head.headers.get("accept-ranges")}`);
    }
    const range = await fetch(`${base}/api/media/ambient-1.mp3`, { headers: { Range: "bytes=64-1087" }, cache: "no-store" });
    const bytes = Buffer.from(await range.arrayBuffer());
    const expectedRange = `bytes 64-1087/${fixture.length}`;
    if (range.status !== 206 || range.headers.get("content-range") !== expectedRange || !bytes.equals(fixture.subarray(64, 1088))) {
      throw new Error(`Range failed: ${range.status}; ${range.headers.get("content-range")}; bytes=${bytes.length}`);
    }
    const full = await fetch(`${base}/api/media/ambient-1.mp3`, { cache: "no-store" });
    const fullBytes = Buffer.from(await full.arrayBuffer());
    if (!full.ok || digest(fullBytes) !== digest(fixture)) throw new Error("Full MP3 bytes do not match the source fixture");
    return { bytes: fixture.length, sha256: digest(fixture), rangeStatus: range.status };
  });

  await check("FFprobe import and uploaded-media ranges", async () => {
    const form = new FormData();
    form.set("file", new File([fixture], "vercel-smoke.mp3", { type: "audio/mpeg" }));
    form.set("title", "Vercel external smoke");
    form.set("artist", "Automated verification");
    const { response, body } = await api("/api/import", { method: "POST", body: form });
    const song = body.importedSongs?.find((item) => item.title === "Vercel external smoke");
    if (response.status !== 201 || !song) throw new Error("Import did not return its imported track");
    importedId = song.id;
    if (Math.abs(song.duration - 48) > 0.2 || song.mediaKind !== "local") throw new Error(JSON.stringify(song));
    const uploaded = await fetch(`${base}${song.audioUrl}`, { headers: { Range: "bytes=128-1151" }, cache: "no-store" });
    const bytes = Buffer.from(await uploaded.arrayBuffer());
    if (uploaded.status !== 206 || !bytes.equals(fixture.subarray(128, 1152))) throw new Error(`Uploaded range failed: ${uploaded.status}; bytes=${bytes.length}`);
    return { id: importedId, duration: song.duration, uploadedRangeStatus: uploaded.status };
  });

  const browserErrors = [];
  const mediaResponses = [];
  await check("Chromium audio playback, seeking, video sync, and persistence", async () => {
    const revisionBeforeBrowser = (await api("/api/state")).body.revision;
    const usePlaywrightBrowser = process.env.PLAYWRIGHT_CHROMIUM === "1";
    browser = await playwrightChromium.launch({
      ...(usePlaywrightBrowser ? {} : { executablePath: await Chromium.executablePath() }),
      headless: true,
      args: [...(usePlaywrightBrowser ? [] : Chromium.args), "--autoplay-policy=no-user-gesture-required"],
    });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage();
    page.on("pageerror", (error) => browserErrors.push(`page: ${error.message}`));
    page.on("console", (message) => { if (message.type() === "error") browserErrors.push(`console: ${message.text()}`); });
    page.on("response", (response) => {
      if (response.url().includes("/api/media/")) mediaResponses.push({ status: response.status(), url: response.url() });
    });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.locator("audio[data-active='true']").waitFor({ state: "attached" });
    if (await page.locator("audio").count() !== 2) throw new Error("Expected two real audio decks");
    await page.locator(".mini-player").getByRole("button", { name: "Play", exact: true }).click();
    await page.waitForFunction(() => {
      const audio = document.querySelector("audio[data-active='true']");
      return audio && !audio.paused && audio.currentTime > 0.4 && audio.readyState >= 3;
    }, { timeout: 20000 });
    const first = await page.locator("audio[data-active='true']").evaluate((audio) => ({ src: audio.currentSrc, time: audio.currentTime, duration: audio.duration }));
    await page.waitForTimeout(700);
    const second = await page.locator("audio[data-active='true']").evaluate((audio) => audio.currentTime);
    if (!first.src.includes("/api/media/") || second <= first.time || Math.abs(first.duration - 48) > 0.2) throw new Error(JSON.stringify({ first, second }));

    await page.locator(".mini-player").getByRole("button", { name: "Pause", exact: true }).click();
    await page.waitForFunction(() => document.querySelector("audio[data-active='true']")?.paused);
    await page.getByRole("button", { name: /Open player for/ }).click();
    const position = page.getByRole("slider", { name: "Song position" });
    await position.evaluate((input) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(input, "20");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await page.waitForFunction(() => Math.abs((document.querySelector("audio[data-active='true']")?.currentTime ?? 0) - 20) < 0.5);

    await page.getByRole("button", { name: "Open player styles" }).click();
    await page.getByRole("button", { name: /Full Video/ }).click();
    await page.locator("video").waitFor();
    await page.getByRole("button", { name: "Play video", exact: true }).click();
    await page.waitForFunction(() => {
      const audio = document.querySelector("audio[data-active='true']");
      const video = document.querySelector("video");
      return audio && video && audio.readyState >= 3 && video.readyState >= 2 && !audio.paused && !video.paused;
    }, { timeout: 20000 });
    await page.waitForTimeout(700);
    const sync = await page.evaluate(() => {
      const audio = document.querySelector("audio[data-active='true']");
      const video = document.querySelector("video");
      return { audioTime: audio.currentTime, videoTime: video.currentTime, videoDuration: video.duration, videoMuted: video.muted, videoSource: video.currentSrc };
    });
    const drift = Math.abs(sync.videoTime - sync.audioTime % sync.videoDuration);
    if (drift > 0.6 || !sync.videoMuted || Math.abs(sync.videoDuration - 12) > 0.1) throw new Error(JSON.stringify({ ...sync, drift }));
    await page.locator("video").click();
    await mkdir(reportDirectory, { recursive: true });
    await page.screenshot({ path: new URL("vercel-smoke.png", reportDirectory).pathname });

    let persisted;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const { body } = await api("/api/state");
      if (body.revision > revisionBeforeBrowser && body.playback.currentSongId === snapshot.playback.currentSongId) { persisted = body; break; }
      await sleep(250);
    }
    if (!persisted) throw new Error("Server state revision did not advance after browser playback");
    if (!mediaResponses.some((item) => item.status === 200 || item.status === 206)) throw new Error("No successful media response reached Chromium");
    await context.close();
    await browser.close();
    browser = undefined;
    await sleep(500);
    return { audioDuration: first.duration, videoDuration: sync.videoDuration, syncDriftSeconds: drift, mediaResponses: mediaResponses.length };
  });

  await check("no Chromium application errors", async () => {
    if (browserErrors.length) throw new Error(browserErrors.join("\n"));
  });
} finally {
  if (browser) await browser.close().catch((error) => cleanupErrors.push(`browser: ${error.message}`));
  try { await restoreState(); } catch (error) { cleanupErrors.push(`state/history: ${error.message}`); }
  try { await removeSmokeImports(); } catch (error) { cleanupErrors.push(`imports: ${error.message}`); }
}

await mkdir(reportDirectory, { recursive: true });
const report = {
  date: new Date().toISOString(),
  base,
  passed: results.filter((item) => item.status === "passed").length,
  failed: results.filter((item) => item.status === "failed").length + cleanupErrors.length,
  results,
  cleanupErrors,
  cleanupWarnings: [...new Set(cleanupWarnings)],
};
await writeFile(new URL("vercel-smoke.json", reportDirectory), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (report.failed) process.exitCode = 1;
