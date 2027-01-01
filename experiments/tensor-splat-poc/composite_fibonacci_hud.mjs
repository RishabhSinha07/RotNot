#!/usr/bin/env node
/**
 * Educational Fibonacci Golden-Angle "Code View" + Word-Synced Kinetic Captions + Procedural SFX Mix.
 *
 * Usage:
 *   node experiments/tensor-splat-poc/composite_fibonacci_hud.mjs \
 *     <raw.mp4> <voice.mp3> <sfx.wav> <telemetry.json> <timestamps.json> <out.mp4>
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import { createCanvas } from "../../tools/puppet-engine/node_modules/@napi-rs/canvas/index.js";

const [, , rawMp4, voiceMp3, sfxWav, telemetryPath, tsPath, outMp4] = process.argv;
if (!rawMp4 || !voiceMp3 || !sfxWav || !telemetryPath || !tsPath || !outMp4) {
  console.error("Usage: node composite_fibonacci_hud.mjs <raw.mp4> <voice.mp3> <sfx.wav> <telemetry.json> <timestamps.json> <out.mp4>");
  process.exit(1);
}

const meta = JSON.parse(fs.readFileSync(telemetryPath, "utf-8"));
const ts = JSON.parse(fs.readFileSync(tsPath, "utf-8"));
const W = meta.width || 1080;
const H = meta.height || 1920;
const FPS = meta.fps || 30;
const frames = meta.frames || [];
const totalFrames = frames.length;
const words = ts.words || [];

// Group words into punchy 2-word kinetic captions
const captions = [];
for (let i = 0; i < words.length; ) {
  const w1 = words[i];
  const w2 = words[i + 1];
  const punct = /[.,?!:—]$/.test(w1.word);
  if (w2 && !punct && w1.word.length + w2.word.length <= 16) {
    captions.push({ text: `${w1.word} ${w2.word}`, start: w1.start, end: w2.end + 0.08 });
    i += 2;
  } else {
    captions.push({ text: w1.word, start: w1.start, end: w1.end + 0.08 });
    i += 1;
  }
}

const canvas = createCanvas(W, H);
const ctx = canvas.getContext("2d");

const PHASES = [
  { id: "hook", label: "00.00  why fibonacci?" },
  { id: "rational", label: "04.65  135° → 8 gaps" },
  { id: "sweep", label: "16.21  angle sweep" },
  { id: "golden_lock", label: "26.48  137.508° lock" },
  { id: "dome_3d", label: "35.15  3D fib dome" },
  { id: "phi_bloom", label: "43.20  φ efficiency" },
];

const STAGE_HEADLINES = {
  hook: { title: "WHY NATURE USES FIBONACCI", sub: "1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89" },
  rational: { title: "135.0° → 8 RIGID SPOKES", sub: "Rational turns leave dark wasted gaps" },
  sweep: { title: "SWEEPING TOWARD 360° / φ²", sub: "Seeking the most irrational angle in math" },
  golden_lock: { title: "137.508° GOLDEN ANGLE LOCK", sub: "21 CW (gold) + 34 CCW (silver) Fibonacci spirals" },
  dome_3d: { title: "3D FIBONACCI PHYLLOTAXIS", sub: "Zero overlap · maximum packing density" },
  phi_bloom: { title: "ONE ANGLE · ENDLESS EFFICIENCY", sub: "θ = 360° / φ² ≈ 137.507764°" },
};

function drawInvertedPill(ctx, x, y, text, font, bg = "#FFFFFF") {
  ctx.font = font;
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = bg;
  ctx.fillRect(x - 4, y - 18, tw + 8, 24);
  ctx.fillStyle = "#000000";
  ctx.fillText(text, x, y);
  return tw + 8;
}

function drawOrthogonalLeader(ctx, x0, y0, tx, ty, bendX, color = "rgba(255,255,255,0.48)") {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(bendX, y0);
  ctx.lineTo(bendX, ty + (y0 - ty) * 0.24);
  ctx.lineTo(tx, ty);
  ctx.stroke();

  ctx.fillStyle = color.includes("253") ? "#FDE68A" : "#FFFFFF";
  ctx.beginPath();
  ctx.arc(tx, ty, 3.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.0;
  ctx.strokeRect(tx - 9, ty - 9, 18, 18);
  ctx.restore();
}

function activeCaptionAt(sec) {
  for (let i = captions.length - 1; i >= 0; i--) {
    if (sec >= captions[i].start && sec <= captions[i].end) return captions[i].text;
  }
  return "";
}

function drawFrameHUD(f) {
  ctx.clearRect(0, 0, W, H);
  const sec = f.sec;
  const phase = f.phase;
  const thetaDeg = f.theta_deg;
  const phiEst = f.phi_est;
  const fibPair = f.fib_pair;
  const dome = f.dome_lift;
  const voxPeak = f.vox_peak;
  const anchors = f.anchors || [
    [540, 720],
    [700, 620],
    [380, 760],
  ];
  const bands = f.bands || new Array(16).fill(0.08);
  const isGolden = Math.abs(thetaDeg - 137.5078) < 0.05;

  ctx.textBaseline = "alphabetic";
  const monoSm = "500 19px Menlo, Monaco, 'SF Mono', monospace";
  const monoCode = "500 20px Menlo, Monaco, 'SF Mono', monospace";

  // --- 1. TOP EDUCATIONAL TEACHING HEADER (INSTANTLY CLEAR WHAT VIEWERS ARE LEARNING!) ---
  const st = STAGE_HEADLINES[phase] || STAGE_HEADLINES.golden_lock;
  ctx.textAlign = "center";
  ctx.font = "700 36px -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif";
  ctx.fillStyle = isGolden ? "#FDE68A" : "#FFFFFF";
  ctx.fillText(st.title, W / 2, 108);

  ctx.font = "500 23px -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.68)";
  ctx.fillText(st.sub, W / 2, 148);
  ctx.textAlign = "left";

  // --- 2. UPPER-LEFT TELEMETRY & PHASE RAIL (cleanly below header) ---
  const lx = 44;
  let ly = 212;
  const rows = [
    ["angle_θ", `${thetaDeg.toFixed(3)}°`, true, isGolden],
    ["φ = 360/θ", `1.618034`, isGolden, isGolden],
    ["F(n+1)/F", `${fibPair} = ${phiEst.toFixed(4)}`, true, false],
    ["spirals", isGolden ? "21 CW / 34 CCW" : "8 spokes (gaps)", true, isGolden],
    ["dome_3d", `${dome.toFixed(2)}`, dome > 0.05, false],
  ];

  for (const [k, v, bright, gold] of rows) {
    ctx.font = monoSm;
    ctx.fillStyle = "rgba(255,255,255,0.40)";
    ctx.fillText(k.padEnd(10, " "), lx, ly);
    ctx.fillStyle = gold ? "#FDE68A" : bright ? "rgba(255,255,255,0.90)" : "rgba(255,255,255,0.55)";
    ctx.fillText(v, lx + 122, ly);
    ly += 25;
  }

  ly += 12;
  for (const p of PHASES) {
    const active = p.id === phase;
    ctx.font = monoSm;
    if (active) {
      ctx.fillStyle = isGolden ? "#FDE68A" : "#FFFFFF";
      ctx.fillRect(lx - 10, ly - 14, 4, 17);
      ctx.fillText(p.label, lx, ly);
    } else {
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fillText(p.label, lx, ly);
    }
    ly += 24;
  }

  // --- 3. WORD-SYNCED KINETIC CAPTION BAND (cleanly between 3D stage & Code View!) ---
  const cap = activeCaptionAt(sec);
  if (cap) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "800 58px -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif";
    ctx.lineWidth = 10;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(0,0,0,0.88)";
    ctx.strokeText(cap, W / 2, 1172);
    ctx.fillStyle = isGolden && /golden|137|twenty-one|thirty-four|fibonacci|phi/i.test(cap) ? "#FDE68A" : "#FFFFFF";
    ctx.fillText(cap, W / 2, 1172);
    ctx.restore();
  }

  // --- 4. BOTTOM-LEFT LIVE PYTORCH FIBONACCI CODE VIEW + ORTHOGONAL LEADER LINES ---
  const cx = 44;
  const codeTop = 1280;
  const lineH = 30;

  const codeLines = [
    { ln: "001", text: "def phyllotaxis_3d(n, theta_deg):", pill: null, active: true },
    { ln: "002", text: "  phi = (1 + sqrt(5)) / 2  # 1.618034", pill: null, active: false },
    {
      ln: "003",
      text: "  ang = n * radians(137.508)",
      pill: { pre: "  ang = n * radians(", val: `${thetaDeg.toFixed(3)}°`, post: ")", gold: isGolden },
      active: true,
    },
    { ln: "004", text: "  r = 1.48 * torch.sqrt(n / 2400)", pill: null, active: true },
    {
      ln: "005",
      text: "  z = 0.00 * cos(r * 0.82 * pi)",
      pill: { pre: "  z = ", val: dome.toFixed(2), post: " * cos(r * 0.82 * pi)", gold: false },
      active: dome > 0.02,
    },
    { ln: "006", text: "", pill: null, active: false },
    { ln: "007", text: "def parastichy_spirals(s, arms):", pill: null, active: true },
    {
      ln: "008",
      text: "  cw_21 = trace(arms=21, vis=1.00)",
      pill: { pre: "  cw_21 = trace(arms=21, vis=", val: f.para_vis.toFixed(2), post: ")", gold: true },
      active: f.para_vis > 0.15,
    },
    { ln: "009", text: "  ccw_34 = trace(arms=34, reverse=True)", pill: null, active: f.para_vis > 0.15 },
    { ln: "010", text: "  T = exp(-1.6e-4 * vox_48.cumsum(0))", pill: null, active: true },
    { ln: "011", text: "  canvas.index_add_(0, idx, w * T)", pill: null, active: true },
  ];

  // Orthogonal leader lines from live code lines directly to 3D Fibonacci landmarks!
  const aOrigin = anchors[0];
  const aCw21 = anchors[1];
  const aCcw34 = anchors[2];

  drawOrthogonalLeader(ctx, cx + 520, codeTop + 2 * lineH - 6, aOrigin[0], aOrigin[1], 680, "rgba(255,255,255,0.42)");
  if (f.para_vis > 0.25) {
    drawOrthogonalLeader(
      ctx,
      cx + 530,
      codeTop + 7 * lineH - 6,
      aCw21[0],
      aCw21[1],
      710,
      "rgba(253,230,138,0.58)"
    );
    drawOrthogonalLeader(ctx, cx + 535, codeTop + 8 * lineH - 6, aCcw34[0], aCcw34[1], 650, "rgba(255,255,255,0.36)");
  }

  codeLines.forEach((line, i) => {
    const y = codeTop + i * lineH;
    if (!line.text) return;
    ctx.font = monoSm;
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillText(line.ln, cx, y);

    ctx.font = monoCode;
    ctx.fillStyle = line.active ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.42)";
    const codeX = cx + 50;
    if (line.pill && line.active) {
      ctx.fillText(line.pill.pre, codeX, y);
      const pw = ctx.measureText(line.pill.pre).width;
      const pillBg = line.pill.gold ? "#FDE68A" : "#FFFFFF";
      const pillW = drawInvertedPill(ctx, codeX + pw + 4, y, line.pill.val, monoCode, pillBg);
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fillText(line.pill.post, codeX + pw + pillW + 4, y);
    } else {
      ctx.fillText(line.text, codeX, y);
    }
  });

  // --- 5. BOTTOM-RIGHT DIAGNOSTICS: FIBONACCI HARMONICS + OSCILLOSCOPE + SPECTRUM ---
  const rx = 776;
  let ry = 1280;
  ctx.font = monoSm;
  const events = isGolden
    ? ["lock(21 CW)", "lock(34 CCW)", "harm(55·F)", "splat(1.2M)"]
    : ["spoke(8)", "gap(wasted)", "sweep(θ)", "splat(1.2M)"];

  for (let i = 0; i < 5; i++) {
    const ev = events[(Math.floor(f.frame / 3) + i) % events.length];
    const fibVal = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233][(Math.floor(f.frame / 6) + i) % 12];
    ctx.fillStyle = i === 0 ? (isGolden ? "#FDE68A" : "rgba(255,255,255,0.90)") : "rgba(255,255,255,0.34)";
    ctx.fillText(`${ev.padEnd(13, " ")} F=${fibVal}`, rx, ry);
    ry += 24;
  }

  // Live Fibonacci harmonic oscilloscope
  ry += 22;
  ctx.save();
  ctx.strokeStyle = isGolden ? "rgba(253,230,138,0.82)" : "rgba(255,255,255,0.72)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const oscW = 240;
  const oscAmp = 15.0 + f.pulse * 10.0;
  for (let x = 0; x <= oscW; x += 3) {
    const u = x / oscW;
    const waveY =
      ry +
      (Math.sin(u * Math.PI * 5 + sec * 11.0) * 0.65 + Math.sin(u * Math.PI * 8 - sec * 18.0) * 0.35) *
        oscAmp *
        Math.sin(u * Math.PI);
    if (x === 0) ctx.moveTo(rx + x, waveY);
    else ctx.lineTo(rx + x, waveY);
  }
  ctx.stroke();
  ctx.restore();

  // 16-band horizontal audio spectrum meter
  ry += 44;
  for (let b = 0; b < 14; b++) {
    const level = bands[b] || 0.05;
    const barW = Math.max(4, Math.round(level * 235));
    ctx.fillStyle =
      level > 0.52 ? (isGolden ? "rgba(253,230,138,0.90)" : "rgba(255,255,255,0.90)") : "rgba(255,255,255,0.45)";
    ctx.fillRect(rx, ry + b * 11, barW, 4);
  }

  // --- 6. SUBTLE GLOBAL FOOTER HANDLE (@_RishabhSinha) ---
  ctx.font = "500 22px Menlo, Monaco, 'SF Mono', monospace";
  ctx.fillStyle = "rgba(255,255,255,0.62)";
  ctx.fillText("@_RishabhSinha", 44, H - 56);
  ctx.fillStyle = "rgba(255,255,255,0.36)";
  ctx.textAlign = "right";
  ctx.fillText("Vogel (1979) · Phyllotaxis & Golden Angle", W - 44, H - 56);
  ctx.textAlign = "left";
}

// Mix natural Chris ElevenLabs voiceover (1.0) + subtle 48 kHz Fibonacci harmonic SFX bed (-19 dB = 0.11)!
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
    voiceMp3,
    "-i",
    sfxWav,
    "-filter_complex",
    "[0:v][1:v]overlay=0:0:format=auto[v];[2:a]volume=1.05[vo];[3:a]volume=0.11[bed];[vo][bed]amix=inputs=2:duration=first:dropout_transition=2:normalize=0[a]",
    "-map",
    "[v]",
    "-map",
    "[a]",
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
  console.log(`[fibonacci-hud] Composited ${totalFrames} frames -> ${outMp4}`);
}

run();
