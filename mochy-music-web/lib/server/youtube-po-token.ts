import { Worker } from "node:worker_threads";
// Keep these runtime packages in Vercel's traced output for the isolated worker.
import { JSDOM } from "jsdom";
import { BotGuardClient, getChallenge } from "bgutils-js/botguard";
import { WebPoMinter } from "bgutils-js/webpo";
import { buildURL, getHeaders, USER_AGENT } from "bgutils-js/utils";
void [JSDOM, BotGuardClient, getChallenge, WebPoMinter, buildURL, getHeaders, USER_AGENT];

const MINT_COOLDOWN_MS = 5 * 60 * 1000;
// BGUtils' supported Node setup needs browser globals throughout the mint callback's life.
// A dedicated worker contains them; changing globalThis in Next's server would corrupt SSR.
const WORKER_SOURCE = String.raw`
(async () => {
const { parentPort } = await import("node:worker_threads");
const { JSDOM } = await import("jsdom");
const { BotGuardClient, getChallenge } = await import("bgutils-js/botguard");
const { WebPoMinter } = await import("bgutils-js/webpo");
const { buildURL, getHeaders, USER_AGENT } = await import("bgutils-js/utils");
const REQUEST_KEY = "O43z0dpjhgX20SCx4KAo";
const COOLDOWN = 5 * 60 * 1000;
let minterPromise = null;
let minterExpiresAt = 0;
let mintFailedUntil = 0;

async function createMinter() {
  let stage = "browser setup";
  try {
    const dom = new JSDOM('<!DOCTYPE html><html lang="en"><head><title></title></head><body></body></html>', {
      url: "https://www.youtube.com/",
      referrer: "https://www.youtube.com/",
      userAgent: USER_AGENT,
    });
    Object.assign(globalThis, {
      window: dom.window,
      document: dom.window.document,
      location: dom.window.location,
      origin: dom.window.origin,
    });
    Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true, writable: true });
    stage = "challenge request";
    const challenge = await getChallenge({
      requestKey: REQUEST_KEY,
      fetchFunction: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15000) }),
    });
    const interpreterJavascript = challenge.interpreterJavascript?.privateDoNotAccessOrElseSafeScriptWrappedValue;
    if (!interpreterJavascript || !challenge.program || !challenge.globalName) throw new Error("BotGuard challenge is incomplete");
    stage = "interpreter";
    new Function(interpreterJavascript)();
    stage = "BotGuard load";
    const botGuard = await BotGuardClient.create({ program: challenge.program, globalName: challenge.globalName, globalObject: globalThis });
    const webPoSignalOutput = [];
    stage = "BotGuard snapshot";
    const botguardResponse = await botGuard.snapshot({ webPoSignalOutput }, 8000);
    stage = "integrity request";
    const integrityResponse = await fetch(buildURL("GenerateIT", true), {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify([REQUEST_KEY, botguardResponse]),
      signal: AbortSignal.timeout(15000),
    });
    if (!integrityResponse.ok) throw new Error("integrity HTTP " + integrityResponse.status);
    const [integrityToken, estimatedTtlSecs, mintRefreshThreshold, websafeFallbackToken] = await integrityResponse.json();
    stage = "minter creation";
    const minter = await WebPoMinter.create({ integrityToken, estimatedTtlSecs, mintRefreshThreshold, websafeFallbackToken }, webPoSignalOutput);
    const ttlMs = Math.max(1000, Math.min(estimatedTtlSecs || 21600, 21600) * 800);
    return { minter, ttlMs };
  } catch (error) {
    throw new Error(stage + ": " + (error instanceof Error ? error.message : String(error)));
  }
}

async function getMinter() {
  if (Date.now() < mintFailedUntil) throw new Error("WebPO minting is cooling down");
  if (!minterPromise || Date.now() >= minterExpiresAt) {
    minterPromise = createMinter().then(({ minter, ttlMs }) => {
      minterExpiresAt = Date.now() + ttlMs;
      return minter;
    }).catch((error) => {
      minterPromise = null;
      mintFailedUntil = Date.now() + COOLDOWN;
      throw error;
    });
  }
  return minterPromise;
}

parentPort.on("message", async ({ id, contentBinding }) => {
  try {
    const minter = await getMinter();
    const token = await minter.mintAsWebsafeString(contentBinding);
    parentPort.postMessage({ id, token });
  } catch (error) {
    minterPromise = null;
    mintFailedUntil = Date.now() + COOLDOWN;
    parentPort.postMessage({ id, error: error instanceof Error ? error.message.slice(0, 180) : "mint failed" });
  }
});
})().catch((error) => { throw error; });
`;

type PendingMint = { resolve: (token: string) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> };
let worker: Worker | null = null;
let workerFailedUntil = 0;
let requestId = 0;
const pending = new Map<number, PendingMint>();

function rejectPending(error: Error) {
  for (const operation of pending.values()) {
    clearTimeout(operation.timer);
    operation.reject(error);
  }
  pending.clear();
}

function stopWorker(error: Error) {
  worker?.terminate().catch(() => undefined);
  worker = null;
  workerFailedUntil = Date.now() + MINT_COOLDOWN_MS;
  rejectPending(error);
}

function tokenWorker() {
  if (worker) return worker;
  if (Date.now() < workerFailedUntil) throw new Error("WebPO worker is cooling down");
  const instance = new Worker(WORKER_SOURCE, { eval: true, name: "mochy-youtube-webpo" });
  instance.on("message", (message: { id?: number; token?: string; error?: string }) => {
    if (typeof message.id !== "number") return;
    const operation = pending.get(message.id);
    if (!operation) return;
    pending.delete(message.id);
    clearTimeout(operation.timer);
    if (typeof message.token === "string" && message.token) operation.resolve(message.token);
    else {
      operation.reject(new Error(`YouTube WebPO token unavailable (${message.error || "mint failed"})`));
      stopWorker(new Error("YouTube WebPO minting is cooling down"));
    }
  });
  instance.on("error", (error) => stopWorker(new Error(`YouTube WebPO worker failed (${error.message.slice(0, 100)})`)));
  instance.on("exit", (code) => {
    if (worker !== instance) return;
    worker = null;
    if (code !== 0 || pending.size) {
      workerFailedUntil = Date.now() + MINT_COOLDOWN_MS;
      rejectPending(new Error(`YouTube WebPO worker exited (${code})`));
    }
  });
  instance.unref();
  worker = instance;
  return instance;
}

/** Mint a token without exposing its value to logs, diagnostics, or client code. */
export async function mintYoutubePoToken(contentBinding: string) {
  if (!contentBinding || contentBinding.length > 256) throw new Error("Invalid WebPO content binding");
  const instance = tokenWorker();
  const id = ++requestId;
  return new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => stopWorker(new Error("YouTube WebPO token timed out")), 40_000);
    pending.set(id, { resolve, reject, timer });
    try {
      instance.postMessage({ id, contentBinding });
    } catch (error) {
      clearTimeout(timer);
      pending.delete(id);
      reject(new Error(`YouTube WebPO request failed (${error instanceof Error ? error.message.slice(0, 100) : "post failed"})`));
    }
  });
}
