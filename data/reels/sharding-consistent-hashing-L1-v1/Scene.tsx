import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BareHeader,
  BeatTiming,
  buildKineticCaptions,
  evalCubicBezier,
  FluidCanvas,
  getActiveCaption,
  KineticCaption,
  LeaderCallout,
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

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number): [number, number] {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const sweep = (((endDeg - startDeg) % 360) + 360) % 360;
  if (sweep < 0.05) return "";
  const clampedSweep = Math.min(sweep, 359.9);
  const [sx, sy] = polarToCartesian(cx, cy, r, startDeg);
  const [ex, ey] = polarToCartesian(cx, cy, r, startDeg + clampedSweep);
  const largeArc = clampedSweep > 180 ? 1 : 0;
  return `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
}

function clockwiseDist(fromDeg: number, toDeg: number): number {
  return (((toDeg - fromDeg) % 360) + 360) % 360;
}

const SHARD_COLORS = [
  SD_PALETTE.mint,   // S1: muted sage #6ED3A6
  SD_PALETTE.cyan,   // S2: soft ice-steel #93C5E8
  SD_PALETTE.amber,  // S3: champagne gold #E6C77A
  "#D4DCE6",         // S4: brushed ceramic silver
];

/** Compact open cylindrical shard disc (zero chunky rectangle cards!) */
const ShardCylinderDisc: React.FC<{
  cx: number;
  cy: number;
  label: string;
  color: string;
  stressed?: boolean;
  loadLabel: string;
  sec: number;
  opacity?: number;
  scale?: number;
}> = ({ cx, cy, label, color, stressed = false, loadLabel, sec, opacity = 1, scale = 1 }) => {
  if (opacity <= 0.01) return null;
  const accent = stressed ? SD_PALETTE.coral : color;
  const pulse = stressed ? 0.5 + 0.5 * Math.sin(sec * 11) : 0.25 + 0.25 * Math.sin(sec * 3);
  const rx = 48;
  const ry = 15;

  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`} opacity={opacity}>
      <circle r={68 + pulse * 10} fill={accent} opacity={stressed ? 0.14 + pulse * 0.08 : 0.055} />
      {stressed && (
        <circle
          r={58 + ((sec * 82) % 48)}
          fill="none"
          stroke={SD_PALETTE.coral}
          strokeWidth={1.8}
          opacity={Math.max(0, 0.7 - (((sec * 82) % 48) / 48) * 0.7)}
        />
      )}
      <path
        d={`M ${-rx} -24 L ${-rx} 26 A ${rx} ${ry} 0 0 0 ${rx} 26 L ${rx} -24`}
        fill="rgba(14, 20, 34, 0.90)"
        stroke={accent}
        strokeWidth={2.2}
      />
      <ellipse cx={0} cy={-24} rx={rx} ry={ry} fill="rgba(22, 30, 46, 0.96)" stroke={accent} strokeWidth={2.2} />
      <path
        d={`M ${-rx} -6 A ${rx} ${ry} 0 0 0 ${rx} -6`}
        fill="none"
        stroke={accent}
        strokeOpacity={0.5}
        strokeWidth={1.5}
      />
      <path
        d={`M ${-rx} 11 A ${rx} ${ry} 0 0 0 ${rx} 11`}
        fill="none"
        stroke={accent}
        strokeOpacity={0.5}
        strokeWidth={1.5}
      />
      <text y={68} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={23} fontWeight={800}>
        {label}
      </text>
      <text
        y={93}
        textAnchor="middle"
        fill={accent}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={16.5}
        fontWeight={700}
      >
        {loadLabel}
      </text>
    </g>
  );
};

/** Orbital Server Node seated cleanly on the Consistent Hashing Compass Ring */
const RingShardNode: React.FC<{
  cx: number;
  cy: number;
  radius: number;
  angleDeg: number;
  label: string;
  color: string;
  hot?: boolean;
  highlight?: boolean;
  sec: number;
  opacity?: number;
  scale?: number;
}> = ({
  cx,
  cy,
  radius,
  angleDeg,
  label,
  color,
  hot = false,
  highlight = false,
  sec,
  opacity = 1,
  scale = 1,
}) => {
  if (opacity <= 0.01) return null;
  const [nx, ny] = polarToCartesian(cx, cy, radius, angleDeg);
  const accent = hot ? SD_PALETTE.coral : color;
  const pulse = hot ? 0.5 + 0.5 * Math.sin(sec * 12) : 0.35 + 0.35 * Math.sin(sec * 3.5);

  return (
    <g transform={`translate(${nx}, ${ny}) scale(${scale})`} opacity={opacity}>
      {/* Ambient aura */}
      <circle r={42 + pulse * 10} fill={accent} opacity={hot ? 0.22 + pulse * 0.1 : highlight ? 0.16 : 0.09} />
      {hot && (
        <circle
          r={34 + ((sec * 75) % 42)}
          fill="none"
          stroke={SD_PALETTE.coral}
          strokeWidth={2}
          opacity={Math.max(0, 0.8 - (((sec * 75) % 42) / 42) * 0.8)}
        />
      )}
      {/* Precision outer dashed orbital ring */}
      <circle
        r={32}
        fill="none"
        stroke={accent}
        strokeOpacity={0.45}
        strokeWidth={1.3}
        strokeDasharray="4 5"
      />
      {/* Ceramic matte core disc */}
      <circle r={24} fill="#0D1119" stroke={accent} strokeWidth={2.8} />
      <text
        y={7}
        textAnchor="middle"
        fill={SD_PALETTE.hero}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={19}
        fontWeight={800}
      >
        {label}
      </text>
    </g>
  );
};

/** Clockwise curved photon walking along a circular ring segment */
const RingArcPhoton: React.FC<{
  cx: number;
  cy: number;
  radius: number;
  startDeg: number;
  endDeg: number;
  color: string;
  speed: number;
  phase: number;
  sec: number;
  opacity?: number;
  dotRadius?: number;
}> = ({
  cx,
  cy,
  radius,
  startDeg,
  endDeg,
  color,
  speed,
  phase,
  sec,
  opacity = 1,
  dotRadius = 5.5,
}) => {
  if (opacity <= 0.01) return null;
  const span = clockwiseDist(startDeg, endDeg);
  if (span < 1) return null;
  const t = (((sec * speed + phase) % 1) + 1) % 1;
  const fadeEdge = Math.min(1, t * 6, (1 - t) * 6);
  const headDeg = startDeg + span * t;
  const [hx, hy] = polarToCartesian(cx, cy, radius, headDeg);
  const trailSteps = [0.04, 0.085, 0.13];

  return (
    <g opacity={opacity * fadeEdge}>
      {trailSteps.map((dt, idx) => {
        const tt = Math.max(0, t - dt);
        const [tx, ty] = polarToCartesian(cx, cy, radius, startDeg + span * tt);
        return (
          <circle
            key={idx}
            cx={tx}
            cy={ty}
            r={dotRadius * (0.82 - idx * 0.2)}
            fill={color}
            opacity={0.42 - idx * 0.12}
          />
        );
      })}
      <circle cx={hx} cy={hy} r={dotRadius * 1.8} fill={color} opacity={0.16} />
      <circle cx={hx} cy={hy} r={dotRadius * 0.9} fill="#FFFFFF" />
      <circle cx={hx} cy={hy} r={dotRadius * 1.1} fill={color} opacity={0.6} />
    </g>
  );
};

const ShardingConsistentHashingScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 15.5);
  const bRing = beatRange(beats, "ring", 15.5, 19.5);
  const bVnodes = beatRange(beats, "vnodes", 35.0, 20.5);
  const bTrade = beatRange(beats, "tradeoffs", 55.5, 14.5);

  const credit =
    manifest?.credits?.[0]?.display_text || "Karger et al. (1997) · Amazon Dynamo Paper · DDIA";

  // Stage visibility envelopes
  const promptFade = 1 - smooth(bRing.start - 0.15, bRing.start + 0.55, sec);
  const ringStageFade =
    smooth(bRing.start - 0.05, bRing.start + 0.65, sec) *
    (1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec));
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.75, sec);
  const inTradeoffs = sec >= bTrade.start;

  // --- ACT 1 TIMING: hash(k) % 3 -> hash(k) % 4 reshuffle storm ---
  const modSwitch = smooth(bPrompt.start + bPrompt.dur * 0.36, bPrompt.start + bPrompt.dur * 0.50, sec);
  const stormIntensity = smooth(bPrompt.start + bPrompt.dur * 0.46, bPrompt.start + bPrompt.dur * 0.62, sec);

  // --- ACT 2 TIMING: Consistent Hashing Ring + Shard 4 insertion ---
  const ringEnter = smooth(bRing.start + 0.1, bRing.start + 1.2, sec);
  const s4RingEnter = smooth(bRing.start + bRing.dur * 0.50, bRing.start + bRing.dur * 0.62, sec);
  const s4SliceGlow =
    s4RingEnter * (1 - smooth(bVnodes.start - 0.1, bVnodes.start + 0.5, sec));

  // --- ACT 3 TIMING: Hot Shard (60%) -> Virtual Nodes (150/shard -> 25% each) ---
  const inVnodes = smooth(bVnodes.start, bVnodes.start + 0.9, sec);
  const hotSkew =
    smooth(bVnodes.start + 0.3, bVnodes.start + 1.5, sec) *
    (1 - smooth(bVnodes.start + bVnodes.dur * 0.46, bVnodes.start + bVnodes.dur * 0.58, sec));
  const vnodesActive = smooth(
    bVnodes.start + bVnodes.dur * 0.46,
    bVnodes.start + bVnodes.dur * 0.64,
    sec
  );
  const vnodesSettled = smooth(
    bVnodes.start + bVnodes.dur * 0.62,
    bVnodes.start + bVnodes.dur * 0.80,
    sec
  );

  // Smooth ring geometry morph between Act 2 (centered hero) and Act 3 (lifted slightly for load spectrum)
  const ringCx = 540;
  const ringCy = interpolate(inVnodes, [0, 1], [885, 810]);
  const ringR = interpolate(inVnodes, [0, 1], [250, 232]) * (0.91 + 0.09 * ringEnter);

  // Shard angles on the Compass Ring:
  // Act 2: S1=45°, S2=165°, S3=285° (120° apart); S4 enters at 15° -> S3(285°)->S4(15°) is 90° = 25% exact!
  // Act 3a (Hot Skew): S1=18°, S2=58°, S3=105°, S4=162° -> S4(162°)->S1(18°) is 216° = 60% exact!
  const s1Angle = interpolate(inVnodes, [0, 1], [45, 18]);
  const s2Angle = interpolate(inVnodes, [0, 1], [165, 58]);
  const s3Angle = interpolate(inVnodes, [0, 1], [285, 105]);
  const s4Angle = interpolate(inVnodes, [0, 1], [15, 162]);

  // Load percentages for Act 3 minimalist Load Distribution Spectrum
  const loadS1 = interpolate(vnodesActive, [0, 1], [60, 25]);
  const loadS2 = interpolate(vnodesActive, [0, 1], [11, 25]);
  const loadS3 = interpolate(vnodesActive, [0, 1], [13, 25]);
  const loadS4 = interpolate(vnodesActive, [0, 1], [16, 25]);

  // Dynamic Header Copy synced to beat
  let headerEyebrow = "SYSTEM DESIGN · HORIZONTAL SCALING";
  let headerTitle = "Sharding & Modulo Storm";
  let headerSub = "hash(k) % N works — until adding 1 shard remaps 75% of keys";
  let headerAccent = SD_PALETTE.coral;

  if (sec >= bRing.start && sec < bVnodes.start) {
    if (s4RingEnter < 0.25) {
      headerEyebrow = "PATTERN · CONSISTENT HASHING";
      headerTitle = "Map Servers & Keys on a Ring";
      headerSub = "Every key walks clockwise on 0°–360° to the first shard it meets";
      headerAccent = SD_PALETTE.cyan;
    } else {
      headerEyebrow = "SCALE-OUT · MINIMAL REBALANCING";
      headerTitle = "Add Shard 4 — Only 1 Slice Moves";
      headerSub = "Only keys between S3 and S4 migrate — 75% of keys stay untouched";
      headerAccent = SD_PALETTE.mint;
    }
  } else if (sec >= bVnodes.start && sec < bTrade.start) {
    if (vnodesActive < 0.25) {
      headerEyebrow = "FAILURE MODE · HOT SHARD SKEW";
      headerTitle = "Random Placement Breaks Balance";
      headerSub = "Clustered server hashes leave Shard 1 owning 60% of the ring";
      headerAccent = SD_PALETTE.coral;
    } else {
      headerEyebrow = "MITIGATION · VIRTUAL NODES";
      headerTitle = "150 Virtual Tokens Per Server";
      headerSub = "Interleaved tokens smooth every shard to an even 25% share";
      headerAccent = SD_PALETTE.mint;
    }
  } else if (inTradeoffs) {
    headerEyebrow = "INTERVIEW TRADEOFF · PARTITIONING";
    headerTitle = "Hash Ring vs. Range Sharding";
    headerSub = "Match your partitioning strategy to your dominant query pattern";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient background tint tracks system health
  const bgAccent =
    (sec < bRing.start && stormIntensity > 0.25) || hotSkew > 0.3
      ? SD_PALETTE.coral
      : inTradeoffs
      ? SD_PALETTE.amber
      : s4RingEnter > 0.3 || vnodesActive > 0.3
      ? SD_PALETTE.mint
      : SD_PALETTE.cyan;

  // Caption highlight accent for key technical phrases
  const captionAccent = /storm|crushes|hot|sixty|skew|changes/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /consistent|virtual|twenty-five|seventy-five|evenly|minimal/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /modulo|shard|clockwise|tradeoff|range|tokens/i.test(activeCaption)
    ? SD_PALETTE.amber
    : SD_PALETTE.hero;

  // --- ACT 1 KEY & SHARD GEOMETRY (12 keys = exact 9/12 = 75% remap on %3 -> %4) ---
  const keyNodes = Array.from({ length: 12 }, (_, k) => {
    const frac = k / 11;
    const x = 130 + frac * 820;
    const archY = 620 - Math.sin(frac * Math.PI) * 56;
    return {
      k,
      x,
      y: archY,
      oldShard: k % 3,
      newShard: k % 4,
      changed: k % 3 !== k % 4,
    };
  });

  const shardPositions3 = [250, 540, 830];
  const shardPositions4 = [175, 418, 662, 905];
  const act1ShardXs = [
    interpolate(modSwitch, [0, 1], [shardPositions3[0], shardPositions4[0]]),
    interpolate(modSwitch, [0, 1], [shardPositions3[1], shardPositions4[1]]),
    interpolate(modSwitch, [0, 1], [shardPositions3[2], shardPositions4[2]]),
    interpolate(modSwitch, [0, 1], [1040, shardPositions4[3]]),
  ];
  const act1ShardY = 1135;

  // --- ACT 2 SAMPLE KEYS ON RING ---
  // Key positions carefully chosen around the ring so their clockwise routes are crisp & clear
  const ringKeys = [
    { id: "k1", deg: 88, beforeTarget: 165, afterTarget: 165, migrated: false },
    { id: "k2", deg: 128, beforeTarget: 165, afterTarget: 165, migrated: false },
    { id: "k3", deg: 210, beforeTarget: 285, afterTarget: 285, migrated: false },
    { id: "k4", deg: 252, beforeTarget: 285, afterTarget: 285, migrated: false },
    { id: "k5", deg: 312, beforeTarget: 45, afterTarget: 15, migrated: true },
    { id: "k6", deg: 348, beforeTarget: 45, afterTarget: 15, migrated: true },
    { id: "k7", deg: 28, beforeTarget: 45, afterTarget: 45, migrated: false },
  ];

  // --- ACT 3 VIRTUAL NODE ORBITAL TOKENS (48 interleaved tokens = 12 visual per shard representing 150) ---
  const vnodeTokens = React.useMemo(() => {
    // Deterministic well-distributed interleaved pattern around 360°
    const order = [0, 2, 1, 3, 0, 1, 3, 2, 1, 0, 2, 3];
    return Array.from({ length: 48 }, (_, i) => {
      const shardIdx = order[i % order.length];
      const deg = (i * 360) / 48 + 3.5;
      return { i, shardIdx, deg, color: SHARD_COLORS[shardIdx] };
    });
  }, []);

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.11}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACT 1: MODULO SHARDING RESHUFFLE STORM (hash(k) % 3 -> hash(k) % 4)
         =================================================================== */}
      {promptFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: promptFade }}
        >
          {/* Floating Editorial Formula Bar (hairline rule, zero chunky card!) */}
          <g transform="translate(540, 412)">
            <line
              x1={-280}
              y1={42}
              x2={280}
              y2={42}
              stroke={stormIntensity > 0.2 ? SD_PALETTE.coral : SD_PALETTE.cyan}
              strokeOpacity={0.38}
              strokeWidth={1.4}
            />
            <text
              y={14}
              textAnchor="middle"
              fill={SD_PALETTE.hero}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={36}
              fontWeight={800}
              letterSpacing="0.02em"
            >
              shard = hash(k) %{" "}
              <tspan fill={modSwitch > 0.5 ? SD_PALETTE.coral : SD_PALETTE.cyan}>
                {modSwitch > 0.5 ? "4" : "3"}
              </tspan>
            </text>
            <text
              y={74}
              textAnchor="middle"
              fill={stormIntensity > 0.2 ? SD_PALETTE.coral : SD_PALETTE.muted}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={20}
              fontWeight={700}
              letterSpacing="0.1em"
            >
              {stormIntensity > 0.2
                ? `REMAPPING ${Math.round(stormIntensity * 75)}% OF KEYS · MIGRATION STORM`
                : "12 SAMPLE KEYS · 3 ACTIVE SHARDS"}
            </text>
          </g>

          {/* Curved Fiber-Optic Conduits: Keys -> Shards */}
          {keyNodes.map((kn) => {
            const targetShardIdx = modSwitch > 0.45 ? kn.newShard : kn.oldShard;
            const sx = act1ShardXs[targetShardIdx];
            const sy = act1ShardY - 40;
            const isMigrating = modSwitch > 0.45 && kn.changed;
            const conduitColor = isMigrating
              ? SD_PALETTE.coral
              : modSwitch > 0.45
              ? SD_PALETTE.mint
              : SHARD_COLORS[kn.oldShard];

            const p0: [number, number] = [kn.x, kn.y + 18];
            const p1: [number, number] = [kn.x, 790 + (kn.k % 3) * 28];
            const p2: [number, number] = [sx, 910 - (kn.k % 2) * 35];
            const p3: [number, number] = [sx, sy];
            const d = `M ${p0[0]} ${p0[1]} C ${p1[0]} ${p1[1]}, ${p2[0]} ${p2[1]}, ${p3[0]} ${p3[1]}`;

            const speed = isMigrating ? 1.15 : 0.45;
            const photonCount = isMigrating ? 3 : 1;

            return (
              <g key={kn.k}>
                <path
                  d={d}
                  fill="none"
                  stroke={conduitColor}
                  strokeOpacity={isMigrating ? 0.46 : 0.24}
                  strokeWidth={isMigrating ? 2.4 : 1.7}
                  strokeDasharray={isMigrating ? undefined : "5 7"}
                />
                {Array.from({ length: photonCount }, (_, pi) => {
                  const t = (((sec * speed + kn.k * 0.13 + pi / photonCount) % 1) + 1) % 1;
                  const [hx, hy] = evalCubicBezier(t, p0, p1, p2, p3);
                  const edge = Math.min(1, t * 7, (1 - t) * 7);
                  return (
                    <g key={pi} opacity={edge}>
                      <circle cx={hx} cy={hy} r={isMigrating ? 9 : 6} fill={conduitColor} opacity={0.18} />
                      <circle cx={hx} cy={hy} r={isMigrating ? 4.8 : 3.5} fill="#FFFFFF" />
                      <circle cx={hx} cy={hy} r={isMigrating ? 6 : 4.4} fill={conduitColor} opacity={0.62} />
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Upper Key Constellation Arc (k0..k11) */}
          {keyNodes.map((kn) => {
            const isMigrating = modSwitch > 0.45 && kn.changed;
            const dotColor = isMigrating
              ? SD_PALETTE.coral
              : modSwitch > 0.45
              ? SD_PALETTE.mint
              : SHARD_COLORS[kn.oldShard];
            return (
              <g key={kn.k} transform={`translate(${kn.x}, ${kn.y})`}>
                <circle r={isMigrating ? 22 : 16} fill={dotColor} opacity={isMigrating ? 0.18 : 0.08} />
                <circle r={11} fill="#0D1119" stroke={dotColor} strokeWidth={2.2} />
                <circle r={3.5} fill={dotColor} />
                <text
                  y={-22}
                  textAnchor="middle"
                  fill={isMigrating ? SD_PALETTE.coral : SD_PALETTE.muted}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={14.5}
                  fontWeight={700}
                >
                  {`k${kn.k}`}
                </text>
              </g>
            );
          })}

          {/* 3 -> 4 Open Cylindrical Shard Discs */}
          <ShardCylinderDisc
            cx={act1ShardXs[0]}
            cy={act1ShardY}
            label="SHARD 1"
            color={SHARD_COLORS[0]}
            stressed={stormIntensity > 0.25}
            loadLabel={stormIntensity > 0.25 ? "REBALANCING" : "mod = 0"}
            sec={sec}
          />
          <ShardCylinderDisc
            cx={act1ShardXs[1]}
            cy={act1ShardY}
            label="SHARD 2"
            color={SHARD_COLORS[1]}
            stressed={stormIntensity > 0.25}
            loadLabel={stormIntensity > 0.25 ? "REBALANCING" : "mod = 1"}
            sec={sec}
          />
          <ShardCylinderDisc
            cx={act1ShardXs[2]}
            cy={act1ShardY}
            label="SHARD 3"
            color={SHARD_COLORS[2]}
            stressed={stormIntensity > 0.25}
            loadLabel={stormIntensity > 0.25 ? "REBALANCING" : "mod = 2"}
            sec={sec}
          />
          <ShardCylinderDisc
            cx={act1ShardXs[3]}
            cy={act1ShardY}
            label="SHARD 4"
            color={SHARD_COLORS[3]}
            stressed={stormIntensity > 0.25}
            loadLabel={stormIntensity > 0.25 ? "INBOUND FLOOD" : "+ NEW NODE"}
            sec={sec}
            opacity={modSwitch}
            scale={0.78 + 0.22 * modSwitch}
          />

          {/* Orthogonal Hairline Leader Callouts below Shards (zero overlap!) */}
          <LeaderCallout
            targetX={act1ShardXs[3] - 42}
            targetY={act1ShardY + 46}
            labelX={750}
            labelY={1375}
            badge="75% MOVED"
            caption="9 of 12 keys remapped"
            color={SD_PALETTE.coral}
            align="right"
            opacity={stormIntensity}
          />
          <LeaderCallout
            targetX={act1ShardXs[0] + 42}
            targetY={act1ShardY + 46}
            labelX={330}
            labelY={1375}
            badge="N: 3 → 4"
            caption="Cluster I/O collapses"
            color={SD_PALETTE.amber}
            align="left"
            opacity={stormIntensity}
          />
        </svg>
      )}

      {/* ===================================================================
          ACTS 2 & 3: SCIENTIFIC CONSISTENT HASHING COMPASS RING (0°–360°)
         =================================================================== */}
      {ringStageFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: ringStageFade }}
        >
          {/* --- A. PRECISION COMPASS RING ARCHITECTURE --- */}
          <g transform={`translate(${ringCx}, ${ringCy})`}>
            {/* Subtle outer orbital halo */}
            <circle r={ringR + 30} fill="none" stroke="rgba(148,163,184,0.10)" strokeWidth={1.2} />
            <circle
              r={ringR - 36}
              fill="none"
              stroke="rgba(148,163,184,0.14)"
              strokeWidth={1.2}
              strokeDasharray="4 8"
            />
            {/* Inner subtle matte radial hub */}
            <circle r={ringR - 38} fill="rgba(12, 16, 26, 0.56)" />

            {/* 72 precision compass degree tick marks (every 5°) */}
            {Array.from({ length: 72 }, (_, ti) => {
              const deg = ti * 5;
              const isMajor = deg % 30 === 0;
              const isCardinal = deg % 90 === 0;
              const r1 = ringR + (isCardinal ? 10 : isMajor ? 11 : 13);
              const r2 = ringR + (isCardinal ? 24 : isMajor ? 20 : 17);
              const [x1, y1] = polarToCartesian(0, 0, r1, deg);
              const [x2, y2] = polarToCartesian(0, 0, r2, deg);
              return (
                <line
                  key={ti}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={isCardinal ? "rgba(243,245,248,0.45)" : "rgba(148,163,184,0.22)"}
                  strokeWidth={isCardinal ? 1.8 : 1.1}
                />
              );
            })}

            {/* Cardinal compass degree labels (0°, 90°, 180°, 270°) */}
            {[0, 90, 180, 270].map((deg) => {
              const [lx, ly] = polarToCartesian(0, 0, ringR + 46, deg);
              return (
                <text
                  key={deg}
                  x={lx}
                  y={ly + 6}
                  textAnchor="middle"
                  fill="rgba(148,163,184,0.52)"
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={16}
                  fontWeight={600}
                >
                  {`${deg}°`}
                </text>
              );
            })}

            {/* Main hash ring rail */}
            <circle r={ringR} fill="none" stroke="rgba(148,163,184,0.26)" strokeWidth={4} />
          </g>

          {/* --- B. ACT 2: OWNERSHIP ARCS + MINIMAL S3 -> S4 MIGRATION SLICE --- */}
          {inVnodes < 0.95 && (
            <g opacity={1 - inVnodes}>
              {/* Calm static arcs (75% untouched!) */}
              <path
                d={describeArc(ringCx, ringCy, ringR, 45, 165)}
                fill="none"
                stroke={SHARD_COLORS[1]}
                strokeOpacity={0.34}
                strokeWidth={5.5}
                strokeLinecap="round"
              />
              <path
                d={describeArc(ringCx, ringCy, ringR, 165, 285)}
                fill="none"
                stroke={SHARD_COLORS[2]}
                strokeOpacity={0.34}
                strokeWidth={5.5}
                strokeLinecap="round"
              />
              <path
                d={describeArc(ringCx, ringCy, ringR, s4RingEnter > 0.2 ? 15 : 285, 45)}
                fill="none"
                stroke={SHARD_COLORS[0]}
                strokeOpacity={0.36}
                strokeWidth={5.5}
                strokeLinecap="round"
              />

              {/* Highlighted Minimal Migrated Slice: S3 (285°) -> S4 (15°) = 90° = 25% */}
              {s4SliceGlow > 0.02 && (
                <g opacity={s4SliceGlow}>
                  <path
                    d={describeArc(ringCx, ringCy, ringR, 285, 15)}
                    fill="none"
                    stroke={SD_PALETTE.amber}
                    strokeOpacity={0.22}
                    strokeWidth={22}
                    strokeLinecap="round"
                  />
                  <path
                    d={describeArc(ringCx, ringCy, ringR, 285, 15)}
                    fill="none"
                    stroke={SD_PALETTE.amber}
                    strokeWidth={6.5}
                    strokeLinecap="round"
                  />
                  {/* Subtle inner shaded wedge hairline for the 25% slice */}
                  <path
                    d={describeArc(ringCx, ringCy, ringR - 18, 288, 12)}
                    fill="none"
                    stroke={SD_PALETTE.amber}
                    strokeOpacity={0.55}
                    strokeWidth={1.6}
                    strokeDasharray="6 6"
                  />
                </g>
              )}

              {/* Subtle clockwise directional chevrons along the ring */}
              {[105, 225, 345].map((deg) => {
                const [cxp, cyp] = polarToCartesian(ringCx, ringCy, ringR, deg);
                return (
                  <g key={deg} transform={`translate(${cxp}, ${cyp}) rotate(${deg})`}>
                    <polyline
                      points="-6,-7 5,0 -6,7"
                      fill="none"
                      stroke={deg === 345 && s4SliceGlow > 0.2 ? SD_PALETTE.amber : SD_PALETTE.hero}
                      strokeOpacity={0.62}
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                );
              })}

              {/* Keys on the ring + animated clockwise walk photons */}
              {ringKeys.map((rk, idx) => {
                const [kx, ky] = polarToCartesian(ringCx, ringCy, ringR, rk.deg);
                const activeTarget = s4RingEnter > 0.45 ? rk.afterTarget : rk.beforeTarget;
                const keyColor =
                  rk.migrated && s4RingEnter > 0.45
                    ? SD_PALETTE.amber
                    : rk.migrated
                    ? SD_PALETTE.cyan
                    : SD_PALETTE.mint;

                return (
                  <g key={rk.id}>
                    <RingArcPhoton
                      cx={ringCx}
                      cy={ringCy}
                      radius={ringR}
                      startDeg={rk.deg}
                      endDeg={activeTarget}
                      color={keyColor}
                      speed={0.48}
                      phase={idx * 0.17}
                      sec={sec}
                      opacity={ringEnter}
                    />
                    <circle cx={kx} cy={ky} r={11} fill={keyColor} opacity={0.18} />
                    <circle cx={kx} cy={ky} r={5.5} fill="#0A0C10" stroke={keyColor} strokeWidth={2.2} />
                  </g>
                );
              })}
            </g>
          )}

          {/* --- C. ACT 3a: HOT-SHARD 60% CRIMSON ARC (162° -> 18° = 216°) --- */}
          {hotSkew > 0.02 && (
            <g opacity={hotSkew}>
              {/* Pulsing crimson outer glow on 60% arc owned by S1 */}
              <path
                d={describeArc(ringCx, ringCy, ringR, s4Angle, s1Angle)}
                fill="none"
                stroke={SD_PALETTE.coral}
                strokeOpacity={0.20 + 0.09 * Math.sin(sec * 8)}
                strokeWidth={28}
                strokeLinecap="round"
              />
              <path
                d={describeArc(ringCx, ringCy, ringR, s4Angle, s1Angle)}
                fill="none"
                stroke={SD_PALETTE.coral}
                strokeWidth={7.5}
                strokeLinecap="round"
              />
              {/* Other tiny compressed slices */}
              <path
                d={describeArc(ringCx, ringCy, ringR, s1Angle, s2Angle)}
                fill="none"
                stroke={SHARD_COLORS[1]}
                strokeOpacity={0.4}
                strokeWidth={4.5}
              />
              <path
                d={describeArc(ringCx, ringCy, ringR, s2Angle, s3Angle)}
                fill="none"
                stroke={SHARD_COLORS[2]}
                strokeOpacity={0.4}
                strokeWidth={4.5}
              />
              <path
                d={describeArc(ringCx, ringCy, ringR, s3Angle, s4Angle)}
                fill="none"
                stroke={SHARD_COLORS[3]}
                strokeOpacity={0.4}
                strokeWidth={4.5}
              />
              {/* Flood of crimson key photons hammering S1 along the 216° arc */}
              {[185, 225, 265, 305, 345].map((startD, i) => (
                <RingArcPhoton
                  key={startD}
                  cx={ringCx}
                  cy={ringCy}
                  radius={ringR}
                  startDeg={startD}
                  endDeg={s1Angle}
                  color={SD_PALETTE.coral}
                  speed={0.72}
                  phase={i * 0.21}
                  sec={sec}
                  opacity={hotSkew}
                  dotRadius={6}
                />
              ))}
            </g>
          )}

          {/* --- D. ACT 3b: VIRTUAL NODES INTERLEAVED ORBITAL TOKENS (48 tokens) --- */}
          {vnodesActive > 0.02 && (
            <g>
              {vnodeTokens.map((vt, idx) => {
                // Smooth staggered bloom around the ring
                const stagger = clamp01((vnodesActive * 1.45 - (idx / vnodeTokens.length) * 0.45));
                if (stagger <= 0.01) return null;
                const nextDeg = vt.deg + 360 / 48;
                const [vx, vy] = polarToCartesian(ringCx, ringCy, ringR, vt.deg);
                return (
                  <g key={vt.i} opacity={stagger}>
                    {/* Interleaved micro-arc segment */}
                    <path
                      d={describeArc(ringCx, ringCy, ringR, vt.deg, nextDeg - 1.2)}
                      fill="none"
                      stroke={vt.color}
                      strokeOpacity={0.62}
                      strokeWidth={5.2}
                      strokeLinecap="round"
                    />
                    {/* Crisp orbital virtual-node dot */}
                    <circle
                      cx={vx}
                      cy={vy}
                      r={4.8 * (0.5 + 0.5 * stagger)}
                      fill="#0A0C10"
                      stroke={vt.color}
                      strokeWidth={2.2}
                    />
                  </g>
                );
              })}

              {/* Calm balanced clockwise key photons smoothly distributed everywhere */}
              {[25, 115, 205, 295].map((startD, i) => (
                <RingArcPhoton
                  key={startD}
                  cx={ringCx}
                  cy={ringCy}
                  radius={ringR}
                  startDeg={startD}
                  endDeg={(startD + 24) % 360}
                  color={SHARD_COLORS[i]}
                  speed={0.65}
                  phase={i * 0.25}
                  sec={sec}
                  opacity={vnodesSettled}
                  dotRadius={5}
                />
              ))}
            </g>
          )}

          {/* --- E. PHYSICAL SHARD NODES ON THE RING --- */}
          {/* During Virtual Nodes phase, physical anchor nodes softly shrink into subtle orbital markers */}
          <RingShardNode
            cx={ringCx}
            cy={ringCy}
            radius={ringR}
            angleDeg={s1Angle}
            label="S1"
            color={SHARD_COLORS[0]}
            hot={hotSkew > 0.3}
            sec={sec}
            opacity={ringEnter * (1 - vnodesActive * 0.72)}
            scale={1 - vnodesActive * 0.22}
          />
          <RingShardNode
            cx={ringCx}
            cy={ringCy}
            radius={ringR}
            angleDeg={s2Angle}
            label="S2"
            color={SHARD_COLORS[1]}
            sec={sec}
            opacity={ringEnter * (1 - vnodesActive * 0.72)}
            scale={1 - vnodesActive * 0.22}
          />
          <RingShardNode
            cx={ringCx}
            cy={ringCy}
            radius={ringR}
            angleDeg={s3Angle}
            label="S3"
            color={SHARD_COLORS[2]}
            sec={sec}
            opacity={ringEnter * (1 - vnodesActive * 0.72)}
            scale={1 - vnodesActive * 0.22}
          />
          <RingShardNode
            cx={ringCx}
            cy={ringCy}
            radius={ringR}
            angleDeg={s4Angle}
            label="S4"
            color={SHARD_COLORS[3]}
            highlight={s4SliceGlow > 0.2}
            sec={sec}
            opacity={Math.max(s4RingEnter, inVnodes) * (1 - vnodesActive * 0.72)}
            scale={(0.7 + 0.3 * Math.max(s4RingEnter, inVnodes)) * (1 - vnodesActive * 0.22)}
          />

          {/* --- F. CENTER RING TELEMETRY HUB (Pure Floating Typography, Zero Boxes!) --- */}
          <g transform={`translate(${ringCx}, ${ringCy})`}>
            {sec < bVnodes.start ? (
              s4RingEnter < 0.35 ? (
                <>
                  <text
                    y={-22}
                    textAnchor="middle"
                    fill={SD_PALETTE.cyan}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={18}
                    fontWeight={700}
                    letterSpacing="0.16em"
                  >
                    HASH SPACE
                  </text>
                  <text y={22} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={44} fontWeight={800}>
                    0° — 360°
                  </text>
                  <text
                    y={56}
                    textAnchor="middle"
                    fill={SD_PALETTE.muted}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={17}
                    fontWeight={600}
                  >
                    WALK CLOCKWISE ↻
                  </text>
                </>
              ) : (
                <>
                  <text
                    y={-24}
                    textAnchor="middle"
                    fill={SD_PALETTE.amber}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={18}
                    fontWeight={700}
                    letterSpacing="0.14em"
                  >
                    SHARD 4 ADDED
                  </text>
                  <text y={24} textAnchor="middle" fill={SD_PALETTE.mint} fontSize={48} fontWeight={800}>
                    75% STATIC
                  </text>
                  <text
                    y={58}
                    textAnchor="middle"
                    fill={SD_PALETTE.muted}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={17}
                    fontWeight={600}
                  >
                    ONLY 25% SLICE MOVES
                  </text>
                </>
              )
            ) : vnodesActive < 0.35 ? (
              <>
                <text
                  y={-24}
                  textAnchor="middle"
                  fill={SD_PALETTE.coral}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={18}
                  fontWeight={700}
                  letterSpacing="0.14em"
                >
                  SKEW DETECTED
                </text>
                <text y={24} textAnchor="middle" fill={SD_PALETTE.coral} fontSize={50} fontWeight={800}>
                  60% ON S1
                </text>
                <text
                  y={58}
                  textAnchor="middle"
                  fill={SD_PALETTE.muted}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={17}
                  fontWeight={600}
                >
                  HOT SHARD OVERLOAD
                </text>
              </>
            ) : (
              <>
                <text
                  y={-24}
                  textAnchor="middle"
                  fill={SD_PALETTE.mint}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={18}
                  fontWeight={700}
                  letterSpacing="0.14em"
                >
                  VIRTUAL NODES
                </text>
                <text y={24} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={46} fontWeight={800}>
                  25% EACH
                </text>
                <text
                  y={58}
                  textAnchor="middle"
                  fill={SD_PALETTE.mint}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={17}
                  fontWeight={600}
                >
                  150 TOKENS / SHARD
                </text>
              </>
            )}
          </g>

          {/* --- G. ACT 3 MINIMALIST HAIRLINE LOAD DISTRIBUTION SPECTRUM --- */}
          {inVnodes > 0.02 && (
            <g transform="translate(150, 1175)" opacity={inVnodes}>
              <text
                x={0}
                y={0}
                fill={SD_PALETTE.muted}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={17}
                fontWeight={700}
                letterSpacing="0.16em"
              >
                LIVE RING OWNERSHIP PER SHARD
              </text>
              <line x1={0} y1={14} x2={780} y2={14} stroke="rgba(148,163,184,0.20)" strokeWidth={1.2} />

              {[
                { name: "S1", pct: loadS1, baseColor: SHARD_COLORS[0] },
                { name: "S2", pct: loadS2, baseColor: SHARD_COLORS[1] },
                { name: "S3", pct: loadS3, baseColor: SHARD_COLORS[2] },
                { name: "S4", pct: loadS4, baseColor: SHARD_COLORS[3] },
              ].map((row, idx) => {
                const ry = 54 + idx * 52;
                const isHot = row.pct >= 42;
                const barColor = isHot ? SD_PALETTE.coral : row.baseColor;
                const maxBarW = 540;
                const barW = (row.pct / 70) * maxBarW;

                return (
                  <g key={row.name} transform={`translate(0, ${ry})`}>
                    {/* Tiny color dot + monospace shard label */}
                    <circle cx={8} cy={-6} r={5} fill={barColor} />
                    <text
                      x={26}
                      y={0}
                      fill={SD_PALETTE.hero}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={21}
                      fontWeight={800}
                    >
                      {row.name}
                    </text>

                    {/* Hairline background track + target 25% reference tick */}
                    <line
                      x1={92}
                      y1={-6}
                      x2={92 + maxBarW}
                      y2={-6}
                      stroke="rgba(148,163,184,0.16)"
                      strokeWidth={6}
                      strokeLinecap="round"
                    />
                    {/* 25% ideal balance marker */}
                    <line
                      x1={92 + (25 / 70) * maxBarW}
                      y1={-17}
                      x2={92 + (25 / 70) * maxBarW}
                      y2={5}
                      stroke="rgba(243,245,248,0.34)"
                      strokeWidth={1.3}
                      strokeDasharray="3 3"
                    />
                    {/* Active smooth hairline bar */}
                    <line
                      x1={92}
                      y1={-6}
                      x2={92 + Math.max(8, barW)}
                      y2={-6}
                      stroke={barColor}
                      strokeWidth={6.5}
                      strokeLinecap="round"
                    />
                    {/* Live percentage readout */}
                    <text
                      x={780}
                      y={0}
                      textAnchor="end"
                      fill={isHot ? SD_PALETTE.coral : vnodesSettled > 0.4 ? SD_PALETTE.mint : SD_PALETTE.hero}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={22}
                      fontWeight={800}
                    >
                      {`${Math.round(row.pct)}%${isHot ? " · HOT" : vnodesSettled > 0.5 ? " · EVEN" : ""}`}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* --- H. ORTHOGONAL HAIRLINE LEADER CALLOUTS (Acts 2 & 3) --- */}

          {/* Act 2a: Clockwise routing */}
          <LeaderCallout
            targetX={polarToCartesian(ringCx, ringCy, ringR, 75)[0]}
            targetY={polarToCartesian(ringCx, ringCy, ringR, 75)[1]}
            labelX={780}
            labelY={545}
            badge="CLOCKWISE"
            caption="First server on ring"
            color={SD_PALETTE.cyan}
            align="right"
            opacity={ringEnter * (1 - s4RingEnter)}
          />

          {/* Act 2b: Minimal Shard 4 Slice + 75% Static */}
          <LeaderCallout
            targetX={polarToCartesian(ringCx, ringCy, ringR, 330)[0]}
            targetY={polarToCartesian(ringCx, ringCy, ringR, 330)[1]}
            labelX={310}
            labelY={540}
            badge="ONLY 25% MOVES"
            caption="Slice S3 → S4 only"
            color={SD_PALETTE.amber}
            align="left"
            opacity={s4SliceGlow}
          />
          <LeaderCallout
            targetX={polarToCartesian(ringCx, ringCy, ringR, 125)[0]}
            targetY={polarToCartesian(ringCx, ringCy, ringR, 125)[1]}
            labelX={765}
            labelY={1225}
            badge="75% UNTOUCHED"
            caption="Zero migration storm"
            color={SD_PALETTE.mint}
            align="right"
            opacity={s4SliceGlow}
          />

          {/* Act 3a: Hot Shard Skew */}
          <LeaderCallout
            targetX={polarToCartesian(ringCx, ringCy, ringR, 305)[0]}
            targetY={polarToCartesian(ringCx, ringCy, ringR, 305)[1]}
            labelX={315}
            labelY={500}
            badge="HOT SHARD · 60%"
            caption="216° arc on Shard 1"
            color={SD_PALETTE.coral}
            align="left"
            opacity={hotSkew}
          />

          {/* Act 3b: Virtual Nodes */}
          <LeaderCallout
            targetX={polarToCartesian(ringCx, ringCy, ringR, 52)[0]}
            targetY={polarToCartesian(ringCx, ringCy, ringR, 52)[1]}
            labelX={760}
            labelY={500}
            badge="150 VNODES"
            caption="Evenly interleaved"
            color={SD_PALETTE.mint}
            align="right"
            opacity={vnodesActive}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN EDITORIAL TRADEOFF VIEW (Hairline rules, ZERO heavy boxes!)
         =================================================================== */}
      {tradeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 405,
            left: 78,
            right: 78,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 56,
          }}
        >
          {/* Option 1: Consistent Hashing + VNodes */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.48)",
              paddingTop: 30,
              display: "flex",
              flexDirection: "column",
              gap: 15,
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
                  fontSize: 36,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Consistent Hash + VNodes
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
                  whiteSpace: "nowrap",
                }}
              >
                O(K / N) MOVED
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Even 25% load & minimal rebalancing</strong> ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Breaks ordered range scans</strong> across shards
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 21,
                color: "rgba(110, 211, 166, 0.88)",
                paddingLeft: 32,
              }}
            >
              Best for: DynamoDB, Cassandra, distributed caches, KV stores
            </div>
          </div>

          {/* Option 2: Range Sharding */}
          <div
            style={{
              borderTop: "1.5px solid rgba(230, 199, 122, 0.48)",
              paddingTop: 30,
              display: "flex",
              flexDirection: "column",
              gap: 15,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.amber,
                  boxShadow: `0 0 18px ${SD_PALETTE.amber}`,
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
                Range Sharding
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
                  whiteSpace: "nowrap",
                }}
              >
                SORTED RANGES
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Fast range queries</strong> (BETWEEN, prefix scans) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Hot-key skew</strong> on sequential writes
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 21,
                color: "rgba(230, 199, 122, 0.88)",
                paddingLeft: 32,
              }}
            >
              Best for: time-series analytics, Spanner, CockroachDB, HBase
            </div>
          </div>

          {/* Interview Rule Summary Line */}
          <div
            style={{
              borderTop: "1px solid rgba(148,163,184,0.22)",
              paddingTop: 30,
              textAlign: "center",
              fontSize: 27,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.42,
            }}
          >
            Pair <span style={{ color: SD_PALETTE.mint }}>Consistent Hashing</span> with{" "}
            <span style={{ color: SD_PALETTE.amber }}>150+ Virtual Nodes</span> to eliminate hot shards.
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

export default ShardingConsistentHashingScene;
