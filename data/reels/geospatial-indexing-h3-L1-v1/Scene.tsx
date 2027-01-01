import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BareHeader,
  BeatTiming,
  buildKineticCaptions,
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

/** Pointy-top hexagon SVG polygon string centered at (cx, cy) with radius r */
function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = Math.PI / 6 + (Math.PI / 3) * i;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(" ");
}

interface HexCell {
  q: number;
  r: number;
  ring: number;
  cx: number;
  cy: number;
  angleIndex: number;
}

/** Precompute axial hex grid around center (originX, originY) */
function buildHexGrid(originX: number, originY: number, radius: number, maxRing: number): HexCell[] {
  const cells: HexCell[] = [];
  const sqrt3 = Math.sqrt(3);
  for (let q = -maxRing; q <= maxRing; q++) {
    const r1 = Math.max(-maxRing, -q - maxRing);
    const r2 = Math.min(maxRing, -q + maxRing);
    for (let r = r1; r <= r2; r++) {
      const ring = (Math.abs(q) + Math.abs(q + r) + Math.abs(r)) / 2;
      const cx = originX + radius * sqrt3 * (q + r / 2);
      const cy = originY + radius * 1.5 * r;
      const ang = Math.atan2(cy - originY, cx - originX);
      const angleIndex = ((ang + Math.PI * 2 + Math.PI / 6) % (Math.PI * 2)) / ((Math.PI * 2) / 6);
      cells.push({ q, r, ring, cx, cy, angleIndex });
    }
  }
  return cells;
}

interface DriverSeed {
  id: number;
  bx: number; // normalized 0..1 inside map
  by: number;
  vx: number;
  vy: number;
  downtown: boolean;
}

/** Deterministic driver fleet: dense downtown cluster in upper-right + sparse suburbs */
const DRIVER_FLEET: DriverSeed[] = [
  // Dense downtown core (~26 cars clustered around x: 0.54..0.88, y: 0.14..0.48)
  { id: 0, bx: 0.68, by: 0.28, vx: 0.011, vy: -0.007, downtown: true },
  { id: 1, bx: 0.74, by: 0.31, vx: -0.008, vy: 0.012, downtown: true },
  { id: 2, bx: 0.63, by: 0.34, vx: 0.009, vy: 0.008, downtown: true },
  { id: 3, bx: 0.79, by: 0.24, vx: -0.012, vy: 0.006, downtown: true },
  { id: 4, bx: 0.71, by: 0.21, vx: 0.007, vy: 0.011, downtown: true },
  { id: 5, bx: 0.66, by: 0.40, vx: 0.010, vy: -0.009, downtown: true },
  { id: 6, bx: 0.76, by: 0.38, vx: -0.009, vy: -0.010, downtown: true },
  { id: 7, bx: 0.83, by: 0.33, vx: -0.007, vy: 0.009, downtown: true },
  { id: 8, bx: 0.61, by: 0.24, vx: 0.012, vy: 0.005, downtown: true },
  { id: 9, bx: 0.73, by: 0.44, vx: -0.011, vy: -0.006, downtown: true },
  { id: 10, bx: 0.58, by: 0.31, vx: 0.008, vy: -0.011, downtown: true },
  { id: 11, bx: 0.85, by: 0.21, vx: -0.008, vy: 0.010, downtown: true },
  { id: 12, bx: 0.69, by: 0.35, vx: 0.006, vy: 0.009, downtown: true },
  { id: 13, bx: 0.77, by: 0.29, vx: -0.010, vy: -0.007, downtown: true },
  { id: 14, bx: 0.64, by: 0.18, vx: 0.009, vy: 0.007, downtown: true },
  { id: 15, bx: 0.81, by: 0.42, vx: -0.006, vy: -0.011, downtown: true },
  { id: 16, bx: 0.56, by: 0.41, vx: 0.011, vy: -0.005, downtown: true },
  { id: 17, bx: 0.72, by: 0.26, vx: -0.007, vy: 0.008, downtown: true },
  { id: 18, bx: 0.67, by: 0.32, vx: 0.008, vy: -0.009, downtown: true },
  { id: 19, bx: 0.75, by: 0.18, vx: -0.009, vy: 0.009, downtown: true },
  { id: 20, bx: 0.87, by: 0.37, vx: -0.010, vy: -0.005, downtown: true },
  { id: 21, bx: 0.60, by: 0.37, vx: 0.009, vy: 0.008, downtown: true },
  // Mid-city & sparse suburbs
  { id: 22, bx: 0.44, by: 0.47, vx: 0.008, vy: -0.007, downtown: false },
  { id: 23, bx: 0.52, by: 0.53, vx: -0.009, vy: 0.008, downtown: false },
  { id: 24, bx: 0.47, by: 0.58, vx: 0.007, vy: 0.009, downtown: false },
  { id: 25, bx: 0.55, by: 0.45, vx: -0.008, vy: -0.008, downtown: false },
  { id: 26, bx: 0.39, by: 0.52, vx: 0.010, vy: 0.006, downtown: false },
  { id: 27, bx: 0.18, by: 0.22, vx: 0.009, vy: 0.007, downtown: false },
  { id: 28, bx: 0.31, by: 0.15, vx: -0.007, vy: 0.009, downtown: false },
  { id: 29, bx: 0.24, by: 0.38, vx: 0.008, vy: -0.008, downtown: false },
  { id: 30, bx: 0.14, by: 0.57, vx: 0.010, vy: 0.005, downtown: false },
  { id: 31, bx: 0.28, by: 0.68, vx: -0.006, vy: -0.009, downtown: false },
  { id: 32, bx: 0.16, by: 0.83, vx: 0.008, vy: -0.007, downtown: false },
  { id: 33, bx: 0.37, by: 0.85, vx: -0.009, vy: 0.006, downtown: false },
  { id: 34, bx: 0.54, by: 0.74, vx: 0.007, vy: -0.010, downtown: false },
  { id: 35, bx: 0.66, by: 0.84, vx: -0.008, vy: 0.008, downtown: false },
  { id: 36, bx: 0.83, by: 0.72, vx: -0.009, vy: -0.006, downtown: false },
  { id: 37, bx: 0.88, by: 0.88, vx: -0.007, vy: -0.008, downtown: false },
  { id: 38, bx: 0.42, by: 0.28, vx: 0.006, vy: 0.010, downtown: false },
  { id: 39, bx: 0.76, by: 0.59, vx: -0.010, vy: 0.007, downtown: false },
];

/** Moving driver positions for Act 3 H3 hex honeycomb */
const H3_DRIVERS = [
  // 5 nearest drivers inside k-ring(0) & k-ring(1)
  { id: 0, dx: 36, dy: -22, vx: 6, vy: 4, matched: true },
  { id: 1, dx: -112, dy: -34, vx: 8, vy: -5, matched: true },
  { id: 2, dx: 124, dy: 18, vx: -7, vy: 6, matched: true },
  { id: 3, dx: 58, dy: 112, vx: -5, vy: -7, matched: true },
  { id: 4, dx: -64, dy: 108, vx: 6, vy: -6, matched: true },
  // Outer ring drivers (ignored cleanly by k-ring(1))
  { id: 5, dx: -225, dy: -118, vx: 9, vy: 5, matched: false },
  { id: 6, dx: 238, dy: -110, vx: -8, vy: 7, matched: false },
  { id: 7, dx: 256, dy: 96, vx: -6, vy: -8, matched: false },
  { id: 8, dx: -242, dy: 126, vx: 7, vy: -6, matched: false },
  { id: 9, dx: 18, dy: -236, vx: 9, vy: 4, matched: false },
  { id: 10, dx: -148, dy: -214, vx: 6, vy: 7, matched: false },
  { id: 11, dx: 162, dy: 218, vx: -8, vy: -5, matched: false },
  { id: 12, dx: -130, dy: 226, vx: 7, vy: -6, matched: false },
  { id: 13, dx: 274, dy: -14, vx: -5, vy: 8, matched: false },
  { id: 14, dx: -268, dy: 12, vx: 6, vy: 7, matched: false },
];

const GeospatialIndexingH3Scene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 15);
  const bGeoQuad = beatRange(beats, "geohash_quadtree", 15, 16);
  const bH3 = beatRange(beats, "h3_hexagons", 31, 22);
  const bTrade = beatRange(beats, "tradeoffs", 53, 17);

  const credit =
    manifest?.credits?.[0]?.display_text || "Uber Engineering (H3 Hexagonal Index) · Alex Xu";

  // Smooth cross-fades between the 4 acts
  const act1Op = 1 - smooth(bGeoQuad.start - 0.15, bGeoQuad.start + 0.55, sec);
  const act2Op =
    smooth(bGeoQuad.start, bGeoQuad.start + 0.65, sec) *
    (1 - smooth(bH3.start - 0.15, bH3.start + 0.55, sec));
  const act3Op =
    smooth(bH3.start, bH3.start + 0.65, sec) *
    (1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec));
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.75, sec);

  // Act 2 internal progression: Geohash (first 46%) -> Quadtree subdivision (last 54%)
  const act2Frac = clamp01((sec - bGeoQuad.start) / Math.max(1, bGeoQuad.dur));
  const geohashOp = 1 - smooth(0.43, 0.54, act2Frac);
  const quadOp = smooth(0.44, 0.56, act2Frac);
  const qtDepth1 = smooth(0.48, 0.58, act2Frac);
  const qtDepth2 = smooth(0.58, 0.68, act2Frac);
  const qtDepth3 = smooth(0.68, 0.79, act2Frac);
  const qtDepth4 = smooth(0.79, 0.89, act2Frac);

  // Act 3 internal progression: Square diagonal bias (first 36%) -> Uber H3 honeycomb (last 64%)
  const act3Frac = clamp01((sec - bH3.start) / Math.max(1, bH3.dur));
  const sqBiasOp = 1 - smooth(0.32, 0.43, act3Frac);
  const hexReveal = smooth(0.35, 0.48, act3Frac);
  const kRingSweep = smooth(0.52, 0.78, act3Frac);
  const driverLock = smooth(0.74, 0.90, act3Frac);

  // Dynamic Header Copy synced to active beat & sub-phase
  let headerEyebrow = "SYSTEM DESIGN · GEOSPATIAL INDEXING";
  let headerTitle = "Find 5 Nearest Drivers";
  let headerSub = "10M moving cars — why 2D SQL BETWEEN queries collapse";
  let headerAccent = SD_PALETTE.coral;

  if (sec >= bGeoQuad.start && sec < bH3.start) {
    if (act2Frac < 0.48) {
      headerEyebrow = "SPATIAL KEYS · 2D → 1D PREFIX";
      headerTitle = "Geohash Bit Interleaving";
      headerSub = "Fold latitude & longitude bits into shared string prefix 9q8yy";
      headerAccent = SD_PALETTE.amber;
    } else {
      headerEyebrow = "SPATIAL PARTITIONING · QUADTREE";
      headerTitle = "Adaptive Cell Subdivision";
      headerSub = "Split dense downtown cores finely · keep sparse suburbs wide";
      headerAccent = SD_PALETTE.cyan;
    }
  } else if (sec >= bH3.start && sec < bTrade.start) {
    if (act3Frac < 0.37) {
      headerEyebrow = "GEOMETRY BIAS · SQUARE GRIDS";
      headerTitle = "Why Squares Distort Radius";
      headerSub = "4 close edges (1.0×) vs. 4 farther diagonal corners (1.41×)";
      headerAccent = SD_PALETTE.coral;
    } else {
      headerEyebrow = "UBER H3 · HEXAGONAL INDEX";
      headerTitle = "6 Equidistant Neighbors";
      headerSub = "One k-ring lookup checks center + 6 surrounding hexes in < 2 ms";
      headerAccent = SD_PALETTE.mint;
    }
  } else if (sec >= bTrade.start) {
    headerEyebrow = "INTERVIEW TRADEOFF · SPATIAL INDEX";
    headerTitle = "Quadtree vs. Geohash & H3";
    headerSub = "Match your index to density skew and live GPS write velocity";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient background glow tracks current semantic state
  const bgAccent =
    sec < bGeoQuad.start
      ? SD_PALETTE.coral
      : sec < bH3.start
      ? act2Frac < 0.48
        ? SD_PALETTE.amber
        : SD_PALETTE.cyan
      : sec < bTrade.start
      ? act3Frac < 0.37
        ? SD_PALETTE.coral
        : SD_PALETTE.mint
      : SD_PALETTE.amber;

  // Caption highlight color for key technical words
  const captionAccent = /collapses|huge|slices|jagged|diagonal|bias|slows/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /geohash|9q8yy|h3|hexagons|tradeoff|constant-time/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /equidistant|k-ring|milliseconds|uniform|six/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /quadtrees|quadtree|recursively|downtown|spatial|1d/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  // Map coordinate frame for Acts 1 & 2
  const mapX = 180;
  const mapY = 445;
  const mapSize = 720;
  const mapCx = mapX + mapSize / 2;
  const mapCy = mapY + mapSize / 2;

  // Act 1 SQL scan band geometry (centered on rider at 0.50, 0.50)
  const scanPulse = 0.5 + 0.5 * Math.sin(sec * 3.8);
  const bandHalf = 68;
  const latScanSweep = smooth(bPrompt.start + 1.8, bPrompt.start + 4.4, sec);
  const lonScanSweep = smooth(bPrompt.start + 3.2, bPrompt.start + 5.8, sec);
  const scannedRows = Math.round(interpolate(latScanSweep, [0, 1], [120, 1840]));

  // Act 2 Geohash Z-order curve points across 4x4 grid
  const zOrderCells: Array<[number, number]> = [
    [0, 0], [1, 0], [0, 1], [1, 1],
    [2, 0], [3, 0], [2, 1], [3, 1],
    [0, 2], [1, 2], [0, 3], [1, 3],
    [2, 2], [3, 2], [2, 3], [3, 3],
  ];
  const cellW = mapSize / 4;
  const zPathD = zOrderCells
    .map(([gx, gy], i) => {
      const px = mapX + (gx + 0.5) * cellW;
      const py = mapY + (gy + 0.5) * cellW;
      return `${i === 0 ? "M" : "L"} ${px.toFixed(1)} ${py.toFixed(1)}`;
    })
    .join(" ");

  // Act 3 Hex Honeycomb grid centered at (540, 820)
  const hexOriginX = 540;
  const hexOriginY = 820;
  const hexR = 76;
  const hexCells = React.useMemo(() => buildHexGrid(hexOriginX, hexOriginY, hexR, 2), []);

  // Act 3 Square grid center for geometry bias demonstration
  const sqCell = 152;

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.11}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACT 1: 2D SQL RANGE QUERY BOTTLENECK (Crimson Lat/Lon Cross-Band)
         =================================================================== */}
      {act1Op > 0.01 && (
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, opacity: act1Op }}>
          {/* Coordinate Plane Frame & Hairline Grid */}
          <rect
            x={mapX}
            y={mapY}
            width={mapSize}
            height={mapSize}
            fill="rgba(14, 18, 28, 0.55)"
            stroke="rgba(148, 163, 184, 0.24)"
            strokeWidth={1.5}
          />
          {[1, 2, 3, 4, 5].map((i) => {
            const pos = (mapSize / 6) * i;
            return (
              <g key={i}>
                <line
                  x1={mapX + pos}
                  y1={mapY}
                  x2={mapX + pos}
                  y2={mapY + mapSize}
                  stroke="rgba(148, 163, 184, 0.10)"
                  strokeWidth={1}
                />
                <line
                  x1={mapX}
                  y1={mapY + pos}
                  x2={mapX + mapSize}
                  y2={mapY + pos}
                  stroke="rgba(148, 163, 184, 0.10)"
                  strokeWidth={1}
                />
              </g>
            );
          })}

          {/* Axis Labels */}
          <text
            x={mapCx}
            y={mapY - 18}
            textAnchor="middle"
            fill={SD_PALETTE.muted}
            fontFamily="Menlo, Monaco, 'SF Mono', monospace"
            fontSize={17}
            letterSpacing="0.10em"
          >
            LONGITUDE · -122.45°W ────────── -122.38°W
          </text>
          <text
            x={mapX - 24}
            y={mapCy}
            textAnchor="middle"
            fill={SD_PALETTE.muted}
            fontFamily="Menlo, Monaco, 'SF Mono', monospace"
            fontSize={17}
            letterSpacing="0.10em"
            transform={`rotate(-90 ${mapX - 24} ${mapCy})`}
          >
            LATITUDE · 37.74°N ────────── 37.81°N
          </text>

          {/* Horizontal Latitude B-Tree Scan Band */}
          <g opacity={latScanSweep}>
            <rect
              x={mapX}
              y={mapCy - bandHalf}
              width={mapSize * latScanSweep}
              height={bandHalf * 2}
              fill={SD_PALETTE.coral}
              opacity={0.13 + scanPulse * 0.05}
            />
            <line
              x1={mapX}
              y1={mapCy - bandHalf}
              x2={mapX + mapSize * latScanSweep}
              y2={mapCy - bandHalf}
              stroke={SD_PALETTE.coral}
              strokeWidth={1.6}
              strokeDasharray="6 6"
              opacity={0.85}
            />
            <line
              x1={mapX}
              y1={mapCy + bandHalf}
              x2={mapX + mapSize * latScanSweep}
              y2={mapCy + bandHalf}
              stroke={SD_PALETTE.coral}
              strokeWidth={1.6}
              strokeDasharray="6 6"
              opacity={0.85}
            />
          </g>

          {/* Vertical Longitude B-Tree Scan Band */}
          <g opacity={lonScanSweep}>
            <rect
              x={mapCx - bandHalf}
              y={mapY}
              width={bandHalf * 2}
              height={mapSize * lonScanSweep}
              fill={SD_PALETTE.coral}
              opacity={0.13 + scanPulse * 0.05}
            />
            <line
              x1={mapCx - bandHalf}
              y1={mapY}
              x2={mapCx - bandHalf}
              y2={mapY + mapSize * lonScanSweep}
              stroke={SD_PALETTE.coral}
              strokeWidth={1.6}
              strokeDasharray="6 6"
              opacity={0.85}
            />
            <line
              x1={mapCx + bandHalf}
              y1={mapY}
              x2={mapCx + bandHalf}
              y2={mapY + mapSize * lonScanSweep}
              stroke={SD_PALETTE.coral}
              strokeWidth={1.6}
              strokeDasharray="6 6"
              opacity={0.85}
            />
          </g>

          {/* Intersection Target Box */}
          <rect
            x={mapCx - bandHalf}
            y={mapCy - bandHalf}
            width={bandHalf * 2}
            height={bandHalf * 2}
            fill={SD_PALETTE.amber}
            opacity={0.10 * lonScanSweep}
            stroke={SD_PALETTE.amber}
            strokeOpacity={0.75 * lonScanSweep}
            strokeWidth={1.8}
          />

          {/* Moving Fleet Dots — Wasted Scanned Rows Glow Crimson */}
          {DRIVER_FLEET.map((d) => {
            const nx = ((d.bx + Math.sin(sec * 0.5 + d.id) * 0.03 + d.vx * sec * 0.25) % 0.92 + 0.92) % 0.92 + 0.04;
            const ny = ((d.by + Math.cos(sec * 0.45 + d.id * 1.3) * 0.03 + d.vy * sec * 0.25) % 0.92 + 0.92) % 0.92 + 0.04;
            const px = mapX + nx * mapSize;
            const py = mapY + ny * mapSize;
            const inLatBand = Math.abs(py - mapCy) <= bandHalf && latScanSweep > 0.3;
            const inLonBand = Math.abs(px - mapCx) <= bandHalf && lonScanSweep > 0.3;
            const inBoth = inLatBand && inLonBand;
            const inSlice = inLatBand || inLonBand;
            const color = inBoth
              ? SD_PALETTE.amber
              : inSlice
              ? SD_PALETTE.coral
              : SD_PALETTE.muted;

            return (
              <g key={d.id}>
                {inSlice && (
                  <circle cx={px} cy={py} r={11} fill={color} opacity={0.16} />
                )}
                <circle
                  cx={px}
                  cy={py}
                  r={inBoth ? 5.8 : inSlice ? 4.8 : 3.4}
                  fill={color}
                  opacity={inSlice ? 0.95 : 0.45}
                />
              </g>
            );
          })}

          {/* Rider Beacon at Center */}
          <g transform={`translate(${mapCx}, ${mapCy})`}>
            <circle
              r={26 + ((sec * 42) % 44)}
              fill="none"
              stroke={SD_PALETTE.amber}
              strokeWidth={1.6}
              opacity={Math.max(0, 0.72 - (((sec * 42) % 44) / 44) * 0.72)}
            />
            <circle r={16} fill={SD_PALETTE.amber} opacity={0.22} />
            <circle r={7.5} fill={SD_PALETTE.hero} stroke={SD_PALETTE.amber} strokeWidth={2.5} />
            <text
              y={-22}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={800}
            >
              RIDER
            </text>
          </g>

          {/* Hairline Telemetry Query Readout Beneath Map */}
          <line
            x1={180}
            y1={1224}
            x2={900}
            y2={1224}
            stroke="rgba(224, 108, 117, 0.35)"
            strokeWidth={1.2}
          />
          <text
            x={540}
            y={1264}
            textAnchor="middle"
            fill={SD_PALETTE.hero}
            fontFamily="Menlo, Monaco, 'SF Mono', monospace"
            fontSize={20}
            fontWeight={600}
          >
            WHERE lat BETWEEN y₁ AND y₂ AND lon BETWEEN x₁ AND x₂
          </text>
          <text
            x={540}
            y={1302}
            textAnchor="middle"
            fill={SD_PALETTE.coral}
            fontFamily="Menlo, Monaco, 'SF Mono', monospace"
            fontSize={21}
            fontWeight={700}
          >
            {`SCANNING ${scannedRows.toLocaleString()}K INDEX ROWS · 10M GPS WRITES/SEC`}
          </text>

          {/* Leader Callouts */}
          <LeaderCallout
            targetX={mapX + mapSize - 90}
            targetY={mapCy - bandHalf + 18}
            labelX={768}
            labelY={640}
            badge="FULL SLICE"
            caption="Scans entire lat strip"
            color={SD_PALETTE.coral}
            align="right"
            opacity={smooth(bPrompt.start + 4.5, bPrompt.start + 5.8, sec)}
          />
          <LeaderCallout
            targetX={mapCx - bandHalf + 14}
            targetY={mapY + mapSize - 96}
            labelX={304}
            labelY={1075}
            badge="B-TREE THRASH"
            caption="Live GPS rewrites index"
            color={SD_PALETTE.coral}
            align="left"
            opacity={smooth(bPrompt.start + 6.5, bPrompt.start + 8.0, sec)}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 2: 1D SPATIAL KEYS — GEOHASH PREFIX & ADAPTIVE QUADTREE
         =================================================================== */}
      {act2Op > 0.01 && (
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, opacity: act2Op }}>
          {/* Base Map Frame */}
          <rect
            x={mapX}
            y={mapY}
            width={mapSize}
            height={mapSize}
            fill="rgba(14, 18, 28, 0.55)"
            stroke="rgba(148, 163, 184, 0.28)"
            strokeWidth={1.6}
          />

          {/* --- SUB-PHASE 2A: GEOHASH 4x4 PREFIX GRID + Z-ORDER CURVE --- */}
          {geohashOp > 0.01 && (
            <g opacity={geohashOp}>
              {[1, 2, 3].map((i) => (
                <g key={i}>
                  <line
                    x1={mapX + i * cellW}
                    y1={mapY}
                    x2={mapX + i * cellW}
                    y2={mapY + mapSize}
                    stroke="rgba(230, 199, 122, 0.22)"
                    strokeWidth={1.2}
                  />
                  <line
                    x1={mapX}
                    y1={mapY + i * cellW}
                    x2={mapX + mapSize}
                    y2={mapY + i * cellW}
                    stroke="rgba(230, 199, 122, 0.22)"
                    strokeWidth={1.2}
                  />
                </g>
              ))}

              {/* Z-Order Space-Filling Curve */}
              <path
                d={zPathD}
                fill="none"
                stroke={SD_PALETTE.cyan}
                strokeOpacity={0.34}
                strokeWidth={2}
                strokeDasharray="6 6"
              />

              {/* Highlighted Geohash Prefix Cell 9q8yy (col 2, row 1) */}
              <rect
                x={mapX + 2 * cellW}
                y={mapY + 1 * cellW}
                width={cellW}
                height={cellW}
                fill={SD_PALETTE.amber}
                opacity={0.14 + 0.05 * Math.sin(sec * 4)}
                stroke={SD_PALETTE.amber}
                strokeWidth={2.4}
              />

              {/* Geohash Prefix Labels */}
              {[
                { gx: 0, gy: 0, code: "9q8yv" },
                { gx: 1, gy: 0, code: "9q8yz" },
                { gx: 2, gy: 0, code: "9q8zn" },
                { gx: 3, gy: 0, code: "9q8zp" },
                { gx: 0, gy: 1, code: "9q8yu" },
                { gx: 1, gy: 1, code: "9q8yw" },
                { gx: 2, gy: 1, code: "9q8yy", hot: true },
                { gx: 3, gy: 1, code: "9q8zj" },
                { gx: 0, gy: 2, code: "9q8yg" },
                { gx: 1, gy: 2, code: "9q8ys" },
                { gx: 2, gy: 2, code: "9q8yt" },
                { gx: 3, gy: 2, code: "9q8ym" },
                { gx: 0, gy: 3, code: "9q8yd" },
                { gx: 1, gy: 3, code: "9q8ye" },
                { gx: 2, gy: 3, code: "9q8yk" },
                { gx: 3, gy: 3, code: "9q8yh" },
              ].map((cell) => (
                <text
                  key={cell.code}
                  x={mapX + (cell.gx + 0.5) * cellW}
                  y={mapY + (cell.gy + 0.5) * cellW + 7}
                  textAnchor="middle"
                  fill={cell.hot ? SD_PALETTE.amber : "rgba(148, 163, 184, 0.55)"}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={cell.hot ? 26 : 19}
                  fontWeight={cell.hot ? 800 : 600}
                >
                  {cell.code}
                </text>
              ))}

              {/* Bit-Interleaving Hairline Readout Below Map */}
              <line
                x1={180}
                y1={1224}
                x2={900}
                y2={1224}
                stroke="rgba(230, 199, 122, 0.42)"
                strokeWidth={1.2}
              />
              <text
                x={540}
                y={1264}
                textAnchor="middle"
                fill={SD_PALETTE.cyan}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={20}
                fontWeight={600}
              >
                {"lat 10110 · lon 01011  →  0110011101  →  base32"}
              </text>
              <text
                x={540}
                y={1302}
                textAnchor="middle"
                fill={SD_PALETTE.amber}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={22}
                fontWeight={800}
              >
                1D KEY PREFIX · 9q8yy (SHARED NEIGHBOR PREFIX)
              </text>

              <LeaderCallout
                targetX={mapX + 2.5 * cellW + 58}
                targetY={mapY + 1.5 * cellW - 44}
                labelX={762}
                labelY={530}
                badge="PREFIX 9q8yy"
                caption="1D string lookup"
                color={SD_PALETTE.amber}
                align="right"
                opacity={smooth(0.10, 0.25, act2Frac)}
              />
            </g>
          )}

          {/* --- SUB-PHASE 2B: ADAPTIVE WIREFRAME QUADTREE SUBDIVISION --- */}
          {quadOp > 0.01 && (
            <g opacity={quadOp}>
              {/* Depth 1: Split whole 720x720 map into 4 quadrants */}
              <g opacity={qtDepth1}>
                <line
                  x1={mapCx}
                  y1={mapY}
                  x2={mapCx}
                  y2={mapY + mapSize * qtDepth1}
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.78}
                  strokeWidth={2.0}
                />
                <line
                  x1={mapX}
                  y1={mapCy}
                  x2={mapX + mapSize * qtDepth1}
                  y2={mapCy}
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.78}
                  strokeWidth={2.0}
                />
              </g>

              {/* Depth 2: Split NE downtown quadrant (360x360) into 4 cells */}
              <g opacity={qtDepth2}>
                <line
                  x1={mapCx + 180}
                  y1={mapY}
                  x2={mapCx + 180}
                  y2={mapY + 360 * qtDepth2}
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.68}
                  strokeWidth={1.6}
                />
                <line
                  x1={mapCx}
                  y1={mapY + 180}
                  x2={mapCx + 360 * qtDepth2}
                  y2={mapY + 180}
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.68}
                  strokeWidth={1.6}
                />
              </g>

              {/* Depth 3: Split dense inner downtown sub-quadrants (180x180 -> 90x90) */}
              <g opacity={qtDepth3}>
                {/* NE-SW cell (mapCx..mapCx+180, mapY+180..mapY+360) */}
                <line
                  x1={mapCx + 90}
                  y1={mapY + 180}
                  x2={mapCx + 90}
                  y2={mapY + 180 + 180 * qtDepth3}
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.60}
                  strokeWidth={1.3}
                />
                <line
                  x1={mapCx}
                  y1={mapY + 270}
                  x2={mapCx + 180 * qtDepth3}
                  y2={mapY + 270}
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.60}
                  strokeWidth={1.3}
                />
                {/* NE-SE cell (mapCx+180..mapCx+360, mapY+180..mapY+360) */}
                <line
                  x1={mapCx + 270}
                  y1={mapY + 180}
                  x2={mapCx + 270}
                  y2={mapY + 180 + 180 * qtDepth3}
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.60}
                  strokeWidth={1.3}
                />
                <line
                  x1={mapCx + 180}
                  y1={mapY + 270}
                  x2={mapCx + 180 + 180 * qtDepth3}
                  y2={mapY + 270}
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.60}
                  strokeWidth={1.3}
                />
                {/* NE-NW cell (mapCx..mapCx+180, mapY..mapY+180) */}
                <line
                  x1={mapCx + 90}
                  y1={mapY}
                  x2={mapCx + 90}
                  y2={mapY + 180 * qtDepth3}
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.55}
                  strokeWidth={1.2}
                />
                <line
                  x1={mapCx}
                  y1={mapY + 90}
                  x2={mapCx + 180 * qtDepth3}
                  y2={mapY + 90}
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.55}
                  strokeWidth={1.2}
                />
              </g>

              {/* Depth 4: Ultra-fine downtown core split (90x90 -> 45x45) */}
              <g opacity={qtDepth4}>
                <rect
                  x={mapCx + 90}
                  y={mapY + 180}
                  width={90}
                  height={90}
                  fill={SD_PALETTE.amber}
                  opacity={0.14}
                  stroke={SD_PALETTE.amber}
                  strokeWidth={1.8}
                />
                <line
                  x1={mapCx + 135}
                  y1={mapY + 180}
                  x2={mapCx + 135}
                  y2={mapY + 270}
                  stroke={SD_PALETTE.amber}
                  strokeWidth={1.3}
                />
                <line
                  x1={mapCx + 90}
                  y1={mapY + 225}
                  x2={mapCx + 180}
                  y2={mapY + 225}
                  stroke={SD_PALETTE.amber}
                  strokeWidth={1.3}
                />
                <line
                  x1={mapCx + 225}
                  y1={mapY + 180}
                  x2={mapCx + 225}
                  y2={mapY + 270}
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.55}
                  strokeWidth={1.1}
                />
                <line
                  x1={mapCx + 180}
                  y1={mapY + 225}
                  x2={mapCx + 270}
                  y2={mapY + 225}
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.55}
                  strokeWidth={1.1}
                />
              </g>

              {/* Sparse Suburb Label Inside Wide SW Quadrant */}
              <text
                x={mapX + 180}
                y={mapCy + 188}
                textAnchor="middle"
                fill="rgba(110, 211, 166, 0.72)"
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={19}
                fontWeight={700}
                letterSpacing="0.08em"
              >
                SPARSE SUBURB · DEPTH 1
              </text>

              {/* Bottom Hairline Quadtree Telemetry */}
              <line
                x1={180}
                y1={1224}
                x2={900}
                y2={1224}
                stroke="rgba(147, 197, 232, 0.40)"
                strokeWidth={1.2}
              />
              <text
                x={540}
                y={1264}
                textAnchor="middle"
                fill={SD_PALETTE.hero}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={20}
                fontWeight={600}
              >
                SPLIT WHEN LEAF &gt; MAX_DRIVERS · ADAPTIVE CELL DEPTH
              </text>
              <text
                x={540}
                y={1302}
                textAnchor="middle"
                fill={SD_PALETTE.cyan}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={21}
                fontWeight={700}
              >
                DOWNTOWN DEPTH 4 (45m) · SUBURBS DEPTH 1 (4km)
              </text>

              {/* Leader Callouts */}
              <LeaderCallout
                targetX={mapCx + 150}
                targetY={mapY + 215}
                labelX={762}
                labelY={535}
                badge="DENSE CORE"
                caption="4× recursive split"
                color={SD_PALETTE.amber}
                align="right"
                opacity={qtDepth3}
              />
              <LeaderCallout
                targetX={mapX + 180}
                targetY={mapCy + 145}
                labelX={310}
                labelY={1060}
                badge="WIDE LEAF"
                caption="Zero wasted splits"
                color={SD_PALETTE.mint}
                align="left"
                opacity={qtDepth2}
              />
            </g>
          )}

          {/* Moving Fleet Dots Overlay in Act 2 */}
          {DRIVER_FLEET.map((d) => {
            const px = mapX + (d.bx + Math.sin(sec * 0.6 + d.id) * 0.012) * mapSize;
            const py = mapY + (d.by + Math.cos(sec * 0.55 + d.id) * 0.012) * mapSize;
            const col = d.downtown
              ? quadOp > 0.5
                ? SD_PALETTE.amber
                : SD_PALETTE.cyan
              : SD_PALETTE.mint;
            return (
              <g key={d.id}>
                {d.downtown && <circle cx={px} cy={py} r={8.5} fill={col} opacity={0.14} />}
                <circle cx={px} cy={py} r={d.downtown ? 4.4 : 3.6} fill={col} opacity={0.9} />
              </g>
            );
          })}
        </svg>
      )}

      {/* ===================================================================
          ACT 3: SQUARE DIAGONAL BIAS -> LUMINOUS UBER H3 HEXAGONAL HONEYCOMB
         =================================================================== */}
      {act3Op > 0.01 && (
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, opacity: act3Op }}>
          {/* --- SUB-PHASE 3A: SQUARE 3x3 GRID (4 Close Edges vs 4 Farther Diagonals) --- */}
          {sqBiasOp > 0.01 && (
            <g opacity={sqBiasOp}>
              {/* 3x3 Hairline Square Grid */}
              {[-1, 0, 1].map((gx) =>
                [-1, 0, 1].map((gy) => {
                  const isCenter = gx === 0 && gy === 0;
                  const isDiag = Math.abs(gx) === 1 && Math.abs(gy) === 1;
                  const x = hexOriginX + gx * sqCell - sqCell / 2;
                  const y = hexOriginY + gy * sqCell - sqCell / 2;
                  return (
                    <rect
                      key={`${gx}_${gy}`}
                      x={x}
                      y={y}
                      width={sqCell}
                      height={sqCell}
                      fill={
                        isCenter
                          ? "rgba(230, 199, 122, 0.14)"
                          : isDiag
                          ? "rgba(224, 108, 117, 0.09)"
                          : "rgba(110, 211, 166, 0.07)"
                      }
                      stroke={
                        isCenter
                          ? SD_PALETTE.amber
                          : isDiag
                          ? SD_PALETTE.coral
                          : SD_PALETTE.mint
                      }
                      strokeOpacity={isCenter ? 0.9 : 0.45}
                      strokeWidth={isCenter ? 2.4 : 1.4}
                    />
                  );
                })
              )}

              {/* Ideal Circular Search Radius (clips edges, misses diagonals!) */}
              <circle
                cx={hexOriginX}
                cy={hexOriginY}
                r={sqCell * 1.12}
                fill="none"
                stroke={SD_PALETTE.hero}
                strokeOpacity={0.35}
                strokeWidth={1.6}
                strokeDasharray="7 7"
              />

              {/* 4 Close Edge Neighbor Vectors (1.0d in sage) */}
              {[
                [1, 0],
                [-1, 0],
                [0, 1],
                [0, -1],
              ].map(([dx, dy], i) => {
                const tx = hexOriginX + dx * sqCell;
                const ty = hexOriginY + dy * sqCell;
                return (
                  <g key={`edge_${i}`}>
                    <line
                      x1={hexOriginX}
                      y1={hexOriginY}
                      x2={tx}
                      y2={ty}
                      stroke={SD_PALETTE.mint}
                      strokeWidth={2.2}
                    />
                    <circle cx={tx} cy={ty} r={5.5} fill={SD_PALETTE.mint} />
                    <text
                      x={tx + dx * 28}
                      y={ty + dy * 28 + 6}
                      textAnchor="middle"
                      fill={SD_PALETTE.mint}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={19}
                      fontWeight={800}
                    >
                      1.0d
                    </text>
                  </g>
                );
              })}

              {/* 4 Farther Diagonal Neighbor Vectors (1.41d in editorial crimson) */}
              {[
                [1, -1],
                [-1, -1],
                [1, 1],
                [-1, 1],
              ].map(([dx, dy], i) => {
                const tx = hexOriginX + dx * sqCell;
                const ty = hexOriginY + dy * sqCell;
                return (
                  <g key={`diag_${i}`}>
                    <line
                      x1={hexOriginX}
                      y1={hexOriginY}
                      x2={tx}
                      y2={ty}
                      stroke={SD_PALETTE.coral}
                      strokeWidth={2.2}
                      strokeDasharray="6 6"
                    />
                    <circle cx={tx} cy={ty} r={6} fill={SD_PALETTE.coral} />
                    <text
                      x={tx + dx * 18}
                      y={ty + dy * 30 + 6}
                      textAnchor="middle"
                      fill={SD_PALETTE.coral}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={19}
                      fontWeight={800}
                    >
                      1.41d
                    </text>
                  </g>
                );
              })}

              {/* Center Dot */}
              <circle cx={hexOriginX} cy={hexOriginY} r={8} fill={SD_PALETTE.hero} stroke={SD_PALETTE.amber} strokeWidth={2.5} />

              <line
                x1={180}
                y1={1224}
                x2={900}
                y2={1224}
                stroke="rgba(224, 108, 117, 0.35)"
                strokeWidth={1.2}
              />
              <text
                x={540}
                y={1264}
                textAnchor="middle"
                fill={SD_PALETTE.coral}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={21}
                fontWeight={700}
              >
                SQUARE GRID · 41% DIAGONAL DISTANCE ERROR
              </text>
            </g>
          )}

          {/* --- SUB-PHASE 3B: LUMINOUS UBER H3 HEXAGONAL HONEYCOMB --- */}
          {hexReveal > 0.01 && (
            <g opacity={hexReveal}>
              {/* Outer Ambient Halo Behind Center k-Ring */}
              <circle
                cx={hexOriginX}
                cy={hexOriginY}
                r={215 + 12 * Math.sin(sec * 2.5)}
                fill={SD_PALETTE.mint}
                opacity={0.06 * kRingSweep}
              />

              {/* Honeycomb Cells (Ring 2 -> Ring 1 -> Center) */}
              {hexCells.map((cell) => {
                const isCenter = cell.ring === 0;
                const isRing1 = cell.ring === 1;
                const ring1Lit = isRing1
                  ? clamp01(kRingSweep * 6.5 - cell.angleIndex * 0.72)
                  : 0;
                const strokeColor = isCenter
                  ? SD_PALETTE.amber
                  : isRing1 && ring1Lit > 0.05
                  ? SD_PALETTE.mint
                  : "rgba(148, 163, 184, 0.24)";
                const fillColor = isCenter
                  ? SD_PALETTE.amber
                  : isRing1
                  ? SD_PALETTE.mint
                  : "transparent";
                const fillOpacity = isCenter
                  ? 0.16 + 0.04 * Math.sin(sec * 3.5)
                  : isRing1
                  ? 0.11 * ring1Lit
                  : 0;

                return (
                  <g key={`${cell.q}_${cell.r}`}>
                    <polygon
                      points={hexPoints(cell.cx, cell.cy, hexR - 3)}
                      fill={fillColor}
                      fillOpacity={fillOpacity}
                      stroke={strokeColor}
                      strokeOpacity={isCenter ? 0.95 : isRing1 ? 0.25 + 0.70 * ring1Lit : 0.24}
                      strokeWidth={isCenter ? 2.8 : isRing1 ? 1.4 + 1.1 * ring1Lit : 1.1}
                    />
                    {/* Crisp equidistant radial vector & 1.0d label for each k-ring(1) hex */}
                    {isRing1 && ring1Lit > 0.1 && (
                      <g opacity={ring1Lit}>
                        <line
                          x1={hexOriginX}
                          y1={hexOriginY}
                          x2={cell.cx}
                          y2={cell.cy}
                          stroke={SD_PALETTE.mint}
                          strokeOpacity={0.55}
                          strokeWidth={1.6}
                          strokeDasharray="4 5"
                        />
                        <circle cx={cell.cx} cy={cell.cy} r={4} fill={SD_PALETTE.mint} />
                        <text
                          x={cell.cx}
                          y={cell.cy + 26}
                          textAnchor="middle"
                          fill={SD_PALETTE.mint}
                          fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                          fontSize={16}
                          fontWeight={700}
                        >
                          1.0d
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Equidistant k-Ring Circle Passing Smoothly Through All 6 Neighbor Centers */}
              <circle
                cx={hexOriginX}
                cy={hexOriginY}
                r={hexR * Math.sqrt(3)}
                fill="none"
                stroke={SD_PALETTE.mint}
                strokeOpacity={0.42 * kRingSweep}
                strokeWidth={1.5}
                strokeDasharray="6 8"
              />

              {/* Moving Driver Photons + Smooth Lock-On Conduits for 5 Nearest Drivers */}
              {H3_DRIVERS.map((drv) => {
                const px = hexOriginX + drv.dx + Math.sin(sec * 1.1 + drv.id) * drv.vx;
                const py = hexOriginY + drv.dy + Math.cos(sec * 0.95 + drv.id) * drv.vy;
                const isMatched = drv.matched && driverLock > 0.1;

                // Midpoint control for gentle curved photon arc to rider
                const midX = (px + hexOriginX) / 2 + (py - hexOriginY) * 0.18;
                const midY = (py + hexOriginY) / 2 - (px - hexOriginX) * 0.18;

                return (
                  <g key={drv.id}>
                    {isMatched && (
                      <PhotonConduit
                        p0={[px, py]}
                        p1={[midX, midY]}
                        p2={[midX, midY]}
                        p3={[hexOriginX, hexOriginY]}
                        color={SD_PALETTE.mint}
                        count={2}
                        speed={0.85}
                        sec={sec}
                        opacity={driverLock * 0.85}
                        strokeWidth={1.8}
                        particleRadius={4.2}
                      />
                    )}
                    {isMatched && (
                      <circle cx={px} cy={py} r={14} fill={SD_PALETTE.mint} opacity={0.18 * driverLock} />
                    )}
                    <circle
                      cx={px}
                      cy={py}
                      r={isMatched ? 6.2 : 3.8}
                      fill={isMatched ? SD_PALETTE.hero : SD_PALETTE.muted}
                      stroke={isMatched ? SD_PALETTE.mint : "none"}
                      strokeWidth={isMatched ? 2.2 : 0}
                      opacity={isMatched ? 1 : 0.45}
                    />
                  </g>
                );
              })}

              {/* Rider Center Beacon + H3 Cell ID */}
              <g transform={`translate(${hexOriginX}, ${hexOriginY})`}>
                <circle
                  r={18 + ((sec * 36) % 42)}
                  fill="none"
                  stroke={SD_PALETTE.amber}
                  strokeWidth={1.8}
                  opacity={Math.max(0, 0.75 - (((sec * 36) % 42) / 42) * 0.75)}
                />
                <circle r={15} fill={SD_PALETTE.amber} opacity={0.22} />
                <circle r={8} fill={SD_PALETTE.hero} stroke={SD_PALETTE.amber} strokeWidth={2.6} />
                <text
                  y={-22}
                  textAnchor="middle"
                  fill={SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={16}
                  fontWeight={800}
                >
                  H3 · k=0
                </text>
              </g>

              {/* Hairline Telemetry Readout Beneath Honeycomb */}
              <line
                x1={180}
                y1={1224}
                x2={900}
                y2={1224}
                stroke="rgba(110, 211, 166, 0.40)"
                strokeWidth={1.2}
              />
              <text
                x={540}
                y={1264}
                textAnchor="middle"
                fill={SD_PALETTE.hero}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={20}
                fontWeight={600}
              >
                kRing(&quot;8928308280fffff&quot;, 1)  →  7 HASH LOOKUPS
              </text>
              <text
                x={540}
                y={1302}
                textAnchor="middle"
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={22}
                fontWeight={800}
              >
                {driverLock > 0.4
                  ? "5 NEAREST DRIVERS MATCHED · 1.4 ms · UNIFORM RADIUS"
                  : "6 EQUIDISTANT NEIGHBORS · ZERO DIAGONAL BIAS"}
              </text>

              {/* Leader Callouts */}
              <LeaderCallout
                targetX={hexOriginX + hexR * Math.sqrt(3)}
                targetY={hexOriginY - 22}
                labelX={762}
                labelY={545}
                badge="k-RING < 2ms"
                caption="Center + 6 hexes"
                color={SD_PALETTE.mint}
                align="right"
                opacity={kRingSweep}
              />
              <LeaderCallout
                targetX={hexOriginX - hexR * Math.sqrt(3) * 0.5}
                targetY={hexOriginY + hexR * 1.5}
                labelX={298}
                labelY={1085}
                badge="ALL 6 = 1.0d"
                caption="Uniform geometry"
                color={SD_PALETTE.amber}
                align="left"
                opacity={driverLock}
              />
            </g>
          )}
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN EDITORIAL TRADEOFF VIEW (Hairline rules, ZERO boxes!)
         =================================================================== */}
      {tradeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 400,
            left: 78,
            right: 78,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 54,
          }}
        >
          {/* Option 1: Quadtree */}
          <div
            style={{
              borderTop: "1.5px solid rgba(147, 197, 232, 0.48)",
              paddingTop: 28,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.cyan,
                  boxShadow: `0 0 18px ${SD_PALETTE.cyan}`,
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
                Quadtree
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 20,
                  fontWeight: 700,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.cyan,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                ADAPTIVE SPLIT
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Adapts to uneven density</strong> (dense core, wide suburbs) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Slower live updates</strong> (tree locks &amp; splits)
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 21,
                color: "rgba(147, 197, 232, 0.88)",
                paddingLeft: 32,
              }}
            >
              Best for: static POIs, restaurants, nearby businesses
            </div>
          </div>

          {/* Option 2: Geohash / Uber H3 */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.48)",
              paddingTop: 28,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.mint,
                  boxShadow: `0 0 18px ${SD_PALETTE.mint}`,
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
                Geohash / Uber H3
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 20,
                  fontWeight: 700,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.mint,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                O(1) CELL HASH
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ O(1) cell ID hash lookup</strong> &amp; fast GPS writes ·{" "}
              <strong style={{ color: SD_PALETTE.amber }}>+ Uniform k-ring radius</strong> (zero diagonal bias)
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 21,
                color: "rgba(110, 211, 166, 0.88)",
                paddingLeft: 32,
              }}
            >
              Best for: Uber dispatch, live moving fleets, surge pricing
            </div>
          </div>

          {/* Interview Rule Summary Line */}
          <div
            style={{
              borderTop: "1px solid rgba(148, 163, 184, 0.22)",
              paddingTop: 28,
              textAlign: "center",
              fontSize: 27,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.4,
            }}
          >
            Static places → <span style={{ color: SD_PALETTE.cyan }}>Quadtree</span> · Live moving drivers →{" "}
            <span style={{ color: SD_PALETTE.mint }}>Uber H3 k-ring</span>.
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

export default GeospatialIndexingH3Scene;
