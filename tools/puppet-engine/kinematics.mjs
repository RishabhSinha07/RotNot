/**
 * Deterministic 2D puppet kinematics & physical contact assertions.
 * Adapted from doorlessai/stickman-video-director (MIT License — see VENDOR_MIT_LICENSE.md).
 */

export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export const smoothstep = (t) => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};
export const mix = (a, b, u) => a + (b - a) * u;
export const mix2 = (p, q, u) => [mix(p[0], q[0], u), mix(p[1], q[1], u)];

export const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
export const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

/**
 * Hard contact assertion: throws immediately if two points detach beyond tolerance.
 */
export function contact(a, b, tolerance = 1, event = "contact") {
  if (!isPoint(a) || !isPoint(b) || !Number.isFinite(tolerance) || tolerance < 0) {
    throw new Error(`${event}: invalid geometry ${JSON.stringify([a, b])}`);
  }
  const d = distance(a, b);
  if (d > tolerance) {
    throw new Error(`${event} detached (${d.toFixed(2)} > ${tolerance}): ${JSON.stringify([a, b])}`);
  }
  return d;
}

/**
 * 2-bone analytic Inverse Kinematics (Law of Cosines) for a frontal, uncrossed arm.
 * Guarantees natural elbow bending without limb stretching or accidental torso-crossing.
 *
 * @param {[number, number]} shoulder - Shoulder socket [x, y]
 * @param {[number, number]} hand     - Target hand position [x, y]
 * @param {number} upper              - Upper-arm bone length
 * @param {number} fore               - Forearm bone length
 * @param {-1 | 1} side               - Screen-space side (-1 = viewer's left, +1 = viewer's right)
 * @param {{ allowCross?: boolean }} opts
 * @returns {[number, number]} Elbow joint [x, y]
 */
export function outsideElbow(shoulder, hand, upper, fore, side, { allowCross = false } = {}) {
  const maxReach = upper + fore - 0.5;
  const minReach = Math.abs(upper - fore) + 0.5;
  const d = contact(shoulder, hand, maxReach, "arm_reach");
  if (![upper, fore].every((v) => v > 0 && Number.isFinite(v)) || d <= minReach || ![-1, 1].includes(side)) {
    throw new Error(`Invalid arm geometry (d=${d.toFixed(2)}, upper=${upper}, fore=${fore}, side=${side})`);
  }
  const [x, y] = shoulder;
  const u = (hand[0] - x) / d;
  const v = (hand[1] - y) / d;
  const a = (upper * upper - fore * fore + d * d) / (2 * d);
  const b = Math.sqrt(Math.max(0, upper * upper - a * a));
  const candidates = [1, -1].map((s) => [x + a * u - s * b * v, y + a * v + s * b * u]);
  // Natural human elbow favors outward side AND downward gravity bias (avoids boxy upward elbows)
  const elbow = candidates.sort((p, q) => {
    const score = (pt) => side * (pt[0] - x) * 1.1 + (pt[1] - y) * 0.45;
    return score(q) - score(p);
  })[0];
  if (!allowCross && side * (elbow[0] - x) < -1e-4) {
    throw new Error(
      `Elbow crossed torso (shoulder=${JSON.stringify(shoulder)}, hand=${JSON.stringify(hand)}, side=${side}). Repose hand or set allowCross: true.`
    );
  }
  return elbow;
}

/**
 * Clamps a requested hand target safely inside the arm's physical reach circle before IK.
 * Useful for smooth procedural motion while still asserting hard geometry in outsideElbow().
 */
export function clampHandReach(shoulder, target, upper, fore) {
  const maxR = (upper + fore) * 0.97;
  const minR = Math.abs(upper - fore) + 4;
  const dx = target[0] - shoulder[0];
  const dy = target[1] - shoulder[1];
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return [shoulder[0], shoulder[1] + minR];
  const clamped = clamp(d, minR, maxR);
  return [shoulder[0] + (dx / d) * clamped, shoulder[1] + (dy / d) * clamped];
}

/**
 * Computes deterministic Y coordinate so a character's feet sit strictly on `floorY` (zero floating).
 */
export function supportedY(floorY, baseInArt, scale = 1) {
  if (![floorY, baseInArt, scale].every(Number.isFinite) || scale <= 0) {
    throw new Error(`Invalid support plane (floorY=${floorY}, baseInArt=${baseInArt}, scale=${scale})`);
  }
  return floorY - baseInArt * scale;
}

/**
 * Allocates left/right arm slots exactly once (prevents double-drawn or missing limbs).
 */
export function armSlots(embedded = [], rigged = ["left", "right"]) {
  const slots = [...embedded, ...rigged];
  if (slots.length !== 2 || !slots.includes("left") || !slots.includes("right")) {
    throw new Error(`Duplicate or missing arm slot: ${JSON.stringify(slots)}`);
  }
  return rigged;
}
