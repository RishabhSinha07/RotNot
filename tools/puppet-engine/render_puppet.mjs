/**
 * Unified beat-synced 2D Puppet renderer for RotNot (`renderer: "puppet-2d"`, `scene.mjs`).
 * Uses native @napi-rs/canvas + raw RGBA piping straight into ffmpeg (~10x faster than Chrome).
 *
 * Usage:
 *   node render_puppet.mjs <scene.mjs> <timestamps.json> <manifest.json> <out.mp4> <w> <h> <fps>
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createCanvas } from "@napi-rs/canvas";
import * as kinematics from "./kinematics.mjs";
import * as gestureTrack from "./gesture_track.mjs";
import * as puppetRig from "./puppet_rig.mjs";

const [sceneArg, timestampsArg, manifestArg, outMp4Arg, widthArg, heightArg, fpsArg] =
  process.argv.slice(2);

if (!sceneArg || !timestampsArg || !manifestArg || !outMp4Arg) {
  console.error(
    "Usage: node render_puppet.mjs <scene.mjs> <timestamps.json> <manifest.json> <out.mp4> <w> <h> <fps>"
  );
  process.exit(1);
}

const scenePath = path.resolve(sceneArg);
const timings = JSON.parse(fs.readFileSync(path.resolve(timestampsArg), "utf-8"));
const manifest = JSON.parse(fs.readFileSync(path.resolve(manifestArg), "utf-8"));
const outW = Number(widthArg || 1080);
const outH = Number(heightArg || 1920);
const fps = Number(fpsArg || 30);

// Author scenes in canonical 1080x1920 (portrait) or 1920x1080 (landscape) design coordinates
const logicalW = outW >= outH ? 1920 : 1080;
const logicalH = outW >= outH ? 1080 : 1920;
const scaleX = outW / logicalW;
const scaleY = outH / logicalH;

const totalDurationSec = Math.max(1.0, Number(timings.total_duration_sec || 10.0));
const totalFrames = Math.ceil(totalDurationSec * fps);

const beatById = (id) =>
  (timings.beats || []).find((b) => b.id === id) || { start_sec: 0, duration_sec: 5, text: "" };

const activeBeatAt = (sec) => {
  const beats = timings.beats || [];
  for (let i = beats.length - 1; i >= 0; i--) {
    if (sec >= beats[i].start_sec) return beats[i];
  }
  return beats[0] || { id: "beat", start_sec: 0, audio_duration_sec: 5, duration_sec: 5, text: "" };
};

const isSpeakingAt = (sec) => {
  const b = activeBeatAt(sec);
  const speechDur = Number(b.audio_duration_sec ?? b.duration_sec ?? 0);
  return sec >= b.start_sec && sec <= b.start_sec + speechDur;
};

const engine = {
  ...kinematics,
  ...gestureTrack,
  ...puppetRig,
  beatById,
  activeBeatAt,
  isSpeakingAt,
  creditText: manifest.credits?.[0]?.display_text || "",
};

const mod = await import(pathToFileURL(scenePath).href);
if (typeof mod.createScene !== "function") {
  throw new Error(`Puppet scene ${scenePath} must export async/sync function createScene(ctx)`);
}

const renderFrame = await mod.createScene({
  timings,
  manifest,
  width: logicalW,
  height: logicalH,
  fps,
  engine,
});
if (typeof renderFrame !== "function") {
  throw new Error(`createScene() in ${scenePath} must return a renderFrame(ctx, sec) function`);
}

const canvas = createCanvas(outW, outH);
const ctx = canvas.getContext("2d");

const ff = spawn(
  "ffmpeg",
  [
    "-y",
    "-f", "rawvideo",
    "-pix_fmt", "rgba",
    "-s", `${outW}x${outH}`,
    "-r", String(fps),
    "-i", "-",
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-crf", "18",
    "-preset", "fast",
    path.resolve(outMp4Arg),
  ],
  { stdio: ["pipe", "ignore", "pipe"] }
);

let ffErr = "";
ff.stderr.on("data", (d) => {
  ffErr += d.toString();
});

for (let f = 0; f < totalFrames; f++) {
  const sec = f / fps;
  ctx.save();
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  renderFrame(ctx, sec);
  ctx.restore();

  const rgba = canvas.data();
  if (!ff.stdin.write(rgba)) {
    await new Promise((r) => ff.stdin.once("drain", r));
  }
}

ff.stdin.end();
await new Promise((resolve, reject) => {
  ff.on("close", (code) =>
    code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${ffErr}`))
  );
});
