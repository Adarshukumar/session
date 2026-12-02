import { chromium as browserType } from "@playwright/test";
import Chromium from "@sparticuz/chromium";
import { readFile, writeFile } from "node:fs/promises";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const browser = await browserType.launch({ executablePath: await Chromium.executablePath(), headless: true, args: [...Chromium.args, "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 1360, height: 1000 }, acceptDownloads: true });
const errors = []; page.on("pageerror", (error) => errors.push(error.message)); page.on("console", (message) => { if (message.type() === "error" && !message.text().includes("404")) errors.push(message.text()); });
const results = [];
async function check(name, operation) { try { await operation(); results.push({ name, status: "passed" }); console.log(`PASS ${name}`); } catch (error) { results.push({ name, status: "failed", error: error instanceof Error ? error.message : String(error) }); console.error(`FAIL ${name}`, error); } }
const title = "Browser verification soundscape";
let uploadedUrl = "";
await page.goto(`${base}/library`, { waitUntil: "domcontentloaded" });
await page.getByRole("button", { name: "Import media", exact: true }).first().waitFor();

await check("browser metadata validation and real MP3 import", async () => {
  await page.getByRole("button", { name: "Import media", exact: true }).first().click();
  const bytes = await readFile("public/media/ambient-2.mp3");
  await page.getByLabel("Choose media file").setInputFiles({ name: `${title}.mp3`, mimeType: "audio/mpeg", buffer: bytes });
  const submit = page.getByRole("button", { name: "Import to this server", exact: true });
  await submit.waitFor(); await page.waitForFunction(() => !(document.querySelector(".import-submit"))?.disabled);
  await submit.click();
  await page.getByRole("dialog", { name: "Import local media" }).waitFor({ state: "hidden", timeout: 20000 });
  await page.getByRole("tab", { name: "Imported", exact: true }).getAttribute("aria-selected");
  await page.getByText(title, { exact: true }).first().waitFor();
});
await check("imported file really streams and advances", async () => {
  await page.getByRole("button", { name: new RegExp(`Play ${title} by`) }).click();
  await page.waitForFunction(() => { const audio = document.querySelector("audio[data-active='true']"); return audio && audio.currentSrc.includes("/api/uploads/") && !audio.paused && audio.currentTime > .3; });
  uploadedUrl = await page.locator("audio[data-active='true']").evaluate((audio) => audio.currentSrc);
});
await check("favorites survive a full reload", async () => {
  await page.getByRole("button", { name: `Like ${title}`, exact: true }).click();
  await page.getByRole("button", { name: `Unlike ${title}`, exact: true }).waitFor();
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("tab", { name: "Imported", exact: true }).click();
  await page.getByRole("button", { name: `Unlike ${title}`, exact: true }).waitFor();
});
await check("add import to a new persistent playlist", async () => {
  await page.getByRole("button", { name: `More options for ${title}`, exact: true }).click();
  await page.getByRole("button", { name: "Add to playlist", exact: true }).click();
  await page.getByRole("textbox", { name: "New playlist name" }).fill("Browser playlist");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await page.getByRole("dialog", { name: new RegExp("Add .* to playlist") }).waitFor({ state: "hidden" });
  await page.getByRole("tab", { name: "Playlists", exact: true }).click();
  const card = page.locator(".playlist-card").filter({ hasText: "Browser playlist" });
  await card.waitFor();
  if (!(await card.textContent())?.includes("1 songs")) throw new Error("Playlist did not retain its track");
});
await check("playlist rename persists after reload", async () => {
  const card = page.locator(".playlist-card").filter({ hasText: "Browser playlist" });
  page.once("dialog", (dialog) => dialog.accept("Renamed browser playlist"));
  await card.getByRole("button", { name: "Rename", exact: true }).click();
  await page.getByText("Renamed browser playlist", { exact: true }).waitFor();
  await page.waitForTimeout(400);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("tab", { name: "Playlists", exact: true }).click();
  await page.getByText("Renamed browser playlist", { exact: true }).waitFor();
});
await check("history contains the imported play", async () => {
  await page.getByRole("tab", { name: "History", exact: true }).click();
  await page.getByText(title, { exact: true }).first().waitFor();
});
await check("playlist deletion persists", async () => {
  await page.getByRole("tab", { name: "Playlists", exact: true }).click();
  const card = page.locator(".playlist-card").filter({ hasText: "Renamed browser playlist" });
  page.once("dialog", (dialog) => dialog.accept());
  await card.getByRole("button", { name: "Delete Renamed browser playlist", exact: true }).click();
  await card.waitFor({ state: "detached" });
});
await check("import removal deletes the uploaded source", async () => {
  await page.getByRole("tab", { name: "Imported", exact: true }).click();
  await page.getByRole("button", { name: `More options for ${title}`, exact: true }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Remove imported file", exact: true }).click();
  await page.getByText(title, { exact: true }).first().waitFor({ state: "detached" });
  const response = await page.request.get(uploadedUrl);
  if (response.status() !== 404) throw new Error(`Uploaded source returned ${response.status()} after deletion`);
});
await check("no library runtime errors", async () => { if (errors.length) throw new Error(errors.join("\n")); });
const report = { date: new Date().toISOString(), passed: results.filter((item) => item.status === "passed").length, failed: results.filter((item) => item.status === "failed").length, results, errors };
await writeFile("docs/reports/browser-library-tests.json", JSON.stringify(report, null, 2));
console.log(`${report.passed} passed; ${report.failed} failed`);
await browser.close();
if (report.failed) process.exitCode = 1;
