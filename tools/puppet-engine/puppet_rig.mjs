/**
 * RotNot 2D Modular Puppet Renderer & Mechanical Safe-Area QA Kit (@napi-rs/canvas).
 *
 * Supports:
 * 1) EditorialPuppet: Zero-API, 100% deterministic articulated character rig with
 *    2-bone IK arms (outsideElbow), grounded legs (supportedY), 6 facial expressions,
 *    4 hand poses (open/palm/point/fist), speaking lip-sync, and customizable palette.
 * 2) CutoutPuppet: Loads SHA-256 verified transparent PNG cutout kits (rig.json + PNG parts).
 * 3) Safe-area typography QA gates: Measures actual glyph bounds and enforces portrait margins.
 */

import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { loadImage } from "@napi-rs/canvas";
import {
  outsideElbow,
  clampHandReach,
  supportedY,
  armSlots,
  contact,
  clamp,
} from "./kinematics.mjs";

export const PORTRAIT_SAFE = {
  left: 56,
  right: 1024,
  top: 64,
  bottom: 1856,
  maxWidth: 968,
};

/**
 * Draw subtle matte charcoal or warm editorial paper background with fine grain lines.
 */
export function drawEditorialBackground(ctx, width, height, { theme = "charcoal" } = {}) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  if (theme === "paper") {
    grad.addColorStop(0, "#F7F4EC");
    grad.addColorStop(1, "#ECE6D8");
  } else {
    grad.addColorStop(0, "#101218");
    grad.addColorStop(0.55, "#141720");
    grad.addColorStop(1, "#0C0E13");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid lines
  ctx.save();
  ctx.strokeStyle = theme === "paper" ? "rgba(30, 28, 24, 0.05)" : "rgba(255, 255, 255, 0.032)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= width; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += 90) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw a crisp rounded rectangle helper.
 */
export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/**
 * Mechanical Safe-Area Single-Line Text Gate:
 * Measures actual rendered glyph width and throws if text overflows portrait safe bounds.
 */
export function drawSafeSingleLine(
  ctx,
  text,
  x,
  y,
  { font, color = "#F4F4F6", maxWidth = PORTRAIT_SAFE.maxWidth, align = "center", stroke = null, strokeWidth = 0 } = {}
) {
  if (/[\r\n]/.test(text)) {
    throw new Error(`Single-line text contains newline: ${JSON.stringify(text)}`);
  }
  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  const m = ctx.measureText(text);
  if (m.width > maxWidth) {
    ctx.restore();
    throw new Error(
      `Safe-area text overflow: "${text}" measured ${Math.round(m.width)}px > maxWidth ${maxWidth}px. Shorten text or reduce font size.`
    );
  }
  if (stroke && strokeWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = strokeWidth;
    ctx.lineJoin = "round";
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
  return m;
}

/**
 * Word-wraps text cleanly inside `maxWidth` and enforces `maxLines` so cards never clip.
 */
export function wrapSafeLines(ctx, text, font, maxWidth, maxLines = 3) {
  ctx.save();
  ctx.font = font;
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(w).width > maxWidth) {
        ctx.restore();
        throw new Error(`Word "${w}" exceeds maxWidth ${maxWidth}px in font ${font}`);
      }
      current = w;
    }
  }
  if (current) lines.push(current);
  ctx.restore();
  if (lines.length > maxLines) {
    throw new Error(
      `Wrapped text exceeded maxLines (${lines.length} > ${maxLines}): ${JSON.stringify(lines)}`
    );
  }
  return lines;
}

/**
 * Draw a portrait-safe header + pill badge + phase subtitle.
 */
export function drawHeader(ctx, { title, pill, phase, phaseColor = "#E5C07B", theme = "charcoal" }) {
  const isPaper = theme === "paper";
  drawSafeSingleLine(ctx, title, 540, 108, {
    font: '800 50px -apple-system, "Helvetica Neue", Arial, sans-serif',
    color: isPaper ? "#16181D" : "#F5F5F7",
    maxWidth: 960,
  });

  if (pill) {
    ctx.save();
    ctx.font = '700 19px Menlo, Monaco, monospace';
    const pw = Math.min(820, ctx.measureText(pill).width + 44);
    roundRectPath(ctx, 540 - pw / 2, 148, pw, 40, 20);
    ctx.fillStyle = isPaper ? "rgba(22, 24, 29, 0.08)" : "rgba(229, 192, 123, 0.14)";
    ctx.fill();
    ctx.strokeStyle = isPaper ? "rgba(22, 24, 29, 0.22)" : "rgba(229, 192, 123, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    drawSafeSingleLine(ctx, pill, 540, 168, {
      font: '700 19px Menlo, Monaco, monospace',
      color: isPaper ? "#262932" : "#E5C07B",
      maxWidth: 780,
    });
  }

  if (phase) {
    ctx.save();
    roundRectPath(ctx, 64, 212, 952, 58, 16);
    ctx.fillStyle = isPaper ? "rgba(255,255,255,0.82)" : "rgba(20, 24, 34, 0.9)";
    ctx.fill();
    ctx.strokeStyle = isPaper ? "rgba(22,24,29,0.14)" : "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    drawSafeSingleLine(ctx, phase, 540, 241, {
      font: '700 23px Menlo, Monaco, monospace',
      color: phaseColor,
      maxWidth: 910,
    });
  }
}

/**
 * Draw a clean bottom caption card + mandatory RotNot credit footer inside portrait safe margins.
 */
export function drawBottomHUD(ctx, { caption, credit, theme = "charcoal" }) {
  const isPaper = theme === "paper";
  if (caption) {
    const font = '600 26px -apple-system, "Helvetica Neue", Arial, sans-serif';
    const lines = wrapSafeLines(ctx, caption, font, 872, 2);
    const boxH = lines.length === 1 ? 76 : 114;
    const boxY = 1756 - boxH;

    ctx.save();
    roundRectPath(ctx, 64, boxY, 952, boxH, 18);
    ctx.fillStyle = isPaper ? "rgba(255, 255, 255, 0.92)" : "rgba(18, 21, 30, 0.92)";
    ctx.fill();
    ctx.strokeStyle = isPaper ? "rgba(22, 24, 29, 0.14)" : "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = font;
    ctx.fillStyle = isPaper ? "#181A20" : "#F3F4F6";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    lines.forEach((line, i) => {
      const ly = lines.length === 1 ? boxY + boxH / 2 : boxY + 36 + i * 40;
      ctx.fillText(line, 540, ly);
    });
    ctx.restore();
  }

  if (credit) {
    ctx.save();
    roundRectPath(ctx, 64, 1784, 952, 54, 14);
    ctx.fillStyle = isPaper ? "rgba(22, 24, 29, 0.08)" : "rgba(14, 17, 25, 0.94)";
    ctx.fill();
    ctx.strokeStyle = isPaper ? "rgba(22, 24, 29, 0.12)" : "rgba(255, 255, 255, 0.1)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    drawSafeSingleLine(ctx, credit, 540, 1811, {
      font: '500 20px Menlo, Monaco, monospace',
      color: isPaper ? "#475569" : "#94A3B8",
      maxWidth: 910,
    });
  }
}

/**
 * Editorial Storyteller 2D Puppet Rig:
 * Fully articulated, grounded on `floorY` via `supportedY`, with 2-bone IK arms (`outsideElbow`),
 * swap-in expressions, swap-in hand poses, and zero visual drift across frames/episodes.
 */
export class EditorialPuppet {
  constructor(opts = {}) {
    this.name = opts.name || "narrator";
    this.scale = opts.scale ?? 1.0;
    this.palette = {
      skin: "#F4D5B8",
      skinStroke: "#23262F",
      jacket: "#2D3A4F",
      shirt: "#E8E2D5",
      pants: "#1B202C",
      shoe: "#12151E",
      hair: "#1B1E28",
      accent: "#E5C07B",
      ...opts.palette,
    };
    this.glasses = opts.glasses ?? true;
    // Canonical rig bone dimensions (at scale = 1.0)
    this.dim = {
      footHeight: 280,     // Distance from hip origin to bottom of shoes
      torsoHeight: 168,
      torsoWidth: 108,
      shoulderY: -138,
      shoulderHalfW: 54,
      neckY: -172,
      headRadius: 56,
      upperArm: 78,
      foreArm: 74,
      thigh: 96,
      shin: 94,
    };
    armSlots([], ["left", "right"]);
  }

  /**
   * Compute grounded hip origin [x, y] guaranteed to stand cleanly on `floorY`.
   */
  hipOrigin(x, floorY) {
    const hipY = supportedY(floorY, this.dim.footHeight, this.scale);
    return [x, hipY];
  }

  /**
   * Draw the full articulated puppet at exact frame state.
   */
  draw(
    ctx,
    {
      x = 540,
      floorY = 1480,
      sec = 0,
      pose = {},
      walkPhase = 0,
      facing = 1,
      isSpeaking = false,
      allowCross = false,
    } = {}
  ) {
    const s = this.scale;
    const [hipX, hipY] = this.hipOrigin(x, floorY);
    const breath = Math.sin(sec * 2.4) * 3.0 * s;
    const lean = pose.lean ?? 0;
    const headTilt = pose.headTilt ?? 0;
    const expr = pose.expression || "neutral";

    // Subtle grounded contact shadow strictly on floorY
    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
    ctx.beginPath();
    ctx.ellipse(hipX, floorY + 2, 76 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // --- 1. GROUNDED LEGS (pinned to floorY) ---
    this._drawLegs(ctx, hipX, hipY, floorY, walkPhase, facing, s);

    // --- 2. TORSO (parent frame for shoulders & head) ---
    const torsoAngle = lean * 0.18;
    const cosT = Math.cos(torsoAngle);
    const sinT = Math.sin(torsoAngle);
    const toWorld = (lx, ly) => [
      hipX + (lx * cosT - ly * sinT) * s,
      hipY + breath + (lx * sinT + ly * cosT) * s,
    ];

    const lShoulder = toWorld(-this.dim.shoulderHalfW, this.dim.shoulderY);
    const rShoulder = toWorld(this.dim.shoulderHalfW, this.dim.shoulderY);
    const neckPos = toWorld(0, this.dim.neckY);

    // Back arm (drawn behind torso for crisp depth)
    const leftTargetRaw = pose.left ? [hipX + pose.left[0] * s, hipY + pose.left[1] * s] : [lShoulder[0] - 42 * s, lShoulder[1] + 128 * s];
    const rightTargetRaw = pose.right ? [hipX + pose.right[0] * s, hipY + pose.right[1] * s] : [rShoulder[0] + 42 * s, rShoulder[1] + 128 * s];

    const upperLen = this.dim.upperArm * s;
    const foreLen = this.dim.foreArm * s;
    const lHand = clampHandReach(lShoulder, leftTargetRaw, upperLen, foreLen);
    const rHand = clampHandReach(rShoulder, rightTargetRaw, upperLen, foreLen);

    // Hard 2-bone Inverse Kinematics assertion for BOTH arms every frame!
    const lElbow = outsideElbow(lShoulder, lHand, upperLen, foreLen, -1, { allowCross });
    const rElbow = outsideElbow(rShoulder, rHand, upperLen, foreLen, +1, { allowCross });

    // Draw torso
    ctx.save();
    ctx.translate(hipX, hipY + breath);
    ctx.rotate(torsoAngle);
    const tw = this.dim.torsoWidth * s;
    const th = this.dim.torsoHeight * s;

    // Jacket body
    roundRectPath(ctx, -tw / 2, -th, tw, th + 14 * s, 28 * s);
    ctx.fillStyle = this.palette.jacket;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2.5 * s;
    ctx.stroke();

    // Inner editorial V-shirt & accent lapel detail
    ctx.beginPath();
    ctx.moveTo(-22 * s, -th);
    ctx.lineTo(0, -th + 54 * s);
    ctx.lineTo(22 * s, -th);
    ctx.closePath();
    ctx.fillStyle = this.palette.shirt;
    ctx.fill();

    // Pocket square accent
    roundRectPath(ctx, 18 * s, -th + 58 * s, 22 * s, 7 * s, 3 * s);
    ctx.fillStyle = this.palette.accent;
    ctx.fill();
    ctx.restore();

    // --- 3. HEAD & EXPRESSIONS ---
    this._drawHead(ctx, neckPos, torsoAngle + headTilt * 0.22, expr, facing, isSpeaking, sec, s);

    // --- 4. ARTICULATED IK ARMS & HANDS ---
    this._drawArm(ctx, lShoulder, lElbow, lHand, pose.leftPose || "open", -1, s);
    this._drawArm(ctx, rShoulder, rElbow, rHand, pose.rightPose || "open", +1, s);

    return { hip: [hipX, hipY], lShoulder, rShoulder, lElbow, rElbow, lHand, rHand, neck: neckPos };
  }

  _drawLegs(ctx, hipX, hipY, floorY, walkPhase, facing, s) {
    const stride = Math.sin(walkPhase) * 34 * s;
    const liftL = Math.max(0, Math.cos(walkPhase)) * 14 * s;
    const liftR = Math.max(0, -Math.cos(walkPhase)) * 14 * s;

    const legs = [
      { hip: [hipX - 24 * s, hipY - 4 * s], foot: [hipX - 28 * s + stride, floorY - 12 * s - liftL] },
      { hip: [hipX + 24 * s, hipY - 4 * s], foot: [hipX + 28 * s - stride, floorY - 12 * s - liftR] },
    ];

    for (const leg of legs) {
      // Assert feet never sink below floorY!
      if (leg.foot[1] > floorY + 1) {
        throw new Error(`Foot sank below floor plane (${leg.foot[1]} > ${floorY})`);
      }
      const midX = (leg.hip[0] + leg.foot[0]) / 2 + facing * 10 * s;
      const midY = (leg.hip[1] + leg.foot[1]) / 2;

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = this.palette.pants;
      ctx.lineWidth = 24 * s;
      ctx.beginPath();
      ctx.moveTo(leg.hip[0], leg.hip[1]);
      ctx.lineTo(midX, midY);
      ctx.lineTo(leg.foot[0], leg.foot[1]);
      ctx.stroke();

      // Grounded shoe
      ctx.fillStyle = this.palette.shoe;
      ctx.beginPath();
      ctx.ellipse(leg.foot[0] + facing * 10 * s, leg.foot[1] + 5 * s, 22 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawArm(ctx, shoulder, elbow, hand, handPose, side, s) {
    // Verify bone integrity (zero detachment)
    contact(shoulder, elbow, this.dim.upperArm * s + 1.5, "upper_arm");
    contact(elbow, hand, this.dim.foreArm * s + 1.5, "forearm");

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Sleeve outer stroke
    ctx.strokeStyle = this.palette.jacket;
    ctx.lineWidth = 22 * s;
    ctx.beginPath();
    ctx.moveTo(shoulder[0], shoulder[1]);
    ctx.lineTo(elbow[0], elbow[1]);
    ctx.lineTo(hand[0], hand[1]);
    ctx.stroke();

    // Subtle sleeve highlight
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.lineWidth = 2.5 * s;
    ctx.stroke();

    // Wrist cuff
    const ang = Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]);
    ctx.translate(hand[0], hand[1]);
    ctx.rotate(ang);
    ctx.fillStyle = this.palette.shirt;
    roundRectPath(ctx, -14 * s, -10 * s, 10 * s, 20 * s, 4 * s);
    ctx.fill();

    // Expressive hand pose
    ctx.fillStyle = this.palette.skin;
    ctx.strokeStyle = this.palette.skinStroke;
    ctx.lineWidth = 2 * s;
    if (handPose === "point") {
      ctx.beginPath();
      ctx.arc(4 * s, 0, 12 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Extended pointing index finger
      roundRectPath(ctx, 8 * s, -4.5 * s, 22 * s, 9 * s, 4.5 * s);
      ctx.fill();
      ctx.stroke();
    } else if (handPose === "fist") {
      roundRectPath(ctx, -4 * s, -12 * s, 22 * s, 24 * s, 9 * s);
      ctx.fill();
      ctx.stroke();
    } else if (handPose === "palm") {
      ctx.beginPath();
      ctx.ellipse(9 * s, 0, 16 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // open relaxed hand
      ctx.beginPath();
      ctx.arc(6 * s, 0, 13 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawHead(ctx, neckPos, angle, expr, facing, isSpeaking, sec, s) {
    const r = this.dim.headRadius * s;
    const talkBob = isSpeaking ? Math.sin(sec * 16) * 2.2 * s : 0;

    ctx.save();
    ctx.translate(neckPos[0], neckPos[1] + talkBob);
    ctx.rotate(angle);

    // Neck
    ctx.fillStyle = this.palette.skin;
    roundRectPath(ctx, -12 * s, -16 * s, 24 * s, 28 * s, 8 * s);
    ctx.fill();

    // Head circle
    const cy = -r - 4 * s;
    ctx.beginPath();
    ctx.arc(0, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = this.palette.skin;
    ctx.fill();
    ctx.strokeStyle = this.palette.skinStroke;
    ctx.lineWidth = 2.5 * s;
    ctx.stroke();

    // Hair sweep cap
    ctx.beginPath();
    ctx.arc(0, cy - 6 * s, r * 1.02, Math.PI * 1.05, Math.PI * 1.98);
    ctx.quadraticCurveTo(10 * s, cy - r * 0.42, -r * 0.96, cy - 10 * s);
    ctx.closePath();
    ctx.fillStyle = this.palette.hair;
    ctx.fill();

    // Eyes (shift slightly toward facing direction)
    const fx = facing * 6 * s;
    const eyeY = cy - 2 * s;
    const eyeSpan = 20 * s;
    const blink = (sec % 4.2) > 4.08 ? 0.15 : 1.0;

    ctx.fillStyle = "#151820";
    for (const dx of [-eyeSpan, eyeSpan]) {
      ctx.beginPath();
      ctx.ellipse(fx + dx, eyeY, 5.2 * s, 6.2 * s * blink, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Optional stylish editorial glasses
    if (this.glasses) {
      ctx.strokeStyle = "#1E222D";
      ctx.lineWidth = 2.8 * s;
      for (const dx of [-eyeSpan, eyeSpan]) {
        ctx.beginPath();
        ctx.arc(fx + dx, eyeY, 15 * s, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(fx - eyeSpan + 15 * s, eyeY);
      ctx.lineTo(fx + eyeSpan - 15 * s, eyeY);
      ctx.stroke();
    }

    // Expressive eyebrows
    ctx.strokeStyle = this.palette.hair;
    ctx.lineWidth = 3.6 * s;
    ctx.lineCap = "round";
    const browY = eyeY - 19 * s;
    if (expr === "surprised") {
      for (const dx of [-eyeSpan, eyeSpan]) {
        ctx.beginPath();
        ctx.arc(fx + dx, browY - 4 * s, 11 * s, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    } else if (expr === "thinking") {
      ctx.beginPath();
      ctx.moveTo(fx - eyeSpan - 10 * s, browY);
      ctx.lineTo(fx - eyeSpan + 10 * s, browY);
      ctx.moveTo(fx + eyeSpan - 10 * s, browY - 5 * s);
      ctx.lineTo(fx + eyeSpan + 10 * s, browY - 9 * s);
      ctx.stroke();
    } else if (expr === "concerned") {
      ctx.beginPath();
      ctx.moveTo(fx - eyeSpan - 10 * s, browY + 4 * s);
      ctx.lineTo(fx - eyeSpan + 10 * s, browY - 4 * s);
      ctx.moveTo(fx + eyeSpan - 10 * s, browY - 4 * s);
      ctx.lineTo(fx + eyeSpan + 10 * s, browY + 4 * s);
      ctx.stroke();
    } else {
      for (const dx of [-eyeSpan, eyeSpan]) {
        ctx.beginPath();
        ctx.moveTo(fx + dx - 10 * s, browY);
        ctx.lineTo(fx + dx + 10 * s, browY);
        ctx.stroke();
      }
    }

    // Expressive mouth (+ speaking animation)
    const mouthY = cy + 24 * s;
    ctx.strokeStyle = "#1E222D";
    ctx.fillStyle = "#1E222D";
    ctx.lineWidth = 3.2 * s;
    if (expr === "surprised") {
      ctx.beginPath();
      ctx.ellipse(fx, mouthY + 2 * s, 8 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isSpeaking || expr === "speaking") {
      const openH = (4.5 + Math.abs(Math.sin(sec * 18)) * 7.5) * s;
      ctx.beginPath();
      ctx.ellipse(fx, mouthY, 12 * s, openH, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (expr === "happy") {
      ctx.beginPath();
      ctx.arc(fx, mouthY - 4 * s, 14 * s, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (expr === "concerned") {
      ctx.beginPath();
      ctx.arc(fx, mouthY + 12 * s, 12 * s, 1.2 * Math.PI, 1.8 * Math.PI);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(fx - 11 * s, mouthY);
      ctx.quadraticCurveTo(fx, mouthY + 5 * s, fx + 11 * s, mouthY);
      ctx.stroke();
    }

    ctx.restore();
  }
}

/**
 * Load a SHA-256 verified external PNG cutout rig kit (`rig.json` + transparent PNG parts).
 */
export async function loadCutoutRig(rigJsonPath) {
  const abs = path.resolve(rigJsonPath);
  const dir = path.dirname(abs);
  const spec = JSON.parse(fs.readFileSync(abs, "utf-8"));
  const parts = {};
  for (const [name, entry] of Object.entries(spec.parts || {})) {
    const file = path.join(dir, entry.file);
    const bytes = fs.readFileSync(file);
    if (entry.sha256) {
      const actual = createHash("sha256").update(bytes).digest("hex");
      if (actual !== entry.sha256) {
        throw new Error(`Cutout hash mismatch for part '${name}': expected ${entry.sha256}, got ${actual}`);
      }
    }
    parts[name] = {
      image: await loadImage(bytes),
      anchor: entry.anchor || [0.5, 0.5],
      scale: entry.scale ?? 1.0,
    };
  }
  return { spec, parts };
}
