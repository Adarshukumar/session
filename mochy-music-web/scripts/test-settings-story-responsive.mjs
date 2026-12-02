import { chromium as browserType } from "@playwright/test";
import Chromium from "@sparticuz/chromium";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const browser = await browserType.launch({ executablePath: await Chromium.executablePath(), headless: true, args: [...Chromium.args, "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
const results = [];
async function check(name, operation) {
  try { await operation(); results.push({ name, status: "passed" }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: "failed", error: error instanceof Error ? error.message : String(error) }); console.error(`FAIL ${name}`, error); }
}
async function json(path, options) { const response = await fetch(`${base}${path}`, options); assert(response.ok, `${path}: ${response.status}`); return response.json(); }

await check("storage endpoint measures local media and database bytes", async () => {
  const storage = await json("/api/storage");
  assert(storage.demoMediaBytes > 3_000_000); assert(storage.databaseBytes > 0); assert(storage.demoFileCount >= 12); assert(storage.totalBytes >= storage.demoMediaBytes);
});
await check("collection download is a real ZIP with disclosure manifest", async () => {
  const response = await fetch(`${base}/api/collections/after-hours/download`);
  assert.equal(response.status, 200); assert.equal(response.headers.get("content-type"), "application/zip");
  const bytes = Buffer.from(await response.arrayBuffer()); assert(bytes.length > 100_000); assert.equal(bytes.subarray(0, 2).toString(), "PK"); assert(bytes.includes(Buffer.from("collection.json")));
});
await check("accessibility and playback preferences persist", async () => {
  await page.goto(`${base}/settings/customisation`, { waitUntil: "domcontentloaded" });
  const reduced = page.getByRole("switch", { name: "Interface motion", exact: true }); await reduced.waitFor();
  const original = await reduced.getAttribute("aria-checked");
  await reduced.click(); await page.waitForFunction((previous) => document.querySelector("[role='switch'][aria-label='Interface motion']")?.getAttribute("aria-checked") !== previous, original);
  await page.waitForTimeout(700); const state = await json("/api/state"); assert.notEqual(String(state.preferences.motion), original);
  await page.reload({ waitUntil: "domcontentloaded" }); await page.getByRole("switch", { name: "Interface motion", exact: true }).waitFor();
  await page.waitForFunction((expected) => document.querySelector("[role='switch'][aria-label='Interface motion']")?.getAttribute("aria-checked") === expected, original === "true" ? "false" : "true");
  await page.getByRole("switch", { name: "Interface motion", exact: true }).click(); await page.waitForTimeout(600);
});
await check("profile name and onboarding completion persist", async () => {
  await page.goto(`${base}/onboarding`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Let's get started" }).click();
  await page.getByRole("checkbox", { name: /I understand/ }).check(); await page.getByRole("button", { name: "Continue" }).click();
  const name = page.locator(".profile-setup-step input"); await name.waitFor(); await name.fill("Test Listener");
  await page.getByRole("button", { name: "That's me" }).click();
  await page.locator(".gesture-demo-cover").dispatchEvent("pointerdown"); await page.waitForTimeout(700); await page.locator(".gesture-demo-cover").dispatchEvent("pointerup");
  await page.locator(".gesture-swipe-demo").dispatchEvent("dblclick"); await page.locator(".gesture-lyrics-demo").click();
  await page.getByRole("button", { name: "I've got it" }).click(); await page.getByRole("button", { name: "Take me to the music" }).click();
  await page.waitForURL(`${base}/`); await page.waitForTimeout(700);
  const state = await json("/api/state"); assert.equal(state.preferences.displayName, "Test Listener"); assert.equal(state.preferences.onboarded, true);
  await page.goto(`${base}/profile`, { waitUntil: "domcontentloaded" }); await page.getByRole("heading", { name: "Test Listener", exact: true }).waitFor();
  await json("/api/state", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preferences: { displayName: "Adarsh", onboarded: false } }) });
});
await check("measured history drives Stats and Recap without fabricated totals", async () => {
  const recorded = await json("/api/history", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ songId: "royalty", position: 30, completed: false, listenedSeconds: 7542 }) });
  assert(recorded.id > 0); assert(recorded.history.some((entry) => entry.id === recorded.id && entry.listenedSeconds === 7542));
  await page.goto(`${base}/stats`, { waitUntil: "domcontentloaded" }); await page.getByRole("heading", { name: "Stats", exact: true }).waitFor();
  const expectedSeconds = recorded.history.reduce((sum, entry) => sum + entry.listenedSeconds, 0);
  await page.waitForFunction(({ hours, minutes }) => { const values = [...document.querySelectorAll(".stats-total-card strong")].map((element) => element.textContent); return values[0] === String(hours) && values[1] === String(minutes); }, { hours: Math.floor(expectedSeconds / 3600), minutes: Math.floor(expectedSeconds % 3600 / 60) });
  await page.locator(".stat-detail-card").filter({ hasText: "YOUR GOLDEN HOUR" }).waitFor();
  await page.goto(`${base}/recap`, { waitUntil: "domcontentloaded" }); await page.getByText("LOCAL HISTORY", { exact: false }).first().waitFor();
  await page.getByRole("button", { name: "Begin", exact: true }).click(); await page.getByRole("button", { name: "Next chapter", exact: true }).click(); await page.getByRole("heading", { name: `${Math.floor(expectedSeconds / 3600)}h ${Math.floor(expectedSeconds % 3600 / 60)}m with a soundtrack.` }).waitFor();
  const cleanup = await fetch(`${base}/api/history?id=${recorded.id}`, { method: "DELETE" }); assert(cleanup.ok);
});
await check("mobile routes do not overflow and player controls remain usable", async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["/", "/settings", "/settings/storage", "/stats", "/profile"]) {
    await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded" }); await page.locator(".mini-player").waitFor();
    const size = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: window.innerWidth })); assert(size.scroll <= size.viewport + 2, `${route}: ${JSON.stringify(size)}`);
  }
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" }); await page.getByRole("button", { name: /Open player for/ }).click();
  await page.locator(".full-player").waitFor(); await page.locator(".full-player").getByRole("button", { name: /^(Play|Pause)$/ }).waitFor();
  await page.screenshot({ path: "/tmp/mochy-functional-screens/mobile.png", fullPage: false });
});
await check("TV layout responds to arrow-key focus and Enter playback", async () => {
  await page.setViewportSize({ width: 1280, height: 720 }); await page.goto(`${base}/tv`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Home", exact: true }).focus(); await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.textContent ?? ""); assert(focused.includes("Search"));
  await page.keyboard.press("Enter"); await page.getByRole("button", { name: "Library", exact: true }).focus(); await page.keyboard.press("Enter"); await page.getByRole("heading", { name: "Your library." }).waitFor();
  await page.getByRole("button", { name: /Royalty/ }).first().focus(); await page.keyboard.press("Enter");
  await page.locator(".tv-now-playing").waitFor(); await page.screenshot({ path: "/tmp/mochy-functional-screens/tv.png" });
});
await check("interactive controls have accessible names and modal dialogs are labelled", async () => {
  await page.setViewportSize({ width: 1280, height: 900 }); await page.goto(`${base}/collection/after-hours`, { waitUntil: "domcontentloaded" }); await page.locator(".mini-player").waitFor();
  const unnamed = await page.evaluate(() => [...document.querySelectorAll("button")].filter((button) => {
    const style = getComputedStyle(button); if (style.display === "none" || style.visibility === "hidden" || button.getBoundingClientRect().width === 0) return false;
    return !(button.getAttribute("aria-label") || button.getAttribute("title") || button.textContent?.trim() || button.querySelector("img")?.getAttribute("alt"));
  }).map((button) => button.outerHTML.slice(0, 180)));
  assert.deepEqual(unnamed, []);
  await page.getByRole("button", { name: /options for/i }).first().click(); await page.getByRole("dialog").waitFor();
  assert(await page.getByRole("dialog").getAttribute("aria-labelledby")); await page.keyboard.press("Escape"); await page.getByRole("dialog").waitFor({ state: "detached" });
});
await check("no browser application errors", async () => { assert.deepEqual(errors, []); });

const report = { date: new Date().toISOString(), passed: results.filter((item) => item.status === "passed").length, failed: results.filter((item) => item.status === "failed").length, results, errors };
await writeFile("docs/reports/settings-story-responsive-tests.json", JSON.stringify(report, null, 2));
console.log(`${report.passed} passed; ${report.failed} failed`);
await browser.close(); if (report.failed) process.exitCode = 1;
