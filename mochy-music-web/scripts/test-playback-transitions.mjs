import { chromium as browserType } from "@playwright/test";
import Chromium from "@sparticuz/chromium";
import { writeFile } from "node:fs/promises";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const browser = await browserType.launch({ executablePath: await Chromium.executablePath(), headless: true, args: [...Chromium.args, "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = []; page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
const results = [];
async function check(name, operation) { try { await operation(); results.push({ name, status: "passed" }); console.log(`PASS ${name}`); } catch (error) { results.push({ name, status: "failed", error: error instanceof Error ? error.message : String(error) }); console.error(`FAIL ${name}`, error); } }
async function setRange(locator, value) { await locator.evaluate((input, next) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, String(next)); input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); }, value); }
const active = "audio[data-active='true']";
const initial = await fetch(`${base}/api/state`).then((response) => response.json());
await fetch(`${base}/api/state`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preferences: { ...initial.preferences, repeat: "off", crossfade: 0 }, playback: { queue: ["mochy-ambient-1", "mochy-ambient-2", "mochy-ambient-3", "mochy-ambient-4"], currentSongId: "mochy-ambient-1", currentTime: 0 } }) });
await page.goto(`${base}/settings/audio-lab`, { waitUntil: "domcontentloaded" });
await page.getByRole("slider", { name: "Crossfade seconds" }).waitFor();
await page.waitForFunction(() => {
  const slider = document.querySelector("input[aria-label='Crossfade seconds']");
  return slider && Object.keys(slider).some((key) => key.startsWith("__reactProps$") || key.startsWith("__reactFiber$"));
});

await check("two-deck crossfade overlaps and transfers active source", async () => {
  await setRange(page.getByRole("slider", { name: "Crossfade seconds" }), 3);
  if (await page.locator(active).evaluate((audio) => audio.paused)) await page.locator(".noct-player-dock").getByRole("button", { name: "Play", exact: true }).click();
  await page.waitForFunction(() => { const audio = document.querySelector("audio[data-active='true']"); return audio && !audio.paused && audio.readyState >= 3; });
  const before = await page.locator(active).evaluate((audio) => ({ source: audio.currentSrc, deck: audio.getAttribute("data-deck") }));
  await page.locator(active).evaluate((audio) => { audio.currentTime = audio.duration - 3.15; });
  await page.waitForFunction(() => { const decks = [...document.querySelectorAll("audio")]; return decks.length === 2 && decks.every((audio) => !audio.paused) && decks[0].currentSrc !== decks[1].currentSrc; }, { timeout: 12000 });
  const overlap = await page.evaluate(() => [...document.querySelectorAll("audio")].map((audio) => ({ deck: audio.getAttribute("data-deck"), active: audio.getAttribute("data-active"), source: audio.currentSrc, time: audio.currentTime, paused: audio.paused })));
  if (!overlap.some((deck) => deck.active === "true" && deck.deck !== before.deck && deck.source !== before.source)) throw new Error(JSON.stringify(overlap));
  await page.waitForTimeout(3400);
  const after = await page.evaluate(() => [...document.querySelectorAll("audio")].map((audio) => ({ deck: audio.getAttribute("data-deck"), active: audio.getAttribute("data-active"), paused: audio.paused, time: audio.currentTime })));
  const outgoing = after.find((deck) => deck.deck === before.deck); const incoming = after.find((deck) => deck.active === "true");
  if (!outgoing?.paused || !incoming || incoming.paused || incoming.time <= 0) throw new Error(JSON.stringify({ before, overlap, after }));
});
await check("repeat-one restarts the same real source after ended", async () => {
  await setRange(page.getByRole("slider", { name: "Crossfade seconds" }), 0);
  if (!await page.locator(active).evaluate((audio) => audio.paused)) await page.locator(".noct-player-dock").getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: /Open player for/ }).click();
  for (let index = 0; index < 3; index += 1) {
    if (await page.getByRole("button", { name: "Repeat one", exact: true }).count()) break;
    const button = page.locator(".full-player").getByRole("button", { name: /Repeat (off|all)/ }).first();
    await button.click();
  }
  await page.locator(".full-player").getByRole("button", { name: "Repeat one", exact: true }).waitFor();
  await page.locator(".full-player").getByRole("button", { name: "Play", exact: true }).click();
  await page.waitForFunction(() => !document.querySelector("audio[data-active='true']")?.paused);
  const source = await page.locator(active).evaluate((audio) => audio.currentSrc);
  await page.locator(active).evaluate((audio) => { audio.currentTime = audio.duration - .25; });
  await page.waitForFunction((oldSource) => { const audio = document.querySelector("audio[data-active='true']"); return audio && audio.currentSrc === oldSource && audio.currentTime < 2 && !audio.paused; }, source, { timeout: 10000 });
  await page.locator(".full-player").getByRole("button", { name: "Pause", exact: true }).click();
  for (let index = 0; index < 3; index += 1) {
    if (await page.getByRole("button", { name: "Repeat off", exact: true }).count()) break;
    await page.locator(".full-player").getByRole("button", { name: /Repeat (one|all)/ }).first().click();
  }
  await page.locator(".full-player").getByRole("button", { name: "Repeat off", exact: true }).waitFor();
  let persistedRepeat = "";
  for (let attempt = 0; attempt < 30 && persistedRepeat !== "off"; attempt += 1) {
    persistedRepeat = await fetch(`${base}/api/state`, { cache: "no-store" }).then((response) => response.json()).then((state) => state.preferences.repeat);
    if (persistedRepeat !== "off") await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (persistedRepeat !== "off") throw new Error(`Repeat cleanup did not persist: ${persistedRepeat}`);
});
await check("no transition runtime errors", async () => { if (errors.length) throw new Error(errors.join("\n")); });
const report = { date: new Date().toISOString(), passed: results.filter((item) => item.status === "passed").length, failed: results.filter((item) => item.status === "failed").length, results, errors };
await writeFile("docs/reports/playback-transition-tests.json", JSON.stringify(report, null, 2));
console.log(`${report.passed} passed; ${report.failed} failed`);
console.log("Repeat before browser close:", await fetch(`${base}/api/state`, { cache: "no-store" }).then((response) => response.json()).then((state) => state.preferences.repeat));
await browser.close();
console.log("Repeat after browser close:", await fetch(`${base}/api/state`, { cache: "no-store" }).then((response) => response.json()).then((state) => state.preferences.repeat));
if (report.failed) process.exitCode = 1;
