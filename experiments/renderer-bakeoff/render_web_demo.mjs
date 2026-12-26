// Deterministic 1080x1920@30fps headless Chrome -> ffmpeg renderer for HTML/GSAP & Three.js WebGL demos
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const CHROME_PATH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const MIME = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".mjs": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || "/").split("?")[0];
      const filePath = path.join(rootDir, cleanUrl);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function renderPage({ rootDir, relUrl, outMp4, durationSec = 10, fps = 30 }) {
  const { server, port } = await startStaticServer(rootDir);
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  });

  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.goto(`http://127.0.0.1:${port}/${relUrl}`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => typeof window.__renderAt === "function", { timeout: 15000 });

  const totalFrames = Math.round(durationSec * fps);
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
      outMp4,
    ],
    { stdio: ["pipe", "ignore", "pipe"] }
  );

  let ffErr = "";
  ff.stderr.on("data", (d) => { ffErr += d.toString(); });

  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps;
    await page.evaluate((sec) => window.__renderAt(sec), t);
    const png = await page.screenshot({ type: "png" });
    if (!ff.stdin.write(png)) {
      await new Promise((r) => ff.stdin.once("drain", r));
    }
  }
  ff.stdin.end();
  await new Promise((resolve, reject) => {
    ff.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${ffErr}`))));
  });

  await browser.close();
  server.close();
  console.log(`Rendered ${outMp4} (${totalFrames} frames @ ${fps}fps)`);
}

const rootDir = path.resolve(process.cwd());
const target = process.argv[2];
if (target === "finance") {
  await renderPage({
    rootDir,
    relUrl: "03_html_gsap_finance/demo.html",
    outMp4: path.join(rootDir, "out/03_html_gsap_finance_yield.mp4"),
    durationSec: 10,
    fps: 30,
  });
} else if (target === "biotech") {
  await renderPage({
    rootDir,
    relUrl: "04_threejs_3d_biotech/demo.html",
    outMp4: path.join(rootDir, "out/04_threejs_3d_biotech_dna.mp4"),
    durationSec: 10,
    fps: 30,
  });
} else if (target === "sim") {
  await renderPage({
    rootDir,
    relUrl: "05_threejs_3d_sim/demo.html",
    outMp4: path.join(rootDir, "out/06_threejs_3d_autonomous_car.mp4"),
    durationSec: 11,
    fps: 30,
  });
} else {
  throw new Error("Pass 'finance', 'biotech', or 'sim'");
}
