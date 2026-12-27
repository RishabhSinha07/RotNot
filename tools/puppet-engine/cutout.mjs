/**
 * Offline cutout preparation utility for external PNG character artwork.
 * Uses corner-seeded 4-connected flood-fill via sharp to strip solid/paper backgrounds
 * into clean transparent RGBA cutouts, locked with a SHA-256 .prep.json manifest.
 *
 * Adapted from doorlessai/stickman-video-director (MIT License — see VENDOR_MIT_LICENSE.md).
 */

import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

function foregroundBounds(mask, w, h) {
  let left = w, top = h, right = -1, bottom = -1;
  for (let i = 0; i < w * h; i++) {
    if (!mask[i]) {
      const x = i % w;
      const y = (i / w) | 0;
      if (x < left) left = x;
      if (y < top) top = y;
      if (x > right) right = x;
      if (y > bottom) bottom = y;
    }
  }
  if (right < left) {
    throw new Error("Empty cutout: no foreground pixels detected. Inspect source artwork.");
  }
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

/**
 * Strip connected outer background from an image file and write a SHA-256 locked transparent PNG cutout.
 */
export async function prepareCutout(inputPath, outputPath, { tolerance = 18 } = {}) {
  const originalBytes = fs.readFileSync(inputPath);
  const { data, info } = await sharp(originalBytes)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  const n = w * h;
  const kind = new Uint8Array(n); // 0 = fg, 1 = bg candidate, 2 = outer connected bg
  const queue = new Uint32Array(n);

  // Sample first opaque corner pixel as background color reference
  const corners = [0, w - 1, n - w, n - 1];
  const refIdx = corners.find((i) => data[i * 4 + 3] > 180) ?? 0;
  const sr = data[refIdx * 4];
  const sg = data[refIdx * 4 + 1];
  const sb = data[refIdx * 4 + 2];

  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const r = data[o], g = data[o + 1], b = data[o + 2], a = data[o + 3];
    if (
      a < 16 ||
      (Math.abs(r - sr) <= tolerance &&
        Math.abs(g - sg) <= tolerance &&
        Math.abs(b - sb) <= tolerance)
    ) {
      kind[i] = 1;
    }
  }

  let end = 0;
  const push = (idx) => {
    if (kind[idx] === 1) {
      kind[idx] = 2;
      queue[end++] = idx;
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push(n - w + x);
  }
  for (let i = 0; i < n; i += w) {
    push(i);
    push(i + w - 1);
  }
  for (let t = 0; t < end; t++) {
    const i = queue[t];
    const x = i % w;
    if (x > 0) push(i - 1);
    if (x + 1 < w) push(i + 1);
    if (i >= w) push(i - w);
    if (i + w < n) push(i + w);
  }
  for (let t = 0; t < end; t++) {
    data[queue[t] * 4 + 3] = 0;
  }

  const fgMask = new Uint8Array(n);
  for (let i = 0; i < n; i++) fgMask[i] = kind[i] === 2 ? 1 : 0;
  const crop = foregroundBounds(fgMask, w, h);

  const outPng = await sharp(data, { raw: { width: w, height: h, channels: 4 } })
    .extract(crop)
    .png()
    .toBuffer();

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, outPng);

  const prepMeta = {
    schema: "rotnot-cutout-v1",
    source: path.basename(inputPath),
    source_sha256: sha256(originalBytes),
    cutout_sha256: sha256(outPng),
    crop,
    width: crop.width,
    height: crop.height,
  };
  fs.writeFileSync(`${outputPath}.prep.json`, JSON.stringify(prepMeta, null, 2) + "\n");
  return prepMeta;
}
