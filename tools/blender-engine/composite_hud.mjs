#!/usr/bin/env node
/**
 * Reusable RotNot Blender 3D HUD & Kinetic Caption Compositor (`tools/blender-engine/composite_hud.mjs`).
 *
 * Composites word-synced 1–2 word kinetic white captions, bare floating serif math equations,
 * optional A–D interview quiz overlays, and the global @_RishabhSinha handle onto a headless
 * Blender 3D video + ElevenLabs voiceover in one fast ffmpeg pass.
 *
 * Usage:
 *   node tools/blender-engine/composite_hud.mjs <blender.mp4> <audio.mp3> <timestamps.json> <hud_spec.json> <out.mp4> [fps]
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCanvas } from "../puppet-engine/node_modules/@napi-rs/canvas/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const [, , blenderMp4, audioMp3, timestampsJson, hudSpecJson, finalMp4, fpsArg = "30"] = process.argv;

if (!blenderMp4 || !audioMp3 || !timestampsJson || !hudSpecJson || !finalMp4) {
  console.error(
    "Usage: node composite_hud.mjs <blender.mp4> <audio.mp3> <timestamps.json> <hud_spec.json> <out.mp4> [fps]"
  );
  process.exit(1);
}

const W = 1080;
const H = 1920;
const FPS = Number(fpsArg) || 30;

const ts = JSON.parse(fs.readFileSync(timestampsJson, "utf-8"));
const spec = JSON.parse(fs.readFileSync(hudSpecJson, "utf-8"));
const totalSec = Number(ts.total_duration_sec || 45);
const totalFrames = Math.ceil(totalSec * FPS);
const beats = ts.beats || [];
const words = ts.words || [];

// Group words into punchy 1–2 word kinetic captions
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

function drawGlowText(ctx, text, x, y, font, fill, glowColor = "rgba(0,0,0,0.9)", blur = 20) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = blur;
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function activeBeatAt(sec) {
  for (let i = beats.length - 1; i >= 0; i--) {
    if (sec >= beats[i].start_sec) return beats[i];
  }
  return beats[0] || { id: "hook", start_sec: 0, duration_sec: totalSec };
}

function drawFrame(ctx, sec) {
  ctx.clearRect(0, 0, W, H);
  const b = activeBeatAt(sec);
  const panel = (spec.beat_panels || {})[b.id] || {};
  const isQuiz = Boolean(panel.quiz);

  // Subtle top vignette for crisp typography over bright 3D geometry
  const vigH = isQuiz ? 680 : 380;
  const vig = ctx.createLinearGradient(0, 0, 0, vigH);
  vig.addColorStop(0, "rgba(3, 4, 8, 0.86)");
  vig.addColorStop(0.68, "rgba(3, 4, 8, 0.56)");
  vig.addColorStop(1, "rgba(3, 4, 8, 0.0)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, vigH);

  if (isQuiz) {
    const revealKeyword = (panel.quiz.reveal_word || "answer").toLowerCase();
    const wMatch = words.find((w) => w.word.toLowerCase().includes(revealKeyword) && w.start >= b.start_sec);
    const revealSec = wMatch ? wMatch.start + 0.35 : b.start_sec + b.duration_sec * 0.72;
    const revealed = sec >= revealSec;

    drawGlowText(
      ctx,
      revealed ? panel.quiz.reveal_title : panel.quiz.question,
      W / 2,
      142,
      '800 32px "SF Mono", Menlo, monospace',
      revealed ? "#34D399" : "#FBBF24",
      "rgba(0,0,0,0.95)",
      22
    );

    (panel.quiz.options || []).forEach((opt, i) => {
      const y = 218 + i * 94;
      const isWinner = revealed && opt.key === panel.quiz.correct_key;
      const dimmed = revealed && opt.key !== panel.quiz.correct_key;
      ctx.save();
      ctx.globalAlpha = dimmed ? 0.42 : 0.94;
      roundRect(ctx, 110, y, W - 220, 74, 16);
      ctx.fillStyle = isWinner ? "rgba(18, 66, 40, 0.94)" : "rgba(6, 8, 14, 0.88)";
      ctx.fill();
      ctx.lineWidth = isWinner ? 2.5 : 1.5;
      ctx.strokeStyle = isWinner ? "#34D399" : "rgba(255,255,255,0.22)";
      ctx.stroke();

      ctx.font = '800 26px "SF Mono", Menlo, monospace';
      ctx.fillStyle = isWinner ? "#34D399" : "#FBBF24";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`${opt.key}.`, 144, y + 37);

      ctx.font = '600 26px "SF Pro Display", "Helvetica Neue", sans-serif';
      ctx.fillStyle = "#F1F5F9";
      ctx.fillText(opt.label, 198, y + 37);
      ctx.restore();
    });
  } else {
    if (panel.eyebrow) {
      drawGlowText(
        ctx,
        panel.eyebrow,
        W / 2,
        126,
        '700 23px "SF Mono", Menlo, monospace',
        panel.eyebrow_color || "#FBBF24"
      );
    }
    if (panel.equation) {
      drawGlowText(
        ctx,
        panel.equation,
        W / 2,
        206,
        'italic 600 62px "Times New Roman", Georgia, serif',
        "#F1F5F9"
      );
    } else if (panel.headline) {
      drawGlowText(
        ctx,
        panel.headline,
        W / 2,
        188,
        '800 46px "SF Pro Display", "Helvetica Neue", sans-serif',
        "#F1F5F9"
      );
    }
    if (panel.subtext) {
      drawGlowText(
        ctx,
        panel.subtext,
        W / 2,
        268,
        '500 24px "SF Pro Display", sans-serif',
        panel.subtext_color || "#FBBF24"
      );
    }
    if (Array.isArray(panel.legend) && panel.legend.length === 2) {
      drawGlowText(ctx, `● ${panel.legend[0].label}`, W / 2 - 145, 272, '700 24px "SF Mono", Menlo, monospace', panel.legend[0].color);
      drawGlowText(ctx, `● ${panel.legend[1].label}`, W / 2 + 145, 272, '700 24px "SF Mono", Menlo, monospace', panel.legend[1].color);
    }
  }

  // Rapid 1–2 word kinetic centered white caption
  const active = chunks.find((c) => sec >= c.start - 0.03 && sec <= c.end + 0.14);
  if (active) {
    const pop = Math.min(1, Math.max(0, (sec - active.start) / 0.09));
    const s = 0.92 + 0.08 * pop;
    ctx.save();
    ctx.translate(W / 2, 1465);
    ctx.scale(s, s);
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
  drawFrame(ctx, f / FPS);
  const rgba = canvas.data();
  if (!ff.stdin.write(rgba)) {
    await new Promise((r) => ff.stdin.once("drain", r));
  }
}
ff.stdin.end();

await new Promise((resolve, reject) => {
  ff.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${ffErr}`))));
});
