import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * RotNot Fluid System Design Visual Kit (`tools/web-renderer/SystemDesignPrimitives.tsx`).
 *
 * Designed explicitly for **minimal blocks, maximum clarity**:
 *  - Full-bleed matte-dark slate void (#090D16) with subtle micro-dot blueprint grid
 *  - Organic, iconic SVG light-nodes (concentric RAM rings, cylindrical DB discs, optical prism gates)
 *  - Smooth curved Bezier fiber-optic conduits + glowing photon streams with soft motion tails
 *  - Hairline orthogonal leader-line callouts + inverted active telemetry pills (zero bulky card stacks!)
 *  - Bare floating editorial typography + word-synced 1–2 word kinetic captions
 */

export const SD_PALETTE = {
  bg: "#0A0C10",
  gridDot: "rgba(226, 232, 240, 0.10)",
  conduit: "rgba(148, 163, 184, 0.26)",
  conduitActive: "rgba(226, 232, 240, 0.52)",
  hero: "#F3F5F8",
  muted: "#94A3B8",
  faint: "rgba(148, 163, 184, 0.48)",
  mint: "#6ED3A6",   // Refined matte sage-emerald (healthy / RAM hit — zero garish neon)
  coral: "#E06C75",  // Refined editorial crimson (bottleneck / overload / stampede)
  amber: "#E6C77A",  // Champagne gold (Singleflight lock / Write-Through — matches Fibonacci aesthetic)
  cyan: "#93C5E8",   // Soft brushed ice-steel (cold fetch / client flow — zero cyberpunk neon)
};

export interface WordTiming {
  word: string;
  start: number;
  end: number;
}

export interface BeatTiming {
  id: string;
  start_sec: number;
  duration_sec: number;
  text: string;
}

export interface CaptionChunk {
  text: string;
  start: number;
  end: number;
}

export function buildKineticCaptions(words?: WordTiming[]): CaptionChunk[] {
  if (!words || words.length === 0) return [];
  const chunks: CaptionChunk[] = [];
  for (let i = 0; i < words.length; ) {
    const w1 = words[i];
    const w2 = words[i + 1];
    const endsSentence = /[.,?!:—]$/.test(w1.word);
    if (w2 && !endsSentence && w1.word.length + w2.word.length <= 16) {
      chunks.push({ text: `${w1.word} ${w2.word}`, start: w1.start, end: w2.end + 0.08 });
      i += 2;
    } else {
      chunks.push({ text: w1.word, start: w1.start, end: w1.end + 0.08 });
      i += 1;
    }
  }
  return chunks;
}

export function getActiveCaption(chunks: CaptionChunk[], sec: number): string {
  for (let i = chunks.length - 1; i >= 0; i--) {
    if (sec >= chunks[i].start && sec <= chunks[i].end) return chunks[i].text;
  }
  return "";
}

export function evalCubicBezier(
  t: number,
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number]
): [number, number] {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return [
    uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
    uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
  ];
}

/** Smooth full-bleed dark scientific canvas with subtle radial glow & micro-dot blueprint grid */
export const FluidCanvas: React.FC<{
  accentColor?: string;
  accentIntensity?: number;
  children: React.ReactNode;
}> = ({ accentColor = SD_PALETTE.cyan, accentIntensity = 0.09, children }) => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: SD_PALETTE.bg,
        fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', sans-serif",
        overflow: "hidden",
      }}
    >
      {/* Subtle atmospheric center light */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at 50% 44%, ${accentColor}${Math.round(accentIntensity * 255)
            .toString(16)
            .padStart(2, "0")} 0%, rgba(9,13,22,0) 64%)`,
        }}
      />
      {/* Ultra-subtle micro-dot blueprint grid */}
      <svg
        width={1080}
        height={1920}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <defs>
          <pattern id="sdMicroGrid" width="48" height="48" patternUnits="userSpaceOnUse">
            <circle cx="24" cy="24" r="1.15" fill={SD_PALETTE.gridDot} />
          </pattern>
        </defs>
        <rect width="1080" height="1920" fill="url(#sdMicroGrid)" />
      </svg>
      {children}
    </AbsoluteFill>
  );
};

/** Bare floating editorial header (NO heavy boxes!) */
export const BareHeader: React.FC<{
  eyebrow: string;
  title: string;
  subtitle: string;
  accent?: string;
}> = ({ eyebrow, title, subtitle, accent = SD_PALETTE.cyan }) => (
  <div
    style={{
      position: "absolute",
      top: 86,
      left: 60,
      right: 60,
      textAlign: "center",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 10,
    }}
  >
    <div
      style={{
        fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
        fontSize: 20,
        fontWeight: 600,
        letterSpacing: "0.18em",
        textTransform: "uppercase",
        color: accent,
        opacity: 0.92,
      }}
    >
      {eyebrow}
    </div>
    <div
      style={{
        fontSize: 52,
        fontWeight: 800,
        letterSpacing: "-0.02em",
        lineHeight: 1.08,
        color: SD_PALETTE.hero,
      }}
    >
      {title}
    </div>
    <div
      style={{
        fontSize: 26,
        fontWeight: 500,
        color: SD_PALETTE.muted,
        lineHeight: 1.32,
        maxWidth: 880,
      }}
    >
      {subtitle}
    </div>
  </div>
);

/** Curved fiber-optic Bezier conduit + glowing photon stream with soft comet tails */
export const PhotonConduit: React.FC<{
  p0: [number, number];
  p1: [number, number];
  p2: [number, number];
  p3: [number, number];
  color: string;
  count: number;
  speed: number;
  sec: number;
  opacity?: number;
  strokeWidth?: number;
  particleRadius?: number;
  dashed?: boolean;
}> = ({
  p0,
  p1,
  p2,
  p3,
  color,
  count,
  speed,
  sec,
  opacity = 1,
  strokeWidth = 2.4,
  particleRadius = 6.5,
  dashed = false,
}) => {
  if (opacity <= 0.01) return null;
  const d = `M ${p0[0]} ${p0[1]} C ${p1[0]} ${p1[1]}, ${p2[0]} ${p2[1]}, ${p3[0]} ${p3[1]}`;
  const items = Array.from({ length: count }, (_, i) => i);

  return (
    <g opacity={opacity}>
      {/* Hairline base conduit */}
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeOpacity={0.22}
        strokeWidth={strokeWidth}
        strokeDasharray={dashed ? "8 10" : undefined}
      />
      {/* Moving glowing photons + 3-step soft comet trail */}
      {items.map((idx) => {
        const t = ((sec * speed + idx / Math.max(1, count)) % 1 + 1) % 1;
        const [hx, hy] = evalCubicBezier(t, p0, p1, p2, p3);
        const fadeEdge = Math.min(1, t * 7, (1 - t) * 7);
        const trailSteps = [0.024, 0.052, 0.082];
        return (
          <g key={idx} opacity={fadeEdge}>
            {trailSteps.map((dt, ti) => {
              const tt = Math.max(0, t - dt);
              const [tx, ty] = evalCubicBezier(tt, p0, p1, p2, p3);
              return (
                <circle
                  key={ti}
                  cx={tx}
                  cy={ty}
                  r={particleRadius * (0.8 - ti * 0.2)}
                  fill={color}
                  opacity={0.42 - ti * 0.12}
                />
              );
            })}
            <circle cx={hx} cy={hy} r={particleRadius * 1.65} fill={color} opacity={0.14} />
            <circle cx={hx} cy={hy} r={particleRadius * 0.92} fill="#FFFFFF" />
            <circle cx={hx} cy={hy} r={particleRadius * 1.1} fill={color} opacity={0.55} />
          </g>
        );
      })}
    </g>
  );
};

/** Iconic Concentric Ring Node (e.g., Redis In-Memory Cache) — ZERO chunky rectangle boxes! */
export const ConcentricRingNode: React.FC<{
  cx: number;
  cy: number;
  radius: number;
  label: string;
  sublabel: string;
  ringColor: string;
  progress: number; // 0..1 (e.g., TTL remaining or Hit Rate arc)
  progressLabel?: string;
  pulse?: number;
  opacity?: number;
  scale?: number;
}> = ({
  cx,
  cy,
  radius,
  label,
  sublabel,
  ringColor,
  progress,
  progressLabel,
  pulse = 0,
  opacity = 1,
  scale = 1,
}) => {
  if (opacity <= 0.01) return null;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  const dashOffset = circ * (1 - clamped);

  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`} opacity={opacity}>
      {/* Ambient glow halo */}
      <circle r={radius + 26 + pulse * 14} fill={ringColor} opacity={0.07 + pulse * 0.06} />
      <circle r={radius + 12} fill="none" stroke={ringColor} strokeOpacity={0.18} strokeWidth={1.2} strokeDasharray="4 8" />
      {/* Translucent dark inner disc */}
      <circle r={radius - 6} fill="rgba(14, 20, 34, 0.88)" stroke="rgba(148,163,184,0.22)" strokeWidth={1.5} />
      {/* Track ring */}
      <circle r={radius} fill="none" stroke="rgba(148, 163, 184, 0.16)" strokeWidth={6} />
      {/* Active radial arc (TTL / Hit Rate) */}
      <circle
        r={radius}
        fill="none"
        stroke={ringColor}
        strokeWidth={6.5}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={dashOffset}
        transform="rotate(-90)"
      />
      {/* Crisp center typography */}
      <text
        y={-12}
        textAnchor="middle"
        fill={SD_PALETTE.hero}
        fontSize={28}
        fontWeight={800}
        letterSpacing="0.04em"
      >
        {label}
      </text>
      <text
        y={17}
        textAnchor="middle"
        fill={ringColor}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={16.5}
        fontWeight={600}
      >
        {sublabel}
      </text>
      {progressLabel ? (
        <text
          y={46}
          textAnchor="middle"
          fill={SD_PALETTE.muted}
          fontFamily="Menlo, Monaco, 'SF Mono', monospace"
          fontSize={16}
          fontWeight={600}
        >
          {progressLabel}
        </text>
      ) : null}
    </g>
  );
};

/** Iconic Open Cylindrical Database Disc Cluster (Postgres / Disk) with Radial CPU Aura */
export const DatabaseDiscNode: React.FC<{
  cx: number;
  cy: number;
  label: string;
  cpuPct: number; // 0..100
  statusText: string;
  sec: number;
  opacity?: number;
}> = ({ cx, cy, label, cpuPct, statusText, sec, opacity = 1 }) => {
  if (opacity <= 0.01) return null;
  const overloaded = cpuPct >= 75;
  const accent = overloaded ? SD_PALETTE.coral : cpuPct <= 25 ? SD_PALETTE.mint : SD_PALETTE.amber;
  const pulse = overloaded ? 0.5 + 0.5 * Math.sin(sec * 12) : 0.2 + 0.2 * Math.sin(sec * 3);
  const w = 136;
  const rx = w / 2;
  const ry = 22;

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={opacity}>
      {/* Dynamic radial heat aura + shockwave ring when overloaded */}
      <circle r={112 + pulse * 18} fill={accent} opacity={overloaded ? 0.14 + pulse * 0.1 : 0.06} />
      {overloaded && (
        <circle
          r={96 + ((sec * 95) % 68)}
          fill="none"
          stroke={SD_PALETTE.coral}
          strokeWidth={2}
          opacity={Math.max(0, 0.72 - (((sec * 95) % 68) / 68) * 0.72)}
        />
      )}
      {/* 3 clean stacked vector cylinder layers (open line art, zero clunky grey box!) */}
      <path
        d={`M ${-rx} -36 L ${-rx} 38 A ${rx} ${ry} 0 0 0 ${rx} 38 L ${rx} -36`}
        fill="rgba(14, 20, 34, 0.90)"
        stroke={accent}
        strokeWidth={2.4}
      />
      <ellipse cx={0} cy={-36} rx={rx} ry={ry} fill="rgba(22, 32, 52, 0.95)" stroke={accent} strokeWidth={2.4} />
      <path
        d={`M ${-rx} -10 A ${rx} ${ry} 0 0 0 ${rx} -10`}
        fill="none"
        stroke={accent}
        strokeOpacity={0.55}
        strokeWidth={1.8}
      />
      <path
        d={`M ${-rx} 15 A ${rx} ${ry} 0 0 0 ${rx} 15`}
        fill="none"
        stroke={accent}
        strokeOpacity={0.55}
        strokeWidth={1.8}
      />
      {/* Label & live CPU telemetry directly beneath */}
      <text y={92} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={26} fontWeight={800}>
        {label}
      </text>
      <text
        y={120}
        textAnchor="middle"
        fill={accent}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={20}
        fontWeight={700}
      >
        {`CPU ${Math.round(cpuPct)}% · ${statusText}`}
      </text>
    </g>
  );
};

/** Hairline Orthogonal Leader-Line Callout + Inverted Active Telemetry Pill (Zero bulky cards!) */
export const LeaderCallout: React.FC<{
  targetX: number;
  targetY: number;
  labelX: number;
  labelY: number;
  badge: string;
  caption: string;
  color: string;
  align?: "left" | "right";
  opacity?: number;
}> = ({ targetX, targetY, labelX, labelY, badge, caption, color, align = "left", opacity = 1 }) => {
  if (opacity <= 0.01) return null;
  const bendX = align === "left" ? labelX + 18 : labelX - 18;
  const pillW = Math.max(92, badge.length * 13.5 + 22);
  const pillX = align === "left" ? labelX - pillW : labelX;

  return (
    <g opacity={opacity}>
      {/* Orthogonal hairline wire */}
      <polyline
        points={`${labelX},${labelY} ${bendX},${labelY} ${targetX},${targetY}`}
        fill="none"
        stroke={color}
        strokeOpacity={0.62}
        strokeWidth={1.5}
      />
      {/* Crisp target reticle */}
      <circle cx={targetX} cy={targetY} r={4} fill={color} />
      <rect
        x={targetX - 9}
        y={targetY - 9}
        width={18}
        height={18}
        fill="none"
        stroke={color}
        strokeOpacity={0.65}
        strokeWidth={1.2}
      />
      {/* Inverted monospace active pill */}
      <rect x={pillX} y={labelY - 19} width={pillW} height={28} rx={4} fill={color} />
      <text
        x={pillX + pillW / 2}
        y={labelY + 1}
        textAnchor="middle"
        fill="#090D16"
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={18}
        fontWeight={800}
      >
        {badge}
      </text>
      <text
        x={align === "left" ? labelX - 4 : labelX + 4}
        y={labelY + 30}
        textAnchor={align === "left" ? "end" : "start"}
        fill={SD_PALETTE.muted}
        fontSize={19}
        fontWeight={600}
      >
        {caption}
      </text>
    </g>
  );
};

/** Word-Synced Kinetic Caption Strip (floats cleanly with zero box chrome) */
export const KineticCaption: React.FC<{
  text: string;
  accent?: string;
  y?: number;
}> = ({ text, accent = SD_PALETTE.hero, y = 1560 }) => {
  if (!text) return null;
  return (
    <div
      style={{
        position: "absolute",
        top: y,
        left: 60,
        right: 60,
        textAlign: "center",
        fontSize: 56,
        fontWeight: 800,
        letterSpacing: "-0.015em",
        color: accent,
        textShadow: "0 4px 24px rgba(0,0,0,0.95), 0 0 4px rgba(0,0,0,0.95)",
        lineHeight: 1.1,
      }}
    >
      {text}
    </div>
  );
};

/** Subtle Credit Attribution Footer (cleanly positioned above global @_RishabhSinha handle) */
export const SourceAttribution: React.FC<{ text: string }> = ({ text }) => (
  <div
    style={{
      position: "absolute",
      bottom: 92,
      left: 56,
      right: 56,
      textAlign: "center",
      fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
      fontSize: 18,
      color: "rgba(148, 163, 184, 0.58)",
      letterSpacing: "0.03em",
    }}
  >
    {text}
  </div>
);

export function useFluidSpring(delayFrames: number): number {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({
    frame: Math.max(0, frame - delayFrames),
    fps,
    config: { damping: 18, stiffness: 110, mass: 0.9 },
  });
}

export { interpolate };
