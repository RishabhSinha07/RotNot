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

// Deterministic golden-angle embedding dot cloud for Act 1 brute-force scan
interface CloudPoint {
  x: number;
  y: number;
  angle: number;
  radius: number;
  r: number;
  cluster: number;
}

const CLOUD_CENTER_X = 540;
const CLOUD_CENTER_Y = 935;
const CLOUD_RADIUS = 325;

const EMBEDDING_CLOUD: CloudPoint[] = Array.from({ length: 88 }, (_, i) => {
  const golden = 2.399963229728653; // pi * (3 - sqrt(5))
  const norm = (i + 0.5) / 88;
  const rad = Math.sqrt(norm) * (CLOUD_RADIUS - 26);
  const ang = (i * golden) % (Math.PI * 2);
  const x = CLOUD_CENTER_X + Math.cos(ang) * rad;
  const y = CLOUD_CENTER_Y + Math.sin(ang) * rad * 0.88;
  return {
    x,
    y,
    angle: ang,
    radius: rad,
    r: i % 7 === 0 ? 5.2 : 3.6,
    cluster: i % 4,
  };
});

// Isometric HNSW 3-layer graph geometry (Act 2)
// Each layer is an open hairline isometric diamond plane (zero chunky boxes!)
interface HnswNode {
  id: string;
  x: number;
  y: number;
}

interface HnswLayerSpec {
  id: string;
  name: string;
  subtitle: string;
  cy: number;
  rx: number;
  ry: number;
  accent: string;
  nodes: HnswNode[];
  edges: Array<[number, number]>;
}

const HNSW_LAYERS: HnswLayerSpec[] = [
  {
    id: "L2",
    name: "LAYER 2",
    subtitle: "SPARSE EXPRESSWAY",
    cy: 555,
    rx: 345,
    ry: 102,
    accent: SD_PALETTE.amber,
    nodes: [
      { id: "l2_0", x: 305, y: 552 }, // Entry Point (EP)
      { id: "l2_1", x: 465, y: 505 },
      { id: "l2_2", x: 560, y: 582 },
      { id: "l2_3", x: 715, y: 540 }, // L2 greedy destination -> drops to L1
      { id: "l2_4", x: 430, y: 604 },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [0, 4],
      [1, 3],
      [2, 3],
      [4, 2],
    ],
  },
  {
    id: "L1",
    name: "LAYER 1",
    subtitle: "ARTERIAL LINKS",
    cy: 875,
    rx: 365,
    ry: 112,
    accent: SD_PALETTE.cyan,
    nodes: [
      { id: "l1_0", x: 270, y: 875 },
      { id: "l1_1", x: 375, y: 822 },
      { id: "l1_2", x: 495, y: 805 },
      { id: "l1_3", x: 715, y: 860 }, // Drop from L2[3]
      { id: "l1_4", x: 610, y: 842 },
      { id: "l1_5", x: 555, y: 902 }, // Mid hop
      { id: "l1_6", x: 448, y: 928 }, // L1 greedy destination -> drops to L0
      { id: "l1_7", x: 340, y: 912 },
      { id: "l1_8", x: 642, y: 934 },
      { id: "l1_9", x: 780, y: 896 },
    ],
    edges: [
      [0, 1],
      [0, 7],
      [1, 2],
      [1, 6],
      [1, 7],
      [2, 4],
      [2, 5],
      [3, 4],
      [3, 8],
      [3, 9],
      [4, 5],
      [5, 6],
      [5, 8],
      [6, 7],
      [8, 9],
    ],
  },
  {
    id: "L0",
    name: "LAYER 0",
    subtitle: "DENSE LOCAL STREETS",
    cy: 1225,
    rx: 390,
    ry: 126,
    accent: SD_PALETTE.mint,
    nodes: [
      { id: "l0_0", x: 245, y: 1225 },
      { id: "l0_1", x: 318, y: 1172 },
      { id: "l0_2", x: 412, y: 1144 },
      { id: "l0_3", x: 520, y: 1132 },
      { id: "l0_4", x: 632, y: 1146 },
      { id: "l0_5", x: 745, y: 1178 },
      { id: "l0_6", x: 830, y: 1225 },
      { id: "l0_7", x: 315, y: 1245 },
      { id: "l0_8", x: 448, y: 1218 }, // Drop from L1[6]
      { id: "l0_9", x: 530, y: 1205 },
      { id: "l0_10", x: 618, y: 1220 },
      { id: "l0_11", x: 725, y: 1242 },
      { id: "l0_12", x: 385, y: 1288 }, // Local hop 1
      { id: "l0_13", x: 486, y: 1278 }, // Target ANN!
      { id: "l0_14", x: 585, y: 1286 },
      { id: "l0_15", x: 682, y: 1296 },
      { id: "l0_16", x: 540, y: 1325 },
      { id: "l0_17", x: 425, y: 1318 },
    ],
    edges: [
      [0, 1],
      [0, 7],
      [1, 2],
      [1, 7],
      [1, 8],
      [2, 3],
      [2, 8],
      [3, 4],
      [3, 9],
      [4, 5],
      [4, 10],
      [5, 6],
      [5, 11],
      [6, 11],
      [7, 8],
      [7, 12],
      [8, 9],
      [8, 12],
      [8, 13],
      [9, 10],
      [9, 13],
      [9, 14],
      [10, 11],
      [10, 14],
      [10, 15],
      [11, 15],
      [12, 13],
      [12, 17],
      [13, 14],
      [13, 16],
      [13, 17],
      [14, 15],
      [14, 16],
      [16, 17],
    ],
  },
];

// Greedy descent trajectory through HNSW (7 waypoints: 6 segments across L2 -> L1 -> L0)
const HNSW_PATH: Array<{ x: number; y: number; layer: number; tag?: string }> = [
  { x: 305, y: 552, layer: 2, tag: "EP" },
  { x: 560, y: 582, layer: 2 },
  { x: 715, y: 540, layer: 2 },
  { x: 715, y: 860, layer: 1 }, // vertical descent L2 -> L1
  { x: 555, y: 902, layer: 1 },
  { x: 448, y: 928, layer: 1 },
  { x: 448, y: 1218, layer: 0 }, // vertical descent L1 -> L0
  { x: 385, y: 1288, layer: 0 },
  { x: 486, y: 1278, layer: 0, tag: "NN" },
];

function evalPolyline(pts: Array<{ x: number; y: number }>, progress: number): [number, number] {
  const segCount = pts.length - 1;
  const scaled = clamp01(progress) * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const a = pts[idx];
  const b = pts[idx + 1];
  return [a.x + (b.x - a.x) * localT, a.y + (b.y - a.y) * localT];
}

const VectorSearchHybridRagScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 15);
  const bHnsw = beatRange(beats, "hnsw_graph", 15, 19);
  const bHybrid = beatRange(beats, "hybrid_rerank", 34, 20);
  const bTrade = beatRange(beats, "tradeoffs", 54, 16);

  const credit =
    manifest?.credits?.[0]?.display_text ||
    "Malkov & Yashunin (HNSW, TPAMI) · Reciprocal Rank Fusion";

  // Smooth cross-fades between the 4 visual acts
  const act1Opacity = 1 - smooth(bHnsw.start - 0.15, bHnsw.start + 0.55, sec);
  const act2Opacity =
    smooth(bHnsw.start - 0.05, bHnsw.start + 0.65, sec) *
    (1 - smooth(bHybrid.start - 0.15, bHybrid.start + 0.55, sec));
  const act3Opacity =
    smooth(bHybrid.start - 0.05, bHybrid.start + 0.65, sec) *
    (1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec));
  const act4Opacity = smooth(bTrade.start - 0.05, bTrade.start + 0.7, sec);

  // --- ACT 1 TIMING: Keyword miss -> Embedding cloud -> Crimson brute-force scan ---
  const pFrac = clamp01((sec - bPrompt.start) / Math.max(1, bPrompt.dur));
  const cloudReveal = smooth(0.30, 0.44, pFrac);
  const scanActive = smooth(0.46, 0.54, pFrac);
  const scanProgress = clamp01((pFrac - 0.48) / 0.48);
  const sweepAngle = scanProgress * Math.PI * 2 * 1.15 - Math.PI * 0.5;
  const scannedMillions = (scanProgress * 50.0).toFixed(1);
  const scanLatencyMs = Math.round(120 + scanProgress * 3720);

  // --- ACT 2 TIMING: HNSW 3-layer descent ---
  const hFrac = clamp01((sec - bHnsw.start) / Math.max(1, bHnsw.dur));
  const l2Enter = smooth(0.02, 0.14, hFrac);
  const l1Enter = smooth(0.08, 0.22, hFrac);
  const l0Enter = smooth(0.14, 0.28, hFrac);
  // Path travels smoothly from 0.24 -> 0.86 of the beat, then pulses at target NN
  const greedyProgress = smooth(0.22, 0.84, hFrac);
  const [photonX, photonY] = evalPolyline(HNSW_PATH, greedyProgress);
  const reachedL1 = greedyProgress >= 3 / 8;
  const reachedL0 = greedyProgress >= 6 / 8;
  const reachedTarget = greedyProgress >= 0.96;

  // --- ACT 3 TIMING: Hybrid Search (BM25 + HNSW) -> RRF Prism -> Cross-Encoder -> Top 5 ---
  const rFrac = clamp01((sec - bHybrid.start) / Math.max(1, bHybrid.dur));
  const dualStreamsEnter = smooth(0.14, 0.28, rFrac);
  const rrfPrismEnter = smooth(0.32, 0.48, rFrac);
  const rerankEnter = smooth(0.56, 0.72, rFrac);
  const top5Enter = smooth(0.74, 0.88, rFrac);

  // --- ACT 4 TIMING: Tradeoffs efSearch animated sweep ---
  const tFrac = clamp01((sec - bTrade.start) / Math.max(1, bTrade.dur));
  const efDialPos = 0.22 + 0.58 * (0.5 + 0.5 * Math.sin(sec * 1.15 - 1.2));
  const efVal = Math.round(32 + efDialPos * 224);
  const recallPct = (91.5 + efDialPos * 7.8).toFixed(1);
  const efLatMs = (2.1 + efDialPos * 6.4).toFixed(1);

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · SEMANTIC RETRIEVAL";
  let headerTitle = "Vector Search & Hybrid RAG";
  let headerSub =
    cloudReveal < 0.5
      ? "Keywords miss meaning — embeddings map semantics into geometry"
      : "Exact brute-force cosine scan over 50M vectors takes seconds";
  let headerAccent = cloudReveal < 0.5 ? SD_PALETTE.cyan : SD_PALETTE.coral;

  if (sec >= bHnsw.start && sec < bHybrid.start) {
    headerEyebrow = "INDEX · HNSW PROXIMITY GRAPH";
    headerTitle = "Expressway Above Local Streets";
    headerSub = "Greedy leaps across sparse upper layers → millisecond ANN at Layer 0";
    headerAccent = reachedTarget ? SD_PALETTE.mint : SD_PALETTE.amber;
  } else if (sec >= bHybrid.start && sec < bTrade.start) {
    if (rerankEnter < 0.35) {
      headerEyebrow = "PRODUCTION RAG · HYBRID SEARCH";
      headerTitle = "BM25 Keywords + HNSW Vectors";
      headerSub = "Fuse exact product IDs and semantic hits via Reciprocal Rank Fusion";
      headerAccent = SD_PALETTE.cyan;
    } else {
      headerEyebrow = "STAGE 2 · PRECISION RERANKING";
      headerTitle = "Cross-Encoder: Top 50 → Top 5";
      headerSub = "Joint query-document scoring locks in the final 5 chunks (~40 ms)";
      headerAccent = SD_PALETTE.mint;
    }
  } else if (sec >= bTrade.start) {
    headerEyebrow = "INTERVIEW TRADEOFFS · TUNING";
    headerTitle = "Recall, RAM & Rerank Latency";
    headerSub = "Name your HNSW memory footprint and precision-latency budget clearly";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient background glow tracks current act
  const bgAccent =
    sec < bHnsw.start
      ? scanActive > 0.3
        ? SD_PALETTE.coral
        : SD_PALETTE.cyan
      : sec < bHybrid.start
      ? reachedTarget
        ? SD_PALETTE.mint
        : SD_PALETTE.amber
      : sec < bTrade.start
      ? rerankEnter > 0.5
        ? SD_PALETTE.mint
        : SD_PALETTE.cyan
      : SD_PALETTE.amber;

  // Caption highlight color for key technical terms
  const captionAccent = /brute-force|misses|seconds|heavy|ram|latency/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /hnsw|expressway|greedy|fusion|reciprocal|efsearch|tradeoffs/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /millisecond|reranker|cross-encoder|precision|five|neighbors/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /bm25|hybrid|vectors|embeddings|rag/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  // Coordinates for Act 3 Hybrid + Rerank flow
  const qX = 540;
  const qY = 435;
  const bmX = 275;
  const bmY = 675;
  const hnswX = 805;
  const hnswY = 675;
  const rrfX = 540;
  const rrfY = 955;
  const ceX = 540;
  const ceY = 1215;

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.11}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACT 1: SEMANTIC GAP -> 50M VECTOR CLOUD -> CRIMSON BRUTE-FORCE SCAN
         =================================================================== */}
      {act1Opacity > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act1Opacity }}
        >
          {/* Phase 1A: Lexical Miss vs Semantic Proximity (open hairline rings, zero boxes) */}
          <g opacity={1 - scanActive * 0.85}>
            {/* Left Query term ring */}
            <g transform={`translate(${interpolate(cloudReveal, [0, 1], [305, 482])}, ${interpolate(cloudReveal, [0, 1], [670, 865])})`}>
              <circle r={interpolate(cloudReveal, [0, 1], [116, 46])} fill="rgba(14, 20, 34, 0.82)" stroke={SD_PALETTE.cyan} strokeWidth={2} />
              <circle r={interpolate(cloudReveal, [0, 1], [128, 58])} fill="none" stroke={SD_PALETTE.cyan} strokeOpacity={0.28} strokeWidth={1.2} strokeDasharray="4 7" />
              <g opacity={1 - cloudReveal}>
                <text y={-10} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={23} fontWeight={700}>
                  "heart attack
                </text>
                <text y={18} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={23} fontWeight={700}>
                  symptoms"
                </text>
                <text y={52} textAnchor="middle" fill={SD_PALETTE.cyan} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={15} fontWeight={700}>
                  QUERY TOKENS
                </text>
              </g>
            </g>

            {/* Right Document term ring */}
            <g transform={`translate(${interpolate(cloudReveal, [0, 1], [775, 598])}, ${interpolate(cloudReveal, [0, 1], [670, 842])})`}>
              <circle r={interpolate(cloudReveal, [0, 1], [116, 46])} fill="rgba(14, 20, 34, 0.82)" stroke={SD_PALETTE.mint} strokeWidth={2} />
              <circle r={interpolate(cloudReveal, [0, 1], [128, 58])} fill="none" stroke={SD_PALETTE.mint} strokeOpacity={0.28} strokeWidth={1.2} strokeDasharray="4 7" />
              <g opacity={1 - cloudReveal}>
                <text y={-10} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={23} fontWeight={700}>
                  "myocardial
                </text>
                <text y={18} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={23} fontWeight={700}>
                  infarction"
                </text>
                <text y={52} textAnchor="middle" fill={SD_PALETTE.mint} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={15} fontWeight={700}>
                  DOC TOKENS
                </text>
              </g>
            </g>

            {/* Broken lexical bridge before embeddings reveal */}
            <g opacity={1 - cloudReveal}>
              <line x1={438} y1={670} x2={514} y2={670} stroke={SD_PALETTE.coral} strokeWidth={2} strokeDasharray="6 6" />
              <line x1={566} y1={670} x2={642} y2={670} stroke={SD_PALETTE.coral} strokeWidth={2} strokeDasharray="6 6" />
              <circle cx={540} cy={670} r={22} fill="rgba(10, 12, 16, 0.94)" stroke={SD_PALETTE.coral} strokeWidth={2} />
              <line x1={531} y1={661} x2={549} y2={679} stroke={SD_PALETTE.coral} strokeWidth={2.4} />
              <line x1={549} y1={661} x2={531} y2={679} stroke={SD_PALETTE.coral} strokeWidth={2.4} />
              <text
                x={540}
                y={724}
                textAnchor="middle"
                fill={SD_PALETTE.coral}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={18}
                fontWeight={700}
              >
                0 KEYWORD OVERLAP · MISS
              </text>

              {/* Subtle semantic bridge preview below */}
              <line x1={260} y1={880} x2={820} y2={880} stroke="rgba(148,163,184,0.18)" strokeWidth={1.2} />
              <text
                x={540}
                y={940}
                textAnchor="middle"
                fill={SD_PALETTE.muted}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={19}
                letterSpacing="0.08em"
              >
                EMBEDDING SPACE · ℝ¹⁵³⁶
              </text>
              <text
                x={540}
                y={985}
                textAnchor="middle"
                fill={SD_PALETTE.hero}
                fontSize={28}
                fontWeight={600}
                opacity={0.85}
              >
                Semantic neighbors live side by side in vector space
              </text>
            </g>
          </g>

          {/* Phase 1B: 50M Embedding Vector Cloud + Exhaustive Crimson Brute-Force Radar Scan */}
          {cloudReveal > 0.02 && (
            <g opacity={cloudReveal}>
              {/* Open scientific coordinate manifold rings */}
              <ellipse
                cx={CLOUD_CENTER_X}
                cy={CLOUD_CENTER_Y}
                rx={CLOUD_RADIUS + 24}
                ry={(CLOUD_RADIUS + 24) * 0.88}
                fill="rgba(14, 19, 28, 0.55)"
                stroke={scanActive > 0.3 ? "rgba(224, 108, 117, 0.34)" : "rgba(147, 197, 232, 0.28)"}
                strokeWidth={1.6}
              />
              <ellipse
                cx={CLOUD_CENTER_X}
                cy={CLOUD_CENTER_Y}
                rx={CLOUD_RADIUS * 0.66}
                ry={CLOUD_RADIUS * 0.66 * 0.88}
                fill="none"
                stroke="rgba(148, 163, 184, 0.14)"
                strokeWidth={1.2}
                strokeDasharray="5 8"
              />
              <ellipse
                cx={CLOUD_CENTER_X}
                cy={CLOUD_CENTER_Y}
                rx={CLOUD_RADIUS * 0.33}
                ry={CLOUD_RADIUS * 0.33 * 0.88}
                fill="none"
                stroke="rgba(148, 163, 184, 0.14)"
                strokeWidth={1.2}
                strokeDasharray="4 8"
              />
              {/* Hairline crosshairs */}
              <line
                x1={CLOUD_CENTER_X - CLOUD_RADIUS - 32}
                y1={CLOUD_CENTER_Y}
                x2={CLOUD_CENTER_X + CLOUD_RADIUS + 32}
                y2={CLOUD_CENTER_Y}
                stroke="rgba(148, 163, 184, 0.12)"
                strokeWidth={1}
              />
              <line
                x1={CLOUD_CENTER_X}
                y1={CLOUD_CENTER_Y - CLOUD_RADIUS * 0.88 - 28}
                x2={CLOUD_CENTER_X}
                y2={CLOUD_CENTER_Y + CLOUD_RADIUS * 0.88 + 28}
                stroke="rgba(148, 163, 184, 0.12)"
                strokeWidth={1}
              />

              {/* Brute-force crimson radar sweep cone + exhaustive rays */}
              {scanActive > 0.02 && (
                <g opacity={scanActive}>
                  {/* Crimson sweep wedge */}
                  {(() => {
                    const a0 = sweepAngle - 0.58;
                    const a1 = sweepAngle;
                    const rx = CLOUD_RADIUS + 18;
                    const ry = (CLOUD_RADIUS + 18) * 0.88;
                    const x0 = CLOUD_CENTER_X + Math.cos(a0) * rx;
                    const y0 = CLOUD_CENTER_Y + Math.sin(a0) * ry;
                    const x1 = CLOUD_CENTER_X + Math.cos(a1) * rx;
                    const y1 = CLOUD_CENTER_Y + Math.sin(a1) * ry;
                    return (
                      <>
                        <path
                          d={`M ${CLOUD_CENTER_X} ${CLOUD_CENTER_Y} L ${x0} ${y0} A ${rx} ${ry} 0 0 1 ${x1} ${y1} Z`}
                          fill={SD_PALETTE.coral}
                          opacity={0.14}
                        />
                        <line
                          x1={CLOUD_CENTER_X}
                          y1={CLOUD_CENTER_Y}
                          x2={x1}
                          y2={y1}
                          stroke={SD_PALETTE.coral}
                          strokeWidth={2.2}
                          opacity={0.85}
                        />
                      </>
                    );
                  })()}

                  {/* Exhaustive cosine distance rays radiating to currently-scanned dots */}
                  {EMBEDDING_CLOUD.map((pt, idx) => {
                    const relAngle = ((pt.angle - sweepAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
                    const inBeam = relAngle > Math.PI * 2 - 0.42;
                    if (!inBeam || idx % 2 !== 0) return null;
                    return (
                      <line
                        key={`ray-${idx}`}
                        x1={CLOUD_CENTER_X}
                        y1={CLOUD_CENTER_Y}
                        x2={pt.x}
                        y2={pt.y}
                        stroke={SD_PALETTE.coral}
                        strokeWidth={1.15}
                        opacity={0.42}
                      />
                    );
                  })}
                </g>
              )}

              {/* The 50M-scale Vector Cloud dots */}
              {EMBEDDING_CLOUD.map((pt, idx) => {
                // Determine if dot has been touched by brute-force sweep
                const normalizedAngle = ((pt.angle + Math.PI * 0.5) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
                const touched = scanActive > 0.1 && normalizedAngle <= scanProgress * Math.PI * 2 * 1.15;
                const fill = touched
                  ? SD_PALETTE.coral
                  : pt.cluster === 0
                  ? SD_PALETTE.cyan
                  : pt.cluster === 1
                  ? SD_PALETTE.mint
                  : "rgba(226, 232, 240, 0.55)";
                return (
                  <circle
                    key={idx}
                    cx={pt.x}
                    cy={pt.y}
                    r={touched ? pt.r * 1.18 : pt.r}
                    fill={fill}
                    opacity={touched ? 0.88 : 0.48}
                  />
                );
              })}

              {/* Semantic neighbor pair glowing closely together inside embedding space */}
              <g opacity={cloudReveal}>
                <line
                  x1={482}
                  y1={865}
                  x2={598}
                  y2={842}
                  stroke={SD_PALETTE.mint}
                  strokeWidth={2.2}
                  strokeDasharray="4 4"
                />
                <circle cx={482} cy={865} r={8.5} fill={SD_PALETTE.cyan} />
                <circle cx={482} cy={865} r={18} fill="none" stroke={SD_PALETTE.cyan} strokeWidth={1.6} opacity={0.7} />
                <circle cx={598} cy={842} r={8.5} fill={SD_PALETTE.mint} />
                <circle cx={598} cy={842} r={18} fill="none" stroke={SD_PALETTE.mint} strokeWidth={1.6} opacity={0.7} />
                <text
                  x={540}
                  y={824}
                  textAnchor="middle"
                  fill={SD_PALETTE.mint}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={16}
                  fontWeight={700}
                >
                  cos θ = 0.94
                </text>
              </g>

              {/* Center Query Origin Reticle */}
              <g transform={`translate(${CLOUD_CENTER_X}, ${CLOUD_CENTER_Y})`}>
                <circle r={14} fill="rgba(10, 12, 16, 0.95)" stroke={scanActive > 0.2 ? SD_PALETTE.coral : SD_PALETTE.amber} strokeWidth={2.2} />
                <circle r={4.5} fill={SD_PALETTE.hero} />
              </g>

              {/* Live Brute-Force Telemetry Strip below manifold (bare typography, zero card box) */}
              <g transform={`translate(540, 1348)`}>
                <line x1={-330} y1={-40} x2={330} y2={-40} stroke="rgba(148,163,184,0.22)" strokeWidth={1} />
                <text
                  x={-310}
                  y={0}
                  textAnchor="start"
                  fill={SD_PALETTE.muted}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={18}
                  fontWeight={600}
                >
                  EXACT COSINE SCAN
                </text>
                <text
                  x={310}
                  y={0}
                  textAnchor="end"
                  fill={scanActive > 0.2 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={22}
                  fontWeight={800}
                >
                  {scanActive > 0.1 ? `${scannedMillions}M / 50.0M VECTORS` : "50,000,000 × 1,536-D"}
                </text>
                {/* Thin hairline progress bar */}
                <rect x={-310} y={18} width={620} height={4} rx={2} fill="rgba(148,163,184,0.16)" />
                <rect
                  x={-310}
                  y={18}
                  width={620 * scanProgress}
                  height={4}
                  rx={2}
                  fill={SD_PALETTE.coral}
                />
                <text
                  x={0}
                  y={62}
                  textAnchor="middle"
                  fill={scanActive > 0.2 ? SD_PALETTE.coral : SD_PALETTE.muted}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={22}
                  fontWeight={700}
                >
                  {scanActive > 0.1
                    ? `O(N · d) BRUTE FORCE · ${scanLatencyMs.toLocaleString()} ms`
                    : "SEMANTIC VECTORS · HIGH-DIMENSIONAL SPACE"}
                </text>
              </g>

              {/* Orthogonal Hairline Leader Callout */}
              <LeaderCallout
                targetX={CLOUD_CENTER_X + 195}
                targetY={CLOUD_CENTER_Y - 120}
                labelX={768}
                labelY={640}
                badge="O(N) · 3.8s"
                caption="Scans every vector"
                color={SD_PALETTE.coral}
                align="right"
                opacity={scanActive}
              />
            </g>
          )}
        </svg>
      )}

      {/* ===================================================================
          ACT 2: 3-LAYER STACKED GEOMETRIC HNSW EXPRESSWAY GRAPH
         =================================================================== */}
      {act2Opacity > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act2Opacity }}
        >
          {/* Vertical dashed descent projection pillars (L2 -> L1 and L1 -> L0) */}
          <g opacity={l0Enter * 0.72}>
            {/* Entry vertical reference */}
            <line
              x1={305}
              y1={552}
              x2={305}
              y2={1225}
              stroke="rgba(148,163,184,0.20)"
              strokeWidth={1.3}
              strokeDasharray="5 8"
            />
            {/* L2 -> L1 active drop pillar at x=715 */}
            <line
              x1={715}
              y1={540}
              x2={715}
              y2={860}
              stroke={reachedL1 ? SD_PALETTE.amber : "rgba(230, 199, 122, 0.35)"}
              strokeWidth={reachedL1 ? 2.6 : 1.5}
              strokeDasharray="6 6"
            />
            {/* L1 -> L0 active drop pillar at x=448 */}
            <line
              x1={448}
              y1={928}
              x2={448}
              y2={1218}
              stroke={reachedL0 ? SD_PALETTE.amber : "rgba(147, 197, 232, 0.35)"}
              strokeWidth={reachedL0 ? 2.6 : 1.5}
              strokeDasharray="6 6"
            />
          </g>

          {/* Render the 3 Stacked Isometric Glass Planes (bottom-to-top for clean depth) */}
          {[...HNSW_LAYERS].reverse().map((layer, revIdx) => {
            const enter = revIdx === 0 ? l0Enter : revIdx === 1 ? l1Enter : l2Enter;
            const slideY = (1 - enter) * 28;
            const cx = 540;
            const { cy, rx, ry, accent } = layer;
            const diamond = `M ${cx} ${cy - ry} L ${cx + rx} ${cy} L ${cx} ${cy + ry} L ${cx - rx} ${cy} Z`;

            return (
              <g key={layer.id} transform={`translate(0, ${slideY})`} opacity={enter}>
                {/* Subtle isometric translucent plane (hairline border, zero heavy box) */}
                <path
                  d={diamond}
                  fill="rgba(15, 21, 32, 0.62)"
                  stroke={accent}
                  strokeOpacity={0.44}
                  strokeWidth={1.6}
                />
                {/* Inner geometric echo diamond */}
                <path
                  d={`M ${cx} ${cy - ry * 0.72} L ${cx + rx * 0.72} ${cy} L ${cx} ${cy + ry * 0.72} L ${cx - rx * 0.72} ${cy} Z`}
                  fill="none"
                  stroke={accent}
                  strokeOpacity={0.12}
                  strokeWidth={1}
                  strokeDasharray="4 8"
                />

                {/* Layer label cleanly anchored at left wing */}
                <text
                  x={cx - rx + 12}
                  y={cy - ry + 26}
                  textAnchor="start"
                  fill={accent}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={19}
                  fontWeight={800}
                  letterSpacing="0.08em"
                >
                  {layer.name}
                </text>
                <text
                  x={cx - rx + 12}
                  y={cy - ry + 48}
                  textAnchor="start"
                  fill={SD_PALETTE.muted}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={14}
                  fontWeight={600}
                >
                  {layer.subtitle}
                </text>

                {/* Graph edges */}
                {layer.edges.map(([i, j], eIdx) => {
                  const a = layer.nodes[i];
                  const b = layer.nodes[j];
                  return (
                    <line
                      key={eIdx}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={accent}
                      strokeOpacity={layer.id === "L2" ? 0.38 : layer.id === "L1" ? 0.28 : 0.22}
                      strokeWidth={layer.id === "L2" ? 2.0 : 1.3}
                    />
                  );
                })}

                {/* Graph vertices */}
                {layer.nodes.map((node, nIdx) => (
                  <g key={node.id}>
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={layer.id === "L2" ? 9 : layer.id === "L1" ? 6.5 : 5}
                      fill="#0A0C10"
                      stroke={accent}
                      strokeWidth={layer.id === "L2" ? 2.2 : 1.6}
                    />
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={layer.id === "L2" ? 3.2 : 2.2}
                      fill={accent}
                      opacity={nIdx === 0 && layer.id === "L2" ? 1 : 0.72}
                    />
                  </g>
                ))}
              </g>
            );
          })}

          {/* Champagne-Gold Greedy Leap Trajectory + Illuminated Waypoints */}
          {greedyProgress > 0.01 && (
            <g>
              {HNSW_PATH.slice(0, -1).map((a, idx) => {
                const b = HNSW_PATH[idx + 1];
                const segCount = HNSW_PATH.length - 1;
                const segStart = idx / segCount;
                const segEnd = (idx + 1) / segCount;
                const segT = clamp01((greedyProgress - segStart) / (segEnd - segStart));
                if (segT <= 0.001) return null;
                const isVerticalDrop = a.layer !== b.layer;
                const ex = a.x + (b.x - a.x) * segT;
                const ey = a.y + (b.y - a.y) * segT;
                return (
                  <g key={`leap-${idx}`}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={ex}
                      y2={ey}
                      stroke={SD_PALETTE.amber}
                      strokeWidth={isVerticalDrop ? 2.8 : 4.2}
                      strokeDasharray={isVerticalDrop ? "8 6" : undefined}
                      strokeLinecap="round"
                      opacity={0.95}
                    />
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={ex}
                      y2={ey}
                      stroke={SD_PALETTE.amber}
                      strokeWidth={11}
                      strokeLinecap="round"
                      opacity={0.14}
                    />
                  </g>
                );
              })}

              {/* Highlighted visited waypoints */}
              {HNSW_PATH.map((wp, idx) => {
                const segThreshold = idx / (HNSW_PATH.length - 1);
                if (greedyProgress < segThreshold) return null;
                const isTarget = wp.tag === "NN";
                const col = isTarget ? SD_PALETTE.mint : SD_PALETTE.amber;
                return (
                  <g key={`wp-${idx}`} transform={`translate(${wp.x}, ${wp.y})`}>
                    <circle r={isTarget ? 26 + 6 * Math.sin(sec * 5) : 14} fill={col} opacity={0.18} />
                    <circle r={isTarget ? 11 : 7} fill={col} />
                    <circle r={3.5} fill="#FFFFFF" />
                    {wp.tag === "EP" && (
                      <text
                        x={-16}
                        y={-18}
                        textAnchor="end"
                        fill={SD_PALETTE.amber}
                        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                        fontSize={16}
                        fontWeight={800}
                      >
                        ENTRY
                      </text>
                    )}
                    {isTarget && (
                      <>
                        <circle
                          r={34 + ((sec * 42) % 28)}
                          fill="none"
                          stroke={SD_PALETTE.mint}
                          strokeWidth={1.8}
                          opacity={Math.max(0, 0.72 - (((sec * 42) % 28) / 28) * 0.72)}
                        />
                        <text
                          x={20}
                          y={8}
                          textAnchor="start"
                          fill={SD_PALETTE.mint}
                          fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                          fontSize={18}
                          fontWeight={800}
                        >
                          TOP-K ANN
                        </text>
                      </>
                    )}
                  </g>
                );
              })}

              {/* Active moving Champagne-Gold Query Photon */}
              {!reachedTarget && (
                <g transform={`translate(${photonX}, ${photonY})`}>
                  <circle r={22} fill={SD_PALETTE.amber} opacity={0.22} />
                  <circle r={11} fill={SD_PALETTE.amber} />
                  <circle r={5.5} fill="#FFFFFF" />
                </g>
              )}
            </g>
          )}

          {/* Hairline Leader Callouts for HNSW Hierarchy */}
          <LeaderCallout
            targetX={715}
            targetY={540}
            labelX={772}
            labelY={420}
            badge="GIANT LEAPS"
            caption="Sparse top expressway"
            color={SD_PALETTE.amber}
            align="right"
            opacity={smooth(0.18, 0.30, hFrac)}
          />
          <LeaderCallout
            targetX={592}
            targetY={918}
            labelX={785}
            labelY={825}
            badge="ZOOM IN"
            caption="Right neighborhood"
            color={SD_PALETTE.cyan}
            align="right"
            opacity={smooth(0.46, 0.58, hFrac)}
          />
          <LeaderCallout
            targetX={486}
            targetY={1278}
            labelX={768}
            labelY={1420}
            badge="O(log N) · 4ms"
            caption="Dense Layer 0 ANN"
            color={SD_PALETTE.mint}
            align="right"
            opacity={smooth(0.76, 0.88, hFrac)}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 3: HYBRID SEARCH (BM25 + HNSW) -> OPTICAL RRF PRISM -> RERANKER
         =================================================================== */}
      {act3Opacity > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act3Opacity }}
        >
          {/* A. Query -> BM25 (left) and Query -> HNSW (right) Bezier Photon Conduits */}
          {dualStreamsEnter > 0.02 && (
            <g opacity={dualStreamsEnter}>
              <PhotonConduit
                p0={[qX - 68, qY + 38]}
                p1={[qX - 195, 495]}
                p2={[bmX - 20, 535]}
                p3={[bmX, bmY - 94]}
                color={SD_PALETTE.cyan}
                count={6}
                speed={0.78}
                sec={sec}
              />
              <PhotonConduit
                p0={[qX + 68, qY + 38]}
                p1={[qX + 195, 495]}
                p2={[hnswX + 20, 535]}
                p3={[hnswX, hnswY - 94]}
                color={SD_PALETTE.amber}
                count={6}
                speed={0.78}
                sec={sec}
              />
            </g>
          )}

          {/* B. BM25 + HNSW converging into Optical RRF Fusion Prism */}
          {rrfPrismEnter > 0.02 && (
            <g opacity={rrfPrismEnter}>
              <PhotonConduit
                p0={[bmX, bmY + 94]}
                p1={[bmX, 825]}
                p2={[rrfX - 155, 860]}
                p3={[rrfX - 62, rrfY - 34]}
                color={SD_PALETTE.cyan}
                count={7}
                speed={0.86}
                sec={sec}
              />
              <PhotonConduit
                p0={[hnswX, hnswY + 94]}
                p1={[hnswX, 825]}
                p2={[rrfX + 155, 860]}
                p3={[rrfX + 62, rrfY - 34]}
                color={SD_PALETTE.amber}
                count={7}
                speed={0.86}
                sec={sec}
              />
            </g>
          )}

          {/* C. RRF Prism -> Cross-Encoder Reranker (Top 50 fused stream) */}
          {rerankEnter > 0.02 && (
            <g opacity={rerankEnter}>
              <PhotonConduit
                p0={[rrfX - 18, rrfY + 86]}
                p1={[rrfX - 38, 1085]}
                p2={[ceX - 28, 1110]}
                p3={[ceX - 14, ceY - 76]}
                color={SD_PALETTE.cyan}
                count={5}
                speed={0.95}
                sec={sec}
                particleRadius={5.2}
              />
              <PhotonConduit
                p0={[rrfX + 18, rrfY + 86]}
                p1={[rrfX + 38, 1085]}
                p2={[ceX + 28, 1110]}
                p3={[ceX + 14, ceY - 76]}
                color={SD_PALETTE.amber}
                count={5}
                speed={0.95}
                sec={sec}
                particleRadius={5.2}
              />
            </g>
          )}

          {/* D. Cross-Encoder -> Final Top 5 Precision Output Beams */}
          {top5Enter > 0.02 && (
            <g opacity={top5Enter}>
              {[-2, -1, 0, 1, 2].map((slot) => {
                const targetX = ceX + slot * 112;
                const targetY = 1425;
                return (
                  <g key={`out-${slot}`}>
                    <PhotonConduit
                      p0={[ceX + slot * 14, ceY + 72]}
                      p1={[ceX + slot * 36, 1340]}
                      p2={[targetX, 1355]}
                      p3={[targetX, targetY - 26]}
                      color={SD_PALETTE.mint}
                      count={2}
                      speed={0.85}
                      sec={sec + slot * 0.14}
                      particleRadius={5}
                      strokeWidth={2}
                    />
                    {/* Crisp open circular rank node (#1 .. #5) */}
                    <g transform={`translate(${targetX}, ${targetY})`}>
                      <circle r={24} fill="rgba(10, 12, 16, 0.92)" stroke={SD_PALETTE.mint} strokeWidth={2} />
                      <text
                        y={7}
                        textAnchor="middle"
                        fill={SD_PALETTE.mint}
                        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                        fontSize={18}
                        fontWeight={800}
                      >
                        {`#${slot + 3}`}
                      </text>
                    </g>
                  </g>
                );
              })}
              <text
                x={ceX}
                y={1488}
                textAnchor="middle"
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={19}
                fontWeight={700}
                letterSpacing="0.08em"
              >
                FINAL TOP 5 → LLM CONTEXT
              </text>
            </g>
          )}

          {/* 1. Top Query Open Constellation Ring */}
          <g transform={`translate(${qX}, ${qY})`}>
            <circle r={72} fill={SD_PALETTE.cyan} opacity={0.07} />
            <circle
              r={56}
              fill="rgba(14, 20, 34, 0.88)"
              stroke="rgba(148,163,184,0.42)"
              strokeWidth={1.8}
              strokeDasharray="5 7"
            />
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={23} fontWeight={800}>
              QUERY
            </text>
            <text
              y={22}
              textAnchor="middle"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={14.5}
              fontWeight={700}
            >
              SKU-8841 · SYMPTOMS
            </text>
          </g>

          {/* 2. Dual Retrieval Concentric Ring Nodes (BM25 + HNSW) */}
          <ConcentricRingNode
            cx={bmX}
            cy={bmY}
            radius={84}
            label="BM25"
            sublabel="EXACT IDs"
            ringColor={SD_PALETTE.cyan}
            progress={0.82 * dualStreamsEnter}
            progressLabel="SPARSE · LEXICAL"
            pulse={0.3 + 0.3 * Math.sin(sec * 3.5)}
            opacity={dualStreamsEnter}
            scale={0.88 + 0.12 * dualStreamsEnter}
          />
          <ConcentricRingNode
            cx={hnswX}
            cy={hnswY}
            radius={84}
            label="HNSW"
            sublabel="MEANING"
            ringColor={SD_PALETTE.amber}
            progress={0.94 * dualStreamsEnter}
            progressLabel="DENSE · VECTORS"
            pulse={0.3 + 0.3 * Math.sin(sec * 3.5 + 1.2)}
            opacity={dualStreamsEnter}
            scale={0.88 + 0.12 * dualStreamsEnter}
          />

          {/* 3. Optical RRF Fusion Prism (geometric faceted diamond — zero chunky boxes) */}
          {rrfPrismEnter > 0.02 && (
            <g transform={`translate(${rrfX}, ${rrfY}) scale(${0.86 + 0.14 * rrfPrismEnter})`} opacity={rrfPrismEnter}>
              {/* Soft dual-tone atmospheric halo */}
              <circle r={112} fill={SD_PALETTE.amber} opacity={0.07 + 0.03 * Math.sin(sec * 4)} />
              {/* Outer geometric prism diamond */}
              <polygon
                points="0,-88 128,0 0,88 -128,0"
                fill="rgba(12, 16, 26, 0.90)"
                stroke={SD_PALETTE.amber}
                strokeWidth={2.2}
              />
              {/* Internal optical facet hairlines */}
              <polygon
                points="0,-64 94,0 0,64 -94,0"
                fill="none"
                stroke={SD_PALETTE.cyan}
                strokeOpacity={0.35}
                strokeWidth={1.2}
              />
              <line x1={-128} y1={0} x2={-94} y2={0} stroke={SD_PALETTE.cyan} strokeOpacity={0.5} strokeWidth={1.4} />
              <line x1={94} y1={0} x2={128} y2={0} stroke={SD_PALETTE.amber} strokeOpacity={0.5} strokeWidth={1.4} />
              <text
                y={-12}
                textAnchor="middle"
                fill={SD_PALETTE.hero}
                fontSize={24}
                fontWeight={800}
                letterSpacing="0.04em"
              >
                RRF FUSION
              </text>
              <text
                y={16}
                textAnchor="middle"
                fill={SD_PALETTE.amber}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={16.5}
                fontWeight={700}
              >
                Σ 1 / (k + rank)
              </text>
              <text
                y={42}
                textAnchor="middle"
                fill={SD_PALETTE.muted}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={14}
                fontWeight={600}
              >
                MERGED TOP 50
              </text>
            </g>
          )}

          {/* 4. Cross-Encoder Precision Optical Aperture */}
          {rerankEnter > 0.02 && (
            <g transform={`translate(${ceX}, ${ceY}) scale(${0.88 + 0.12 * rerankEnter})`} opacity={rerankEnter}>
              <circle r={92} fill={SD_PALETTE.mint} opacity={0.08 + 0.03 * Math.sin(sec * 4.5)} />
              {/* Rotating precision optical iris ring */}
              <circle
                r={76}
                fill="rgba(12, 16, 26, 0.92)"
                stroke={SD_PALETTE.mint}
                strokeWidth={2.4}
              />
              <circle
                r={63}
                fill="none"
                stroke={SD_PALETTE.mint}
                strokeOpacity={0.45}
                strokeWidth={1.5}
                strokeDasharray="7 9"
                transform={`rotate(${sec * 34})`}
              />
              {/* 12 precision reticle ticks */}
              {Array.from({ length: 12 }, (_, k) => {
                const a = (k / 12) * Math.PI * 2;
                return (
                  <line
                    key={k}
                    x1={Math.cos(a) * 68}
                    y1={Math.sin(a) * 68}
                    x2={Math.cos(a) * 76}
                    y2={Math.sin(a) * 76}
                    stroke={SD_PALETTE.mint}
                    strokeOpacity={0.65}
                    strokeWidth={1.6}
                  />
                );
              })}
              <text y={-8} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={20} fontWeight={800}>
                CROSS-ENCODER
              </text>
              <text
                y={18}
                textAnchor="middle"
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={15.5}
                fontWeight={700}
              >
                RERANK · 50 → 5
              </text>
              <text
                y={40}
                textAnchor="middle"
                fill={SD_PALETTE.muted}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={13.5}
                fontWeight={600}
              >
                ~40 ms JOINT SCORE
              </text>
            </g>
          )}

          {/* Hairline Leader Callouts for Act 3 */}
          <LeaderCallout
            targetX={rrfX - 118}
            targetY={rrfY}
            labelX={290}
            labelY={955}
            badge="RANK FUSE"
            caption="IDs + semantics"
            color={SD_PALETTE.amber}
            align="left"
            opacity={rrfPrismEnter}
          />
          <LeaderCallout
            targetX={ceX + 76}
            targetY={ceY}
            labelX={768}
            labelY={1205}
            badge="+20% PREC"
            caption="Top 50 → Final 5"
            color={SD_PALETTE.mint}
            align="right"
            opacity={top5Enter}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN EDITORIAL TRADEOFF VIEW (Hairline rules, ZERO heavy boxes!)
         =================================================================== */}
      {act4Opacity > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 380,
            left: 78,
            right: 78,
            opacity: act4Opacity,
            display: "flex",
            flexDirection: "column",
            gap: 48,
          }}
        >
          {/* Option 1: HNSW Recall vs. RAM */}
          <div
            style={{
              borderTop: "1.5px solid rgba(230, 199, 122, 0.48)",
              paddingTop: 26,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 15,
                  height: 15,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.amber,
                }}
              />
              <span
                style={{
                  fontSize: 38,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                HNSW Recall vs. RAM
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 700,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.amber,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                efSearch DIAL
              </span>
            </div>

            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 31 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Millisecond ANN</strong> via O(log N) hops ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− High RAM footprint</strong> (graph + vectors in memory)
            </div>

            {/* Minimal hairline efSearch live dial graphic (zero chunky card) */}
            <div style={{ paddingLeft: 31, paddingTop: 6 }}>
              <svg width={880} height={106}>
                <text
                  x={440}
                  y={22}
                  textAnchor="middle"
                  fill={SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={20}
                  fontWeight={800}
                >
                  {`efSearch=${efVal} · ${recallPct}% recall · ${efLatMs}ms`}
                </text>
                <line x1={8} y1={52} x2={872} y2={52} stroke="rgba(148,163,184,0.24)" strokeWidth={2} />
                <line
                  x1={8}
                  y1={52}
                  x2={8 + 864 * efDialPos}
                  y2={52}
                  stroke={SD_PALETTE.amber}
                  strokeWidth={3.2}
                />
                <circle cx={8 + 864 * efDialPos} cy={52} r={11} fill="#0A0C10" stroke={SD_PALETTE.amber} strokeWidth={3} />
                <circle cx={8 + 864 * efDialPos} cy={52} r={4} fill={SD_PALETTE.hero} />

                <text
                  x={8}
                  y={90}
                  fill={SD_PALETTE.cyan}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={18}
                  fontWeight={600}
                >
                  LOW efSearch · FAST
                </text>
                <text
                  x={872}
                  y={90}
                  textAnchor="end"
                  fill={SD_PALETTE.mint}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={18}
                  fontWeight={600}
                >
                  HIGH efSearch · 99% RECALL
                </text>
              </svg>
            </div>
          </div>

          {/* Option 2: Hybrid + Cross-Encoder Rerank */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.48)",
              paddingTop: 26,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 15,
                  height: 15,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.mint,
                }}
              />
              <span
                style={{
                  fontSize: 38,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Hybrid + Rerank
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 700,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.mint,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                +15–25% PRECISION
              </span>
            </div>

            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 31 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Catches exact IDs & meaning</strong> (BM25 + HNSW) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− ~40 ms extra latency</strong> on Top-50 rerank
            </div>

            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(110, 211, 166, 0.88)",
                paddingLeft: 31,
              }}
            >
              Production RAG: BM25 + HNSW → RRF (50) → Cross-Encoder (5)
            </div>
          </div>

          {/* Open Interview Summary Line */}
          <div
            style={{
              borderTop: "1px solid rgba(148,163,184,0.22)",
              paddingTop: 26,
              textAlign: "center",
              fontSize: 27,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.42,
              opacity: smooth(0.15, 0.4, tFrac),
            }}
          >
            Budget <span style={{ color: SD_PALETTE.amber }}>RAM + efSearch</span> for HNSW, then add{" "}
            <span style={{ color: SD_PALETTE.mint }}>Hybrid RRF + Reranking</span> for precision.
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

export default VectorSearchHybridRagScene;
