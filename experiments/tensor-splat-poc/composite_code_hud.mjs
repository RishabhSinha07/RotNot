#!/usr/bin/env node
/**
 * Monochrome "Code View" Scientific Instrument HUD Compositor for PyTorch Tensor-Splatting.
 *
 * Composites:
 *  - Upper-left live telemetry (time, frame, particle count, t_noise, entropy, 48^3 voxel peak, phase rail)
 *  - Bottom-left live PyTorch flow-matching code with inverted white active-number pills
 *  - Razor-thin orthogonal PCB-style leader lines anchored directly to exact 3D->2D projected points
 *  - Bottom-right live 16-band audio spectrum meter, dual oscilloscope traces, call log, and @_RishabhSinha footer
 *
 * Usage:
 *   node experiments/tensor-splat-poc/composite_code_hud.mjs \
 *     experiments/tensor-splat-poc/out/flow_splat_raw.mp4 \
 *     experiments/tensor-splat-poc/out/audio_procedural.wav \
 *     experiments/tensor-splat-poc/out/telemetry.json \
 *     experiments/tensor-splat-poc/out/flow_splat_code_view_hd.mp4
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import { createCanvas } from "../../tools/puppet-engine/node_modules/@napi-rs/canvas/index.js";

const [, , rawMp4, wavPath, telemetryPath, outMp4] = process.argv;
if (!rawMp4 || !wavPath || !telemetryPath || !outMp4) {
  console.error("Usage: node composite_code_hud.mjs <raw.mp4> <audio.wav> <telemetry.json> <out.mp4>");
  process.exit(1);
}

const meta = JSON.parse(fs.readFileSync(telemetryPath, "utf-8"));
const W = meta.width || 1080;
const H = meta.height || 1920;
const FPS = meta.fps || 30;
const frames = meta.frames || [];
const totalFrames = frames.length;

const canvas = createCanvas(W, H);
const ctx = canvas.getContext("2d");

const PHASES = [
  { id: "noise", label: "00.00  noise" },
  { id: "score_flow", label: "02.60  score_flow" },
  { id: "converge", label: "08.40  converge" },
  { id: "hush", label: "10.75  hush" },
  { id: "bloom", label: "11.70  bloom" },
];

function drawInvertedPill(ctx, x, y, text, font) {
  ctx.font = font;
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(x - 4, y - 18, tw + 8, 24);
  ctx.fillStyle = "#000000";
  ctx.fillText(text, x, y);
  return tw + 8;
}

function drawOrthogonalLeader(ctx, x0, y0, tx, ty, bendX) {
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.52)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(bendX, y0);
  ctx.lineTo(bendX, ty + (y0 - ty) * 0.22);
  ctx.lineTo(tx, ty);
  ctx.stroke();

  // Crisp target reticle at 3D anchor
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(tx, ty, 3.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 1;
  ctx.strokeRect(tx - 10, ty - 10, 20, 20);
  ctx.restore();
}

function drawFrameHUD(f) {
  ctx.clearRect(0, 0, W, H);
  const sec = f.sec;
  const phase = f.phase;
  const tNoise = f.t_noise;
  const curl = f.curl;
  const entropy = f.entropy;
  const pulse = f.pulse;
  const voxPeak = f.vox_peak;
  const anchors = f.anchors || [
    [540, 720],
    [680, 560],
    [390, 780],
  ];
  const bands = f.bands || new Array(16).fill(0.1);

  // Subtle top-right & top-left monochrome scientific vignette for razor-sharp text
  ctx.textBaseline = "alphabetic";
  const monoSm = "500 20px Menlo, Monaco, 'SF Mono', monospace";
  const monoCode = "500 21px Menlo, Monaco, 'SF Mono', monospace";
  const monoTitle = "700 24px Menlo, Monaco, 'SF Mono', monospace";

  // --- 1. UPPER-LEFT TELEMETRY & PHASE RAIL ---
  const lx = 44;
  let ly = 86;
  ctx.font = monoTitle;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillText("FLW-1/15", lx, ly);
  ctx.font = monoSm;
  ctx.fillStyle = "rgba(255,255,255,0.48)";
  ctx.fillText("DIFFUSION FLOW MATCHING", lx + 136, ly);

  ly += 44;
  const rows = [
    ["time", `${sec.toFixed(2).padStart(5, "0")} s`, true],
    ["frame", `${String(f.frame).padStart(3, "0")} / ${totalFrames}`, true],
    ["points", "1,200,000", false],
    ["t_noise", `${tNoise.toFixed(3)}`, tNoise > 0.01],
    ["entropy", `${entropy.toFixed(3)}`, false],
    ["curl_ω", `${curl.toFixed(2)}`, curl > 0.1],
    ["vox_48³", `${Math.round(voxPeak)}`, true],
  ];

  for (const [k, v, bright] of rows) {
    ctx.font = monoSm;
    ctx.fillStyle = "rgba(255,255,255,0.42)";
    ctx.fillText(k.padEnd(9, " "), lx, ly);
    ctx.fillStyle = bright ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.62)";
    ctx.fillText(v, lx + 114, ly);
    ly += 28;
  }

  // Phase rail
  ly += 24;
  for (const p of PHASES) {
    const active = p.id === phase;
    ctx.font = monoSm;
    if (active) {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(lx - 10, ly - 15, 4, 18);
      ctx.fillText(p.label, lx, ly);
    } else {
      ctx.fillStyle = "rgba(255,255,255,0.30)";
      ctx.fillText(p.label, lx, ly);
    }
    ly += 28;
  }

  // Delicate center bounding reticle during converge / hush
  if (phase === "converge" || phase === "hush") {
    ctx.save();
    ctx.strokeStyle = phase === "hush" ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(320, 440, 440, 560);
    ctx.restore();
  }

  // --- 2. BOTTOM-LEFT LIVE PYTORCH CODE VIEW + ORTHOGONAL LEADER LINES ---
  const cx = 44;
  const codeTop = 1230;
  const lineH = 31;

  const codeLines = [
    { ln: "014", text: "def flow_step(x, target, t):", pill: null, active: true },
    { ln: "015", text: "  # optimal-transport + curl ODE", pill: null, active: false },
    { ln: "016", text: "  base = (1 - t) * target + t * noise", pill: { pre: "  base = lerp(target, noise, t=", val: tNoise.toFixed(2), post: ")" }, active: phase === "noise" || phase === "score_flow" },
    { ln: "017", text: "  w = curl_swirl(base, gain=0.00)", pill: { pre: "  w = curl_swirl(base, gain=", val: curl.toFixed(2), post: ")" }, active: phase === "score_flow" || phase === "bloom" },
    { ln: "018", text: "  x = rot_y(base, w) + wave(0.00)", pill: { pre: "  x = rot_y(base, w) + wave(", val: pulse.toFixed(2), post: ")" }, active: pulse > 0.05 },
    { ln: "019", text: "  return x", pill: null, active: false },
    { ln: "020", text: "", pill: null, active: false },
    { ln: "021", text: "def beer_lambert_splat(x, cam):", pill: null, active: true },
    { ln: "022", text: "  vox = bin_48(x).cumsum(dim=0)", pill: null, active: true },
    { ln: "023", text: "  T = torch.exp(-0.00018 * vox)", pill: { pre: "  T = torch.exp(-1.8e-4 * ", val: String(Math.round(voxPeak)), post: ")" }, active: phase === "converge" || phase === "hush" },
    { ln: "024", text: "  u, v = project(x, fov=38.0)", pill: null, active: true },
    { ln: "025", text: "  canvas.index_add_(0, idx, w * T)", pill: null, active: true },
    { ln: "026", text: "  hdr = trail * 0.72 + bloom_2x(canvas)", pill: null, active: true },
    { ln: "027", text: "  return torch.log1p(hdr * 2.6)", pill: null, active: true },
  ];

  // Orthogonal leader lines wiring active code lines straight to exact 3D->2D projected anchors!
  const aCore = anchors[0];
  const aFiber = anchors[1];
  const aStream = anchors[2];

  // Line 016 -> outer flow stream
  drawOrthogonalLeader(ctx, cx + 520, codeTop + 2 * lineH - 6, aStream[0], aStream[1], 670);
  // Line 018 -> upper Hopf fiber
  drawOrthogonalLeader(ctx, cx + 540, codeTop + 4 * lineH - 6, aFiber[0], aFiber[1], 710);
  // Line 023 -> core Beer-Lambert center
  drawOrthogonalLeader(ctx, cx + 510, codeTop + 9 * lineH - 6, aCore[0], aCore[1], 690);

  codeLines.forEach((line, i) => {
    const y = codeTop + i * lineH;
    if (!line.text) return;
    ctx.font = monoSm;
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillText(line.ln, cx, y);

    ctx.font = monoCode;
    ctx.fillStyle = line.active ? "rgba(255,255,255,0.90)" : "rgba(255,255,255,0.45)";
    const codeX = cx + 54;
    if (line.pill && line.active) {
      ctx.fillText(line.pill.pre, codeX, y);
      const pw = ctx.measureText(line.pill.pre).width;
      const pillW = drawInvertedPill(ctx, codeX + pw + 4, y, line.pill.val, monoCode);
      ctx.fillStyle = "rgba(255,255,255,0.90)";
      ctx.fillText(line.pill.post, codeX + pw + pillW + 4, y);
    } else {
      ctx.fillText(line.text, codeX, y);
    }
  });

  // --- 3. BOTTOM-RIGHT DIAGNOSTICS: CALL LOG + OSCILLOSCOPE + AUDIO SPECTRUM ---
  const rx = 770;
  let ry = 1230;
  ctx.font = monoSm;
  const callNames =
    phase === "hush"
      ? ["hush(0.40s)", "lock(vox)", "hold(core)", "lock(vox)"]
      : phase === "converge"
      ? ["lock(hopf)", "voxel(48³)", "spark(ring)", "lock(core)"]
      : phase === "bloom"
      ? ["bloom(1.35)", "release(x)", "spark(halo)", "drift(N)"]
      : ["score(x,t)", "curl(ω)", "splat(1.2M)", "drift(N)"];

  for (let i = 0; i < 6; i++) {
    const name = callNames[(f.frame + i) % callNames.length];
    const val = Math.round(((f.frame * 37 + i * 113) % 900) + 100);
    ctx.fillStyle = i === 0 ? "rgba(255,255,255,0.88)" : "rgba(255,255,255,0.34)";
    ctx.fillText(`${name.padEnd(13, " ")} ${val}`, rx, ry);
    ry += 25;
  }

  // Live miniature oscilloscope wave
  ry += 22;
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const oscW = 240;
  const oscAmp = phase === "hush" ? 1.5 : 18.0 + pulse * 14.0;
  for (let x = 0; x <= oscW; x += 3) {
    const u = x / oscW;
    const waveY =
      ry +
      Math.sin(u * Math.PI * (4 + curl * 3) + sec * 14.0) * oscAmp * Math.sin(u * Math.PI) +
      Math.sin(u * Math.PI * 11 - sec * 22.0) * (oscAmp * 0.35 * tNoise);
    if (x === 0) ctx.moveTo(rx + x, waveY);
    else ctx.lineTo(rx + x, waveY);
  }
  ctx.stroke();
  ctx.restore();

  // Stacked horizontal 16-band audio spectrum bar meter (signature scientific look!)
  ry += 54;
  for (let b = 0; b < 16; b++) {
    const level = phase === "hush" ? 0.02 : bands[b] || 0.05;
    const barW = Math.max(4, Math.round(level * 235));
    ctx.fillStyle = level > 0.55 ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.52)";
    ctx.fillRect(rx, ry + b * 12, barW, 5);
  }

  // --- 4. SUBTLE GLOBAL FOOTER HANDLE (@_RishabhSinha) ---
  ctx.font = "500 22px Menlo, Monaco, 'SF Mono', monospace";
  ctx.fillStyle = "rgba(255,255,255,0.58)";
  ctx.fillText("@_RishabhSinha", 44, H - 56);
  ctx.fillStyle = "rgba(255,255,255,0.34)";
  ctx.textAlign = "right";
  ctx.fillText("PyTorch MPS · 1.2M pts/frame · 48 kHz Synth", W - 44, H - 56);
  ctx.textAlign = "left";
}

// Spawn ffmpeg to overlay RGBA HUD stream onto raw PyTorch MP4 + mux 48 kHz WAV audio!
const ff = spawn(
  "ffmpeg",
  [
    "-y",
    "-i",
    rawMp4,
    "-f",
    "rawvideo",
    "-vcodec",
    "rawvideo",
    "-s",
    `${W}x${H}`,
    "-pix_fmt",
    "rgba",
    "-r",
    String(FPS),
    "-i",
    "-",
    "-i",
    wavPath,
    "-filter_complex",
    "[0:v][1:v]overlay=0:0:format=auto[v]",
    "-map",
    "[v]",
    "-map",
    "2:a",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "17",
    "-preset",
    "fast",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-shortest",
    "-movflags",
    "+faststart",
    outMp4,
  ],
  { stdio: ["pipe", "inherit", "pipe"] }
);

let stderr = "";
ff.stderr.on("data", (d) => {
  stderr += d.toString();
});

async function run() {
  for (let i = 0; i < totalFrames; i++) {
    drawFrameHUD(frames[i]);
    const buf = Buffer.from(canvas.data());
    if (!ff.stdin.write(buf)) {
      await new Promise((res) => ff.stdin.once("drain", res));
    }
  }
  ff.stdin.end();
  const code = await new Promise((res) => ff.on("close", res));
  if (code !== 0) {
    console.error(stderr);
    process.exit(code);
  }
  console.log(`[composite-hud] Composited ${totalFrames} frames -> ${outMp4}`);
}

run();
