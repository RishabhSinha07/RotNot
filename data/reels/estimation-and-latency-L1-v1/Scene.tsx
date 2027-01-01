import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BareHeader,
  BeatTiming,
  buildKineticCaptions,
  ConcentricRingNode,
  FluidCanvas,
  getActiveCaption,
  KineticCaption,
  LeaderCallout,
  PhotonConduit,
  SD_PALETTE,
  SourceAttribution,
  WordTiming,
} from "../../../tools/web-renderer/SystemDesignPrimitives";

interface SceneProps {
  timings: {
    total_duration_sec?: number;
    beats?: BeatTiming[];
    words?: WordTiming[];
  };
  manifest: {
    credits?: Array<{ display_text: string }>;
  };
}

function beatRange(beats: BeatTiming[], id: string, fallbackStart: number, fallbackDur: number) {
  const b = beats.find((x) => x.id === id);
  return {
    start: b ? b.start_sec : fallbackStart,
    end: b ? b.start_sec + b.duration_sec : fallbackStart + fallbackDur,
    dur: b ? b.duration_sec : fallbackDur,
  };
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function smooth(edge0: number, edge1: number, x: number) {
  const t = clamp01((x - edge0) / Math.max(1e-5, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

interface LatencyTier {
  id: string;
  label: string;
  valueLabel: string;
  ns: number;
  color: string;
  speed: number;
  photons: number;
  revealFrac: number;
}

const LATENCY_TIERS: LatencyTier[] = [
  {
    id: "l1",
    label: "L1 CACHE",
    valueLabel: "0.5 ns",
    ns: 0.5,
    color: SD_PALETTE.mint,
    speed: 1.85,
    photons: 6,
    revealFrac: 0.16,
  },
  {
    id: "ram",
    label: "MAIN RAM",
    valueLabel: "100 ns",
    ns: 100,
    color: SD_PALETTE.mint,
    speed: 1.25,
    photons: 5,
    revealFrac: 0.28,
  },
  {
    id: "ssd",
    label: "NVMe SSD",
    valueLabel: "100 µs",
    ns: 100_000,
    color: SD_PALETTE.cyan,
    speed: 0.68,
    photons: 4,
    revealFrac: 0.42,
  },
  {
    id: "az",
    label: "SAME-AZ NETWORK",
    valueLabel: "0.5 ms",
    ns: 500_000,
    color: SD_PALETTE.amber,
    speed: 0.44,
    photons: 3,
    revealFrac: 0.56,
  },
  {
    id: "ocean",
    label: "CROSS-OCEAN",
    valueLabel: "150 ms",
    ns: 150_000_000,
    color: SD_PALETTE.coral,
    speed: 0.22,
    photons: 2,
    revealFrac: 0.68,
  },
];

// Logarithmic scale mapping: log10(0.1 ns) = -1  ..  log10(300 ms) = 8.48
const LOG_MIN = -1.0;
const LOG_MAX = 8.6;
const RULER_X0 = 116;
const RULER_X1 = 964;

function logX(ns: number): number {
  const frac = clamp01((Math.log10(ns) - LOG_MIN) / (LOG_MAX - LOG_MIN));
  return RULER_X0 + frac * (RULER_X1 - RULER_X0);
}

const LOG_TICKS: Array<{ ns: number; label: string }> = [
  { ns: 1, label: "1 ns" },
  { ns: 100, label: "100 ns" },
  { ns: 10_000, label: "10 µs" },
  { ns: 1_000_000, label: "1 ms" },
  { ns: 100_000_000, label: "100 ms" },
];

const EstimationAndLatencyScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 20);
  const bQps = beatRange(beats, "qps_math", 20, 19);
  const bStorage = beatRange(beats, "storage_math", 39, 17);
  const bTrade = beatRange(beats, "tradeoffs", 56, 14);

  const credit =
    manifest?.credits?.[0]?.display_text || "Jeff Dean (Latency Numbers) · Kleppmann (DDIA)";

  // Smooth act visibility envelopes (zero abrupt cuts!)
  const act1Vis = 1 - smooth(bQps.start - 0.15, bQps.start + 0.55, sec);
  const act2Vis =
    smooth(bQps.start - 0.1, bQps.start + 0.6, sec) *
    (1 - smooth(bStorage.start - 0.15, bStorage.start + 0.55, sec));
  const act3Vis =
    smooth(bStorage.start - 0.1, bStorage.start + 0.6, sec) *
    (1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec));
  const act4Vis = smooth(bTrade.start - 0.05, bTrade.start + 0.65, sec);

  // Beat 1 sub-progress
  const b1Frac = clamp01((sec - bPrompt.start) / Math.max(1, bPrompt.dur));
  const cliffReveal = smooth(0.76, 0.86, b1Frac);

  // Beat 2 sub-progress (100M DAU -> 11.5K avg -> x3 peak 35K -> 35 stateless servers)
  const b2Frac = clamp01((sec - bQps.start) / Math.max(1, bQps.dur));
  const qpsAvgReveal = smooth(0.24, 0.42, b2Frac);
  const qpsPeakReveal = smooth(0.52, 0.68, b2Frac);
  const serversReveal = smooth(0.66, 0.84, b2Frac);

  const liveQps = interpolate(
    qpsPeakReveal,
    [0, 1],
    [interpolate(qpsAvgReveal, [0, 1], [0, 11.5]), 35.0]
  );
  const qpsRingProgress =
    qpsAvgReveal * 0.34 + qpsPeakReveal * 0.64;
  const qpsRingColor =
    serversReveal > 0.65
      ? SD_PALETTE.mint
      : qpsPeakReveal > 0.25
      ? SD_PALETTE.amber
      : SD_PALETTE.cyan;

  // Beat 3 sub-progress (100 GB/day -> 36.5 TB/yr -> 5-yr 180 TB rings -> 18 shards)
  const b3Frac = clamp01((sec - bStorage.start) / Math.max(1, bStorage.dur));
  const yrProgress = clamp01((b3Frac - 0.16) / 0.46); // smoothly fills 0 -> 5 years
  const liveYears = yrProgress * 5;
  const liveTB = yrProgress * 182.5;
  const storageLimitHit = smooth(0.56, 0.66, b3Frac);
  const shardsReveal = smooth(0.66, 0.84, b3Frac);

  // Beat 4 stagger reveals
  const b4Frac = clamp01((sec - bTrade.start) / Math.max(1, bTrade.dur));
  const rule1In = smooth(0.06, 0.22, b4Frac);
  const rule2In = smooth(0.32, 0.48, b4Frac);
  const rule3In = smooth(0.58, 0.74, b4Frac);
  const footerRuleIn = smooth(0.76, 0.9, b4Frac);

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · CAPACITY ESTIMATION";
  let headerTitle = "The Logarithmic Latency Cliff";
  let headerSub = "Every architecture choice starts with 60 seconds of math";
  let headerAccent = SD_PALETTE.amber;

  if (sec >= bQps.start && sec < bStorage.start) {
    if (qpsPeakReveal < 0.35) {
      headerEyebrow = "TRAFFIC MATH · DAILY TO QPS";
      headerTitle = "100M DAU → 11.5K Avg QPS";
      headerSub = "100M users × 10 req/day = 1B calls ÷ 86,400 seconds";
      headerAccent = SD_PALETTE.cyan;
    } else {
      headerEyebrow = "COMPUTE SIZING · 3× PEAK RULE";
      headerTitle = "35K Peak QPS → 35 Servers";
      headerSub = "Triple average load for spikes · size stateless nodes at 1K QPS each";
      headerAccent = serversReveal > 0.55 ? SD_PALETTE.mint : SD_PALETTE.amber;
    }
  } else if (sec >= bStorage.start && sec < bTrade.start) {
    if (shardsReveal < 0.35) {
      headerEyebrow = "CAPACITY MATH · 5-YEAR STORAGE";
      headerTitle = "100 GB/Day → 180 TB Total";
      headerSub = "100M × 1 KB/day = 100 GB/day · 36.5 TB/year × 5 years";
      headerAccent = storageLimitHit > 0.5 ? SD_PALETTE.coral : SD_PALETTE.cyan;
    } else {
      headerEyebrow = "SHARDING MATH · HORIZONTAL SPLIT";
      headerTitle = "180 TB → 18 Database Shards";
      headerSub = "Cap each database node at 10 TB for fast recovery & indexing";
      headerAccent = SD_PALETTE.mint;
    }
  } else if (sec >= bTrade.start) {
    headerEyebrow = "INTERVIEW CHEAT SHEET · 3 GOLDEN RULES";
    headerTitle = "The 60-Second Estimation Kit";
    headerSub = "Memorize three numbers — derive every cluster size live";
    headerAccent = SD_PALETTE.amber;
  }

  // Subtle ambient background glow tracks narrative focus
  const bgAccent =
    sec < bQps.start
      ? cliffReveal > 0.3
        ? SD_PALETTE.amber
        : SD_PALETTE.cyan
      : sec < bStorage.start
      ? qpsRingColor
      : sec < bTrade.start
      ? shardsReveal > 0.45
        ? SD_PALETTE.mint
        : storageLimitHit > 0.45
        ? SD_PALETTE.coral
        : SD_PALETTE.cyan
      : SD_PALETTE.amber;

  // Keyword-aware kinetic caption tinting (refined palette, zero harsh neon)
  const captionAccent = /ocean|hundred fifty|cliff|peak|triple|thirty-five/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /thousand|shortcut|eighty-six|fifth|three|math|five-year/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /ram|cache|nanosecond|server|shard|eighteen|stateless/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /ssd|microsecond|gigabyte|terabyte|billion|hundred/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  // Precomputed coordinates for Act 1 RAM vs SSD 1,000x cliff bracket
  const ramX = logX(100);
  const ssdX = logX(100_000);

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.11}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACT 1: LOGARITHMIC LATENCY PHOTON RACE TRACKS (Zero blocky bars!)
         =================================================================== */}
      {act1Vis > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act1Vis }}
        >
          {/* Vertical hairline logarithmic decade gridlines */}
          {LOG_TICKS.map((tick) => {
            const tx = logX(tick.ns);
            return (
              <g key={tick.label}>
                <line
                  x1={tx}
                  y1={395}
                  x2={tx}
                  y2={1255}
                  stroke="rgba(148, 163, 184, 0.14)"
                  strokeWidth={1}
                  strokeDasharray="4 8"
                />
                <circle cx={tx} cy={1255} r={3} fill="rgba(148, 163, 184, 0.45)" />
                <text
                  x={tx}
                  y={1288}
                  textAnchor="middle"
                  fill={SD_PALETTE.muted}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={18}
                  fontWeight={600}
                >
                  {tick.label}
                </text>
              </g>
            );
          })}

          {/* Horizontal baseline logarithmic light ruler */}
          <line
            x1={RULER_X0}
            y1={1255}
            x2={RULER_X1}
            y2={1255}
            stroke="rgba(148, 163, 184, 0.34)"
            strokeWidth={1.5}
          />
          <text
            x={540}
            y={1330}
            textAnchor="middle"
            fill="rgba(148, 163, 184, 0.56)"
            fontFamily="Menlo, Monaco, 'SF Mono', monospace"
            fontSize={17}
            letterSpacing="0.14em"
          >
            LOG₁₀ LATENCY SCALE · EACH STEP IS 100× SLOWER
          </text>

          {/* 5 Sweeping Logarithmic Photon Race Tracks */}
          {LATENCY_TIERS.map((tier, idx) => {
            const y = 472 + idx * 158;
            const appear = smooth(tier.revealFrac - 0.08, tier.revealFrac + 0.06, b1Frac);
            const targetX = logX(tier.ns);
            const curX = RULER_X0 + (targetX - RULER_X0) * appear;
            const span = Math.max(46, curX - RULER_X0);
            const archLift = 16 + idx * 4;
            const isHighlighted =
              cliffReveal > 0.1 && (tier.id === "ram" || tier.id === "ssd");

            return (
              <g key={tier.id} opacity={0.14 + 0.86 * appear}>
                {/* Subtle hairline base guide */}
                <line
                  x1={RULER_X0}
                  y1={y}
                  x2={RULER_X1}
                  y2={y}
                  stroke="rgba(148, 163, 184, 0.10)"
                  strokeWidth={1}
                />

                {/* Origin open reticle ring */}
                <circle
                  cx={RULER_X0}
                  cy={y}
                  r={7}
                  fill="#0A0C10"
                  stroke={tier.color}
                  strokeWidth={2}
                />

                {/* Curved fiber-optic photon race arc from origin to log-scaled latency */}
                {appear > 0.04 && (
                  <PhotonConduit
                    p0={[RULER_X0, y]}
                    p1={[RULER_X0 + span * 0.34, y - archLift]}
                    p2={[RULER_X0 + span * 0.68, y - archLift]}
                    p3={[curX, y]}
                    color={tier.color}
                    count={tier.photons}
                    speed={tier.speed}
                    sec={sec}
                    strokeWidth={isHighlighted ? 3.2 : 2.2}
                    particleRadius={isHighlighted ? 6.5 : 5.2}
                  />
                )}

                {/* Crisp glowing endpoint concentric ring */}
                {appear > 0.08 && (
                  <g transform={`translate(${curX}, ${y})`}>
                    <circle
                      r={isHighlighted ? 22 + 5 * Math.sin(sec * 5) : 16}
                      fill={tier.color}
                      opacity={isHighlighted ? 0.18 : 0.10}
                    />
                    <circle
                      r={9.5}
                      fill="#0A0C10"
                      stroke={tier.color}
                      strokeWidth={2.5}
                    />
                    <circle r={3.5} fill={SD_PALETTE.hero} />
                  </g>
                )}

                {/* Bare editorial tier label above left origin */}
                <text
                  x={RULER_X0 + 18}
                  y={y - 26}
                  textAnchor="start"
                  fill={isHighlighted ? SD_PALETTE.hero : SD_PALETTE.muted}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={20}
                  fontWeight={700}
                  letterSpacing="0.08em"
                >
                  {tier.label}
                </text>

                {/* Crisp tabular latency readout anchored cleanly to the right of endpoint (or above if near edge) */}
                <text
                  x={curX > 820 ? curX - 20 : curX + 24}
                  y={curX > 820 ? y - 26 : y + 7}
                  textAnchor={curX > 820 ? "end" : "start"}
                  fill={tier.color}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={26}
                  fontWeight={800}
                >
                  {tier.valueLabel}
                </text>
              </g>
            );
          })}

          {/* 1,000x RAM vs SSD Cliff Span Bridge + Hairline LeaderCallout */}
          {cliffReveal > 0.02 && (
            <g opacity={cliffReveal}>
              {/* Vertical hairline drop connectors from RAM (y=630) and SSD (y=788) */}
              <line
                x1={ramX}
                y1={642}
                x2={ramX}
                y2={710}
                stroke={SD_PALETTE.amber}
                strokeWidth={1.6}
                strokeDasharray="4 4"
              />
              <line
                x1={ssdX}
                y1={776}
                x2={ssdX}
                y2={710}
                stroke={SD_PALETTE.amber}
                strokeWidth={1.6}
                strokeDasharray="4 4"
              />
              {/* Illuminated champagne-gold bridge arc between RAM and SSD */}
              <path
                d={`M ${ramX} 710 Q ${(ramX + ssdX) / 2} 692 ${ssdX} 710`}
                fill="none"
                stroke={SD_PALETTE.amber}
                strokeWidth={2.5}
              />
              <circle cx={ramX} cy={710} r={4.5} fill={SD_PALETTE.amber} />
              <circle cx={ssdX} cy={710} r={4.5} fill={SD_PALETTE.amber} />

              {/* Decade leap pips along the 1,000x gap */}
              {[0.33, 0.66].map((f, k) => {
                const mx = ramX + (ssdX - ramX) * f;
                return (
                  <circle
                    key={k}
                    cx={mx}
                    cy={702}
                    r={3}
                    fill={SD_PALETTE.amber}
                    opacity={0.75}
                  />
                );
              })}

              {/* Leader callout pointing straight at the 1,000x gap */}
              <LeaderCallout
                targetX={(ramX + ssdX) / 2}
                targetY={701}
                labelX={745}
                labelY={618}
                badge="1,000× FASTER"
                caption="RAM vs. NVMe SSD"
                color={SD_PALETTE.amber}
                align="right"
                opacity={cliffReveal}
              />
            </g>
          )}

          {/* Subtle bottom span readout */}
          <g opacity={smooth(0.7, 0.85, b1Frac)}>
            <line
              x1={230}
              y1={1376}
              x2={850}
              y2={1376}
              stroke="rgba(230, 199, 122, 0.28)"
              strokeWidth={1.2}
            />
            <text
              x={540}
              y={1418}
              textAnchor="middle"
              fill={SD_PALETTE.hero}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={22}
              fontWeight={700}
            >
              L1 (0.5 ns) → CROSS-OCEAN (150 ms) ={" "}
              <tspan fill={SD_PALETTE.coral}>300,000,000× SPAN</tspan>
            </text>
          </g>
        </svg>
      )}

      {/* ===================================================================
          ACT 2: CONCENTRIC QPS-TO-SERVER RING FAN-OUT (Zero bulky boxes!)
         =================================================================== */}
      {act2Vis > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act2Vis }}
        >
          {/* --- Top Conduits: 100M DAU Swarm -> QPS Funnel Ring --- */}
          <PhotonConduit
            p0={[455, 515]}
            p1={[410, 615]}
            p2={[435, 675]}
            p3={[482, 725]}
            color={qpsPeakReveal > 0.3 ? SD_PALETTE.amber : SD_PALETTE.cyan}
            count={qpsPeakReveal > 0.3 ? 11 : 6}
            speed={qpsPeakReveal > 0.3 ? 1.15 : 0.72}
            sec={sec}
          />
          <PhotonConduit
            p0={[540, 526]}
            p1={[540, 620]}
            p2={[540, 670]}
            p3={[540, 712]}
            color={qpsPeakReveal > 0.3 ? SD_PALETTE.amber : SD_PALETTE.cyan}
            count={qpsPeakReveal > 0.3 ? 12 : 7}
            speed={qpsPeakReveal > 0.3 ? 1.25 : 0.78}
            sec={sec}
          />
          <PhotonConduit
            p0={[625, 515]}
            p1={[670, 615]}
            p2={[645, 675]}
            p3={[598, 725]}
            color={qpsPeakReveal > 0.3 ? SD_PALETTE.amber : SD_PALETTE.cyan}
            count={qpsPeakReveal > 0.3 ? 11 : 6}
            speed={qpsPeakReveal > 0.3 ? 1.15 : 0.72}
            sec={sec}
          />

          {/* --- Fan-out Conduits: 35K Peak QPS -> 35 Stateless Server Rings --- */}
          {serversReveal > 0.02 && (
            <g opacity={serversReveal}>
              {[-280, -175, -75, 0, 75, 175, 280].map((dx, i) => {
                const arcY = 1180 + (dx * dx) / 1300;
                return (
                  <PhotonConduit
                    key={i}
                    p0={[540 + dx * 0.28, 956]}
                    p1={[540 + dx * 0.56, 1045]}
                    p2={[540 + dx * 0.92, 1100]}
                    p3={[540 + dx, arcY]}
                    color={SD_PALETTE.mint}
                    count={4}
                    speed={0.95 + (i % 3) * 0.12}
                    sec={sec}
                    strokeWidth={1.8}
                    particleRadius={4.6}
                  />
                );
              })}
            </g>
          )}

          {/* --- 1. Top Constellation Node: 100M DAU × 10 req/day = 1B/day --- */}
          <g transform="translate(540, 462)">
            <circle r={88} fill={SD_PALETTE.cyan} opacity={0.07} />
            <circle
              r={68}
              fill="rgba(14, 20, 34, 0.88)"
              stroke="rgba(147, 197, 232, 0.42)"
              strokeWidth={1.8}
              strokeDasharray="5 7"
            />
            {Array.from({ length: 10 }, (_, k) => {
              const a = (k / 10) * Math.PI * 2 + sec * 0.42;
              return (
                <circle
                  key={k}
                  cx={Math.cos(a) * 68}
                  cy={Math.sin(a) * 68}
                  r={4.2}
                  fill={SD_PALETTE.hero}
                  opacity={0.85}
                />
              );
            })}
            <text y={-8} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={26} fontWeight={800}>
              100M DAU
            </text>
            <text
              y={20}
              textAnchor="middle"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16.5}
              fontWeight={700}
            >
              × 10 REQ = 1B / DAY
            </text>
          </g>

          {/* --- 2. Center Concentric QPS Calculator Ring (Avg 11.5K -> Peak 35K) --- */}
          {qpsPeakReveal > 0.1 && qpsPeakReveal < 0.95 && (
            <circle
              cx={540}
              cy={835}
              r={126 + qpsPeakReveal * 75}
              fill="none"
              stroke={SD_PALETTE.amber}
              strokeWidth={2}
              opacity={(1 - qpsPeakReveal) * 0.65}
            />
          )}
          <ConcentricRingNode
            cx={540}
            cy={835}
            radius={122}
            label={`${liveQps.toFixed(liveQps >= 20 ? 0 : 1)}K QPS`}
            sublabel={qpsPeakReveal > 0.4 ? "3× PEAK TRAFFIC" : "AVERAGE LOAD"}
            ringColor={qpsRingColor}
            progress={qpsRingProgress}
            progressLabel={qpsPeakReveal > 0.4 ? "11.5K × 3 PEAK" : "1B ÷ 86,400s"}
            pulse={qpsPeakReveal > 0.35 ? 0.5 + 0.5 * Math.sin(sec * 5) : 0.2}
          />

          {/* --- 3. Bottom Open Concentric Fan-Out of 35 Stateless App Servers --- */}
          {serversReveal > 0.02 && (
            <g transform="translate(540, 1265)" opacity={serversReveal}>
              {/* Outer delicate fleet orbit guide arcs */}
              <path
                d="M -331.5 20 A 345 145 0 0 1 331.5 20"
                fill="none"
                stroke="rgba(110, 211, 166, 0.22)"
                strokeWidth={1.4}
                strokeDasharray="6 8"
              />
              <path
                d="M -242 45 A 255 104 0 0 1 242 45"
                fill="none"
                stroke="rgba(110, 211, 166, 0.18)"
                strokeWidth={1.2}
              />

              {/* Outer Arc: 20 stateless server micro-rings */}
              {Array.from({ length: 20 }, (_, i) => {
                const frac = i / 19;
                const ang = Math.PI + 0.28 + frac * (Math.PI - 0.56);
                const sx = Math.cos(ang) * 345;
                const sy = Math.sin(ang) * 145 + 60;
                const nodeIn = smooth(frac * 0.45, frac * 0.45 + 0.3, serversReveal);
                const pulse = 0.65 + 0.35 * Math.sin(sec * 4.5 + i * 0.7);
                return (
                  <g key={`o-${i}`} transform={`translate(${sx}, ${sy}) scale(${nodeIn})`}>
                    <circle r={12} fill="rgba(14, 20, 34, 0.92)" stroke={SD_PALETTE.mint} strokeWidth={2} />
                    <circle r={4} fill={SD_PALETTE.mint} opacity={pulse} />
                  </g>
                );
              })}

              {/* Inner Arc: 15 stateless server micro-rings (20 + 15 = exact 35 servers!) */}
              {Array.from({ length: 15 }, (_, i) => {
                const frac = i / 14;
                const ang = Math.PI + 0.32 + frac * (Math.PI - 0.64);
                const sx = Math.cos(ang) * 255;
                const sy = Math.sin(ang) * 104 + 78;
                const nodeIn = smooth(0.15 + frac * 0.4, 0.15 + frac * 0.4 + 0.3, serversReveal);
                const pulse = 0.65 + 0.35 * Math.sin(sec * 4.5 + i * 0.9 + 1.2);
                return (
                  <g key={`i-${i}`} transform={`translate(${sx}, ${sy}) scale(${nodeIn})`}>
                    <circle r={11} fill="rgba(14, 20, 34, 0.92)" stroke={SD_PALETTE.mint} strokeWidth={1.8} />
                    <circle r={3.6} fill={SD_PALETTE.hero} opacity={pulse} />
                  </g>
                );
              })}

              {/* Center fleet telemetry */}
              <text y={92} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={40} fontWeight={800}>
                35 STATELESS SERVERS
              </text>
              <text
                y={128}
                textAnchor="middle"
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={21}
                fontWeight={700}
              >
                35,000 PEAK QPS ÷ 1,000 QPS / NODE
              </text>
            </g>
          )}

          {/* --- Orthogonal Hairline Leader Callouts for Act 2 --- */}
          <LeaderCallout
            targetX={418}
            targetY={820}
            labelX={292}
            labelY={735}
            badge="÷ 86,400s"
            caption="≈ 10⁵ sec / day"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={qpsAvgReveal}
          />
          <LeaderCallout
            targetX={662}
            targetY={812}
            labelX={765}
            labelY={735}
            badge="×3 PEAK"
            caption="35K spike QPS"
            color={SD_PALETTE.amber}
            align="right"
            opacity={qpsPeakReveal}
          />
          <LeaderCallout
            targetX={785}
            targetY={1223}
            labelX={768}
            labelY={1068}
            badge="1K QPS / NODE"
            caption="Stateless app tier"
            color={SD_PALETTE.mint}
            align="right"
            opacity={serversReveal}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 3: CYLINDRICAL 5-YEAR STORAGE GROWTH RINGS & 18 SHARDS
         =================================================================== */}
      {act3Vis > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act3Vis }}
        >
          {/* --- Top Ingestion Header & Photon Stream --- */}
          <g transform="translate(540, 428)">
            <text
              y={0}
              textAnchor="middle"
              fill={SD_PALETTE.hero}
              fontSize={27}
              fontWeight={800}
              letterSpacing="0.02em"
            >
              100M USERS × 1 KB / DAY
            </text>
            <text
              y={32}
              textAnchor="middle"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={21}
              fontWeight={700}
            >
              = 100 GB / DAY INGESTION
            </text>
          </g>

          {/* Ingestion Conduits pouring into central 5-Year Storage Vessel */}
          <PhotonConduit
            p0={[460, 476]}
            p1={[450, 560]}
            p2={[492, 608]}
            p3={[510, 668]}
            color={SD_PALETTE.cyan}
            count={6}
            speed={0.85}
            sec={sec}
          />
          <PhotonConduit
            p0={[540, 476]}
            p1={[540, 565]}
            p2={[540, 610]}
            p3={[540, 662]}
            color={SD_PALETTE.cyan}
            count={8}
            speed={0.95}
            sec={sec}
          />
          <PhotonConduit
            p0={[620, 476]}
            p1={[630, 560]}
            p2={[588, 608]}
            p3={[570, 668]}
            color={SD_PALETTE.cyan}
            count={6}
            speed={0.85}
            sec={sec}
          />

          {/* --- Center Sculptural 5-Year Concentric Cylindrical Growth Rings --- */}
          <g transform="translate(540, 815)">
            {/* Ambient radial glow */}
            <circle
              r={215}
              fill={storageLimitHit > 0.4 && shardsReveal < 0.5 ? SD_PALETTE.coral : SD_PALETTE.cyan}
              opacity={0.07}
            />

            {/* 5 Annual Growth Rings (YR 1 .. YR 5) expanding outward smoothly */}
            {[1, 2, 3, 4, 5].map((yr) => {
              const ringFrac = clamp01(liveYears - (yr - 1));
              const r = 82 + yr * 26;
              const circ = 2 * Math.PI * r;
              const isOuterWarn = yr === 5 && storageLimitHit > 0.25 && shardsReveal < 0.55;
              const strokeCol = isOuterWarn
                ? SD_PALETTE.coral
                : yr >= 4
                ? SD_PALETTE.amber
                : SD_PALETTE.cyan;
              return (
                <g key={yr} opacity={0.14 + 0.86 * ringFrac}>
                  <circle
                    r={r}
                    fill="none"
                    stroke="rgba(148, 163, 184, 0.14)"
                    strokeWidth={1.4}
                  />
                  <circle
                    r={r}
                    fill="none"
                    stroke={strokeCol}
                    strokeWidth={yr === 5 ? 4.2 : 2.6}
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={circ * (1 - ringFrac)}
                    transform="rotate(-90)"
                  />
                </g>
              );
            })}

            {/* Open Cylindrical Core Disc inside the growth rings */}
            <path
              d="M -66 -30 L -66 32 A 66 20 0 0 0 66 32 L 66 -30"
              fill="rgba(14, 20, 34, 0.92)"
              stroke={storageLimitHit > 0.4 && shardsReveal < 0.5 ? SD_PALETTE.coral : SD_PALETTE.cyan}
              strokeWidth={2.2}
            />
            <ellipse
              cx={0}
              cy={-30}
              rx={66}
              ry={20}
              fill="rgba(22, 32, 52, 0.96)"
              stroke={storageLimitHit > 0.4 && shardsReveal < 0.5 ? SD_PALETTE.coral : SD_PALETTE.cyan}
              strokeWidth={2.2}
            />
            <path
              d="M -66 0 A 66 20 0 0 0 66 0"
              fill="none"
              stroke="rgba(147, 197, 232, 0.35)"
              strokeWidth={1.4}
            />

            {/* Live Cumulative Storage Counter inside vessel */}
            <text y={8} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={32} fontWeight={800}>
              {liveTB < 1 ? "100 GB" : `${Math.round(liveTB)} TB`}
            </text>
            <text
              y={34}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={700}
            >
              {`YEAR ${Math.max(1, Math.min(5, Math.ceil(liveYears)))} OF 5`}
            </text>
          </g>

          {/* --- Shard Split Conduits -> 18 Open Cylindrical Shard Nodes --- */}
          {shardsReveal > 0.02 && (
            <g opacity={shardsReveal}>
              {[-250, -145, -45, 45, 145, 250].map((dx, idx) => (
                <PhotonConduit
                  key={idx}
                  p0={[540 + dx * 0.25, 1028]}
                  p1={[540 + dx * 0.58, 1098]}
                  p2={[540 + dx * 0.9, 1142]}
                  p3={[540 + dx, 1205]}
                  color={SD_PALETTE.mint}
                  count={3}
                  speed={0.82 + (idx % 2) * 0.14}
                  sec={sec}
                  strokeWidth={1.8}
                  particleRadius={4.5}
                />
              ))}

              {/* 18 Open Miniature Cylindrical Shard Discs arranged in a clean 2-row perspective arc */}
              <g transform="translate(540, 1275)">
                <ellipse
                  cx={0}
                  cy={-16}
                  rx={355}
                  ry={78}
                  fill="none"
                  stroke="rgba(110, 211, 166, 0.20)"
                  strokeWidth={1.4}
                  strokeDasharray="6 8"
                />
                {Array.from({ length: 18 }, (_, i) => {
                  const ang = (i / 18) * Math.PI * 2 - Math.PI / 2;
                  const sx = Math.cos(ang) * 345;
                  const sy = Math.sin(ang) * 76 - 16;
                  const sIn = smooth((i / 18) * 0.45, (i / 18) * 0.45 + 0.3, shardsReveal);
                  const pulse = 0.72 + 0.28 * Math.sin(sec * 3.8 + i * 0.6);
                  return (
                    <g key={i} transform={`translate(${sx}, ${sy}) scale(${sIn})`} opacity={pulse}>
                      {/* Open miniature cylinder silhouette */}
                      <path
                        d="M -16 -9 L -16 11 A 16 6 0 0 0 16 11 L 16 -9"
                        fill="rgba(14, 20, 34, 0.95)"
                        stroke={SD_PALETTE.mint}
                        strokeWidth={1.8}
                      />
                      <ellipse
                        cx={0}
                        cy={-9}
                        rx={16}
                        ry={6}
                        fill="rgba(22, 36, 44, 0.98)"
                        stroke={SD_PALETTE.mint}
                        strokeWidth={1.8}
                      />
                    </g>
                  );
                })}

                {/* Center Shard Readout */}
                <text y={-10} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={40} fontWeight={800}>
                  18 SHARDS
                </text>
                <text
                  y={22}
                  textAnchor="middle"
                  fill={SD_PALETTE.mint}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={20}
                  fontWeight={700}
                >
                  10 TB / SHARD · 180 TB TOTAL
                </text>
              </g>
            </g>
          )}

          {/* --- Orthogonal Hairline Leader Callouts for Act 3 --- */}
          <LeaderCallout
            targetX={402}
            targetY={770}
            labelX={286}
            labelY={668}
            badge="36.5 TB / YR"
            caption="100 GB × 365 days"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={smooth(0.22, 0.34, b3Frac)}
          />
          <LeaderCallout
            targetX={752}
            targetY={815}
            labelX={786}
            labelY={688}
            badge="180 TB · 5 YR"
            caption="Exceeds 10 TB node"
            color={SD_PALETTE.coral}
            align="right"
            opacity={storageLimitHit}
          />
          <LeaderCallout
            targetX={850}
            targetY={1226}
            labelX={775}
            labelY={1100}
            badge="18 SHARDS"
            caption="180 TB ÷ 10 TB each"
            color={SD_PALETTE.mint}
            align="right"
            opacity={shardsReveal}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN EDITORIAL 3-RULE CHEAT SHEET (Hairline rules, ZERO boxes!)
         =================================================================== */}
      {act4Vis > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 382,
            left: 78,
            right: 78,
            opacity: act4Vis,
            display: "flex",
            flexDirection: "column",
            gap: 44,
          }}
        >
          {/* Rule 1: 86,400s ≈ 10^5 */}
          <div
            style={{
              borderTop: "1.5px solid rgba(147, 197, 232, 0.45)",
              paddingTop: 26,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              opacity: rule1In,
              transform: `translateY(${(1 - rule1In) * 14}px)`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 15,
                  height: 15,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.cyan,
                  boxShadow: `0 0 16px ${SD_PALETTE.cyan}`,
                }}
              />
              <span
                style={{
                  fontSize: 36,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Seconds Per Day
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 21,
                  fontWeight: 800,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.cyan,
                  padding: "5px 14px",
                  borderRadius: 4,
                }}
              >
                86,400s ≈ 10⁵
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.4, paddingLeft: 31 }}>
              Divide daily calls by <strong style={{ color: SD_PALETTE.hero }}>10⁵</strong> to get instant{" "}
              <strong style={{ color: SD_PALETTE.cyan }}>Avg QPS</strong> in your head.
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(147, 197, 232, 0.86)",
                paddingLeft: 31,
              }}
            >
              1B reqs / day ÷ 10⁵ ≈ 10K QPS (exact: 11.5K)
            </div>
          </div>

          {/* Rule 2: Peak = 2-3x Avg */}
          <div
            style={{
              borderTop: "1.5px solid rgba(230, 199, 122, 0.48)",
              paddingTop: 26,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              opacity: rule2In,
              transform: `translateY(${(1 - rule2In) * 14}px)`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 15,
                  height: 15,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.amber,
                  boxShadow: `0 0 16px ${SD_PALETTE.amber}`,
                }}
              />
              <span
                style={{
                  fontSize: 36,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Peak Traffic Rule
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 21,
                  fontWeight: 800,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.amber,
                  padding: "5px 14px",
                  borderRadius: 4,
                }}
              >
                Peak = 2–3× Avg
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.4, paddingLeft: 31 }}>
              Size stateless compute for <strong style={{ color: SD_PALETTE.amber }}>peak spikes</strong>;
              size disks for <strong style={{ color: SD_PALETTE.hero }}>daily average</strong>.
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(230, 199, 122, 0.88)",
                paddingLeft: 31,
              }}
            >
              11.5K avg × 3 ≈ 35K peak → ~35 stateless servers
            </div>
          </div>

          {/* Rule 3: RAM vs SSD = 1,000x */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.48)",
              paddingTop: 26,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              opacity: rule3In,
              transform: `translateY(${(1 - rule3In) * 14}px)`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 15,
                  height: 15,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.mint,
                  boxShadow: `0 0 16px ${SD_PALETTE.mint}`,
                }}
              />
              <span
                style={{
                  fontSize: 36,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Memory vs. Disk Cliff
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 21,
                  fontWeight: 800,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.mint,
                  padding: "5px 14px",
                  borderRadius: 4,
                }}
              >
                RAM vs SSD = 1,000×
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.4, paddingLeft: 31 }}>
              <strong style={{ color: SD_PALETTE.mint }}>100 ns</strong> RAM beats{" "}
              <strong style={{ color: SD_PALETTE.hero }}>100 µs</strong> SSD — and beats{" "}
              <strong style={{ color: SD_PALETTE.coral }}>150 ms</strong> cross-ocean by 1.5M×.
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(110, 211, 166, 0.88)",
                paddingLeft: 31,
              }}
            >
              Cache hot reads in RAM · push static assets to edge
            </div>
          </div>

          {/* Closing Editorial Rule */}
          <div
            style={{
              borderTop: "1px solid rgba(148, 163, 184, 0.24)",
              paddingTop: 26,
              textAlign: "center",
              fontSize: 26,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.4,
              opacity: footerRuleIn,
            }}
          >
            Anchor with <span style={{ color: SD_PALETTE.cyan }}>QPS</span>,{" "}
            <span style={{ color: SD_PALETTE.amber }}>Peak</span>, and{" "}
            <span style={{ color: SD_PALETTE.mint }}>5-Year Storage</span> — let numbers drive the design.
          </div>
        </div>
      )}

      {/* Word-synced 1–2 word kinetic captions (zero box chrome!) */}
      <KineticCaption text={activeCaption} accent={captionAccent} y={1575} />

      {/* Source credit cleanly above global @_RishabhSinha handle */}
      <SourceAttribution text={credit} />
    </FluidCanvas>
  );
};

export default EstimationAndLatencyScene;
