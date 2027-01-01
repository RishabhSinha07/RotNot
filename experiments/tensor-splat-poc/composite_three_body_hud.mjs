#!/usr/bin/env node
/**
 * Monochrome + Champagne-Gold "Code View" Scientific HUD for The Three-Body Problem Short.
 *
 * Usage:
 *   node experiments/tensor-splat-poc/composite_three_body_hud.mjs \
 *     <raw.mp4> <voice.mp3> <sfx.wav> <telemetry.json> <timestamps.json> <out.mp4>
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import { createCanvas } from "../../tools/puppet-engine/node_modules/@napi-rs/canvas/index.js";

const [, , rawMp4, voiceMp3, sfxWav, telemetryPath, tsPath, outMp4] = process.argv;
if (!rawMp4 || !voiceMp3 || !sfxWav || !telemetryPath || !tsPath || !outMp4) {
  console.error("Usage: node composite_three_body_hud.mjs <raw.mp4> <voice.mp3> <sfx.wav> <telemetry.json> <timestamps.json> <out.mp4>");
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

// Group words into crisp 1-2 word kinetic captions
const captions = [];
for (let i = 0; i < words.length; ) {
  const w1 = words[i];
  const w2 = words[i + 1];
  const punct = /[.,?!:—]$/.test(w1.word);
  if (w2 && !punct && w1.word.length + w2.word.length <= 15) {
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
  { id: "two_body", label: "00.00  2-body ellipse" },
  { id: "three_body_chaos", label: "10.96  3rd star chaos" },
  { id: "ejection", label: "24.44  slingshot eject" },
  { id: "ghost_split", label: "30.84  +1mm divergence" },
  { id: "question_hook", label: "39.02  freeze or burn?" },
];

const STAGE_HEADLINES = {
  two_body: { title: "2 STARS: EXACT CLOCKWORK", sub: "Newton solved closed ellipses 300 years ago" },
  three_body_chaos: { title: "3 STARS: NO GENERAL SOLUTION", sub: "Every star pulls the other two continuously" },
  ejection: { title: "THE GRAVITATIONAL SLINGSHOT", sub: "2 snap into a tight binary · 3rd flung into space" },
  ghost_split: { title: "SHIFT 1 MM → NEW UNIVERSE", sub: "Ice-blue ghost trace diverges exponentially" },
  question_hook: { title: "FREEZE OR BURN FIRST?", sub: "Drop your prediction in the comments ↓" },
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
  if (tx < 60 || tx > W - 60 || ty < 180 || ty > 1100) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(bendX, y0);
  ctx.lineTo(bendX, ty + (y0 - ty) * 0.24);
  ctx.lineTo(tx, ty);
  ctx.stroke();

  ctx.fillStyle = color.includes("253") ? "#FDE68A" : color.includes("147") ? "#93C5E8" : "#FFFFFF";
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
  const nBodies = f.n_bodies;
  const minDist = f.min_dist;
  const rStar3 = f.r_star3;
  const deltaR = f.delta_r;
  const anchors = f.anchors || [
    [440, 720],
    [640, 720],
    [760, 520],
  ];
  const bands = f.bands || new Array(14).fill(0.08);
  const isChaos = nBodies === 3;
  const isGhost = phase === "ghost_split" || phase === "question_hook";

  ctx.textBaseline = "alphabetic";
  const monoSm = "500 19px Menlo, Monaco, 'SF Mono', monospace";
  const monoCode = "500 20px Menlo, Monaco, 'SF Mono', monospace";

  // --- 1. TOP EDUCATIONAL HEADER ---
  const st = STAGE_HEADLINES[phase] || STAGE_HEADLINES.three_body_chaos;
  ctx.textAlign = "center";
  ctx.font = "700 36px -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif";
  ctx.fillStyle = phase === "question_hook" || phase === "ejection" ? "#FDE68A" : isGhost ? "#93C5E8" : "#FFFFFF";
  ctx.fillText(st.title, W / 2, 108);

  ctx.font = "500 23px -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.68)";
  ctx.fillText(st.sub, W / 2, 148);
  ctx.textAlign = "left";

  // --- 2. UPPER-LEFT TELEMETRY & PHASE RAIL ---
  const lx = 44;
  let ly = 212;
  const rows = [
    ["bodies", `${nBodies} stars`, true, isChaos],
    ["min_dist", `${minDist.toFixed(2)} AU`, minDist < 0.65, minDist < 0.45],
    ["star_C_r", isChaos ? `${rStar3.toFixed(2)} AU` : "offstage", rStar3 > 2.0, rStar3 > 2.2],
    ["Δr(+1mm)", isGhost ? `${deltaR.toFixed(3)} AU` : "0.000 AU", isGhost, false],
    ["solver", "RK4 · ε=0.14", false, false],
  ];

  for (const [k, v, bright, gold] of rows) {
    ctx.font = monoSm;
    ctx.fillStyle = "rgba(255,255,255,0.40)";
    ctx.fillText(k.padEnd(10, " "), lx, ly);
    ctx.fillStyle = gold ? "#FDE68A" : bright ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.52)";
    ctx.fillText(v, lx + 122, ly);
    ly += 25;
  }

  ly += 12;
  for (const p of PHASES) {
    const active = p.id === phase;
    ctx.font = monoSm;
    if (active) {
      ctx.fillStyle = isChaos ? "#FDE68A" : "#FFFFFF";
      ctx.fillRect(lx - 10, ly - 14, 4, 17);
      ctx.fillText(p.label, lx, ly);
    } else {
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fillText(p.label, lx, ly);
    }
    ly += 24;
  }

  // --- 3. WORD-SYNCED KINETIC CAPTION ---
  const cap = activeCaptionAt(sec);
  if (cap) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "800 58px -apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif";
    ctx.lineWidth = 10;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(0,0,0,0.88)";
    ctx.strokeText(cap, W / 2, 1172);
    ctx.fillStyle = /slingshots|binary|fling|millimeter|universe|freeze|burn/i.test(cap) ? "#FDE68A" : "#FFFFFF";
    ctx.fillText(cap, W / 2, 1172);
    ctx.restore();
  }

  // --- 4. BOTTOM-LEFT LIVE RK4 GRAVITY CODE VIEW + ORTHOGONAL LEADER LINES ---
  const cx = 44;
  const codeTop = 1280;
  const lineH = 30;

  const codeLines = [
    { ln: "001", text: "def gravity_rk4(pos, masses, n):", pill: null, active: true },
    {
      ln: "002",
      text: "  for i in range(3):",
      pill: { pre: "  for i in range(", val: `${nBodies}`, post: "):  # active stars", gold: isChaos },
      active: true,
    },
    { ln: "003", text: "    diff = pos[j] - pos[i]", pill: null, active: true },
    {
      ln: "004",
      text: "    r = norm(diff) + eps  # min",
      pill: { pre: "    r_min = ", val: `${minDist.toFixed(2)} AU`, post: "  # pericenter", gold: minDist < 0.55 },
      active: true,
    },
    { ln: "005", text: "    a[i] += G * m[j] * diff / r**3", pill: null, active: true },
    { ln: "006", text: "", pill: null, active: false },
    { ln: "007", text: "def chaos_probe(pos, ghost_pos):", pill: null, active: isGhost },
    {
      ln: "008",
      text: "  delta = norm(pos - ghost)  # 0.000",
      pill: { pre: "  delta = ", val: `${deltaR.toFixed(3)} AU`, post: "  # +1mm shift", gold: false, blue: true },
      active: isGhost,
    },
    {
      ln: "009",
      text: "  escape_r = norm(pos[2])  # star C",
      pill: { pre: "  star_C = ", val: `${rStar3.toFixed(2)} AU`, post: "  # slingshot", gold: true },
      active: phase === "ejection" || isGhost,
    },
    { ln: "010", text: "  splat_bilinear(dust_720k, ribbons)", pill: null, active: true },
    { ln: "011", text: "  return log1p(bloom_2x(canvas) * 2.8)", pill: null, active: true },
  ];

  // Orthogonal leader lines from active code lines straight to live 3D->2D projected star positions!
  const aStarA = anchors[0];
  const aStarB = anchors[1];
  const aStarC = anchors[2];

  drawOrthogonalLeader(ctx, cx + 520, codeTop + 1 * lineH - 6, aStarA[0], aStarA[1], 675, "rgba(255,255,255,0.44)");
  drawOrthogonalLeader(ctx, cx + 525, codeTop + 3 * lineH - 6, aStarB[0], aStarB[1], 710, "rgba(253,230,138,0.55)");
  if (isChaos) {
    drawOrthogonalLeader(ctx, cx + 530, codeTop + 8 * lineH - 6, aStarC[0], aStarC[1], 645, "rgba(147,197,232,0.55)");
  }

  codeLines.forEach((line, i) => {
    const y = codeTop + i * lineH;
    if (!line.text) return;
    ctx.font = monoSm;
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillText(line.ln, cx, y);

    ctx.font = monoCode;
    ctx.fillStyle = line.active ? "rgba(255,255,255,0.92)" : "rgba(255,255,255,0.40)";
    const codeX = cx + 50;
    if (line.pill && line.active) {
      ctx.fillText(line.pill.pre, codeX, y);
      const pw = ctx.measureText(line.pill.pre).width;
      const pillBg = line.pill.gold ? "#FDE68A" : line.pill.blue ? "#93C5E8" : "#FFFFFF";
      const pillW = drawInvertedPill(ctx, codeX + pw + 4, y, line.pill.val, monoCode, pillBg);
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fillText(line.pill.post, codeX + pw + pillW + 4, y);
    } else {
      ctx.fillText(line.text, codeX, y);
    }
  });

  // --- 5. BOTTOM-RIGHT DIAGNOSTICS: GRAVITY EVENTS + OSCILLOSCOPE + SPECTRUM ---
  const rx = 776;
  let ry = 1280;
  ctx.font = monoSm;
  const events =
    phase === "two_body"
      ? ["kepler(2)", "orbit(closed)", "dE = 0.000", "splat(1.1M)"]
      : phase === "three_body_chaos"
      ? ["rk4(3-body)", "sling(pass)", "chaos(λ>0)", "splat(1.1M)"]
      : ["eject(starC)", "binary(A+B)", "ghost(+1mm)", "splat(1.1M)"];

  for (let i = 0; i < 5; i++) {
    const ev = events[(Math.floor(f.frame / 4) + i) % events.length];
    ctx.fillStyle = i === 0 ? (isChaos ? "#FDE68A" : "rgba(255,255,255,0.90)") : "rgba(255,255,255,0.34)";
    ctx.fillText(ev, rx, ry);
    ry += 24;
  }

  // Live gravitational-wave oscilloscope
  ry += 22;
  ctx.save();
  ctx.strokeStyle = isGhost ? "rgba(147,197,232,0.85)" : isChaos ? "rgba(253,230,138,0.82)" : "rgba(255,255,255,0.72)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const oscW = 240;
  const oscAmp = 14.0 + f.proximity * 16.0;
  for (let x = 0; x <= oscW; x += 3) {
    const u = x / oscW;
    const waveY =
      ry +
      (Math.sin(u * Math.PI * (4 + f.proximity * 6) + sec * 13.0) * 0.65 +
        Math.sin(u * Math.PI * 9 - sec * 19.0) * 0.35 * f.chaos_level) *
        oscAmp *
        Math.sin(u * Math.PI);
    if (x === 0) ctx.moveTo(rx + x, waveY);
    else ctx.lineTo(rx + x, waveY);
  }
  ctx.stroke();
  ctx.restore();

  // 14-band horizontal spectrum meter
  ry += 44;
  for (let b = 0; b < 14; b++) {
    const level = bands[b] || 0.05;
    const barW = Math.max(4, Math.round(level * 235));
    ctx.fillStyle =
      level > 0.50 ? (isChaos ? "rgba(253,230,138,0.90)" : "rgba(255,255,255,0.90)") : "rgba(255,255,255,0.45)";
    ctx.fillRect(rx, ry + b * 11, barW, 4);
  }

  // --- 6. SUBTLE GLOBAL FOOTER HANDLE (@_RishabhSinha) ---
  ctx.font = "500 22px Menlo, Monaco, 'SF Mono', monospace";
  ctx.fillStyle = "rgba(255,255,255,0.62)";
  ctx.fillText("@_RishabhSinha", 44, H - 56);
  ctx.fillStyle = "rgba(255,255,255,0.36)";
  ctx.textAlign = "right";
  ctx.fillText("Poincaré (1890) · Softened 3-Body RK4", W - 44, H - 56);
  ctx.textAlign = "left";
}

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
  console.log(`[three-body-hud] Composited ${totalFrames} frames -> ${outMp4}`);
}

run();
