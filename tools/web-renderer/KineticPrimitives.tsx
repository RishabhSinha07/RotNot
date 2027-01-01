import React, { useEffect, useRef } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * RotNot Kinetic-Visual Primitives (`tools/web-renderer/KineticPrimitives.tsx`)
 *
 * Keyframes-class motion graphics kit for high-retention vertical reels (1080×1920 @ 30fps):
 *  - ZERO slide headers, ZERO dashboard cards, ZERO progress bars, ZERO bottom captions
 *  - Pure pitch-black void (#08080A) with subtle depth spotlight
 *  - Upper-third whisper-clean 2–4 word captions (muted gray + bold pure white active word +
 *    crisp selection bounding box with corner handles)
 *  - Tactile, physical, high-density motion objects filling the lower 72% of the frame:
 *    * Real HTML5 <canvas> syntax-colored ASCII-code mosaic logos (Python, Rust, JS, C, Go, TS)
 *    * 3D perspective receding code floor (`perspective + rotateX`)
 *    * Deep 3D cascading stack of tilted terminal windows
 *    * Glossy macOS gradient folder with rising document card + curved callout arrow
 *    * Skewed spring-slammed `× rejected` stamp with camera impact shake
 *    * Physical 3D deck of 20+ UI cards visibly collapsing/shrinking down to 1
 *    * Deterministic 60 FPS pseudo-3D OutRun-style highway racer (<canvas>)
 *    * 3D-tilted zooming wall of 60+ miniature `doom.wasm` viewport cards
 *    * GitHub Star pill with radial exploding cursor arrows & golden sparkles
 */

export const KV_PALETTE = {
  void: "#08080A",
  surface: "#15161C",
  surfaceHigh: "#1E2029",
  border: "rgba(255, 255, 255, 0.11)",
  textMuted: "#848791",
  textWhite: "#FFFFFF",
  selectBlue: "#3B82F6",
  green: "#22C55E",
  amber: "#F59E0B",
  red: "#EF4444",
  cyan: "#38BDF8",
  folderLight: "#60A5FA",
  folderDark: "#2563EB",
};

export interface WordTiming {
  word: string;
  start: number;
  end: number;
}

export interface CaptionLine {
  words: WordTiming[];
  start: number;
  end: number;
}

/** Group word-level timestamps into crisp 2–4 word upper-third phrases (never overflowing) */
export function buildUpperCaptions(words?: WordTiming[]): CaptionLine[] {
  if (!words || words.length === 0) return [];
  const lines: CaptionLine[] = [];
  let cur: WordTiming[] = [];
  let charCount = 0;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const endsSentence = /[.?!:—]$/.test(w.word);
    const endsClause = /[,;]$/.test(w.word);

    if (cur.length > 0 && (cur.length >= 3 || charCount + w.word.length > 22)) {
      lines.push({
        words: cur,
        start: cur[0].start,
        end: w.start,
      });
      cur = [];
      charCount = 0;
    }

    cur.push(w);
    charCount += w.word.length + 1;

    if (endsSentence || (endsClause && cur.length >= 2)) {
      const nextStart = i + 1 < words.length ? words[i + 1].start : w.end + 0.35;
      lines.push({
        words: cur,
        start: cur[0].start,
        end: Math.min(w.end + 0.32, nextStart),
      });
      cur = [];
      charCount = 0;
    }
  }
  if (cur.length > 0) {
    lines.push({
      words: cur,
      start: cur[0].start,
      end: cur[cur.length - 1].end + 0.4,
    });
  }
  return lines;
}

/** Pure pitch-black void with subtle radial spotlight + optional impact camera shake */
export const KineticVoid: React.FC<{
  glowColor?: string;
  glowOpacity?: number;
  glowY?: string;
  shakeIntensity?: number;
  children: React.ReactNode;
}> = ({
  glowColor = "#3B82F6",
  glowOpacity = 0.08,
  glowY = "62%",
  shakeIntensity = 0,
  children,
}) => {
  const frame = useCurrentFrame();
  const dx = shakeIntensity > 0 ? Math.sin(frame * 2.7) * shakeIntensity : 0;
  const dy = shakeIntensity > 0 ? Math.cos(frame * 3.4) * shakeIntensity * 0.7 : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: KV_PALETTE.void,
        fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', sans-serif",
        overflow: "hidden",
        transform: shakeIntensity > 0 ? `translate(${dx}px, ${dy}px)` : undefined,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse 75% 50% at 50% ${glowY}, ${glowColor}${Math.round(
            glowOpacity * 255
          )
            .toString(16)
            .padStart(2, "0")} 0%, rgba(8,8,10,0) 70%)`,
          pointerEvents: "none",
        }}
      />
      {children}
    </AbsoluteFill>
  );
};

/**
 * Upper-Third Whisper-Clean Kinetic Caption (matches @speedy_devv's signature typography):
 * - Centered cleanly at y = 215..365 (ZERO header, ZERO eyebrow, ZERO bottom clutter)
 * - Inactive words: muted gray (#848791, weight 500)
 * - Active spoken word: pure bold white (#FFFFFF, weight 800)
 * - Focal punchwords: crisp selection bounding box with tiny white corner handles
 */
export const UpperKineticCaption: React.FC<{
  lines: CaptionLine[];
  sec: number;
  boxWords: Set<string>;
  boxColor?: string;
}> = ({ lines, sec, boxWords, boxColor = KV_PALETTE.selectBlue }) => {
  let activeLine: CaptionLine | null = null;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (sec >= lines[i].start && sec <= lines[i].end) {
      activeLine = lines[i];
      break;
    }
  }
  if (!activeLine) return null;

  // Determine currently active word (or most recently spoken word in this line)
  let activeWordIdx = 0;
  for (let i = 0; i < activeLine.words.length; i++) {
    if (sec >= activeLine.words[i].start - 0.03) activeWordIdx = i;
  }

  return (
    <div
      style={{
        position: "absolute",
        top: 205,
        left: 72,
        right: 72,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        columnGap: 18,
        rowGap: 10,
        fontSize: 64,
        letterSpacing: "-0.025em",
        lineHeight: 1.18,
        zIndex: 50,
        pointerEvents: "none",
      }}
    >
      {activeLine.words.map((w, idx) => {
        const clean = w.word.toLowerCase().replace(/[^a-z0-9-]/g, "");
        const isActive = idx === activeWordIdx;
        const isSpoken = idx <= activeWordIdx;
        const shouldBox = isActive && boxWords.has(clean);

        if (shouldBox) {
          return (
            <span
              key={`${idx}-${w.word}`}
              style={{
                position: "relative",
                display: "inline-block",
                padding: "2px 16px 6px",
                color: KV_PALETTE.textWhite,
                fontWeight: 800,
                border: `2.5px solid ${boxColor}`,
                backgroundColor: `${boxColor}1A`,
                boxShadow: `0 0 28px ${boxColor}33`,
              }}
            >
              {/* Crisp white corner handles */}
              {[
                { top: -5, left: -5 },
                { top: -5, right: -5 },
                { bottom: -5, left: -5 },
                { bottom: -5, right: -5 },
              ].map((pos, hi) => (
                <span
                  key={hi}
                  style={{
                    position: "absolute",
                    width: 8,
                    height: 8,
                    backgroundColor: "#FFFFFF",
                    border: `1.5px solid ${boxColor}`,
                    ...pos,
                  }}
                />
              ))}
              {w.word}
            </span>
          );
        }

        return (
          <span
            key={`${idx}-${w.word}`}
            style={{
              color: isActive ? KV_PALETTE.textWhite : KV_PALETTE.textMuted,
              fontWeight: isActive ? 800 : 500,
              opacity: isSpoken ? 1 : 0.65,
              transition: "none",
            }}
          >
            {w.word}
          </span>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------------------
// REAL HTML5 <canvas> ASCII-CODE MOSAIC LOGO GENERATOR (Python, Rust, JS, C, Go, TS)
// ---------------------------------------------------------------------------
export type LangLogoKind = "python" | "rust" | "js" | "c" | "go" | "ts";

const CODE_STREAMS: Record<LangLogoKind, string> = {
  python: "def async await return import self lambda yield class True None range len dict list ",
  rust: "fn impl pub mut match trait Result Option Some Ok Err Vec Box Arc Pin unsafe where ",
  js: "const let async => function export default Promise map filter reduce Object null ",
  c: "int char void struct malloc free sizeof ptr NULL #include static unsigned return ",
  go: "func go chan defer select interface struct package import make len append err nil ",
  ts: "type interface keyof readonly Partial Record Pick Omit extends infer unknown never ",
};

function drawLogoMask(ctx: CanvasRenderingContext2D, kind: LangLogoKind, size: number) {
  ctx.clearRect(0, 0, size, size);
  const c = size / 2;
  const r = size * 0.42;

  if (kind === "python") {
    // Authentic dual interlocking Python snakes (Blue top-left, Gold bottom-right)
    ctx.fillStyle = "#3776AB"; // Python blue
    ctx.beginPath();
    ctx.roundRect(c - r * 0.52, c - r * 0.96, r * 1.04, r * 0.56, r * 0.24);
    ctx.roundRect(c - r * 0.96, c - r * 0.50, r * 1.48, r * 0.52, r * 0.24);
    ctx.fill();
    // Cut eye
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(c - r * 0.26, c - r * 0.72, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";

    ctx.fillStyle = "#FFD43B"; // Python gold
    ctx.beginPath();
    ctx.roundRect(c - r * 0.52, c + r * 0.40, r * 1.04, r * 0.56, r * 0.24);
    ctx.roundRect(c - r * 0.52, c - r * 0.02, r * 1.48, r * 0.52, r * 0.24);
    ctx.fill();
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(c + r * 0.26, c + r * 0.72, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  } else if (kind === "rust") {
    // Rust gear outer ring + teeth + bold R
    ctx.fillStyle = "#F97316";
    const teeth = 16;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const ang = (i / (teeth * 2)) * Math.PI * 2;
      const rad = i % 2 === 0 ? r * 0.98 : r * 0.84;
      const x = c + Math.cos(ang) * rad;
      const y = c + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    // Inner cutout
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(c, c, r * 0.64, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    // Crisp bold R in center
    ctx.fillStyle = "#E5E7EB";
    ctx.font = `900 ${Math.round(size * 0.48)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("R", c, c + size * 0.03);
  } else if (kind === "js") {
    ctx.fillStyle = "#FACC15";
    ctx.beginPath();
    ctx.roundRect(c - r * 0.88, c - r * 0.88, r * 1.76, r * 1.76, r * 0.14);
    ctx.fill();
    ctx.globalCompositeOperation = "destination-out";
    ctx.font = `900 ${Math.round(size * 0.44)}px -apple-system, sans-serif`;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("JS", c + r * 0.72, c + r * 0.78);
    ctx.globalCompositeOperation = "source-over";
  } else if (kind === "ts") {
    ctx.fillStyle = "#3178C6";
    ctx.beginPath();
    ctx.roundRect(c - r * 0.88, c - r * 0.88, r * 1.76, r * 1.76, r * 0.14);
    ctx.fill();
    ctx.globalCompositeOperation = "destination-out";
    ctx.font = `900 ${Math.round(size * 0.44)}px -apple-system, sans-serif`;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("TS", c + r * 0.72, c + r * 0.78);
    ctx.globalCompositeOperation = "source-over";
  } else if (kind === "c") {
    // Classic C blue hexagon + bold C
    ctx.fillStyle = "#3B82F6";
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const x = c + Math.cos(ang) * r * 0.96;
      const y = c + Math.sin(ang) * r * 0.96;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#93C5FD";
    ctx.beginPath();
    ctx.arc(c, c, r * 0.56, 0.55, Math.PI * 2 - 0.55);
    ctx.lineWidth = r * 0.28;
    ctx.strokeStyle = "#F8FAFC";
    ctx.stroke();
  } else if (kind === "go") {
    ctx.fillStyle = "#06B6D4";
    ctx.font = `900 italic ${Math.round(size * 0.52)}px -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("GO", c + size * 0.04, c + size * 0.02);
    // Speed streaks on left
    ctx.fillStyle = "#67E8F9";
    ctx.fillRect(c - r * 0.96, c - r * 0.26, r * 0.36, r * 0.09);
    ctx.fillRect(c - r * 0.88, c - r * 0.04, r * 0.32, r * 0.09);
    ctx.fillRect(c - r * 0.94, c + r * 0.18, r * 0.34, r * 0.09);
  }
}

/**
 * Renders a real, dense syntax-colored ASCII-code mosaic logo on HTML5 <canvas>!
 * Looks genuinely like @speedy_devv's signature code-character language emblems.
 */
export const AsciiMosaicLogo: React.FC<{
  kind: LangLogoKind;
  size: number;
  cellPx?: number;
  scrollTick?: number;
  style?: React.CSSProperties;
}> = ({ kind, size, cellPx = 11, scrollTick = 0, style }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Offscreen mask canvas to sample authentic logo geometry + colors
    const mask = document.createElement("canvas");
    mask.width = size;
    mask.height = size;
    const mctx = mask.getContext("2d");
    if (!mctx) return;
    drawLogoMask(mctx, kind, size);
    const img = mctx.getImageData(0, 0, size, size).data;

    ctx.clearRect(0, 0, size, size);
    const stream = CODE_STREAMS[kind];
    const colStep = Math.max(6, Math.round(cellPx * 0.68));
    const rowStep = Math.max(8, Math.round(cellPx * 0.96));
    ctx.font = `800 ${cellPx}px Menlo, Monaco, 'SF Mono', monospace`;
    ctx.textBaseline = "top";

    let charIdx = Math.floor(scrollTick);
    for (let y = 0; y < size; y += rowStep) {
      for (let x = 0; x < size; x += colStep) {
        const px = Math.min(size - 1, Math.floor(x + colStep * 0.5));
        const py = Math.min(size - 1, Math.floor(y + rowStep * 0.5));
        const offset = (py * size + px) * 4;
        const alpha = img[offset + 3];
        if (alpha > 90) {
          const r = img[offset];
          const g = img[offset + 1];
          const b = img[offset + 2];
          // Subtle brightness shimmer across characters so it feels alive like syntax-highlighted code
          const jitter = 0.84 + 0.24 * (((x * 13 + y * 7) % 11) / 11);
          const rr = Math.min(255, Math.round(r * jitter));
          const gg = Math.min(255, Math.round(g * jitter));
          const bb = Math.min(255, Math.round(b * jitter));
          ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
          const ch = stream[charIdx % stream.length];
          ctx.fillText(ch === " " ? ";" : ch, x, y);
          charIdx++;
        }
      }
    }
  }, [kind, size, cellPx, Math.floor(scrollTick)]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ display: "block", ...style }}
    />
  );
};

// ---------------------------------------------------------------------------
// DETERMINISTIC 60 FPS RETRO OUTRUN PSEUDO-3D HIGHWAY RACER (<canvas>)
// ---------------------------------------------------------------------------
export const RetroRacerCanvas: React.FC<{
  width: number;
  height: number;
  sec: number;
}> = ({ width, height, sec }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const horizonY = Math.round(height * 0.44);

    // 1. Synth twilight sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, "#0B1026");
    sky.addColorStop(0.55, "#231942");
    sky.addColorStop(1, "#C05621");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizonY);

    // 2. Retro striped sun
    const sunX = width * 0.5 + Math.sin(sec * 0.7) * 28;
    const sunY = horizonY - 22;
    const sunR = 66;
    const sunGrad = ctx.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
    sunGrad.addColorStop(0, "#FDE047");
    sunGrad.addColorStop(0.65, "#F97316");
    sunGrad.addColorStop(1, "#EC4899");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, Math.PI, Math.PI * 2);
    ctx.fill();
    // Sun scanlines
    ctx.fillStyle = "#231942";
    for (let sy = sunY - 28; sy < sunY; sy += 9) {
      ctx.fillRect(sunX - sunR, sy, sunR * 2, 2.5);
    }

    // 3. Silhouette mountain ridge
    ctx.fillStyle = "#111322";
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    const peaks = [0, 0.14, 0.28, 0.42, 0.58, 0.73, 0.88, 1.0];
    const heights = [0, 48, 22, 62, 30, 56, 26, 0];
    peaks.forEach((p, idx) => {
      ctx.lineTo(p * width, horizonY - heights[idx]);
    });
    ctx.lineTo(width, horizonY);
    ctx.closePath();
    ctx.fill();

    // 4. Pseudo-3D Perspective Road (row-by-row scanline projection)
    const speedZ = sec * 24;
    const curve = Math.sin(sec * 1.4) * 155;
    for (let y = horizonY; y < height; y++) {
      const p = (y - horizonY) / (height - horizonY); // 0 at horizon -> 1 at bottom
      const z = 1 / Math.max(0.025, p);
      const stripe = Math.floor(z * 1.25 + speedZ) % 2 === 0;

      // Ground grass/desert
      ctx.fillStyle = stripe ? "#162032" : "#111827";
      ctx.fillRect(0, y, width, 1);

      const roadCenter = width * 0.5 + curve * Math.pow(1 - p, 2);
      const roadHalf = width * (0.04 + 0.46 * p);
      const rumbleW = Math.max(3, roadHalf * 0.11);

      // Rumble strips
      ctx.fillStyle = stripe ? "#EF4444" : "#F8FAFC";
      ctx.fillRect(roadCenter - roadHalf - rumbleW, y, rumbleW, 1);
      ctx.fillRect(roadCenter + roadHalf, y, rumbleW, 1);

      // Asphalt
      ctx.fillStyle = stripe ? "#262936" : "#1F222E";
      ctx.fillRect(roadCenter - roadHalf, y, roadHalf * 2, 1);

      // Center dashed lane dividers
      if (stripe) {
        const dashW = Math.max(2, roadHalf * 0.032);
        ctx.fillStyle = "#FACC15";
        ctx.fillRect(roadCenter - roadHalf * 0.34 - dashW / 2, y, dashW, 1);
        ctx.fillRect(roadCenter + roadHalf * 0.34 - dashW / 2, y, dashW, 1);
      }
    }

    // 5. Sleek pixel-art sports car silhouette in bottom-center
    const carX = width * 0.5 + Math.sin(sec * 2.2) * 18;
    const carY = height * 0.80;
    const bob = Math.sin(sec * 30) * 1.5;

    // Car drop shadow
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.beginPath();
    ctx.ellipse(carX, carY + 46, 94, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rear body
    ctx.fillStyle = "#DC2626";
    ctx.beginPath();
    ctx.roundRect(carX - 84, carY - 12 + bob, 168, 46, 8);
    ctx.fill();
    // Cabin glass
    ctx.fillStyle = "#1E293B";
    ctx.beginPath();
    ctx.moveTo(carX - 56, carY - 12 + bob);
    ctx.lineTo(carX - 38, carY - 40 + bob);
    ctx.lineTo(carX + 38, carY - 40 + bob);
    ctx.lineTo(carX + 56, carY - 12 + bob);
    ctx.closePath();
    ctx.fill();
    // Spoiler
    ctx.fillStyle = "#991B1B";
    ctx.fillRect(carX - 82, carY - 22 + bob, 164, 7);
    // Glowing taillights
    ctx.fillStyle = "#FDE047";
    ctx.fillRect(carX - 72, carY + 2 + bob, 32, 12);
    ctx.fillRect(carX + 40, carY + 2 + bob, 32, 12);
    // Tires
    ctx.fillStyle = "#09090B";
    ctx.fillRect(carX - 78, carY + 26 + bob, 28, 22);
    ctx.fillRect(carX + 50, carY + 26 + bob, 28, 22);

    // 6. Arcade HUD Bar
    ctx.fillStyle = "rgba(8,8,12,0.72)";
    ctx.fillRect(0, 0, width, 54);
    ctx.font = "900 22px Menlo, Monaco, monospace";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#22C55E";
    ctx.fillText("60 FPS", 22, 28);
    ctx.fillStyle = "#FACC15";
    ctx.fillText("LAP 2/3", width * 0.34, 28);
    ctx.fillStyle = "#FFFFFF";
    const kmh = Math.round(256 + 14 * Math.sin(sec * 3.1));
    ctx.fillText(`${kmh} KM/H`, width - 160, 28);
  }, [width, height, sec]);

  return <canvas ref={canvasRef} width={width} height={height} style={{ display: "block" }} />;
};

// ---------------------------------------------------------------------------
// GLOSSY GRADIENT MACOS FOLDER SVG (matches the tactile OS visual metaphor)
// ---------------------------------------------------------------------------
export const MacFolderGraphic: React.FC<{ width?: number; label?: string }> = ({
  width = 390,
  label = "Documents",
}) => {
  const height = Math.round(width * 0.78);
  return (
    <svg width={width} height={height} viewBox="0 0 390 305">
      <defs>
        <linearGradient id="macFolderBack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id="macFolderFront" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="45%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      {/* Back tab */}
      <path
        d="M 18 46 Q 18 18 46 18 L 138 18 Q 158 18 172 34 L 184 48 L 344 48 Q 372 48 372 76 L 372 260 Q 372 288 344 288 L 46 288 Q 18 288 18 260 Z"
        fill="url(#macFolderBack)"
      />
      {/* Front pocket */}
      <rect x={18} y={66} width={354} height={222} rx={26} fill="url(#macFolderFront)" />
      {/* Subtle top specular edge */}
      <line x1={38} y1={70} x2={352} y2={70} stroke="rgba(255,255,255,0.45)" strokeWidth={2} />
      {/* Label */}
      <text
        x={195}
        y={254}
        textAnchor="middle"
        fill="rgba(255,255,255,0.94)"
        fontFamily="-apple-system, BlinkMacSystemFont, sans-serif"
        fontSize={30}
        fontWeight={700}
      >
        {label}
      </text>
    </svg>
  );
};

export { interpolate, spring };
