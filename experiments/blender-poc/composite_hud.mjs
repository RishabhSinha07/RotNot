#!/usr/bin/env node
/**
 * Render transparent kinetic-caption + bare floating math + A-D interview quiz overlay
 * using @napi-rs/canvas and composite directly onto the headless Blender 3D video + ElevenLabs audio!
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createCanvas } from "/Users/home/Documents/RotNot/tools/puppet-engine/node_modules/@napi-rs/canvas/index.js";

const [, , blenderMp4, audioMp3, timestampsJson, finalMp4, fpsArg = "30"] = process.argv;
if (!blenderMp4 || !audioMp3 || !timestampsJson || !finalMp4) {
  console.error("Usage: node composite_hud.mjs <blender.mp4> <audio.mp3> <timestamps.json> <final.mp4> [fps]");
  process.exit(1);
}

const W = 1080;
const H = 1920;
const FPS = Number(fpsArg) || 30;

const ts = JSON.parse(fs.readFileSync(timestampsJson, "utf-8"));
const totalSec = Number(ts.total_duration_sec || 36);
const totalFrames = Math.ceil(totalSec * FPS);
const beats = Object.fromEntries((ts.beats || []).map((b) => [b.id, b]));
const words = ts.words || [];

// Group words into punchy 1–2 word kinetic chunks (embodied.dev style!)
const chunks = [];
for (let i = 0; i < words.length; ) {
  const w1 = words[i];
  const w2 = words[i + 1];
  const shortPair =
    w2 &&
    w1.word.length <= 5 &&
    w2.word.length <= 7 &&
    !/[.,?!:—]$/.test(w1.word) &&
    w2.start - w1.end < 0.25;
  if (shortPair) {
    chunks.push({ text: `${w1.word} ${w2.word}`, start: w1.start, end: w2.end });
    i += 2;
  } else {
    chunks.push({ text: w1.word, start: w1.start, end: w1.end });
    i += 1;
  }
}

const bHook = beats.hook || { start_sec: 0, duration_sec: 8 };
const bMulti = beats.multipath || { start_sec: 8, duration_sec: 9 };
const bNonRigid = beats.nonrigid || { start_sec: 17, duration_sec: 9 };
const bQuiz = beats.quiz || { start_sec: 26, duration_sec: 11 };

// Find exact timestamp when narrator reveals "the answer is B"
const answerWord = words.find((w, idx) => w.word.toLowerCase() === "answer" && w.start >= bQuiz.start_sec);
const revealSec = answerWord ? answerWord.start + 0.35 : bQuiz.start_sec + bQuiz.duration_sec * 0.72;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawGlowText(ctx, text, x, y, font, fill, glowColor = "rgba(0,0,0,0.85)", blur = 18, align = "center") {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = blur;
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawOverlayFrame(ctx, sec) {
  ctx.clearRect(0, 0, W, H);

  // Subtle top cinematic vignette so floating equations & quiz text stay razor-crisp over bright wireframes
  const topVig = ctx.createLinearGradient(0, 0, 0, sec >= bQuiz.start_sec ? 680 : 380);
  topVig.addColorStop(0, "rgba(3, 4, 8, 0.86)");
  topVig.addColorStop(0.68, "rgba(3, 4, 8, 0.56)");
  topVig.addColorStop(1, "rgba(3, 4, 8, 0.0)");
  ctx.fillStyle = topVig;
  ctx.fillRect(0, 0, W, sec >= bQuiz.start_sec ? 680 : 380);

  // 1. Minimal top interview tag (NO heavy boxes — pure editorial typography!)
  if (sec < bMulti.start_sec) {
    drawGlowText(ctx, "WAYMO · TESLA INTERVIEW QUESTION", W / 2, 128, '700 24px "SF Mono", Menlo, monospace', "#FBBF24", "rgba(251,191,36,0.5)", 20);
    drawGlowText(ctx, "Why Two Street Maps Don't Align", W / 2, 186, '800 46px "SF Pro Display", "Helvetica Neue", sans-serif', "#F1F5F9", "rgba(0,0,0,0.9)", 24);
  } else if (sec < bNonRigid.start_sec) {
    // Bare floating math equation (Computer Modern / Georgia italic serif style!)
    drawGlowText(ctx, "GNSS MULTIPATH REFLECTION", W / 2, 126, '700 22px "SF Mono", Menlo, monospace', "#38BDF8", "rgba(56,189,248,0.5)", 16);
    drawGlowText(ctx, "Δd  =  c · Δt", W / 2, 206, 'italic 600 62px "Times New Roman", Georgia, serif', "#F1F5F9", "rgba(0,0,0,0.95)", 26);
    drawGlowText(ctx, "bounced path adds fake range", W / 2, 266, '500 24px "SF Pro Display", sans-serif', "#FBBF24", "rgba(0,0,0,0.9)", 16);
  } else if (sec < bQuiz.start_sec) {
    drawGlowText(ctx, "SPATIALLY VARYING DRIFT", W / 2, 126, '700 22px "SF Mono", Menlo, monospace', "#F43F5E", "rgba(244,63,94,0.5)", 16);
    drawGlowText(ctx, "e(x)  ≠  const", W / 2, 206, 'italic 600 62px "Times New Roman", Georgia, serif', "#F1F5F9", "rgba(0,0,0,0.95)", 26);
    // Clean bare color legend matching L3 Mint Emerald vs L4 Signal Coral!
    drawGlowText(ctx, "● Day 1 Scan", W / 2 - 140, 272, '700 24px "SF Mono", Menlo, monospace', "#34D399", "rgba(0,0,0,0.9)", 14);
    drawGlowText(ctx, "● Day 2 Scan", W / 2 + 140, 272, '700 24px "SF Mono", Menlo, monospace', "#F43F5E", "rgba(0,0,0,0.9)", 14);
  } else {
    // Beat 4: Clean translucent A / B / C / D interview quiz!
    const revealed = sec >= revealSec;
    drawGlowText(
      ctx,
      revealed ? "ANSWER: B · POSE-GRAPH SLAM" : "HOW DO YOU MERGE BOTH MAPS?",
      W / 2,
      142,
      '800 32px "SF Mono", Menlo, monospace',
      revealed ? "#86EFAC" : "#F6EE6B",
      "rgba(0,0,0,0.95)",
      22
    );

    const opts = [
      { k: "A", label: "Shift Day 2 by one global offset" },
      { k: "B", label: "Piecewise Pose-Graph SLAM + anchors" },
      { k: "C", label: "Average both raw GPS traces" },
      { k: "D", label: "Discard LiDAR & trust GPS only" },
    ];
    opts.forEach((o, i) => {
      const y = 218 + i * 94;
      const isWinner = revealed && o.k === "B";
      const dimmed = revealed && o.k !== "B";
      ctx.save();
      ctx.globalAlpha = dimmed ? 0.42 : 0.94;
      roundRect(ctx, 110, y, W - 220, 74, 16);
      ctx.fillStyle = isWinner ? "rgba(18, 66, 40, 0.94)" : "rgba(6, 8, 14, 0.88)";
      ctx.fill();
      ctx.lineWidth = isWinner ? 2.5 : 1.5;
      ctx.strokeStyle = isWinner ? "#3FB950" : "rgba(255,255,255,0.22)";
      ctx.stroke();

      ctx.font = '800 26px "SF Mono", Menlo, monospace';
      ctx.fillStyle = isWinner ? "#86EFAC" : "#F6EE6B";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`${o.k}.`, 144, y + 37);

      ctx.font = '600 26px "SF Pro Display", "Helvetica Neue", sans-serif';
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(o.label, 198, y + 37);
      ctx.restore();
    });
  }

  // 2. Rapid 1–2 word kinetic centered white caption (embodied.dev signature!)
  const active = chunks.find((c) => sec >= c.start - 0.03 && sec <= c.end + 0.14);
  if (active) {
    const popAge = Math.min(1, Math.max(0, (sec - active.start) / 0.09));
    const scale = 0.92 + 0.08 * popAge;
    ctx.save();
    ctx.translate(W / 2, 1465);
    ctx.scale(scale, scale);
    ctx.font = '800 64px "SF Pro Display", "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 10;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.82)";
    ctx.strokeText(active.text, 0, 0);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(active.text, 0, 0);
    ctx.restore();
  }

  // 3. Subtle global @_RishabhSinha footer badge
  ctx.save();
  const handle = "@_RishabhSinha";
  ctx.font = '600 18px "SF Mono", Menlo, monospace';
  const tw = ctx.measureText(handle).width;
  const pw = tw + 36;
  const ph = 30;
  const px = (W - pw) / 2;
  const py = H - 14 - ph;
  ctx.globalAlpha = 0.72;
  roundRect(ctx, px, py, pw, ph, ph / 2);
  ctx.fillStyle = "rgba(13, 17, 23, 0.84)";
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.24)";
  ctx.stroke();
  ctx.fillStyle = "#E2E8F0";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(handle, W / 2, py + ph / 2 + 0.5);
  ctx.restore();
}

const canvas = createCanvas(W, H);
const ctx = canvas.getContext("2d");

const ff = spawn(
  "ffmpeg",
  [
    "-y",
    "-i", path.resolve(blenderMp4),
    "-f", "rawvideo",
    "-pix_fmt", "rgba",
    "-s", `${W}x${H}`,
    "-r", String(FPS),
    "-i", "-",
    "-i", path.resolve(audioMp3),
    "-filter_complex", "[0:v][1:v]overlay=0:0:format=auto[v]",
    "-map", "[v]",
    "-map", "2:a",
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-crf", "18",
    "-preset", "fast",
    "-c:a", "aac",
    "-b:a", "160k",
    "-shortest",
    "-movflags", "+faststart",
    path.resolve(finalMp4),
  ],
  { stdio: ["pipe", "ignore", "pipe"] }
);

let ffErr = "";
ff.stderr.on("data", (d) => {
  ffErr += d.toString();
});

for (let f = 0; f < totalFrames; f++) {
  drawOverlayFrame(ctx, f / FPS);
  const rgba = canvas.data();
  if (!ff.stdin.write(rgba)) {
    await new Promise((r) => ff.stdin.once("drain", r));
  }
}
ff.stdin.end();

await new Promise((resolve, reject) => {
  ff.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${ffErr}`))));
});
console.log("Composited final Blender + Kinetic Captions HD video:", finalMp4);
