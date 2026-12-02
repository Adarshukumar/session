import { chromium as browserType } from "@playwright/test";
import Chromium from "@sparticuz/chromium";
import { mkdir, writeFile } from "node:fs/promises";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const executablePath = await Chromium.executablePath();
const browser = await browserType.launch({ executablePath, headless: true, args: [...Chromium.args, "--autoplay-policy=no-user-gesture-required"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(`page: ${error.message}`));
page.on("console", (message) => { if (message.type() === "error") errors.push(`console: ${message.text()}`); });
const results = [];
async function check(name, operation) {
  try { await operation(); results.push({ name, status: "passed" }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: "failed", error: error instanceof Error ? error.message : String(error) }); console.error(`FAIL ${name}`, error); }
}
async function audioState() { return page.locator("audio[data-active='true']").evaluate((audio) => ({ src: audio.currentSrc, paused: audio.paused, time: audio.currentTime, duration: audio.duration, ready: audio.readyState, rate: audio.playbackRate })); }
async function videoState() { return page.locator("video").evaluate((video) => ({ src: video.currentSrc, paused: video.paused, time: video.currentTime, duration: video.duration, ready: video.readyState, muted: video.muted, fit: video.className })); }
async function synchronizedState() { return page.evaluate(() => {
  const audio = document.querySelector("audio[data-active='true']"); const video = document.querySelector("video");
  if (!audio || !video) throw new Error("Media elements are not mounted");
  return { audioTime: audio.currentTime, audioPaused: audio.paused, videoTime: video.currentTime, videoPaused: video.paused,
    videoDuration: video.duration, videoReady: video.readyState, videoMuted: video.muted, videoSource: video.currentSrc };
}); }
async function setRange(locator, value) {
  await locator.evaluate((input, next) => { const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; setter.call(input, String(next)); input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); }, value);
}

await check("startup and local backend", async () => {
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.locator("audio[data-active='true']").waitFor({ state: "attached" });
  await page.getByText("Saved locally", { exact: true }).waitFor({ state: "visible", timeout: 5000 }).catch(() => undefined);
  if (await page.locator("audio").count() !== 2 || await page.locator("audio[data-active='true']").count() !== 1) throw new Error("Expected two real audio decks with one active");
  if ((await audioState()).duration !== 0 && !Number.isFinite((await audioState()).duration)) throw new Error("Invalid initial media");
});
await check("real MP3 playback advances media clock", async () => {
  await page.locator(".mini-player").getByRole("button", { name: "Play", exact: true }).click();
  await page.waitForFunction(() => { const audio = document.querySelector("audio[data-active='true']"); return audio && !audio.paused && audio.currentTime > .35 && audio.readyState >= 3; });
  const first = await audioState();
  await page.waitForTimeout(900);
  const second = await audioState();
  if (!first.src.includes("/api/media/") || second.time <= first.time || Math.abs(second.duration - 48) > .2) throw new Error(JSON.stringify({ first, second }));
});
await check("pause halts the media element", async () => {
  await page.locator(".mini-player").getByRole("button", { name: "Pause", exact: true }).click();
  await page.waitForFunction(() => document.querySelector("audio[data-active='true']")?.paused);
  const before = (await audioState()).time;
  await page.waitForTimeout(500);
  if (Math.abs((await audioState()).time - before) > .08) throw new Error("Clock advanced after pause");
});
await check("full-player seeking updates the real source", async () => {
  await page.getByRole("button", { name: /Open player for/ }).click();
  await page.getByRole("slider", { name: "Song position" }).waitFor();
  await setRange(page.getByRole("slider", { name: "Song position" }), 20);
  await page.waitForFunction(() => Math.abs((document.querySelector("audio[data-active='true']")?.currentTime ?? 0) - 20) < .5);
});
await check("next track changes and plays a real source", async () => {
  const previous = (await audioState()).src;
  await page.locator(".full-player").getByRole("button", { name: "Play", exact: true }).click();
  await page.locator(".full-player").getByRole("button", { name: "Next song", exact: true }).click();
  await page.waitForFunction((old) => { const audio = document.querySelector("audio[data-active='true']"); return audio && audio.currentSrc !== old && !audio.paused; }, previous);
});
await check("tempo controls actual playbackRate", async () => {
  await page.goto(`${base}/settings/audio-lab`, { waitUntil: "domcontentloaded" });
  await page.getByRole("slider", { name: "Playback speed" }).waitFor();
  await setRange(page.getByRole("slider", { name: "Playback speed" }), 1.5);
  await page.waitForFunction(() => document.querySelector("audio[data-active='true']")?.playbackRate === 1.5);
  await setRange(page.getByRole("slider", { name: "Playback speed" }), 1);
});
await check("seven-band EQ and effects update without errors", async () => {
  await page.getByRole("tab", { name: "Bands", exact: true }).click();
  await setRange(page.getByRole("slider", { name: "60 hertz" }), 5);
  await page.getByRole("switch", { name: "Enable Reverb" }).click();
  await page.getByRole("switch", { name: "Enable Spatial" }).click();
  await page.getByRole("switch", { name: "Enable Stage" }).click();
  await page.waitForTimeout(500);
});
await check("video decodes and stays synchronized to audio", async () => {
  await page.getByRole("button", { name: /Open player for/ }).click();
  await page.getByRole("button", { name: "Open player styles" }).click();
  await page.getByRole("button", { name: /Full Video/ }).click();
  await page.locator("video").waitFor();
  if (await page.locator("audio[data-active='true']").evaluate((audio) => audio.paused)) await page.getByRole("button", { name: "Play video", exact: true }).click();
  await page.waitForFunction(() => { const video = document.querySelector("video"); const audio = document.querySelector("audio[data-active='true']"); return video && audio && video.readyState >= 2 && !audio.paused && !video.paused; }, { timeout: 15000 });
  await page.waitForTimeout(700);
  const state = await synchronizedState();
  const drift = Math.abs(state.videoTime - state.audioTime % state.videoDuration);
  if (drift > .5 || !state.videoMuted || Math.abs(state.videoDuration - 12) > .1) throw new Error(JSON.stringify({ ...state, drift }));
});
await check("video quality switch preserves synchronized offset", async () => {
  await page.getByRole("combobox", { name: "Video quality" }).selectOption("360");
  await page.waitForFunction(() => document.querySelector("video")?.currentSrc.includes("-360.webm"));
  await page.waitForFunction(() => document.querySelector("video")?.readyState >= 2);
  const state = await synchronizedState();
  if (Math.abs(state.videoTime - state.audioTime % state.videoDuration) > .6) throw new Error(`Quality switch lost audio offset: ${JSON.stringify(state)}`);
  if (!(await page.locator("audio[data-active='true']").evaluate((audio) => audio.paused))) await page.locator("video").click();
  const fitButton = page.locator(".video-utility-controls > button").first();
  const fitBefore = await fitButton.getAttribute("aria-label");
  await fitButton.click();
  const fitAfter = await fitButton.getAttribute("aria-label");
  if (fitBefore === fitAfter || !(await videoState()).fit.includes(fitAfter?.endsWith("cover") ? "cover" : "contain")) throw new Error("Fit mode did not change");
});
await check("real source download", async () => {
  if (!(await page.locator("audio[data-active='true']").evaluate((audio) => audio.paused))) await page.locator("video").click();
  await page.locator(".video-player.controls-visible").waitFor();
  await page.getByRole("button", { name: "Song options" }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: /Download/ }).click();
  const download = await downloadPromise;
  if (!download.suggestedFilename().endsWith(".mp3")) throw new Error(download.suggestedFilename());
});
await mkdir("/tmp/mochy-functional-screens", { recursive: true });
await page.screenshot({ path: "/tmp/mochy-functional-screens/core.png" });
await check("no browser application errors", async () => { if (errors.length) throw new Error(errors.join("\n")); });
const report = { date: new Date().toISOString(), passed: results.filter((item) => item.status === "passed").length, failed: results.filter((item) => item.status === "failed").length, results, errors };
await writeFile("docs/reports/browser-core-tests.json", JSON.stringify(report, null, 2));
console.log(`${report.passed} passed; ${report.failed} failed`);
await browser.close();
if (report.failed) process.exitCode = 1;
