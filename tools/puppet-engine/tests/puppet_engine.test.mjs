import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { createCanvas } from "@napi-rs/canvas";

import {
  contact,
  outsideElbow,
  supportedY,
  armSlots,
  distance,
} from "../kinematics.mjs";
import { buildGestureTrack } from "../gesture_track.mjs";
import { prepareCutout } from "../cutout.mjs";
import { EditorialPuppet, drawSafeSingleLine } from "../puppet_rig.mjs";

test("outsideElbow solves exact 2-bone IK and rejects detached or crossed arms", () => {
  const shoulder = [100, 100];
  const hand = [180, 170];
  const upper = 80;
  const fore = 75;
  const elbow = outsideElbow(shoulder, hand, upper, fore, +1);
  assert.ok(Math.abs(distance(shoulder, elbow) - upper) < 1e-4);
  assert.ok(Math.abs(distance(elbow, hand) - fore) < 1e-4);
  assert.ok(elbow[0] >= shoulder[0]);

  // Out of reach throws immediately
  assert.throws(() => outsideElbow(shoulder, [400, 100], upper, fore, +1), /detached/);
  // Illegal torso crossover throws unless allowCross is set
  assert.throws(() => outsideElbow([100, 100], [30, 100], 80, 75, +1), /crossed/);
});

test("supportedY and armSlots enforce grounded feet and exact limb slots", () => {
  assert.equal(supportedY(1500, 280, 1.0), 1220);
  assert.deepEqual(armSlots([], ["left", "right"]), ["left", "right"]);
  assert.throws(() => armSlots(["left"], ["left", "right"]), /Duplicate/);
  assert.throws(() => contact([0, 0], [10, 0], 1, "hand_cup"), /detached/);
});

test("buildGestureTrack eases smoothly and rejects overlapping cues", () => {
  const beats = [
    { id: "hook", start_sec: 0, duration_sec: 4 },
    { id: "twist", start_sec: 4, duration_sec: 4 },
  ];
  const track = buildGestureTrack({
    rest: { right: [90, 60], rightPose: "open", expression: "neutral" },
    beats,
    cues: [
      { beat: "hook", offset: 0.8, right: [160, -90], rightPose: "point", expression: "thinking", hold: 0.5, meaning: "point_up" },
      { beat: "twist", offset: 0.8, right: [180, -40], rightPose: "palm", expression: "surprised", hold: 0.6, meaning: "reveal" },
    ],
  });

  // At t=0 (rest)
  assert.equal(track.poseAt(0).expression, "neutral");
  // At peak of cue 1 (0.8 + 0.18 = 0.98s -> inside hold)
  const p1 = track.poseAt(1.1);
  assert.equal(p1.expression, "thinking");
  assert.equal(p1.rightPose, "point");
  assert.equal(p1.activity, 1);
  // Returns cleanly to rest between cues
  assert.equal(track.poseAt(3.0).activity, 0);

  // Overlapping cues throw immediately (anti-jitter guard)
  assert.throws(
    () =>
      buildGestureTrack({
        beats,
        cues: [
          { at: 1.0, hold: 1.5, right: [140, -60], meaning: "first" },
          { at: 1.5, hold: 0.5, right: [120, -20], meaning: "overlapping_second" },
        ],
      }),
    /Overlapping gestures/
  );
});

test("EditorialPuppet renders cleanly and safe-area text gate catches overflow", () => {
  const canvas = createCanvas(1080, 1920);
  const ctx = canvas.getContext("2d");
  const puppet = new EditorialPuppet({ name: "host" });
  const joints = puppet.draw(ctx, { x: 540, floorY: 1480, sec: 1.2, isSpeaking: true });
  assert.ok(joints.lElbow && joints.rElbow);

  assert.throws(
    () =>
      drawSafeSingleLine(
        ctx,
        "This single line headline is deliberately way too long to fit inside a 9:16 phone safe area margin",
        540,
        100,
        { font: '800 50px Arial, sans-serif', maxWidth: 900 }
      ),
    /Safe-area text overflow/
  );
});

test("prepareCutout strips white outer background into SHA-256 locked RGBA cutout", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rotnot-cutout-"));
  const src = path.join(tmp, "raw.png");
  const dst = path.join(tmp, "cut.png");

  // Create a 60x60 white square with a 20x20 blue block centered inside
  const raw = Buffer.alloc(60 * 60 * 4, 255);
  for (let y = 20; y < 40; y++) {
    for (let x = 20; x < 40; x++) {
      const o = (y * 60 + x) * 4;
      raw[o] = 30;
      raw[o + 1] = 100;
      raw[o + 2] = 220;
      raw[o + 3] = 255;
    }
  }
  await sharp(raw, { raw: { width: 60, height: 60, channels: 4 } }).png().toFile(src);

  const meta = await prepareCutout(src, dst);
  assert.equal(meta.width, 20);
  assert.equal(meta.height, 20);
  assert.ok(fs.existsSync(dst));
  assert.ok(fs.existsSync(`${dst}.prep.json`));
});
