import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ffmpeg from "@ffmpeg-installer/ffmpeg";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(root, "public", "media");
mkdirSync(output, { recursive: true });
const force = process.argv.includes("--force");
const variants = [
  { notes: [110, 164.81, 220, 277.18], x: -0.743644, y: -0.131826, hue: 0 },
  { notes: [123.47, 185, 246.94, 311.13], x: -0.625, y: -0.42, hue: 65 },
  { notes: [98, 146.83, 196, 261.63], x: -1.16, y: -0.25, hue: 145 },
  { notes: [130.81, 196, 261.63, 329.63], x: -0.16, y: -0.64, hue: 225 },
];

function run(args) {
  execFileSync(process.env.FFMPEG_PATH || ffmpeg.path, ["-hide_banner", "-loglevel", "error", ...args], { stdio: "inherit" });
}
function target(name) { return join(output, name); }
function needed(name) { return force || !existsSync(target(name)); }

variants.forEach((variant, index) => {
  const number = index + 1;
  const audioName = `ambient-${number}.mp3`;
  if (needed(audioName)) {
    const [a, b, c, d] = variant.notes;
    const expression = [
      `0.12*sin(2*PI*${a}*t)`, `0.07*sin(2*PI*${b}*t+0.3)`,
      `0.06*sin(2*PI*${c}*t+0.6)`, `0.035*sin(2*PI*${d}*t)`,
      `0.025*sin(2*PI*${a / 2}*t)*sin(2*PI*0.125*t)`,
    ].join("+");
    run(["-y", "-f", "lavfi", "-i", `aevalsrc=${expression}|${expression}:s=44100:d=48`, "-af", "aecho=0.8:0.65:70|130:0.18|0.1,lowpass=f=2600,volume='if(lt(t,1.5),t/1.5,if(gt(t,46),(48-t)/2,1))':eval=frame", "-c:a", "libmp3lame", "-b:a", "80k", target(audioName)]);
  }

  for (const lines of [360, 720]) {
    const width = lines === 360 ? 640 : 1280;
    const videoName = `visual-${number}-${lines}.webm`;
    if (!needed(videoName)) continue;
    const graph = `mandelbrot=s=${width}x${lines}:r=24:maxiter=72:start_x=${variant.x}:start_y=${variant.y}:start_scale=3:end_scale=0.4:end_pts=288:morphamp=8,hue=H=${variant.hue}*PI/180+2*PI*t/12:s=0.68,eq=brightness=-0.12:contrast=1.18,gblur=sigma=0.7,format=yuv420p`;
    run(["-y", "-f", "lavfi", "-i", graph, "-t", "12", "-an", "-c:v", "libvpx", "-deadline", "good", "-cpu-used", "4", "-b:v", lines === 360 ? "280k" : "620k", "-maxrate", lines === 360 ? "360k" : "780k", "-bufsize", "1200k", target(videoName)]);
  }
});

console.log(`Original Mochy demo media is ready in ${output}`);
