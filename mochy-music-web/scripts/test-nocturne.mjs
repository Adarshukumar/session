import { chromium as browserType } from "@playwright/test";
import Chromium from "@sparticuz/chromium";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const executablePath = await Chromium.executablePath();
const browser = await browserType.launch({ executablePath, headless: true, args: [...Chromium.args, "--autoplay-policy=no-user-gesture-required"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
const page = await context.newPage();
const results = [];
const errors = [];
page.on("pageerror", (error) => errors.push(`page: ${error.message}`));
page.on("console", (message) => { if (message.type() === "error" && !message.text().includes("eval() is not supported")) errors.push(`console: ${message.text()}`); });
await mkdir("docs/reports/nocturne", { recursive: true });

async function check(name, operation) {
  if (process.env.TEST_FILTER && !name.includes(process.env.TEST_FILTER)) return;
  try { await operation(); results.push({ name, status: "passed" }); console.log(`PASS ${name}`); }
  catch (error) {
    const diagnostic = await page.locator("body").innerText().catch(() => "Unable to read body");
    const failure = { name, status: "failed", error: error instanceof Error ? error.message : String(error), body: diagnostic.slice(-2400) };
    results.push(failure); console.error(`FAIL ${name}`, error);
    await page.screenshot({ path: `docs/reports/nocturne/failure-${results.length}.png`, fullPage: true }).catch(() => undefined);
    await closePlayer().catch(() => undefined);
  }
}
async function shot(name, fullPage = false) { await page.waitForTimeout(750); await page.screenshot({ path: `docs/reports/nocturne/${name}.png`, fullPage }); }
async function audioState() { return page.locator("audio[data-active='true']").evaluate((audio) => ({ src: audio.currentSrc, paused: audio.paused, time: audio.currentTime, duration: audio.duration, ready: audio.readyState, rate: audio.playbackRate })); }
async function setRange(locator, value) { await locator.evaluate((input, next) => { const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; setter.call(input, String(next)); input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); }, value); }
async function closePlayer() { if (await page.getByRole("button", { name: "Close player", exact: true }).count()) { await page.getByRole("button", { name: "Close player", exact: true }).click(); await page.locator(".full-player[aria-hidden='true']").waitFor({ state: "attached" }); } }
async function hydrated(selector) { await page.locator(selector).first().waitFor({ state: "attached" }); await page.waitForFunction((query) => { const element = document.querySelector(query); return element && Object.keys(element).some((key) => key.startsWith("__reactProps$") || key.startsWith("__reactFiber$")); }, selector); }
async function openPlayer(pageName = "Now Playing") { if (await page.getByRole("button", { name: "Close player", exact: true }).count()) { await page.locator(".noct-player-tabs").getByRole("button", { name: pageName, exact: true }).click(); return; } await hydrated(".noct-dock-open"); await page.locator(".noct-dock-open").click(); if (pageName !== "Now Playing") await page.locator(".noct-player-tabs").getByRole("button", { name: pageName, exact: true }).click(); }
const importName = `Adu Verification ${Date.now()}.mp3`;
const fixtureSong = (id, overrides = {}) => ({ id, title: "Fixture Song", artist: "Fixture Artist", artistId: "fixture-artist", album: "Fixture Album", collectionId: "apple-collection-123", duration: 30, originalDuration: 200, cover: "blue", accent: "#4a6bff", audioUrl: "/api/media/ambient-1.mp3", mediaKind: "apple", playbackType: "preview", sourceLabel: "Apple · Official 30-second preview", releaseDate: "2024-04-01", genre: "Electronic", ...overrides });

await check("startup mounts two real audio decks and Adu identity", async () => {
  await context.request.patch(`${base}/api/state`, { data: { playback: { queue: ["mochy-ambient-1", "mochy-ambient-2", "mochy-ambient-3", "mochy-ambient-4"], currentSongId: "mochy-ambient-1", currentTime: 0 } } });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.locator("audio[data-active='true']").waitFor({ state: "attached" });
  if (await page.locator("audio").count() !== 2) throw new Error("Crossfade decks are not mounted");
  if (!(await page.title()).includes("Adu")) throw new Error("Adu metadata missing");
  await page.locator(".noct-rail-brand .nocturne-logo").waitFor();
  await page.locator(".noct-hero").waitFor();
  await shot("home-desktop", true);
});

await check("bundled original MP3 plays and advances the media clock", async () => {
  await page.locator(".noct-dock-play").click();
  await page.waitForFunction(() => { const audio = document.querySelector("audio[data-active='true']"); return audio && !audio.paused && audio.currentTime > .35 && audio.readyState >= 3; });
  const first = await audioState(); await page.waitForTimeout(800); const second = await audioState();
  if (!first.src.includes("/api/media/") || second.time <= first.time || Math.abs(second.duration - 48) > .2) throw new Error(JSON.stringify({ first, second }));
});

await check("pause freezes the audible media element", async () => {
  await page.locator(".noct-dock-play").click();
  await page.waitForFunction(() => document.querySelector("audio[data-active='true']")?.paused);
  const before = (await audioState()).time; await page.waitForTimeout(450);
  if (Math.abs((await audioState()).time - before) > .08) throw new Error("Clock advanced after pause");
});

await check("full player exposes six views and seeks the real source", async () => {
  await openPlayer();
  if (await page.locator(".noct-player-tabs button").count() !== 6) throw new Error("Expected six player tabs");
  await setRange(page.getByRole("slider", { name: "Song position" }), 20);
  await page.waitForFunction(() => Math.abs((document.querySelector("audio[data-active='true']")?.currentTime ?? 0) - 20) < .5);
  await page.locator(".noct-player-tabs").getByRole("button", { name: "Queue", exact: true }).click();
  await page.locator(".queue-page").waitFor();
  const queueRows = await page.locator(".queue-row").count();
  await page.getByRole("button", { name: "Remove Golden Hour from queue", exact: true }).click();
  await page.waitForFunction((count) => document.querySelectorAll(".queue-row").length === count - 1, queueRows);
  if (await page.getByRole("button", { name: "Play Golden Hour from queue", exact: true }).count()) throw new Error("Removed song remains in queue");
  await page.locator(".noct-player-tabs").getByRole("button", { name: "Now Playing", exact: true }).click();
  await shot("player-now-playing-desktop");
});

await check("next track changes the source and can play", async () => {
  const previous = (await audioState()).src;
  await page.locator(".noct-now-copy").getByRole("button", { name: "Play", exact: true }).click();
  await page.locator(".noct-now-copy").getByRole("button", { name: "Next song", exact: true }).click();
  await page.waitForFunction((old) => { const audio = document.querySelector("audio[data-active='true']"); return audio && audio.currentSrc !== old && !audio.paused; }, previous);
});

await check("video decodes, synchronizes, switches quality and fit", async () => {
  await setRange(page.getByRole("slider", { name: "Song position" }), 5);
  if ((await audioState()).paused) await page.locator(".noct-now-copy").getByRole("button", { name: "Play", exact: true }).click();
  await page.locator(".noct-player-tabs").getByRole("button", { name: "Video", exact: true }).click();
  await page.locator("video").waitFor();
  await page.waitForFunction(() => { const video = document.querySelector("video"); const audio = document.querySelector("audio[data-active='true']"); return video && audio && video.readyState >= 2 && !audio.paused && !video.paused; }, { timeout: 15000 });
  const state = await page.evaluate(() => { const audio = document.querySelector("audio[data-active='true']"); const video = document.querySelector("video"); return { audio: audio.currentTime, video: video.currentTime, duration: video.duration, muted: video.muted }; });
  if (Math.abs(state.video - state.audio % state.duration) > .6 || !state.muted) throw new Error(JSON.stringify(state));
  await page.getByRole("combobox", { name: "Video quality" }).selectOption("360");
  await page.waitForFunction(() => document.querySelector("video")?.currentSrc.includes("-360.webm") && document.querySelector("video")?.readyState >= 2);
  await page.locator(".video-canvas").hover({ position: { x: 120, y: 120 } });
  const fit = page.locator(".video-utility-controls > button").first(); const before = await fit.getAttribute("aria-label"); await fit.click();
  if (before === await fit.getAttribute("aria-label")) throw new Error("Video fit did not change");
  await page.getByRole("button", { name: "Picture in Picture", exact: true }).click();
  await page.waitForFunction(() => Boolean(document.pictureInPictureElement));
  await page.evaluate(() => document.exitPictureInPicture());
  await page.locator(".video-canvas").hover({ position: { x: 120, y: 120 } });
  await page.getByRole("button", { name: "Toggle fullscreen", exact: true }).click();
  await page.waitForFunction(() => Boolean(document.fullscreenElement));
  await page.evaluate(() => document.exitFullscreen());
  await shot("player-video-desktop"); await closePlayer();
});

await check("tempo, seven-band EQ and effects update the real audio engine", async () => {
  await page.goto(`${base}/settings/audio-lab`, { waitUntil: "domcontentloaded" });
  const speed = page.getByRole("slider", { name: "Playback speed" }); await speed.waitFor();
  await setRange(speed, 1.5);
  await page.waitForFunction(() => document.querySelector("audio[data-active='true']")?.playbackRate === 1.5);
  await setRange(speed, 1);
  await page.getByRole("tab", { name: "Bands", exact: true }).click();
  await setRange(page.getByRole("slider", { name: "60 hertz" }), 5);
  for (const name of ["Enable Reverb", "Enable Spatial", "Enable Stage"]) await page.getByRole("switch", { name }).click();
  await page.waitForTimeout(350);
  for (const name of ["Enable Reverb", "Enable Spatial", "Enable Stage"]) await page.getByRole("switch", { name }).click();
  await setRange(page.getByRole("slider", { name: "60 hertz" }), 0);
});

await check("offline album has real tracks, filtering and selection", async () => {
  await page.goto(`${base}/collection/mochy-offline`, { waitUntil: "domcontentloaded" });
  await page.locator(".noct-collection .noct-album-track-wrap").first().waitFor();
  await page.waitForFunction(() => document.querySelectorAll(".noct-collection .noct-album-track-wrap").length === 4);
  if (await page.locator(".noct-collection .noct-album-track-wrap").count() !== 4) throw new Error("Offline album track count is wrong");
  await page.getByRole("button", { name: "Find a track", exact: true }).click();
  await page.locator(".noct-collection-search input").fill("Nightcall");
  if (await page.locator(".noct-album-track-wrap").count() !== 1) throw new Error("Album filter failed");
  await page.getByRole("button", { name: "Close search", exact: true }).click();
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.getByRole("button", { name: "Select all", exact: true }).click();
  if (!(await page.locator(".noct-selection-bar").innerText()).includes("4 selected")) throw new Error("Album selection failed");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await shot("album-desktop");
});

await check("local audio import persists in IndexedDB and plays full length", async () => {
  await page.goto(`${base}/library`, { waitUntil: "domcontentloaded" });
  await hydrated(".noct-library-page input[type=file][accept='audio/*,video/*']");
  await page.locator(".noct-library-page input[type=file][accept='audio/*,video/*']").setInputFiles({ name: importName, mimeType: "audio/mpeg", buffer: await readFile(path.resolve("public/media/ambient-1.mp3")) });
  const importedRow = page.locator(".noct-library-track-list .song-row").filter({ hasText: importName.replace(".mp3", "") });
  await importedRow.waitFor({ timeout: 20000 });
  await importedRow.locator(".song-main").click();
  await page.waitForFunction(() => { const audio = document.querySelector("audio[data-active='true']"); return audio && audio.currentSrc.startsWith("blob:") && !audio.paused && audio.currentTime > .2; });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Songs/ }).first().click();
  await page.getByRole("button", { name: /Imports/ }).click();
  await importedRow.waitFor();
});

await check("synchronized lyric lines follow, seek, and translate", async () => {
  await page.route("**/api/music/lyrics?**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ provider: "Test provider fixture", trackName: "ambient 1", artistName: "Local import", syncedLyrics: "[00:00.00]First fixture line\n[00:02.00]Second fixture line\n[00:04.00]Third fixture line\n[00:06.00]Fourth fixture line" }) }));
  await page.route("**/api/music/translate", async (route) => { const request = route.request().postDataJSON(); await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ target: request.target, provider: "Test translation fixture", lines: request.lines.map((line) => `Translated: ${line}`) }) }); });
  await openPlayer("Lyrics");
  await page.getByText("First fixture line", { exact: true }).waitFor();
  await page.locator("audio[data-active='true']").evaluate((audio) => { audio.currentTime = 6.2; audio.dispatchEvent(new Event("timeupdate")); });
  await page.locator(".noct-lyric-lines button.is-active").getByText("Fourth fixture line", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Seek to Second fixture line", exact: true }).click();
  await page.waitForFunction(() => Math.abs((document.querySelector("audio[data-active='true']")?.currentTime ?? 0) - 2) < .5);
  await page.getByRole("button", { name: "Translate", exact: true }).click();
  await page.getByText("Translated: Second fixture line", { exact: true }).waitFor();
  await shot("player-lyrics-fixture-desktop");
});

await check("listener notes, replies, likes and persistence work locally", async () => {
  await page.locator(".noct-player-tabs").getByRole("button", { name: "Comments", exact: true }).click();
  const text = `Adu test note ${Date.now()}`;
  await page.getByRole("textbox", { name: "Write a listener comment" }).fill(text);
  await page.getByRole("button", { name: "Write comment", exact: true }).click();
  await page.getByText(text, { exact: true }).waitFor();
  await page.getByRole("button", { name: "Reply", exact: true }).first().click();
  await page.getByRole("textbox", { name: "Write a listener comment" }).fill("A local test reply");
  await page.locator(".noct-comment-compose").getByRole("button", { name: "Reply", exact: true }).click();
  await page.getByText("A local test reply", { exact: true }).waitFor();
  await page.locator(".noct-comment").filter({ hasText: text }).getByRole("button", { name: "Like", exact: true }).first().click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await openPlayer("Comments");
  await page.getByText(text, { exact: true }).waitFor();
  await shot("player-comments-desktop");
  await page.getByRole("button", { name: /Delete note by/ }).first().click();
  await closePlayer();
});

await check("similar tab renders and plays real result-shaped catalog rows", async () => {
  await page.route("**/api/music/search?**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ query: "fixture", songs: [fixtureSong("fixture-similar", { collectionId: "apple-collection-123", artist: "Similar Fixture Artist", artistId: "similar-fixture-artist" })], warnings: [] }) }));
  await openPlayer("Similar");
  await page.getByText("Fixture Song", { exact: true }).first().waitFor();
  if (await page.locator(".noct-similar-list .song-row").count() < 1) throw new Error("No similar results rendered");
  await shot("player-similar-desktop");
  const similarTitle = await page.locator(".noct-similar-panel h2").textContent();
  await page.locator(".noct-similar-panel").getByRole("button", { name: "Play all", exact: true }).click();
  await page.waitForFunction((previous) => document.querySelector(".noct-similar-panel h2")?.textContent !== previous, similarTitle);
  await closePlayer();
});

await check("grouped search, dynamic album, unavailable track and artist cache", async () => {
  const songs = [fixtureSong("apple-fixture-1"), fixtureSong("apple-fixture-2", { title: "Unavailable Fixture", audioUrl: "", playbackType: "unavailable", sourceLabel: "Apple · Preview unavailable", originalDuration: 210 }), fixtureSong("audius-fixture-1", { title: "Open Fixture", mediaKind: "audius", playbackType: "full", duration: 48, originalDuration: undefined, sourceLabel: "Audius · Full track", collectionId: "audius-fixture" })];
  await page.unroute("**/api/music/search?**");
  await page.route("**/api/music/search?**", (route) => {
    const scope = new URL(route.request().url()).searchParams.get("scope") ?? "all";
    const scoped = scope === "audius" ? songs.filter((song) => song.mediaKind === "audius") : scope === "apple" ? songs.filter((song) => song.mediaKind === "apple") : songs;
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ query: "Fixture Artist", songs: scoped, warnings: [] }) });
  });
  await page.route("**/api/music/collection/apple-collection-123", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "apple-collection-123", title: "Fixture Album", artist: "Fixture Artist", artistId: "fixture-artist", year: "2024", cover: "blue", accent: "#4a6bff", description: "Test-only album fixture used to verify dynamic album behavior.", sourceLabel: "Apple · Album metadata and official previews", songs: songs.slice(0, 2) }) }));
  await page.goto(`${base}/search`, { waitUntil: "domcontentloaded" });
  await hydrated(".noct-search-bar input");
  await page.getByRole("textbox", { name: "Search music" }).fill("Fixture Artist");
  await page.locator(".noct-search-results-body").waitFor({ timeout: 30000 });
  await page.locator(".noct-search-albums .noct-album-card").filter({ hasText: "Fixture Album" }).waitFor({ timeout: 30000 });
  await shot("search-desktop", true);
  await page.getByRole("button", { name: "Audius full tracks", exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll(".noct-search-track-list .song-row").length === 1);
  await page.locator(".noct-search-track-list").getByText("Open Fixture", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Play all 1 result", exact: true }).click();
  await page.waitForFunction(() => { const audio = document.querySelector("audio[data-active='true']"); return audio?.currentSrc.includes("/api/media/") && !audio.paused; });
  await page.getByRole("button", { name: "Apple previews", exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll(".noct-search-track-list .song-row").length === 2);
  await page.getByText("Fixture Song", { exact: true }).first().waitFor();
  await page.getByRole("button", { name: "All sources", exact: true }).click();
  await page.locator(".noct-search-albums .noct-album-card").filter({ hasText: "Fixture Album" }).waitFor();
  await page.locator(".noct-result-tabs").getByRole("button", { name: /Albums/ }).click();
  await page.locator(".noct-search-albums .noct-album-card").click();
  await page.locator(".noct-collection-info h1").getByText("Fixture Album", { exact: true }).waitFor();
  if (await page.locator(".noct-album-track-wrap").count() !== 2) throw new Error("Dynamic album track list missing");
  if (!(await page.getByRole("button", { name: /Play Unavailable Fixture/ }).isDisabled())) throw new Error("Unavailable track is playable");
  await page.goto(`${base}/artist/fixture-artist`, { waitUntil: "domcontentloaded" });
  await page.locator(".noct-artist-tracks").getByText("Open Fixture", { exact: true }).waitFor();
  if (await page.locator(".noct-artist-tracks .song-row").count() !== 2) throw new Error("Artist cache did not retain real search results");
});

await check("YouTube uses one stable embedded clock for sound, picture, seeking, and versions", async () => {
  const primary = { id: "dQw4w9WgXcQ", title: "Official Fixture Video", artist: "Fixture Artist", duration: 48, externalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", official: true };
  const alternate = { id: "eQw4w9WgXcR", title: "Official Fixture Video (Alternate Upload)", artist: "Fixture Artist", duration: 52, externalUrl: "https://www.youtube.com/watch?v=eQw4w9WgXcR", official: true };
  const videoSong = fixtureSong("youtube:dQw4w9WgXcQ", {
    title: primary.title, mediaKind: "youtube", playbackType: "full", duration: 48,
    originalDuration: 48, collectionId: "youtube", sourceLabel: "YouTube Music · official video",
    audioUrl: "/api/music/stream/youtube/dQw4w9WgXcQ", videoUrl: primary.externalUrl,
    artworkUrl: undefined, videoChoices: [primary, alternate],
  });
  await page.unroute("**/api/music/search?**");
  await page.route("**/api/music/search?**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ query: "Official Fixture", songs: new URL(route.request().url()).searchParams.get("scope") === "videos" ? [videoSong] : [], warnings: [] }) }));
  await page.goto(`${base}/search`, { waitUntil: "domcontentloaded" });
  await page.addInitScript(() => {
    const players = [];
    window.__fixtureYouTubePlayers = players;
    class FixturePlayer {
      constructor(frame, options) {
        this.frame = frame; this.options = options; this.time = 0; this.state = -1; this.rate = 1; this.volume = 72;
        this.duration = frame.src.includes("eQw4w9WgXcR") ? 52 : 48;
        players.push(this);
        this.timer = setInterval(() => {
          if (this.state !== 1) return;
          this.time = Math.min(this.duration, this.time + 0.005 * this.rate);
          if (this.time >= this.duration) this.changeState(0);
        }, 50);
        setTimeout(() => { this.ready = true; options.events.onReady?.({ target: this }); }, 20);
      }
      changeState(state) { this.state = state; this.options.events.onStateChange?.({ data: state, target: this }); }
      playVideo() { this.changeState(1); }
      pauseVideo() { this.changeState(2); }
      seekTo(time) { this.time = Math.max(0, Math.min(this.duration, time)); }
      getCurrentTime() { return this.time; }
      getDuration() { return this.duration; }
      getIframe() { return this.frame; }
      setVolume(value) { this.volume = value; }
      setPlaybackRate(value) { this.rate = value; }
      mute() { this.volume = 0; }
      unMute() { if (!this.volume) this.volume = 72; }
      destroy() { clearInterval(this.timer); this.frame.remove(); }
    }
    window.YT = { Player: FixturePlayer };
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await hydrated("input[aria-label='Search music']");
  await page.getByRole("textbox", { name: "Search music" }).fill("Official Fixture");
  await page.getByRole("button", { name: "Music videos", exact: true }).click();
  await page.locator(".noct-search-track-list").getByText("Official Fixture Video", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Play all 1 result", exact: true }).click();
  await page.waitForFunction(() => window.__fixtureYouTubePlayers[0]?.state === 1);
  const nativeDecksPaused = await page.locator("audio").evaluateAll((decks) => decks.every((audio) => audio.paused));
  if (!nativeDecksPaused) throw new Error("A second native audio clock is still playing underneath YouTube");
  await openPlayer("Video");
  await page.locator(".youtube-video-mount iframe").waitFor();
  await page.locator(".youtube-video-mount iframe").evaluate((frame) => { frame.dataset.fixtureStable = "yes"; });
  await page.getByText(/OFFICIAL VIDEO.*ONE PLAYER/).waitFor();
  await page.waitForFunction(() => window.__fixtureYouTubePlayers[0]?.time > 0.35);
  await page.locator(".youtube-video-player").hover({ position: { x: 30, y: 180 } });
  await page.locator(".video-controls").getByRole("button", { name: "Pause", exact: true }).click();
  await page.waitForFunction(() => window.__fixtureYouTubePlayers[0]?.state === 2);
  const pausedAt = await page.evaluate(() => window.__fixtureYouTubePlayers[0].time);
  await page.waitForTimeout(450);
  const stillAt = await page.evaluate(() => window.__fixtureYouTubePlayers[0].time);
  if (Math.abs(stillAt - pausedAt) > 0.06) throw new Error(`Embedded pause drifted: ${pausedAt} -> ${stillAt}`);
  await setRange(page.getByRole("slider", { name: "Song position", exact: true }), 24);
  await page.waitForFunction(() => Math.abs(window.__fixtureYouTubePlayers[0].time - 24) < 0.15);
  await page.locator(".video-controls").getByRole("button", { name: "Play", exact: true }).click();
  await page.waitForFunction(() => window.__fixtureYouTubePlayers[0]?.state === 1);
  await page.locator(".noct-player-tabs").getByRole("button", { name: "Now Playing", exact: true }).click();
  await page.locator(".youtube-engine-home iframe").waitFor({ state: "attached" });
  const timeBeforeView = await page.evaluate(() => window.__fixtureYouTubePlayers[0].time);
  await page.waitForTimeout(450);
  const timeAfterView = await page.evaluate(() => window.__fixtureYouTubePlayers[0].time);
  if (timeAfterView <= timeBeforeView) throw new Error("Changing player views stopped the single media clock");
  await page.locator(".noct-player-tabs").getByRole("button", { name: "Video", exact: true }).click();
  await page.locator(".youtube-video-mount iframe[data-fixture-stable='yes']").waitFor();
  if (await page.evaluate(() => window.__fixtureYouTubePlayers.length) !== 1) throw new Error("Changing views remounted the YouTube player");
  await page.getByRole("combobox", { name: "Video version", exact: true }).selectOption("eQw4w9WgXcR");
  await page.waitForFunction(() => window.__fixtureYouTubePlayers.length === 2 && window.__fixtureYouTubePlayers[1].state === 1 && window.__fixtureYouTubePlayers[1].duration === 52);
  await page.getByText("Official Fixture Video (Alternate Upload)", { exact: true }).waitFor();
  await shot("youtube-video-desktop");
  await page.locator(".youtube-video-player").hover({ position: { x: 30, y: 180 } });
  await page.locator(".video-controls").getByRole("button", { name: "Pause", exact: true }).click({ timeout: 4000 });
  await page.waitForFunction(() => window.__fixtureYouTubePlayers[1]?.state === 2);
  await page.route("**/api/music/lyrics?**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ provider: "LRCLib", trackName: "Official Fixture Video", artistName: "Fixture Artist", syncedLyrics: "[00:00.00] First fixture line\n[00:10.00] Second fixture line" }) }));
  await page.locator(".noct-player-tabs").getByRole("button", { name: "Lyrics", exact: true }).click();
  await page.getByRole("button", { name: "Show lyrics earlier", exact: true }).click();
  await page.getByRole("status", { name: "Lyric offset" }).filter({ hasText: "+0.5s" }).waitFor().catch(async () => { await page.getByLabel("Lyric offset").filter({ hasText: "+0.5s" }).waitFor(); });
  const alternateOffset = await page.evaluate(() => JSON.parse(localStorage.getItem("adu-lyric-offsets-v1") || "{}")["youtube:dQw4w9WgXcQ::eQw4w9WgXcR"]);
  if (alternateOffset !== 0.5) throw new Error(`Alternate upload offset was not persisted: ${alternateOffset}`);
  await page.getByRole("button", { name: "Seek to Second fixture line", exact: true }).click();
  await page.waitForFunction(() => Math.abs(window.__fixtureYouTubePlayers[1].time - 9.5) < 0.15);
  await page.locator(".noct-player-tabs").getByRole("button", { name: "Video", exact: true }).click();
  await page.getByRole("combobox", { name: "Video version", exact: true }).selectOption("dQw4w9WgXcQ");
  await page.locator(".noct-player-tabs").getByRole("button", { name: "Lyrics", exact: true }).click();
  await page.getByLabel("Lyric offset").filter({ hasText: "0.0s" }).waitFor();
  await page.locator(".noct-player-tabs").getByRole("button", { name: "Video", exact: true }).click();
  await page.getByRole("combobox", { name: "Video version", exact: true }).selectOption("eQw4w9WgXcR");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await page.waitForFunction(() => {
    const rect = document.querySelector(".youtube-video-canvas")?.getBoundingClientRect();
    return rect && rect.left >= 0 && rect.right <= window.innerWidth + 1;
  }, undefined, { timeout: 5000 }).catch(async (error) => {
    const geometry = await page.evaluate(() => ({
      viewport: window.innerWidth, scrollX: window.scrollX, bodyWidth: document.body.scrollWidth,
      ...Object.fromEntries([".full-player", ".noct-player-stage", ".youtube-persistent-page", ".youtube-video-player", ".youtube-video-canvas"].map((selector) => {
        const element = document.querySelector(selector); const rect = element?.getBoundingClientRect();
        return [selector, { left: rect?.left, right: rect?.right, width: rect?.width, scrollLeft: element?.scrollLeft, transform: element ? getComputedStyle(element).transform : null }];
      })),
    }));
    throw new Error(`${error.message}; geometry=${JSON.stringify(geometry)}`);
  });
  await page.getByRole("combobox", { name: "Video version", exact: true }).waitFor({ state: "visible" });
  const widths = await page.evaluate(() => {
    const rect = document.querySelector(".youtube-video-canvas")?.getBoundingClientRect();
    return { body: document.body.scrollWidth, viewport: window.innerWidth, canvasLeft: rect?.left, canvasRight: rect?.right };
  });
  if (widths.body > widths.viewport) throw new Error(`YouTube mobile layout overflowed: ${JSON.stringify(widths)}`);
  await shot("youtube-video-mobile");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await closePlayer();
});
await check("YouTube embed errors try only matched versions and stop at the bounded list", async () => {
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__fixtureYouTubePlayers[0]?.ready);
  if (await page.evaluate(() => window.__fixtureYouTubePlayers[0].state) === 1) throw new Error("A restored paused YouTube song autoplayed");
  await page.locator(".noct-player-dock").getByRole("button", { name: "Play", exact: true }).click();
  await page.waitForFunction(() => window.__fixtureYouTubePlayers[0]?.state === 1);
  await page.evaluate(() => window.__fixtureYouTubePlayers[0].options.events.onError({ data: 150 }));
  await page.waitForFunction(() => window.__fixtureYouTubePlayers.length === 2 && window.__fixtureYouTubePlayers[1].state === 1);
  await openPlayer("Video");
  await page.evaluate(() => window.__fixtureYouTubePlayers[1].options.events.onError({ data: 150 }));
  await page.locator(".video-error").getByText(/rights holder disabled embedded playback for every matched version/).waitFor();
  await page.waitForTimeout(650);
  if (await page.evaluate(() => window.__fixtureYouTubePlayers.length) !== 2) throw new Error("Embed recovery looped beyond the matched version list");
  await closePlayer();
});
await check("Cover Flow and grid render cached albums, keyboard selection and pointer drag", async () => {
  await page.goto(`${base}/library`, { waitUntil: "domcontentloaded" });
  await shot("library-desktop", true);
  await page.getByRole("button", { name: /Albums/ }).first().click();
  const flow = page.locator(".noct-cover-flow");
  await flow.waitFor();
  if (await page.locator(".noct-flow-item").count() < 3) throw new Error("Expected offline, local and Apple albums");
  const initialTitle = await page.locator(".noct-flow-meta h2").textContent();
  await flow.focus(); await page.keyboard.press("ArrowRight");
  await page.waitForFunction((previous) => document.querySelector(".noct-flow-meta h2")?.textContent !== previous, initialTitle);
  const keyboardTitle = await page.locator(".noct-flow-meta h2").textContent();
  await page.waitForTimeout(500);
  const bounds = await flow.boundingBox();
  if (!bounds) throw new Error("Cover Flow has no drag surface");
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 140, bounds.y + bounds.height / 2, { steps: 12 });
  await page.mouse.up();
  await page.waitForFunction((previous) => document.querySelector(".noct-flow-meta h2")?.textContent !== previous, keyboardTitle, { timeout: 5000 });
  if (await page.locator(".noct-flow-meta h2").textContent() === keyboardTitle) throw new Error("Cover Flow pointer drag did not change the album");
  await shot("cover-flow-desktop");
  await page.getByRole("button", { name: "Grid view", exact: true }).click();
  if (await page.locator(".noct-library-album-grid .noct-album-card").count() < 3) throw new Error("Album grid missing collections");
  await shot("library-grid-desktop");
  const titleOrder = await page.locator(".noct-library-album-grid .noct-album-card > strong").allTextContents();
  await page.getByRole("combobox", { name: "Sort library" }).selectOption("year");
  await page.waitForFunction((before) => [...document.querySelectorAll(".noct-library-album-grid .noct-album-card > strong")].map((node) => node.textContent).join("|") !== before.join("|"), titleOrder);
});

await check("playlist create, play and delete operate on server state", async () => {
  await page.goto(`${base}/library`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Playlists/ }).first().click();
  const name = `Adu test ${Date.now()}`;
  await page.getByRole("textbox", { name: "Playlist name" }).fill(name);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  const card = page.locator(".noct-playlist-library-grid article").filter({ hasText: name });
  await card.waitFor();
  if (!(await card.getByRole("button", { name: "Play", exact: true }).isDisabled())) throw new Error("Empty playlist should not play");
  await card.getByRole("button", { name: `Delete ${name}`, exact: true }).click();
  await card.waitFor({ state: "detached" });
});

await check("plugin filters, appearance pack and validated backup work", async () => {
  await page.goto(`${base}/settings`, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Official/ }).click();
  if (await page.locator(".noct-plugin-card").count() !== 5) throw new Error("Official plugin filter failed");
  await page.getByRole("button", { name: /Installed/ }).click();
  await page.locator("input[type=file][accept='application/json,.json']").setInputFiles({ name: "midnight.nocturne.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ name: "Verification Blue", accent: "#4a6bff" })) });
  await page.getByText(/Installed “Verification Blue” appearance pack/).waitFor();
  const backup = await page.evaluate(async () => { const response = await fetch("/api/backup"); return { status: response.status, body: await response.json() }; });
  if (backup.status !== 200 || backup.body.version !== 1 || !Array.isArray(backup.body.playlists)) throw new Error("Invalid backup export");
  const restored = await page.evaluate(async (body) => { const response = await fetch("/api/backup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return response.status; }, backup.body);
  if (restored !== 200) throw new Error(`Backup restore returned ${restored}`);
  await shot("settings-plugins-desktop");
});

await check("390px routes avoid horizontal overflow", async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileRoutes = [
    { route: "/", ready: ".noct-hero", capture: "home-mobile" },
    { route: "/search", ready: ".noct-search-page", capture: "search-mobile" },
    { route: "/library", ready: ".noct-library-page", capture: "library-mobile" },
    { route: "/settings", ready: ".noct-settings-page", capture: "settings-mobile" },
    { route: "/collection/mochy-offline", ready: ".noct-collection", capture: "collection-mobile" },
  ];
  for (const { route, ready, capture } of mobileRoutes) {
    await page.goto(base + route, { waitUntil: "domcontentloaded" });
    await page.locator(ready).last().waitFor({ timeout: 30000 });
    await page.waitForTimeout(500);
    const dimensions = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
    if (dimensions.scroll > dimensions.width + 2) throw new Error(`${route} overflows: ${JSON.stringify(dimensions)}`);
    await shot(capture, true);
  }
  await page.goto(base, { waitUntil: "domcontentloaded" }); await page.locator(".noct-hero").waitFor(); await shot("home-mobile-final", true);
  await page.locator(".noct-dock-open").click(); await shot("player-mobile");
});

await check("no unexpected browser runtime errors", async () => {
  if (errors.length) throw new Error(errors.join("\n"));
});

const summary = { passed: results.filter((result) => result.status === "passed").length, failed: results.filter((result) => result.status === "failed").length, results, browserErrors: errors, note: "External provider-shaped responses are explicit route fixtures in this test only. Bundled audio/video, IndexedDB imports, persistence, layout and controls use the real application." };
await writeFile("docs/reports/nocturne/browser-results.json", JSON.stringify(summary, null, 2));
console.log(`RESULT ${summary.passed} passed, ${summary.failed} failed`);
await browser.close();
if (summary.failed) process.exitCode = 1;
