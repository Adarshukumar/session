import { getRandomValues, subtle } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { YT, type Innertube, type IRawResponse } from "youtubei.js";
import {
  CompressionType, OnesieHeader, OnesieHeaderType, OnesieInnertubeRequest,
  OnesieInnertubeResponse, OnesieProxyStatus, OnesieRequest, UMPPartId,
} from "googlevideo/protos";
import { UmpReader } from "googlevideo/ump";
import { base64ToU8, concatenateChunks } from "googlevideo/utils";

const WEB_CLIENT = {
  name: "WEB",
  id: 1,
  version: "2.20260708.00.00",
  userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0",
};
type ClientConfig = { clientKeyData: Uint8Array; encryptedClientKey: Uint8Array; onesieUstreamerConfig: Uint8Array; baseUrl: string };
let configPromise: Promise<ClientConfig> | null = null;
let configExpiresAt = 0;

async function getClientConfig() {
  if (configPromise && Date.now() < configExpiresAt) return configPromise;
  configPromise = (async () => {
    const response = await fetch("https://www.youtube.com/tv_config?action_get_config=true&client=lb4&theme=cl", {
      headers: { "User-Agent": "Mozilla/5.0 (ChromiumStylePlatform) Cobalt/Version" }, signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`TV config HTTP ${response.status}`);
    const text = await response.text();
    if (!text.startsWith(")]}")) throw new Error("Invalid TV config response");
    const config = JSON.parse(text.slice(4)).webPlayerContextConfig?.WEB_PLAYER_CONTEXT_CONFIG_ID_LIVING_ROOM_WATCH?.onesieHotConfig;
    if (!config?.clientKey || !config?.encryptedClientKey || !config?.onesieUstreamerConfig || !config?.baseUrl) throw new Error("Incomplete Onesie config");
    return {
      clientKeyData: base64ToU8(config.clientKey), encryptedClientKey: base64ToU8(config.encryptedClientKey),
      onesieUstreamerConfig: base64ToU8(config.onesieUstreamerConfig), baseUrl: config.baseUrl,
    };
  })();
  configExpiresAt = Date.now() + 30 * 60 * 1000;
  try { return await configPromise; } catch (error) { configPromise = null; throw error; }
}

async function encryptRequest(clientKey: Uint8Array, data: Uint8Array) {
  if (clientKey.length !== 32) throw new Error("Invalid Onesie client key");
  const iv = getRandomValues(new Uint8Array(16));
  const aesKey = await subtle.importKey("raw", clientKey.slice(0, 16) as BufferSource, { name: "AES-CTR", length: 128 }, false, ["encrypt"]);
  const encrypted = new Uint8Array(await subtle.encrypt({ name: "AES-CTR", counter: iv as BufferSource, length: 128 }, aesKey, data as BufferSource));
  const hmacKey = await subtle.importKey("raw", clientKey.slice(16, 32) as BufferSource, { name: "HMAC", hash: { name: "SHA-256" } }, false, ["sign"]);
  const hmac = new Uint8Array(await subtle.sign("HMAC", hmacKey, new Uint8Array([...encrypted, ...iv]) as BufferSource));
  return { encrypted, hmac, iv };
}

async function playerRequest(youtube: Innertube, videoId: string, config: ClientConfig, poToken?: string) {
  const visitorData = youtube.session.context.client.visitorData;
  const context = {
    client: {
      hl: "en", gl: "US", clientName: WEB_CLIENT.name, clientVersion: WEB_CLIENT.version,
      userAgent: WEB_CLIENT.userAgent, ...(visitorData ? { visitorData } : {}),
    },
    user: {},
  };
  const request: Record<string, unknown> = {
    context, videoId, contentCheckOk: true, racyCheckOk: true,
    playbackContext: { contentPlaybackContext: { vis: 0, splay: false, lactMilliseconds: "-1", signatureTimestamp: youtube.session.player?.signature_timestamp } },
  };
  if (poToken) request.serviceIntegrityDimensions = { poToken };
  const innerRequest = OnesieInnertubeRequest.encode({
    url: "https://youtubei.googleapis.com/youtubei/v1/player?key=AIzaSyDCU8hByM-4DrUqRUYnGn-3llEO78bcxq8",
    headers: [
      { name: "Content-Type", value: "application/json" }, { name: "User-Agent", value: WEB_CLIENT.userAgent },
      ...(visitorData ? [{ name: "X-Goog-Visitor-Id", value: visitorData }] : []),
    ],
    body: JSON.stringify(request), proxiedByTrustedBandaid: true, skipResponseEncryption: true,
  }).finish();
  const { encrypted, hmac, iv } = await encryptRequest(config.clientKeyData, innerRequest);
  const body = OnesieRequest.encode({
    urls: [],
    innertubeRequest: {
      iv, hmac, enableCompression: true, encryptedClientKey: config.encryptedClientKey,
      encryptedOnesieInnertubeRequest: encrypted, serializeResponseAsJson: true,
      ustreamerFlags: { sendVideoPlaybackConfig: false },
    },
    streamerContext: {
      sabrContexts: [], unsentSabrContexts: [], clientInfo: { clientName: WEB_CLIENT.id, clientVersion: WEB_CLIENT.version },
      ...(poToken ? { poToken: base64ToU8(poToken) } : {}),
    },
    bufferedRanges: [], onesieUstreamerConfig: config.onesieUstreamerConfig,
  }).finish();
  const redirector = await fetch(`https://redirector.googlevideo.com/initplayback?source=youtube&itag=0&pvi=0&pai=0&owc=yes&cmo:sensitive_content=yes&alr=yes&id=${Math.round(Math.random() * 1E5)}`, { signal: AbortSignal.timeout(15_000) });
  if (!redirector.ok) throw new Error(`redirector HTTP ${redirector.status}`);
  const redirectorUrl = await redirector.text();
  if (!redirectorUrl.startsWith("https://") || !redirectorUrl.includes("/initplayback")) throw new Error("Invalid media redirector");
  const encodedId = [...base64ToU8(videoId)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  const url = `${redirectorUrl.split("/initplayback")[0]}${config.baseUrl}&id=${encodedId}&cmo:sensitive_content=yes&opr=1&osts=0&por=1&rn=0`;
  const response = await fetch(url, {
    method: "POST", headers: { Accept: "*/*", "Content-Type": "application/octet-stream", Referer: "https://www.youtube.com/" },
    body: body as BodyInit, signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Onesie HTTP ${response.status}`);
  let playerHeader: OnesieHeader | undefined;
  let playerData: Uint8Array | undefined;
  let previousHeader: OnesieHeader | undefined;
  const reader = new UmpReader({
    onPart: (type, data) => {
      if (type === UMPPartId.ONESIE_HEADER) previousHeader = OnesieHeader.decode(concatenateChunks(data.chunks));
      if (type === UMPPartId.ONESIE_DATA) {
        if (previousHeader?.type === OnesieHeaderType.ONESIE_PLAYER_RESPONSE) {
          playerHeader = previousHeader;
          playerData = concatenateChunks(data.chunks);
        }
        previousHeader = undefined;
      }
    },
  });
  if (!response.body) throw new Error("Missing Onesie response body");
  const streamReader = response.body.getReader();
  while (true) {
    const { done, value } = await streamReader.read();
    if (done) break;
    await reader.feed(value);
  }
  if (!playerHeader || !playerData) throw new Error("Missing Onesie player response");
  let decoded = playerData;
  if (playerHeader.cryptoParams?.compressionType === CompressionType.GZIP) decoded = new Uint8Array(gunzipSync(decoded));
  const onesieResponse = OnesieInnertubeResponse.decode(decoded);
  if (onesieResponse.onesieProxyStatus !== OnesieProxyStatus.OK) throw new Error(`Onesie proxy status ${onesieResponse.onesieProxyStatus}`);
  if (onesieResponse.httpStatus !== 200) throw new Error(`Onesie player HTTP ${onesieResponse.httpStatus}`);
  return JSON.parse(new TextDecoder().decode(onesieResponse.body)) as IRawResponse;
}

export async function youtubeOnesieUrl(youtube: Innertube, videoId: string, kind: "audio" | "video", quality: number, mintPoToken: (binding: string) => Promise<string>) {
  const config = await getClientConfig();
  let data = await playerRequest(youtube, videoId, config);
  if (data.playabilityStatus?.status === "LOGIN_REQUIRED" && youtube.session.context.client.visitorData) {
    data = await playerRequest(youtube, videoId, config, await mintPoToken(youtube.session.context.client.visitorData));
  }
  const status = data.playabilityStatus?.status;
  if (status && status !== "OK") throw new Error(`${status}: ${data.playabilityStatus?.reason || "No reason supplied"}`);
  if (!data.streamingData) throw new Error("OK without streaming data");
  const info = new YT.VideoInfo([{ success: true, status_code: 200, data }], youtube.actions, "");
  const select = (selectedQuality: string) => info.chooseFormat(kind === "audio"
    ? { type: "audio", format: "mp4", quality: "best" }
    : { type: "video", format: "mp4", quality: selectedQuality });
  let format;
  try { format = select(kind === "audio" ? "best" : quality === 360 ? "360p" : "720p"); }
  catch (error) {
    if (kind !== "video" || quality === 360 || !(error instanceof Error && /No matching formats/i.test(error.message))) throw error;
    format = select("360p");
  }
  const directUrl = await format.decipher(youtube.session.player);
  if (!directUrl) {
    if (info.streaming_data?.server_abr_streaming_url) throw new Error("SABR-only response cannot preserve exact media byte ranges");
    throw new Error("no direct media URL");
  }
  const url = new URL(directUrl);
  url.searchParams.set("pot", await mintPoToken(videoId));
  return url.toString();
}
