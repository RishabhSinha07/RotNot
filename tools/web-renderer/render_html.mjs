// Unified beat-synced headless Chrome -> ffmpeg renderer for RotNot 'html-gsap' and 'threejs' reels.
// Usage: node render_html.mjs <scene.html> <timestamps.json> <manifest.json> <out.mp4> <width> <height> <fps>
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const NODE_MODULES = path.join(__dirname, "node_modules");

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
  throw new Error(
    `Chrome/Chromium executable not found. Set ROTNOT_CHROME_PATH or install Chrome. Checked: ${CHROME_CANDIDATES.join(", ")}`
  );
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

function startServer(reelDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = decodeURIComponent((req.url || "/").split("?")[0]);
      let filePath;
      if (cleanUrl.startsWith("/vendor/gsap/")) {
        filePath = path.join(NODE_MODULES, "gsap/dist", cleanUrl.slice("/vendor/gsap/".length));
      } else if (cleanUrl.startsWith("/vendor/three/")) {
        filePath = path.join(NODE_MODULES, "three/build", cleanUrl.slice("/vendor/three/".length));
      } else {
        filePath = path.join(reelDir, cleanUrl.replace(/^\/+/, ""));
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end(`Not found: ${cleanUrl}`);
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

const [sceneHtmlArg, timestampsArg, manifestArg, outMp4Arg, widthArg, heightArg, fpsArg] =
  process.argv.slice(2);

if (!sceneHtmlArg || !timestampsArg || !manifestArg || !outMp4Arg) {
  console.error(
    "Usage: node render_html.mjs <scene.html> <timestamps.json> <manifest.json> <out.mp4> <w> <h> <fps>"
  );
  process.exit(1);
}

const sceneHtml = path.resolve(sceneHtmlArg);
const reelDir = path.dirname(sceneHtml);
const sceneFile = path.basename(sceneHtml);
const timings = JSON.parse(fs.readFileSync(path.resolve(timestampsArg), "utf-8"));
const manifest = JSON.parse(fs.readFileSync(path.resolve(manifestArg), "utf-8"));
const width = Number(widthArg || 1080);
const height = Number(heightArg || 1920);
const fps = Number(fpsArg || 30);
const logicalWidth = width >= height ? 1920 : 1080;
const logicalHeight = width >= height ? 1080 : 1920;
const scaleFactor = Math.min(width / logicalWidth, height / logicalHeight);
const totalDurationSec = Math.max(1.0, Number(timings.total_duration_sec || 10.0));
const totalFrames = Math.ceil(totalDurationSec * fps);

const { server, port } = await startServer(reelDir);
const browser = await chromium.launch({
  executablePath: findChrome(),
  headless: true,
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
});

try {
  const page = await browser.newPage({
    viewport: { width: logicalWidth, height: logicalHeight },
    deviceScaleFactor: scaleFactor,
  });
  await page.addInitScript(
    ({ timingsData, manifestData }) => {
      window.ROTNOT_TIMINGS = timingsData;
      window.ROTNOT_MANIFEST = manifestData;
      window.rotnotBeat = (id) =>
        (timingsData.beats || []).find((b) => b.id === id) || { start_sec: 0, duration_sec: 5 };
    },
    { timingsData: timings, manifestData: manifest }
  );

  await page.goto(`http://127.0.0.1:${port}/${sceneFile}`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => typeof window.__renderAt === "function", { timeout: 20000 });

  const ff = spawn(
    "ffmpeg",
    [
      "-y",
      "-f", "image2pipe",
      "-vcodec", "png",
      "-r", String(fps),
      "-i", "-",
      "-c:v", "libx264",
      "-pix_fmt", "yuv420p",
      "-crf", "18",
      "-preset", "fast",
      path.resolve(outMp4Arg),
    ],
    { stdio: ["pipe", "ignore", "pipe"] }
  );

  let ffErr = "";
  ff.stderr.on("data", (d) => {
    ffErr += d.toString();
  });

  for (let f = 0; f < totalFrames; f++) {
    const sec = f / fps;
    await page.evaluate((t) => window.__renderAt(t), sec);
    const png = await page.screenshot({ type: "png", animations: "disabled", timeout: 120000 });
    if (!ff.stdin.write(png)) {
      await new Promise((r) => ff.stdin.once("drain", r));
    }
  }
  ff.stdin.end();
  await new Promise((resolve, reject) => {
    ff.on("close", (code) =>
      code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${ffErr}`))
    );
  });
} finally {
  await browser.close();
  server.close();
}
