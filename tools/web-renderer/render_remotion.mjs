// Unified beat-synced Remotion renderer for RotNot 'remotion' reels (Scene.tsx).
// Usage: node render_remotion.mjs <Scene.tsx> <timestamps.json> <manifest.json> <out.mp4> <width> <height> <fps>
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REMOTION_BIN = path.join(__dirname, "node_modules/.bin/remotion");

const CHROME_CANDIDATES = [
  process.env.ROTNOT_CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

function findChrome() {
  for (const p of CHROME_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(`Chrome/Chromium executable not found. Set ROTNOT_CHROME_PATH.`);
}

const [sceneTsxArg, timestampsArg, manifestArg, outMp4Arg, widthArg, heightArg, fpsArg] =
  process.argv.slice(2);

if (!sceneTsxArg || !timestampsArg || !manifestArg || !outMp4Arg) {
  console.error(
    "Usage: node render_remotion.mjs <Scene.tsx> <timestamps.json> <manifest.json> <out.mp4> <w> <h> <fps>"
  );
  process.exit(1);
}

const sceneTsx = path.resolve(sceneTsxArg);
const timings = JSON.parse(fs.readFileSync(path.resolve(timestampsArg), "utf-8"));
const manifest = JSON.parse(fs.readFileSync(path.resolve(manifestArg), "utf-8"));
const outMp4 = path.resolve(outMp4Arg);
const width = Number(widthArg || 1080);
const height = Number(heightArg || 1920);
const fps = Number(fpsArg || 30);
const totalDurationSec = Math.max(1.0, Number(timings.total_duration_sec || 10.0));
const durationInFrames = Math.ceil(totalDurationSec * fps);

// Generate a lightweight Remotion wrapper inside outMp4's directory pointing to the reel's Scene.tsx
const workDir = path.dirname(outMp4);
const entryFile = path.join(workDir, "_remotion_entry.tsx");
const propsFile = path.join(workDir, "_remotion_props.json");
const relImport = path.relative(workDir, sceneTsx).replace(/\.tsx?$/, "");
const importSpec = relImport.startsWith(".") ? relImport : `./${relImport}`;

fs.writeFileSync(
  propsFile,
  JSON.stringify({ timings, manifest }, null, 2),
  "utf-8"
);

fs.writeFileSync(
  entryFile,
  `import React from "react";
import { Composition, registerRoot } from "remotion";
import SceneComponent from ${JSON.stringify(importSpec)};

const Root: React.FC = () => (
  <Composition
    id="RotNotReel"
    component={SceneComponent as React.FC<any>}
    durationInFrames={${durationInFrames}}
    fps={${fps}}
    width={${width}}
    height={${height}}
    defaultProps={{ timings: {}, manifest: {} }}
  />
);

registerRoot(Root);
`,
  "utf-8"
);

const MAX_ATTEMPTS = 3;
let lastStatus = 1;
for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
  const res = spawnSync(
    REMOTION_BIN,
    [
      "render",
      entryFile,
      "RotNotReel",
      outMp4,
      `--props=${propsFile}`,
      `--browser-executable=${findChrome()}`,
      "--timeout=120000",
      "--concurrency=3",
    ],
    {
      cwd: __dirname,
      stdio: "inherit",
      env: process.env,
    }
  );
  lastStatus = res.status ?? 1;
  if (lastStatus === 0 && fs.existsSync(outMp4)) {
    process.exit(0);
  }
  if (attempt < MAX_ATTEMPTS) {
    console.error(
      `[render_remotion] Attempt ${attempt}/${MAX_ATTEMPTS} failed (exit ${lastStatus}); retrying in 3s...`
    );
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 3000);
  }
}

process.exit(lastStatus || 1);
