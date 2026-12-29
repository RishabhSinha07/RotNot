#!/usr/bin/env node
/**
 * Render a transparent global footer watermark PNG for RotNot reels.
 * Usage:
 *   node render_watermark.mjs <outPngPath> <width> <height> <handle> [opacity] [style]
 *
 * Works consistently across all 5 renderers (manim, remotion, html-gsap, threejs, puppet-2d)
 * by sitting cleanly in the dedicated bottom margin below each engine's source credit pill.
 */

import fs from "node:fs";
import path from "node:path";
import { createCanvas } from "@napi-rs/canvas";

function roundRectPath(ctx, x, y, w, h, r) {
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

function main() {
  const [, , outPngPath, widthArg, heightArg, handleArg, opacityArg = "0.72", styleArg = "footer"] =
    process.argv;

  if (!outPngPath || !widthArg || !heightArg || !handleArg) {
    console.error("Usage: node render_watermark.mjs <outPng> <width> <height> <handle> [opacity] [style]");
    process.exit(1);
  }

  const width = Math.max(1, Number.parseInt(widthArg, 10));
  const height = Math.max(1, Number.parseInt(heightArg, 10));
  const handle = String(handleArg).trim();
  const opacity = Math.min(1, Math.max(0.05, Number.parseFloat(opacityArg) || 0.72));
  const style = String(styleArg || "footer").trim().toLowerCase();

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  if (style !== "none" && handle.length > 0) {
    const isPortrait = height >= width;
    const scale = isPortrait ? height / 1920 : height / 1080;

    const fontSize = Math.max(12, Math.round(18 * scale));
    const padX = Math.round(18 * scale);
    const pillH = Math.round(30 * scale);
    const bottomMargin = Math.round(12 * scale);

    ctx.save();
    ctx.font = `600 ${fontSize}px "SF Mono", "Menlo", "Consolas", monospace`;
    const textW = ctx.measureText(handle).width;
    const pillW = Math.round(textW + padX * 2);
    const pillX = Math.round((width - pillW) / 2);
    const pillY = Math.round(height - bottomMargin - pillH);

    // Subtle matte charcoal pill that blends cleanly with RotNot's dark canvas
    ctx.globalAlpha = opacity;
    roundRectPath(ctx, pillX, pillY, pillW, pillH, Math.round(pillH / 2));
    ctx.fillStyle = "rgba(13, 17, 23, 0.84)";
    ctx.fill();
    ctx.lineWidth = Math.max(1, 1.2 * scale);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.24)";
    ctx.stroke();

    // Crisp handle text
    ctx.fillStyle = "#E2E8F0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(handle, width / 2, pillY + pillH / 2 + Math.round(0.5 * scale));
    ctx.restore();
  }

  fs.mkdirSync(path.dirname(path.resolve(outPngPath)), { recursive: true });
  fs.writeFileSync(outPngPath, canvas.toBuffer("image/png"));
}

main();
