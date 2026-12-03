import assert from "node:assert/strict";
import { chromium as playwrightChromium } from "@playwright/test";
import Chromium from "@sparticuz/chromium";
import { mkdir, writeFile } from "node:fs/promises";
import { scoreRecordingCandidate } from "../lib/recording-match.ts";

const base = (process.env.BASE_URL ?? "https://mochy-music.vercel.app").replace(/\/$/, "");
const expectedRevision = process.env.EXPECTED_BUILD_REVISION ?? "";
const query = process.env.YOUTUBE_TEST_QUERY ?? "Never Gonna Give You Up Rick Astley";
const target = { id: "dQw4w9WgXcQ", title: "Never Gonna Give You Up", artist: "Rick Astley", duration: 213 };
const report = { date: new Date().toISOString(), base, query, buildRevision: "", results: [], warnings: [], cleanupErrors: [] };
const browserErrors = [];
const extractionRequests = [];
const reportDirectory = new URL("../docs/reports/", import.meta.url);
let browser;
let page;
let youtubeFrame;
let selected;
let snapshot;
let playedVideoId = "";

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
async function api(path, init = {}) {
  const response = await fetch(`${base}${path}`, { cache: "no-store", signal: AbortSignal.timeout(60_000), ...init });
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  if (!response.ok) throw new Error(`${init.method ?? "GET"} ${path}: ${response.status} ${text.slice(0, 400)}`);
  return { response, body };
}
async function check(name, operation) {
  try {
    const detail = await operation();
    report.results.push({ name, status: "passed", ...(detail === undefined ? {} : { detail }) });
    console.log(`PASS ${name}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    report.results.push({ name, status: "failed", error: message });
    console.error(`FAIL ${name}: ${message}`);
    if (page) await page.screenshot({ path: new URL(`youtube-failure-${report.results.length}.png`, reportDirectory).pathname, fullPage: true }).catch(() => undefined);
  }
}
async function setRange(locator, value) {
  await locator.evaluate((input, next) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, String(next));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
}
async function videoState() {
  if (!youtubeFrame || youtubeFrame.isDetached()) throw new Error("The original YouTube frame detached during playback");
  return youtubeFrame.locator("video").first().evaluate((video) => ({
    paused: video.paused, time: video.currentTime, duration: video.duration, ready: video.readyState,
    muted: video.muted, volume: video.volume, rate: video.playbackRate, videoWidth: video.videoWidth, videoHeight: video.videoHeight,
  }));
}
async function findYouTubeFrame(ids) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const frame = page.frames().find((candidate) => ids.some((id) => candidate.url().includes(`/embed/${id}`)) && !candidate.isDetached());
    if (frame) {
      await frame.waitForSelector("video", { state: "attached", timeout: 45_000 });
      return frame;
    }
    await sleep(250);
  }
  const errors = await page.locator(".full-player-media-error, .player-bar-error, .video-error").allTextContents();
  throw new Error(`No loaded YouTube media frame for the matched choices. Frames=${page.frames().map((frame) => frame.url()).filter((url) => url.includes("youtube"))}; errors=${JSON.stringify(errors)}`);
}

try {
  await mkdir(reportDirectory, { recursive: true });
  snapshot = (await api("/api/state")).body;

  await check("deployed revision and embed security policy", async () => {
    const capabilities = (await api("/api/capabilities")).body;
    report.buildRevision = capabilities.buildRevision;
    if (expectedRevision) assert.equal(capabilities.buildRevision, expectedRevision, "Production is not the revision under test");
    const home = await fetch(`${base}/`, { cache: "no-store" });
    const csp = home.headers.get("content-security-policy") ?? "";
    assert.match(csp, /script-src[^;]*https:\/\/www\.youtube\.com/);
    assert.match(csp, /frame-src[^;]*https:\/\/www\.youtube-nocookie\.com/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(capabilities.catalog?.youtubeMusic?.playback ?? "", /Official embedded player/);
    return { buildRevision: capabilities.buildRevision, playback: capabilities.catalog.youtubeMusic.playback };
  });

  await check("real catalog recording identity, matched choices, and exact artwork", async () => {
    let result;
    let lastError;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try { result = (await api(`/api/music/search?q=${encodeURIComponent(query)}&scope=videos`)).body; break; }
      catch (error) { lastError = error; await sleep(1200); }
    }
    if (!result) throw lastError;
    selected = result.songs.find((song) => song.mediaKind === "youtube" && scoreRecordingCandidate({ id: song.id, title: song.title, artist: song.artist, duration: song.originalDuration ?? song.duration, official: song.sourceLabel?.includes("official video") }, target).accepted);
    assert.ok(selected, `No accepted Rick Astley recording in ${result.songs.length} real results`);
    assert.ok(selected.videoChoices?.length, "The recording has no primary video choice");
    assert.ok(selected.videoChoices.length <= 6);
    const choiceIds = new Set();
    for (const choice of selected.videoChoices) {
      assert.match(choice.id, /^[A-Za-z0-9_-]{11}$/);
      assert.ok(!choiceIds.has(choice.id), "Duplicate video choice");
      choiceIds.add(choice.id);
      const score = scoreRecordingCandidate(choice, { id: selected.id, title: selected.title, artist: selected.artist, duration: selected.originalDuration ?? selected.duration });
      assert.ok(score.accepted, `Unrelated alternate leaked into choices: ${choice.title} (${score.reasons.join(", ")})`);
    }
    const artworkUrl = selected.artworkUrl ?? selected.videoChoices[0].artworkUrl;
    assert.ok(artworkUrl, "Matched recording has no provider artwork");
    const probe = await api(`${artworkUrl}${artworkUrl.includes("?") ? "&" : "?"}probe=1`);
    assert.equal(probe.body.available, true);
    assert.match(probe.body.contentType, /^image\//);
    return { song: { id: selected.id, title: selected.title, artist: selected.artist, duration: selected.duration }, choices: selected.videoChoices.map((choice) => ({ id: choice.id, title: choice.title, artist: choice.artist, duration: choice.duration, official: choice.official })), artwork: probe.body };
  });

  await check("real YouTube audio/picture, pause, seek, duration, and view continuity", async () => {
    assert.ok(selected, "No real recording was selected");
    const usePlaywrightBrowser = process.env.PLAYWRIGHT_CHROMIUM === "1";
    browser = await playwrightChromium.launch({ ...(usePlaywrightBrowser ? {} : { executablePath: await Chromium.executablePath() }), headless: true, args: [...(usePlaywrightBrowser ? [] : Chromium.args), "--autoplay-policy=no-user-gesture-required"] });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "en-US" });
    page = await context.newPage();
    page.on("pageerror", (error) => browserErrors.push(`page: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() !== "error" || message.text().includes("Failed to load resource")) return;
      if (message.text().includes("Permissions policy violation: compute-pressure")) {
        if (!report.warnings.includes(message.text())) report.warnings.push(message.text());
      } else browserErrors.push(`console: ${message.text()}`);
    });
    page.on("request", (request) => { if (request.url().includes("/api/music/stream/youtube/")) extractionRequests.push(request.url()); });
    await page.goto(`${base}/search`, { waitUntil: "domcontentloaded" });
    await page.getByRole("textbox", { name: "Search music" }).fill(query);
    await page.getByRole("button", { name: "Music videos", exact: true }).click();
    await page.locator(".noct-search-track-list").waitFor({ timeout: 60_000 });
    await page.locator(".noct-result-tabs").getByRole("button", { name: /^Songs/ }).click();
    const play = page.locator(".noct-search-track-list").getByRole("button", { name: `Play ${selected.title} by ${selected.artist}`, exact: true });
    await play.waitFor({ timeout: 45_000 });
    await play.click();
    const ids = selected.videoChoices.map((choice) => choice.id);
    youtubeFrame = await findYouTubeFrame(ids);
    playedVideoId = ids.find((id) => youtubeFrame.url().includes(`/embed/${id}`)) ?? "";
    assert.ok(playedVideoId, "An unrelated iframe was selected");
    await youtubeFrame.waitForFunction(() => {
      const video = document.querySelector("video");
      return video && !video.paused && video.currentTime > 0.4 && video.readyState >= 2 && video.duration > 30;
    }, undefined, { polling: 100, timeout: 60_000 }).catch(async (error) => {
      const message = (await page.locator(".player-bar-error, .full-player-media-error").allTextContents()).join(" ");
      if (/autoplay was blocked/i.test(message)) {
        await page.locator(".noct-player-dock").getByRole("button", { name: "Play", exact: true }).click();
        await youtubeFrame.waitForFunction(() => { const video = document.querySelector("video"); return video && !video.paused && video.currentTime > 0.2 && video.readyState >= 2; }, undefined, { polling: 100, timeout: 30_000 });
        return;
      }
      throw new Error(`${error.message}; mediaError=${message}; video=${JSON.stringify(await videoState().catch(() => null))}`);
    });
    const initial = await videoState();
    assert.equal(initial.muted, false, "YouTube is a muted visual instead of the audible source");
    assert.ok(initial.volume > 0, "YouTube volume is zero");
    assert.ok(initial.videoWidth > 0 && initial.videoHeight > 0, "No decoded video picture");
    assert.equal(await page.locator("audio").evaluateAll((decks) => decks.every((audio) => audio.paused)), true, "A native audio deck is also playing");
    assert.equal(extractionRequests.length, 0, "The old server-side YouTube extraction route was used");
    await page.evaluate(() => { window.__aduHostedIframe = document.querySelector(".youtube-video-mount iframe"); });
    await page.locator(".noct-dock-open").click();
    await page.locator(".noct-player-tabs").getByRole("button", { name: "Video", exact: true }).click();
    await page.locator(".youtube-video-mount iframe").waitFor({ timeout: 20_000 });
    assert.equal(await page.evaluate(() => window.__aduHostedIframe === document.querySelector(".youtube-video-mount iframe")), true, "Opening Video replaced the iframe element");
    assert.equal(await page.getByRole("combobox", { name: "Video version", exact: true }).inputValue(), playedVideoId);
    const sliderDuration = Number(await page.locator(".youtube-video-player").getByRole("slider", { name: "Song position", exact: true }).getAttribute("max"));
    assert.ok(Math.abs(sliderDuration - initial.duration) <= 1.2, `Adu duration ${sliderDuration} != YouTube ${initial.duration}`);

    await page.locator(".youtube-video-player").hover({ position: { x: 30, y: 180 } });
    await page.locator(".video-controls").getByRole("button", { name: "Pause", exact: true }).click();
    await youtubeFrame.waitForFunction(() => document.querySelector("video")?.paused, undefined, { polling: 100, timeout: 15_000 });
    const pausedAt = (await videoState()).time;
    await sleep(650);
    assert.ok(Math.abs((await videoState()).time - pausedAt) < 0.15, "Pause did not freeze the real media clock");
    const seekTarget = Math.min(20, Math.max(1, initial.duration / 4));
    await setRange(page.locator(".youtube-video-player").getByRole("slider", { name: "Song position", exact: true }), seekTarget);
    await youtubeFrame.waitForFunction((time) => Math.abs((document.querySelector("video")?.currentTime ?? -100) - time) < 0.8, seekTarget, { polling: 100, timeout: 20_000 });
    await page.locator(".youtube-video-player").hover({ position: { x: 30, y: 180 } });
    await page.locator(".video-controls").getByRole("button", { name: "Play", exact: true }).click();
    await youtubeFrame.waitForFunction((time) => { const video = document.querySelector("video"); return video && !video.paused && video.currentTime > time + 0.25; }, seekTarget, { polling: 100, timeout: 30_000 });
    await page.locator(".noct-player-tabs").getByRole("button", { name: "Now Playing", exact: true }).click();
    await page.locator(".youtube-engine-home iframe").waitFor({ state: "attached", timeout: 15_000 });
    const beforeView = (await videoState()).time;
    await youtubeFrame.waitForFunction((time) => (document.querySelector("video")?.currentTime ?? 0) > time + 0.2, beforeView, { polling: 100, timeout: 15_000 });
    await page.locator(".noct-player-tabs").getByRole("button", { name: "Video", exact: true }).click();
    await page.locator(".youtube-video-mount iframe").waitFor({ timeout: 15_000 });
    assert.equal(await page.evaluate(() => window.__aduHostedIframe === document.querySelector(".youtube-video-mount iframe")), true, "View switching replaced the iframe element");
    assert.equal(await page.locator(".video-surface").count(), 0, "The old independent native visual is still mounted");
    await page.screenshot({ path: new URL("youtube-desktop.png", reportDirectory).pathname, fullPage: true });
    return { playedVideoId, initial, seekTarget, after: await videoState(), matchedVersionCount: ids.length, nativeDecksPaused: true, extractionRequests: 0 };
  });

  await check("hosted mobile bounds, visible correction picker, and reduced motion", async () => {
    assert.ok(page && youtubeFrame, "The real media browser is unavailable");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => {
      const rect = document.querySelector(".youtube-video-canvas")?.getBoundingClientRect();
      return rect && rect.left >= 0 && rect.right <= window.innerWidth + 1;
    }, undefined, { timeout: 15_000 });
    await page.getByRole("combobox", { name: "Video version", exact: true }).waitFor({ state: "visible" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const transition = await page.locator(".video-utility-controls").evaluate((element) => getComputedStyle(element).transitionDuration);
    assert.ok(parseFloat(transition) <= 0.001, `Reduced-motion transition is ${transition}`);
    const bounds = await page.locator(".youtube-video-canvas").evaluate((element) => {
      const rect = element.getBoundingClientRect(); return { left: rect.left, right: rect.right, viewport: window.innerWidth, bodyWidth: document.body.scrollWidth };
    });
    assert.ok(bounds.bodyWidth <= bounds.viewport);
    assert.equal((await videoState()).paused, false, "Mobile layout stopped playback");
    await page.screenshot({ path: new URL("youtube-mobile.png", reportDirectory).pathname, fullPage: true });
    return { bounds, transition, pickerVisible: true, playbackContinued: true };
  });

  await check("no hosted application or CSP errors", async () => {
    assert.deepEqual(browserErrors, []);
    assert.deepEqual(extractionRequests, []);
    return { browserErrors: 0, extractionRequests: 0 };
  });
} catch (error) {
  report.results.push({ name: "hosted YouTube runner", status: "failed", error: error instanceof Error ? error.message : String(error) });
} finally {
  if (browser) await browser.close().catch(() => undefined);
  if (snapshot) {
    try {
      await api("/api/state", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preferences: snapshot.preferences, playback: snapshot.playback }) });
      const history = (await api("/api/history?limit=1000")).body.history;
      const original = new Set(snapshot.history.map((entry) => entry.id));
      for (const entry of history) if (!original.has(entry.id)) await api(`/api/history?id=${entry.id}`, { method: "DELETE" });
    } catch (error) { report.cleanupErrors.push(error instanceof Error ? error.message : String(error)); }
  }
  report.passed = report.results.filter((result) => result.status === "passed").length;
  report.failed = report.results.filter((result) => result.status === "failed").length;
  report.playedVideoId = playedVideoId;
  await writeFile(new URL("youtube-hosted.json", reportDirectory), JSON.stringify(report, null, 2));
  console.log(`RESULT ${report.passed} passed, ${report.failed} failed; cleanup errors=${report.cleanupErrors.length}`);
  if (report.failed || report.cleanupErrors.length) process.exitCode = 1;
}
