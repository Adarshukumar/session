import vm from "node:vm";
import { JSDOM } from "jsdom";
import { BotGuardClient, getChallenge } from "bgutils-js/botguard";
import { WebPoMinter } from "bgutils-js/webpo";
import { buildURL, getHeaders, USER_AGENT } from "bgutils-js/utils";
import type { WebPoSignalOutput } from "bgutils-js/shared-types";

const REQUEST_KEY = "O43z0dpjhgX20SCx4KAo";
const MINT_COOLDOWN_MS = 5 * 60 * 1000;
let minterPromise: Promise<WebPoMinter> | null = null;
let minterExpiresAt = 0;
let mintFailedUntil = 0;

async function within<T>(operation: Promise<T>, milliseconds: number, label: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} timed out`)), milliseconds); }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function createMinter() {
  const dom = new JSDOM("<!DOCTYPE html><html lang=\"en\"><head><title></title></head><body></body></html>", {
    url: "https://www.youtube.com/",
    referrer: "https://www.youtube.com/",
    userAgent: USER_AGENT,
  });
  const globalObject = vm.createContext(dom.window as unknown as vm.Context);
  const challenge = await getChallenge({
    requestKey: REQUEST_KEY,
    fetchFunction: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15_000) }),
  });
  const interpreterJavascript = challenge.interpreterJavascript?.privateDoNotAccessOrElseSafeScriptWrappedValue;
  if (!interpreterJavascript || !challenge.program || !challenge.globalName) throw new Error("BotGuard challenge is incomplete");
  new vm.Script(interpreterJavascript).runInContext(globalObject, { timeout: 5_000 });
  const botGuard = await BotGuardClient.create({ program: challenge.program, globalName: challenge.globalName, globalObject });
  const webPoSignalOutput: WebPoSignalOutput = [];
  const botguardResponse = await botGuard.snapshot({ webPoSignalOutput }, 8_000);
  const integrityResponse = await fetch(buildURL("GenerateIT", true), {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify([REQUEST_KEY, botguardResponse]),
    signal: AbortSignal.timeout(15_000),
  });
  if (!integrityResponse.ok) throw new Error(`WebPO integrity request failed (${integrityResponse.status})`);
  const [integrityToken, estimatedTtlSecs, mintRefreshThreshold, websafeFallbackToken] = await integrityResponse.json() as [string, number, number, string];
  const minter = await WebPoMinter.create({ integrityToken, estimatedTtlSecs, mintRefreshThreshold, websafeFallbackToken }, webPoSignalOutput);
  const ttlMs = Math.max(1_000, Math.min(estimatedTtlSecs || 21_600, 21_600) * 800);
  return { minter, ttlMs };
}

async function getMinter() {
  if (Date.now() < mintFailedUntil) throw new Error("WebPO minting is cooling down");
  if (!minterPromise || Date.now() >= minterExpiresAt) {
    minterPromise = within(createMinter(), 25_000, "WebPO initialization")
      .then(({ minter, ttlMs }) => {
        minterExpiresAt = Date.now() + ttlMs;
        return minter;
      })
      .catch((error) => {
        minterPromise = null;
        mintFailedUntil = Date.now() + MINT_COOLDOWN_MS;
        throw error;
      });
  }
  return minterPromise;
}

/** Mint a token without exposing its value to logs, URLs in diagnostics, or client code. */
export async function mintYoutubePoToken(contentBinding: string) {
  if (!contentBinding || contentBinding.length > 256) throw new Error("Invalid WebPO content binding");
  try {
    const minter = await getMinter();
    return await within(minter.mintAsWebsafeString(contentBinding), 8_000, "WebPO mint");
  } catch (error) {
    minterPromise = null;
    mintFailedUntil = Date.now() + MINT_COOLDOWN_MS;
    throw new Error(`YouTube WebPO token unavailable (${error instanceof Error ? error.message.slice(0, 100) : "mint failed"})`);
  }
}
