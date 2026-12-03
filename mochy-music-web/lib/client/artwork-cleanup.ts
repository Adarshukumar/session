const processedCache = new Map<string, string>();
const pendingCache = new Map<string, Promise<string>>();
const MAX_CACHE = 60;

export function canCleanArtwork(url: string) {
  if (url.startsWith("/api/music/artwork/youtube?")) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && /^(?:i\.ytimg\.com|lh3\.googleusercontent\.com|yt3\.ggpht\.com)$/.test(parsed.hostname);
  } catch { return false; }
}

export function cleanedArtworkCache(url: string) {
  return processedCache.get(url);
}

/**
 * Remove only convincing, symmetric video letterbox/pillarbox bars. Any image,
 * canvas, CORS, or encoding failure resolves to the untouched provider artwork.
 */
export function cleanArtworkBars(url: string): Promise<string> {
  if (!canCleanArtwork(url)) return Promise.resolve(url);
  const cached = processedCache.get(url);
  if (cached) return Promise.resolve(cached);
  const pending = pendingCache.get(url);
  if (pending) return pending;

  const task = new Promise<string>((resolve) => {
    const image = new Image();
    // The normal artwork path is a same-origin proxy. External URLs are allowed
    // to fail CORS without affecting the already visible original image.
    if (!url.startsWith("/")) image.crossOrigin = "anonymous";
    image.onload = () => {
      try {
        const naturalWidth = image.naturalWidth;
        const naturalHeight = image.naturalHeight;
        if (naturalWidth < 32 || naturalHeight < 32) { resolve(url); return; }
        const scale = Math.min(1, 720 / Math.max(naturalWidth, naturalHeight));
        const width = Math.max(32, Math.round(naturalWidth * scale));
        const height = Math.max(32, Math.round(naturalHeight * scale));
        const source = document.createElement("canvas");
        source.width = width; source.height = height;
        const context = source.getContext("2d", { willReadFrequently: true });
        if (!context) { resolve(url); return; }
        context.drawImage(image, 0, 0, width, height);
        const pixels = context.getImageData(0, 0, width, height).data;
        const black = (x: number, y: number) => {
          const index = (y * width + x) * 4;
          return Math.max(pixels[index], pixels[index + 1], pixels[index + 2]) <= 22;
        };
        const blackRow = (y: number) => {
          let count = 0; let total = 0;
          const step = Math.max(1, Math.floor(width / 240));
          for (let x = 0; x < width; x += step) { if (black(x, y)) count += 1; total += 1; }
          return total > 0 && count / total >= 0.985;
        };
        const rowStrip = (top: boolean) => {
          let count = 0;
          for (let index = 0; index < Math.floor(height * 0.2); index += 1) {
            if (!blackRow(top ? index : height - 1 - index)) break;
            count += 1;
          }
          return count >= height * 0.015 ? count : 0;
        };
        const top = rowStrip(true);
        const bottom = rowStrip(false);
        const symmetricRows = top > 0 && bottom > 0 && Math.abs(top - bottom) <= Math.max(3, Math.max(top, bottom) * 0.2);
        const cropTop = symmetricRows ? top : 0;
        const cropBottom = symmetricRows ? bottom : 0;
        const activeHeight = height - cropTop - cropBottom;
        const blackColumn = (x: number) => {
          let count = 0; let total = 0;
          const step = Math.max(1, Math.floor(activeHeight / 180));
          for (let y = cropTop; y < cropTop + activeHeight; y += step) { if (black(x, y)) count += 1; total += 1; }
          return total > 0 && count / total >= 0.985;
        };
        const columnStrip = (left: boolean) => {
          if (!symmetricRows || width <= height * 1.1) return 0;
          let count = 0;
          for (let index = 0; index < Math.floor(width * 0.25); index += 1) {
            if (!blackColumn(left ? index : width - 1 - index)) break;
            count += 1;
          }
          return count >= width * 0.04 ? count : 0;
        };
        const left = columnStrip(true);
        const right = columnStrip(false);
        const symmetricColumns = left > 0 && right > 0 && Math.abs(left - right) <= Math.max(3, Math.max(left, right) * 0.2);
        const cropLeft = symmetricColumns ? left : 0;
        const cropRight = symmetricColumns ? right : 0;
        if (!cropTop && !cropBottom && !cropLeft && !cropRight) { resolve(url); return; }
        const cropWidth = width - cropLeft - cropRight;
        const cropHeight = height - cropTop - cropBottom;
        const ratio = cropWidth / cropHeight;
        if (cropWidth < 24 || cropHeight < 24 || ratio < 0.55 || ratio > 2.1) { resolve(url); return; }
        const output = document.createElement("canvas");
        output.width = cropWidth; output.height = cropHeight;
        const outputContext = output.getContext("2d");
        if (!outputContext) { resolve(url); return; }
        outputContext.drawImage(image, cropLeft / scale, cropTop / scale, cropWidth / scale, cropHeight / scale, 0, 0, cropWidth, cropHeight);
        resolve(output.toDataURL("image/jpeg", 0.9));
      } catch { resolve(url); }
    };
    image.onerror = () => resolve(url);
    image.src = url;
  }).then((result) => {
    if (processedCache.size >= MAX_CACHE) processedCache.delete(processedCache.keys().next().value ?? url);
    processedCache.set(url, result);
    pendingCache.delete(url);
    return result;
  }, () => { pendingCache.delete(url); return url; });
  pendingCache.set(url, task);
  return task;
}
