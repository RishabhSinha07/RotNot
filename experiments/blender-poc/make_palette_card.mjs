#!/usr/bin/env node
/**
 * Generate a crisp visual reference card for the RotNot Universal 3D Semantic Color System.
 */
import fs from "node:fs";
import path from "node:path";
import { createCanvas } from "/Users/home/Documents/RotNot/tools/puppet-engine/node_modules/@napi-rs/canvas/index.js";

const W = 1600;
const H = 980;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext("2d");

function roundRect(x, y, w, h, r) {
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

ctx.fillStyle = "#090D16";
ctx.fillRect(0, 0, W, H);

ctx.fillStyle = "#F1F5F9";
ctx.font = '800 38px "SF Pro Display", "Helvetica Neue", sans-serif';
ctx.fillText("RotNot Universal 3D Semantic Color System", 56, 72);

ctx.fillStyle = "#94A3B8";
ctx.font = '400 20px "SF Pro Display", "Helvetica Neue", sans-serif';
ctx.fillText("6 strict luminance + hue tiers for ANY 3D technical reel (cars, drones, robots, physics, networks, chips)", 56, 108);

const layers = [
  {
    tier: "L0 · VOID & GROUND",
    role: "Background + Matte-Satin Floor",
    swatches: [
      { hex: "#090D16", name: "Void Navy" },
      { hex: "#1A2233", name: "Satin Road" },
      { hex: "#475569", name: "Lane Marks" },
    ],
    rule: "Low luminance (8–16%), roughness 0.38 — dark enough for glow, light enough that hero silhouettes never vanish.",
    examples: "Streets · Lab floors · Flight arenas · PCB substrates",
  },
  {
    tier: "L1 · ENVIRONMENT",
    role: "Recessed Context & Architecture",
    swatches: [
      { hex: "#0E1422", name: "Tower Core" },
      { hex: "#3B5278", name: "Steel Wire" },
      { hex: "#64748B", name: "Fixtures" },
    ],
    rule: "Muted steel-blue wireframes capped at 0.55 emission — provides spatial speed & scale without fighting data.",
    examples: "Skyscrapers · Warehouse racks · Wind tunnels · Server racks",
  },
  {
    tier: "L2 · HERO SUBJECT",
    role: "Main Actor (10:1 Contrast vs Floor)",
    swatches: [
      { hex: "#F1F5F9", name: "Ceramic White" },
      { hex: "#CBD5E1", name: "Trim Silver" },
      { hex: "#38BDF8", name: "Edge Cyan" },
    ],
    rule: "Highest solid surface brightness + subtle 0.35 self-fill — instantly readable from chase, oblique, AND top-down cams.",
    examples: "Self-driving car · Quadcopter · Humanoid robot · Jet rotor",
  },
  {
    tier: "L3 · PRIMARY SIGNAL",
    role: "Ground Truth / Nominal / Drive 1",
    swatches: [
      { hex: "#34D399", name: "Mint Emerald" },
      { hex: "#10B981", name: "Deep Mint" },
    ],
    rule: "Cool vivid green channel (emission 2.6) reserved strictly for baseline truth, nominal trajectories, or healthy state.",
    examples: "Day 1 map · Ideal trajectory · Valid packets · Lift vector",
  },
  {
    tier: "L4 · ERROR / CONFLICT",
    role: "Drift / Obstacle / Anomaly / Drive 2",
    swatches: [
      { hex: "#F43F5E", name: "Signal Coral" },
      { hex: "#FB7185", name: "Warm Rose" },
    ],
    rule: "Warm high-contrast complement to L3 (emission 3.0) — color-blind safe split for instant visual comparison.",
    examples: "Day 2 drifted map · Obstacle alert · Cache miss · Stall vortex",
  },
  {
    tier: "L5 · ACTIVE ENERGY",
    role: "Live Physics Pulse / Focus / Highlight",
    swatches: [
      { hex: "#FBBF24", name: "Amber Gold" },
      { hex: "#38BDF8", name: "Laser Cyan" },
    ],
    rule: "Peak emission (4.2) used sparingly ONLY for moving energy packets, bounce sparks, active joints, or quiz focus.",
    examples: "Traveling GNSS pulses · Bounce sparks · Thrust arrows · Quiz key",
  },
];

function wrapLines(ctx, text, maxW) {
  const words = text.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

layers.forEach((L, idx) => {
  const col = idx % 2;
  const row = Math.floor(idx / 2);
  const x = 56 + col * 760;
  const y = 148 + row * 262;
  const w = 728;
  const h = 236;

  roundRect(x, y, w, h, 20);
  ctx.fillStyle = "#111827";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
  ctx.stroke();

  const tierColors = ["#94A3B8", "#60A5FA", "#F1F5F9", "#34D399", "#F43F5E", "#FBBF24"];
  ctx.fillStyle = tierColors[idx];
  ctx.font = '700 17px "SF Mono", Menlo, monospace';
  ctx.fillText(L.tier, x + 26, y + 36);

  ctx.fillStyle = "#F8FAFC";
  ctx.font = '700 24px "SF Pro Display", sans-serif';
  ctx.fillText(L.role, x + 26, y + 68);

  // Swatch chips
  L.swatches.forEach((sw, si) => {
    const sx = x + 26 + si * 224;
    const sy = y + 88;
    roundRect(sx, sy, 208, 52, 12);
    ctx.fillStyle = sw.hex;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.stroke();

    const isLight = ["#F1F5F9", "#CBD5E1", "#34D399", "#FBBF24", "#38BDF8", "#FB7185"].includes(sw.hex);
    ctx.fillStyle = isLight ? "#090D16" : "#F8FAFC";
    ctx.font = '700 15px "SF Mono", Menlo, monospace';
    ctx.fillText(`${sw.name}`, sx + 12, sy + 22);
    ctx.font = '500 14px "SF Mono", Menlo, monospace';
    ctx.fillText(sw.hex, sx + 12, sy + 41);
  });

  ctx.fillStyle = "#CBD5E1";
  ctx.font = '400 16px "SF Pro Display", sans-serif';
  const lines = wrapLines(ctx, L.rule, w - 52);
  lines.slice(0, 2).forEach((ln, li) => ctx.fillText(ln, x + 26, y + 170 + li * 22));

  ctx.fillStyle = "#64748B";
  ctx.font = '600 14px "SF Mono", Menlo, monospace';
  ctx.fillText(`USE: ${L.examples}`, x + 26, y + 218);
});

const outPath = "/Users/home/Documents/RotNot/experiments/blender-poc/out/rotnot_3d_palette_spec.png";
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, canvas.toBuffer("image/png"));
console.log("Generated palette spec card:", outPath);
