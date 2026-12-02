import { chromium as playwrightChromium } from "@playwright/test";
import Chromium from "@sparticuz/chromium";
import { mkdir, readFile, readdir, unlink, writeFile } from "node:fs/promises";

const base = (process.env.BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const online = process.env.MUSIC_TEST_MODE !== "offline";
const fixture = await readFile(new URL("../public/media/ambient-1.mp3", import.meta.url));
const reportDirectory = new URL("../docs/reports/", import.meta.url);
const results = [];
const cleanupErrors = [];
const cleanupWarnings = [];
let snapshot;
let catalog;
let browser;
let page;
const browserErrors = [];
const networkWarnings = [];

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
async function api(path, init = {}) {
  const response = await fetch(`${base}${path}`, { cache: "no-store", ...init });
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  if (!response.ok) throw new Error(`${init.method ?? "GET"} ${path}: ${response.status} ${text.slice(0, 400)}`);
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
async function audioState() {
  return page.locator("audio[data-active='true']").evaluate((audio) => ({ src: audio.currentSrc, paused: audio.paused, time: audio.currentTime, duration: audio.duration, ready: audio.readyState }));
}
async function waitForPlayback(provider) {
  try {
    await page.waitForFunction((expected) => {
      const audio = document.querySelector("audio[data-active='true']");
      return audio && !audio.paused && audio.currentTime > 0.4 && audio.readyState >= 3 && (!expected || audio.currentSrc.includes(expected));
    }, provider, { timeout: 45000 });
  } catch (error) {
    const audio = await audioState();
    const mediaError = await page.locator(".player-bar-error, .full-player-media-error").allTextContents();
    throw new Error(`${error.message}; audio=${JSON.stringify(audio)}; mediaError=${JSON.stringify(mediaError)}`);
  }
}
async function setRange(locator, value) {
  await locator.evaluate((input, next) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, String(next));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
}
async function restoreState() {
  if (!snapshot) return;
  await api("/api/state", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preferences: snapshot.preferences, playback: snapshot.playback }) });
  const current = (await api("/api/state")).body;
  const originalFavorites = new Set(snapshot.favorites);
  for (const id of new Set([...snapshot.favorites, ...current.favorites])) {
    const wanted = originalFavorites.has(id);
    if (current.favorites.includes(id) !== wanted) await api(`/api/favorites/${encodeURIComponent(id)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ favorite: wanted }) });
  }
  const history = (await api("/api/history?limit=1000")).body.history;
  const originalHistory = new Set(snapshot.history.map((entry) => entry.id));
  for (const entry of history) if (!originalHistory.has(entry.id)) await api(`/api/history?id=${entry.id}`, { method: "DELETE" });
  const originalPlaylists = new Set(snapshot.playlists.map((playlist) => playlist.id));
  for (const playlist of current.playlists) if (!originalPlaylists.has(playlist.id)) await api(`/api/playlists/${playlist.id}`, { method: "DELETE" });
}
async function removeSmokeImports() {
  const originalIds = new Set(snapshot?.importedSongs.map((song) => song.id) ?? []);
  for (let round = 0; round < 4; round += 1) {
    const state = (await api("/api/state")).body;
    const tracks = state.importedSongs.filter((song) => !originalIds.has(song.id) || (song.title === "Vercel external smoke" && song.artist === "Automated verification") || (song.title === "ambient 1" && song.artist === "Local import"));
    if (!tracks.length && round >= 1) return;
    for (const song of tracks) {
      const response = await fetch(`${base}/api/import/${song.id}`, { method: "DELETE", cache: "no-store" });
      if (response.status === 404) cleanupWarnings.push(`Import ${song.id} was already absent (ephemeral storage).`);
      else if (!response.ok) throw new Error(`DELETE import ${song.id}: ${response.status}`);
    }
    await sleep(150);
  }
}

try {
  await mkdir(reportDirectory, { recursive: true });
  // A failed browser step must never publish an image left by an earlier local/offline run.
  for (const name of await readdir(reportDirectory)) {
    if (/^music-(home-desktop|home-mobile|search-desktop|search-mobile)\.png$/.test(name)) await unlink(new URL(name, reportDirectory));
  }
  await check("public redesigned UI and source capabilities", async () => {
    const response = await fetch(`${base}/`, { cache: "no-store" });
    const html = await response.text();
    if (!response.ok || !html.includes("Adu") || !html.includes("noct-app")) throw new Error(`Unexpected UI response ${response.status}`);
    const capabilities = (await api("/api/capabilities")).body;
    if (capabilities.catalog?.youtubeMusic?.default !== false || capabilities.catalog?.audius?.default !== true || capabilities.catalog?.deezer?.durationSeconds !== 30 || capabilities.catalog?.apple?.durationSeconds !== 30 || capabilities.catalog?.commercialSubstitutions !== false) throw new Error("Dependable music source contract is missing");
    snapshot = (await api("/api/state")).body;
    return { status: response.status, buildRevision: capabilities.buildRevision, sources: ["audius", "deezer", "apple", "youtube-opt-in"] };
  });

  await check(online ? "live home catalog has full tracks and honest previews" : "provider outage returns honest offline catalog", async () => {
    catalog = (await api("/api/music/home")).body;
    const songs = catalog.sections.flatMap((section) => section.songs);
    if (!songs.length) throw new Error("Catalog is empty");
    if (online) {
      if (songs.some((song) => song.mediaKind === "youtube")) throw new Error("Experimental YouTube tracks leaked into Home");
      if (!songs.some((song) => song.mediaKind === "audius" && song.playbackType === "full" && song.duration > 30)) throw new Error("No full-length Audius tracks");
      if (!songs.some((song) => song.mediaKind === "deezer" && song.playbackType === "preview" && song.duration === 30)) throw new Error("No labelled Deezer previews");
      if (!songs.some((song) => song.mediaKind === "apple" && song.playbackType === "preview" && song.duration === 30)) throw new Error("No labelled Apple previews");
      const providers = catalog.sections.map((section) => section.songs[0]?.mediaKind);
      if (providers.slice(0, 2).some((provider) => provider !== "audius") || providers.indexOf("deezer") < 2 || providers.indexOf("apple") < providers.indexOf("deezer")) throw new Error(`Wrong Home provider order: ${providers.join(",")}`);
    } else if (!catalog.sections.some((section) => section.id === "offline") || !catalog.warnings.length) throw new Error("Offline fallback did not disclose provider failures");
    for (const song of songs) if (!song.audioUrl || !song.sourceLabel || !song.id) throw new Error(`Incomplete track contract: ${song.id}`);
    return { sections: catalog.sections.length, tracks: songs.length, full: songs.filter((song) => song.playbackType === "full").length, previews: songs.filter((song) => song.playbackType === "preview").length, warnings: catalog.warnings };
  });

  await check(online ? "live search finds Blinding Lights by The Weeknd" : "offline search reports unavailable providers", async () => {
    const query = online ? "Blinding Lights The Weeknd" : "Blinding Lights";
    const result = (await api(`/api/music/search?q=${encodeURIComponent(query)}${online ? "&scope=apple" : ""}`)).body;
    if (online) {
      const match = result.songs.find((song) => song.title === "Blinding Lights" && song.artist === "The Weeknd" && song.mediaKind === "apple");
      if (!match || match.playbackType !== "preview" || !match.artworkUrl) throw new Error(`Expected Apple match missing; got ${result.songs.length} results`);
      return { results: result.songs.length, match: { id: match.id, title: match.title, artist: match.artist, source: match.sourceLabel } };
    }
    if (!result.warnings.length) throw new Error("Offline search did not return provider warnings");
    return { results: result.songs.length, warnings: result.warnings };
  });

  await check(online ? "Audius, Deezer, and Apple streams return exact range bytes" : "offline media returns exact range bytes", async () => {
    const songs = catalog.sections.flatMap((section) => section.songs);
    const targets = online ? [songs.find((song) => song.mediaKind === "audius"), songs.find((song) => song.mediaKind === "deezer"), songs.find((song) => song.mediaKind === "apple")].filter(Boolean) : [{ audioUrl: "/api/media/ambient-1.mp3", mediaKind: "demo" }];
    const evidence = [];
    for (const song of targets) {
      const ranges = [{ position: "start", value: "bytes=0-1023" }];
      if (song.mediaKind !== "demo") ranges.push({ position: "middle-probe", value: "bytes=100000-100255" });
      for (const range of ranges) {
        const response = await fetch(`${base}${song.audioUrl}`, { headers: { Range: range.value }, cache: "no-store", signal: AbortSignal.timeout(60000) });
        const bytes = Buffer.from(await response.arrayBuffer());
        const expected = range.position === "start" ? 1024 : song.mediaKind === "demo" ? 1024 : 256;
        if (response.status !== 206 || bytes.length !== expected) throw new Error(`${song.mediaKind} ${range.position}: status=${response.status}, bytes=${bytes.length}`);
        if (song.mediaKind === "demo" && !bytes.equals(fixture.subarray(0, 1024))) throw new Error("Offline bytes differ from fixture");
        const contentRange = response.headers.get("content-range");
        evidence.push({ provider: song.mediaKind, position: range.position, status: response.status, bytes: bytes.length, contentRange, type: response.headers.get("content-type") });
        if (range.position === "middle-probe") {
          const total = Number(/^bytes \d+-\d+\/(\d+)$/.exec(contentRange ?? "")?.[1]);
          if (!Number.isSafeInteger(total) || total <= 100256) throw new Error(`${song.mediaKind}: missing seekable media length (${contentRange ?? "none"})`);
          ranges.push({ position: "end", value: `bytes=${total - 256}-${total - 1}` });
        }
        if (range.position === "end" && bytes.length !== 256) throw new Error(`${song.mediaKind} end: expected 256 bytes, got ${bytes.length}`);
      }
      if (song.mediaKind === "deezer") {
        const collection = (await api(`/api/music/collection/${song.collectionId}`)).body;
        if (!collection.songs?.length || collection.songs.some((item) => item.mediaKind !== "deezer" || item.playbackType !== "preview")) throw new Error("Deezer collection did not preserve playable preview metadata");
        evidence.push({ provider: "deezer-collection", title: collection.title, previews: collection.songs.length });
      }
    }
    return evidence;
  });


  await check("every Home catalog row returns playable audio bytes", async () => {
    const songs = catalog.sections.flatMap((section) => section.songs);
    const failures = [];
    let checked = 0;
    for (let offset = 0; offset < songs.length; offset += 5) {
      await Promise.all(songs.slice(offset, offset + 5).map(async (song) => {
        try {
          const response = await fetch(`${base}${song.audioUrl}`, { headers: { Range: "bytes=0-255" }, cache: "no-store", signal: AbortSignal.timeout(45000) });
          const bytes = await response.arrayBuffer();
          if (![200, 206].includes(response.status) || bytes.byteLength < 1) failures.push({ id: song.id, title: song.title, provider: song.mediaKind, status: response.status, bytes: bytes.byteLength });
        } catch (error) { failures.push({ id: song.id, title: song.title, provider: song.mediaKind, error: error instanceof Error ? error.message : String(error) }); }
        checked += 1;
      }));
    }
    if (failures.length) throw new Error(`${failures.length}/${songs.length} unavailable: ${JSON.stringify(failures.slice(0, 8))}`);
    return { checked, full: songs.filter((song) => song.playbackType === "full").length, previews: songs.filter((song) => song.playbackType === "preview").length };
  });

  await check("desktop Home renders and plays a real track", async () => {
    const usePlaywrightBrowser = process.env.PLAYWRIGHT_CHROMIUM === "1";
    browser = await playwrightChromium.launch({ ...(usePlaywrightBrowser ? {} : { executablePath: await Chromium.executablePath() }), headless: true, args: [...(usePlaywrightBrowser ? [] : Chromium.args), "--autoplay-policy=no-user-gesture-required"] });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
    page = await context.newPage();
    page.on("pageerror", (error) => browserErrors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") { if (message.text().includes("Failed to load resource")) networkWarnings.push(message.text()); else browserErrors.push(message.text()); } });
    await mkdir(reportDirectory, { recursive: true });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.locator(".noct-hero").waitFor({ timeout: 45000 });
    const cards = await page.locator(".track-card").count();
    if (online && cards < 5) throw new Error(`Only ${cards} catalog cards rendered`);
    await page.screenshot({ path: new URL("music-home-desktop.png", reportDirectory).pathname, fullPage: true });
    await page.locator(online ? "[data-section-id='trending'] .track-card-main" : "[data-section-id='offline'] .track-card-main").first().click();
    await waitForPlayback(online ? "/api/music/stream/audius/" : "/api/media/");
    const state = await audioState();
    if (online && state.duration <= 30) throw new Error(`Expected a full track, received ${state.duration}s`);
    await page.locator(".noct-player-dock").getByRole("button", { name: "Pause", exact: true }).click();
    await page.waitForFunction(() => document.querySelector("audio[data-active='true']")?.paused);
    return { cards, audio: state };
  });

  if (online) await check("Search UI plays a real Deezer preview", async () => {
    await page.goto(`${base}/search`, { waitUntil: "domcontentloaded" });
    await page.getByRole("textbox", { name: "Search music" }).fill("Arijit Singh");
    await page.getByRole("button", { name: "Deezer previews", exact: true }).click();
    const row = page.locator(".noct-search-track-list .song-row").filter({ hasText: "Deezer" }).first();
    await row.waitFor({ timeout: 45000 });
    const title = await row.locator(".song-main strong").textContent();
    await row.locator(".song-main").click();
    await waitForPlayback("/api/music/stream/deezer/");
    const state = await audioState();
    if (state.duration > 31 || state.duration < 20) throw new Error(`Deezer preview duration was ${state.duration}`);
    await page.locator(".noct-player-dock").getByRole("button", { name: "Pause", exact: true }).click();
    return { title, audio: state };
  });


  await check(online ? "Search UI plays the actual Apple preview" : "Search UI presents an honest offline empty state", async () => {
    await page.goto(`${base}/search`, { waitUntil: "domcontentloaded" });
    const input = page.getByRole("textbox", { name: "Search music" });
    await input.fill(online ? "Blinding Lights The Weeknd" : "Blinding Lights");
    if (online) await page.getByRole("button", { name: "Apple previews", exact: true }).click();
    if (online) {
      const row = page.locator(".noct-search-track-list .song-row").filter({ hasText: "Blinding Lights" }).filter({ hasText: "The Weeknd" }).filter({ hasText: "Apple" }).first();
      await row.waitFor({ timeout: 45000 });
      await page.screenshot({ path: new URL("music-search-desktop.png", reportDirectory).pathname, fullPage: true });
      await row.locator(".song-main").click();
      await waitForPlayback("/api/music/stream/apple/");
      const state = await audioState();
      if (state.duration > 31 || state.duration < 20) throw new Error(`Apple preview duration was ${state.duration}`);
      await page.locator(".noct-player-dock").getByRole("button", { name: "Pause", exact: true }).click();
      return { results: await page.locator(".noct-search-track-list .song-row").count(), audio: state };
    }
    await page.locator(".empty-music").waitFor({ timeout: 25000 });
    return { emptyState: await page.locator(".empty-music h3").textContent(), warnings: await page.locator(".music-notice").count() };
  });

  await check("seeking, likes, playlists, import, and imported playback", async () => {
    if (online) {
      await page.locator(".noct-dock-open").click();
      await page.locator(".full-player").waitFor();
      await setRange(page.getByRole("slider", { name: "Song position" }), 10);
      await page.waitForFunction(() => Math.abs((document.querySelector("audio[data-active='true']")?.currentTime ?? 0) - 10) < 0.6);
      await page.getByRole("button", { name: "Close player" }).click();
    }
    const likeButton = page.getByRole("button", { name: "Like current song", exact: true });
    if (await likeButton.count()) await likeButton.click();
    await page.getByRole("button", { name: "Unlike current song", exact: true }).waitFor();
    await page.goto(`${base}/library`, { waitUntil: "domcontentloaded" });
    await page.locator(".noct-library-header").waitFor();
    await page.getByRole("button", { name: /^Playlists/ }).click();
    await page.getByRole("textbox", { name: "Playlist name" }).fill("External smoke");
    await page.getByRole("button", { name: "Create", exact: true }).click();
    const playlist = page.locator(".noct-playlist-library-grid article").filter({ hasText: "External smoke" });
    await playlist.waitFor();
    await playlist.getByRole("button", { name: "Delete External smoke" }).click();
    await playlist.waitFor({ state: "detached" });
    await page.getByRole("button", { name: /^Songs/ }).click();
    await page.getByRole("button", { name: "Imports", exact: true }).click();
    await page.locator("input[type='file']").setInputFiles({ name: "ambient-1.mp3", mimeType: "audio/mpeg", buffer: fixture });
    const imported = page.locator(".noct-library-track-list .song-row").filter({ hasText: "ambient 1" }).first();
    await imported.waitFor({ timeout: 45000 });
    await imported.locator(".song-main").click();
    await waitForPlayback("blob:");
    const importedAudio = await audioState();
    await page.locator(".noct-player-dock").getByRole("button", { name: "Pause", exact: true }).click();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /^Songs/ }).click();
    await page.getByRole("button", { name: "Imports", exact: true }).click();
    const restoredImport = page.locator(".noct-library-track-list .song-row").filter({ hasText: "ambient 1" }).first();
    await restoredImport.waitFor({ timeout: 15000 });
    const restoredPosition = (await audioState()).time;
    await restoredImport.locator(".song-main").click();
    await page.waitForFunction((previousTime) => {
      const audio = document.querySelector("audio[data-active='true']");
      return audio && !audio.paused && audio.readyState >= 3 && audio.currentSrc.startsWith("blob:") && audio.currentTime > previousTime + 0.25;
    }, restoredPosition, { timeout: 45000 });
    await page.locator(".noct-player-dock").getByRole("button", { name: "Pause", exact: true }).click();
    return { likedVisible: true, playlistCreatedAndDeleted: true, importedAudio, restoredAfterReload: true };
  });

  await check("mobile Home, Search, and player fit without horizontal overflow", async () => {
    const mobileNavigations = [];
    const navigationListener = (frame) => { if (frame === page.mainFrame()) mobileNavigations.push(frame.url()); };
    page.on("framenavigated", navigationListener);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.locator(".noct-hero").waitFor({ timeout: 45000 });
    const width = await page.evaluate(() => ({ viewport: window.innerWidth, content: document.documentElement.scrollWidth }));
    if (width.content > width.viewport + 1) throw new Error(`Horizontal overflow ${JSON.stringify(width)}`);
    await page.screenshot({ path: new URL("music-home-mobile.png", reportDirectory).pathname, fullPage: true });
    await page.locator(".noct-mobile-nav a[href='/search']").click();
    await page.waitForURL("**/search");
    const mobileInput = page.getByRole("textbox", { name: "Search music" });
    await mobileInput.waitFor();
    await page.locator(".noct-search-intro").waitFor();
    await mobileInput.fill(online ? "Arijit Singh" : "Offline");
    const queryAfterFill = await mobileInput.inputValue();
    if (queryAfterFill !== (online ? "Arijit Singh" : "Offline")) throw new Error(`Mobile query changed during fill: ${queryAfterFill}`);
    let queryAfterFilter = queryAfterFill;
    if (online) {
      await page.getByRole("button", { name: "Deezer previews", exact: true }).evaluate((button) => button.click());
      queryAfterFilter = await mobileInput.inputValue();
      try {
        await page.locator(".noct-search-track-list .song-row").filter({ hasText: "Deezer" }).first().waitFor({ timeout: 45000 });
      } catch (error) {
        await page.screenshot({ path: new URL("music-search-mobile.png", reportDirectory).pathname, fullPage: true });
        const diagnostics = await page.evaluate(() => ({ url: location.href, query: document.querySelector("input[aria-label='Search music']")?.value, results: document.querySelector(".noct-search-filter")?.textContent, notices: [...document.querySelectorAll(".music-notice")].map((node) => node.textContent) }));
        throw new Error(`${error.message}; mobile search=${JSON.stringify({ ...diagnostics, queryAfterFill, queryAfterFilter, mobileNavigations })}`);
      }
    } else await page.locator(".empty-music").waitFor({ timeout: 25000 });
    await page.screenshot({ path: new URL("music-search-mobile.png", reportDirectory).pathname, fullPage: true });
    await page.locator(".noct-dock-open").click();
    await page.locator(".full-player").waitFor();
    await page.getByRole("button", { name: "Close player" }).click();
    return width;
  });

  await check("no browser application errors", async () => {
    if (browserErrors.length) throw new Error([...new Set(browserErrors)].join("\n"));
    return { networkWarnings: [...new Set(networkWarnings)] };
  });
} finally {
  if (browser) await browser.close().catch((error) => cleanupErrors.push(`browser: ${error.message}`));
  await sleep(400);
  try { await restoreState(); } catch (error) { cleanupErrors.push(`state: ${error.message}`); }
  try { await removeSmokeImports(); } catch (error) { cleanupErrors.push(`imports: ${error.message}`); }
}

await mkdir(reportDirectory, { recursive: true });
const report = { date: new Date().toISOString(), base, mode: online ? "live-providers" : "offline-fallback", passed: results.filter((item) => item.status === "passed").length, failed: results.filter((item) => item.status === "failed").length + cleanupErrors.length, results, cleanupErrors, cleanupWarnings: [...new Set(cleanupWarnings)] };
await writeFile(new URL("vercel-smoke.json", reportDirectory), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (report.failed) process.exitCode = 1;
