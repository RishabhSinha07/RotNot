/**
 * Non-overlapping, beat- and word-anchored gesture track scheduler.
 * Guarantees fluent anticipation -> attack -> hold -> release easing and automatic return to rest
 * without jitter or cue collisions.
 *
 * Adapted from doorlessai/stickman-video-director (MIT License — see VENDOR_MIT_LICENSE.md).
 */

import { mix, mix2, smoothstep, isPoint } from "./kinematics.mjs";

const VALID_HAND_POSES = new Set(["fist", "palm", "point", "open"]);
const VALID_EXPRESSIONS = new Set(["neutral", "thinking", "surprised", "happy", "concerned", "speaking"]);

/**
 * Resolve a cue's anchor timestamp from either an explicit `at` second or `{ beat, offset }` via RotNot timings.
 */
function resolveCueAnchor(cue, beatMap) {
  if (Number.isFinite(cue.at)) return cue.at;
  if (typeof cue.beat === "string" && beatMap.has(cue.beat)) {
    const b = beatMap.get(cue.beat);
    const offset = Number.isFinite(cue.offset) ? cue.offset : 0;
    const rel = Number.isFinite(cue.fraction) ? b.duration_sec * cue.fraction : 0;
    return b.start_sec + offset + rel;
  }
  throw new Error(`Gesture cue missing valid 'at' second or known 'beat' id: ${JSON.stringify(cue)}`);
}

/**
 * Build a deterministic, overlap-checked gesture track.
 *
 * @param {object} config
 * @param {object} config.rest   - Default rest pose (relative to puppet origin: left, right, leftPose, rightPose, expression, lean)
 * @param {Array}  config.cues   - Ordered or unordered list of gesture cues
 * @param {Array}  [config.beats] - RotNot timings.beats array
 */
export function buildGestureTrack({ rest, cues = [], beats = [] }) {
  const baseRest = {
    left: [-95, 65],
    right: [95, 65],
    leftPose: "open",
    rightPose: "open",
    expression: "neutral",
    lean: 0,
    headTilt: 0,
    ...rest,
  };

  const beatMap = new Map((beats || []).map((b) => [b.id, b]));

  const events = cues
    .map((cue, idx) => {
      if (!cue.meaning || !String(cue.meaning).trim()) {
        throw new Error(`Gesture cue #${idx} requires a non-empty 'meaning' description.`);
      }
      const anchor = resolveCueAnchor(cue, beatMap);
      const anticipation = cue.anticipation ?? 0.12;
      const attack = cue.attack ?? 0.18;
      const hold = cue.hold ?? 0.65;
      const release = cue.release ?? 0.28;
      if (![anticipation, attack, hold, release].every((v) => Number.isFinite(v) && v >= 0) || attack <= 0 || release <= 0) {
        throw new Error(`Invalid timing envelope on gesture cue #${idx} ('${cue.meaning}').`);
      }

      for (const side of ["left", "right"]) {
        if (cue[side] !== undefined && !isPoint(cue[side])) {
          throw new Error(`Invalid ${side} hand target on cue '${cue.meaning}': ${JSON.stringify(cue[side])}`);
        }
        const pKey = `${side}Pose`;
        if (cue[pKey] !== undefined && !VALID_HAND_POSES.has(cue[pKey])) {
          throw new Error(`Invalid ${pKey} '${cue[pKey]}' on cue '${cue.meaning}'`);
        }
      }
      if (cue.expression !== undefined && !VALID_EXPRESSIONS.has(cue.expression)) {
        throw new Error(`Invalid expression '${cue.expression}' on cue '${cue.meaning}'`);
      }

      const start = Math.max(0, anchor - anticipation);
      const peak = anchor + attack;
      const holdEnd = peak + hold;
      const end = holdEnd + release;
      return { ...cue, anchor, start, peak, holdEnd, end };
    })
    .sort((a, b) => a.start - b.start);

  // Hard anti-jitter guard: reject overlapping gesture envelopes
  for (let i = 1; i < events.length; i++) {
    const prev = events[i - 1];
    const curr = events[i];
    if (curr.start < prev.end - 1e-6) {
      throw new Error(
        `Overlapping gestures: '${prev.meaning}' ends at ${prev.end.toFixed(2)}s, ` +
          `but '${curr.meaning}' starts at ${curr.start.toFixed(2)}s. Shorten hold or space cues further apart.`
      );
    }
  }

  /**
   * Evaluate the puppet's smooth pose at exact time `sec`.
   */
  function poseAt(sec) {
    const ev = events.find((e) => sec >= e.start && sec <= e.end);
    let u = 0;
    if (ev) {
      if (sec < ev.peak) {
        u = smoothstep((sec - ev.start) / Math.max(1e-6, ev.peak - ev.start));
      } else if (sec <= ev.holdEnd) {
        u = 1;
      } else {
        u = 1 - smoothstep((sec - ev.holdEnd) / Math.max(1e-6, ev.end - ev.holdEnd));
      }
    }

    const out = {
      left: [...baseRest.left],
      right: [...baseRest.right],
      leftPose: baseRest.leftPose,
      rightPose: baseRest.rightPose,
      expression: baseRest.expression,
      lean: baseRest.lean,
      headTilt: baseRest.headTilt,
      activity: u,
      activeMeaning: ev ? ev.meaning : null,
    };

    if (ev) {
      if (ev.left) out.left = mix2(baseRest.left, ev.left, u);
      if (ev.right) out.right = mix2(baseRest.right, ev.right, u);
      if (ev.leftPose && u > 0.25) out.leftPose = ev.leftPose;
      if (ev.rightPose && u > 0.25) out.rightPose = ev.rightPose;
      if (ev.expression && u > 0.18) out.expression = ev.expression;
      if (Number.isFinite(ev.lean)) out.lean = mix(baseRest.lean, ev.lean, u);
      if (Number.isFinite(ev.headTilt)) out.headTilt = mix(baseRest.headTilt, ev.headTilt, u);
    }
    return out;
  }

  return { rest: baseRest, events, poseAt };
}
