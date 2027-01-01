import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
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

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** Polar to Cartesian on ring where deg=0 is 3 o'clock and deg=-90 is 12 o'clock */
function ringPoint(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

/** SVG clockwise arc path between startDeg and endDeg */
function ringArcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const [sx, sy] = ringPoint(cx, cy, r, startDeg);
  const [ex, ey] = ringPoint(cx, cy, r, endDeg);
  const span = ((endDeg - startDeg) % 360 + 360) % 360;
  const largeArc = span > 180 ? 1 : 0;
  return `M ${sx} ${sy} A ${r} ${r} 0 ${largeArc} 1 ${ex} ${ey}`;
}

interface RingNodeSpec {
  id: string;
  deg: number;
  vnodeAngles: number[];
}

const RING_NODES: RingNodeSpec[] = [
  { id: "N1", deg: -90, vnodeAngles: [-112, 10, 132] },
  { id: "N2", deg: -30, vnodeAngles: [-52, 72, 194] },
  { id: "N3", deg: 30, vnodeAngles: [52, 174, -142] },
  { id: "N4", deg: 90, vnodeAngles: [112, -168, -70] },
  { id: "N5", deg: 150, vnodeAngles: [164, -12, 104] },
  { id: "N6", deg: 210, vnodeAngles: [228, -68, 42] },
];

const DistributedKVScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 12);
  const bRing = beatRange(beats, "ring_quorum", 12, 22);
  const bAnti = beatRange(beats, "anti_entropy", 34, 21);
  const bTrade = beatRange(beats, "tradeoffs", 55, 15);

  const credit =
    manifest?.credits?.[0]?.display_text || "DeCandia et al. (Amazon Dynamo, SOSP 2007) · DDIA";

  // Global act fades
  const inTradeoffs = sec >= bTrade.start;
  const stageFade = 1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec);
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.75, sec);

  // Beat 1 entrance & subtle crash foreshadow
  const ringAppear = smooth(bPrompt.start + 0.3, bPrompt.start + 1.5, sec);
  const promptTelemetry = smooth(bPrompt.start + 2.4, bPrompt.start + 3.6, sec) * (1 - smooth(bRing.start, bRing.start + 0.6, sec));

  // Beat 2: Consistent Hashing Ring + Virtual Nodes + N=3 clockwise replication + W=2 quorum + LSM-Tree
  const rFrac = clamp01((sec - bRing.start) / Math.max(1, bRing.dur));
  const vnodeGlow = smooth(bRing.start + 0.6, bRing.start + 2.2, sec);
  const repArcProgress =
    sec >= bRing.start
      ? smooth(bRing.start + bRing.dur * 0.20, bRing.start + bRing.dur * 0.48, sec)
      : 0;
  const quorumActive =
    sec >= bRing.start
      ? smooth(bRing.start + bRing.dur * 0.44, bRing.start + bRing.dur * 0.58, sec)
      : 0;
  const lsmFade =
    sec >= bRing.start
      ? smooth(bRing.start + bRing.dur * 0.64, bRing.start + bRing.dur * 0.76, sec) *
        (1 - smooth(bAnti.start - 0.1, bAnti.start + 0.5, sec))
      : 0;

  // Beat 3: Node 3 Outage + Hinted Handoff + Binary Merkle Hash Tree Anti-Entropy
  const aFrac = clamp01((sec - bAnti.start) / Math.max(1, bAnti.dur));
  const outageOn =
    sec >= bAnti.start
      ? smooth(bAnti.start + 0.3, bAnti.start + 1.2, sec) *
        (1 - smooth(bAnti.start + bAnti.dur * 0.45, bAnti.start + bAnti.dur * 0.56, sec))
      : 0;
  const handoffOn =
    sec >= bAnti.start
      ? smooth(bAnti.start + bAnti.dur * 0.14, bAnti.start + bAnti.dur * 0.26, sec) *
        (1 - smooth(bAnti.start + bAnti.dur * 0.52, bAnti.start + bAnti.dur * 0.62, sec))
      : 0;
  const replayOn =
    sec >= bAnti.start
      ? smooth(bAnti.start + bAnti.dur * 0.36, bAnti.start + bAnti.dur * 0.46, sec) *
        (1 - smooth(bAnti.start + bAnti.dur * 0.58, bAnti.start + bAnti.dur * 0.66, sec))
      : 0;
  const merkleEnter =
    sec >= bAnti.start
      ? smooth(bAnti.start + bAnti.dur * 0.46, bAnti.start + bAnti.dur * 0.58, sec)
      : 0;
  const merkleDiverge =
    sec >= bAnti.start
      ? smooth(bAnti.start + bAnti.dur * 0.62, bAnti.start + bAnti.dur * 0.74, sec)
      : 0;
  const merkleHealed =
    sec >= bAnti.start
      ? smooth(bAnti.start + bAnti.dur * 0.86, bAnti.start + bAnti.dur * 0.96, sec)
      : 0;

  // Smooth Ring geometry lift when Merkle Tree opens below in Beat 3B
  const ringLift = merkleEnter;
  const ringCx = 540;
  const ringCy = lerp(825, 650, ringLift);
  const ringR = lerp(236, 184, ringLift);
  const nodeR = lerp(34, 28, ringLift);

  // Client constellation sits cleanly above ring (fades slightly during Merkle lift to avoid crowding)
  const clientX = 540;
  const clientY = lerp(418, 372, ringLift);
  const clientOpacity = ringAppear * (1 - 0.65 * ringLift);

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · CASE STUDY";
  let headerTitle = "Distributed Key-Value Store";
  let headerSub = "DynamoDB & Cassandra — petabyte scale, zero lost writes";
  let headerAccent = SD_PALETTE.cyan;

  if (sec >= bRing.start && sec < bAnti.start) {
    if (rFrac < 0.62) {
      headerEyebrow = "PARTITIONING · QUORUM";
      headerTitle = "Consistent Ring & W + R > N";
      headerSub = "Virtual Nodes balance load · replicate clockwise to N = 3";
      headerAccent = SD_PALETTE.mint;
    } else {
      headerEyebrow = "STORAGE ENGINE · LSM-TREE";
      headerTitle = "Sequential Writes at Scale";
      headerSub = "MemTable + WAL append → immutable SSTables at blazing speed";
      headerAccent = SD_PALETTE.mint;
    }
  } else if (sec >= bAnti.start && sec < bTrade.start) {
    if (aFrac < 0.48) {
      headerEyebrow = "FAULT TOLERANCE · HINTED HANDOFF";
      headerTitle = "Survive Node Crashes Gracefully";
      headerSub = "N3 drops offline · N4 absorbs hinted writes & replays on recovery";
      headerAccent = SD_PALETTE.amber;
    } else {
      headerEyebrow = "ANTI-ENTROPY · MERKLE TREES";
      headerTitle = "Sync Diverging Keys in ms";
      headerSub = "Compare range hashes upward · repair one branch, skip terabytes";
      headerAccent = merkleHealed > 0.5 ? SD_PALETTE.mint : SD_PALETTE.coral;
    }
  } else if (inTradeoffs) {
    headerEyebrow = "ARCHITECTURE SUMMARY · DYNAMO";
    headerTitle = "Three Pillars of Scale";
    headerSub = "Elastic partitioning · tunable consistency · self-healing durability";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient atmospheric accent
  const bgAccent =
    outageOn > 0.35 && handoffOn < 0.45
      ? SD_PALETTE.coral
      : merkleDiverge > 0.3 && merkleHealed < 0.6
      ? SD_PALETTE.coral
      : handoffOn > 0.3 || inTradeoffs
      ? SD_PALETTE.amber
      : quorumActive > 0.3 || merkleHealed > 0.6
      ? SD_PALETTE.mint
      : SD_PALETTE.cyan;

  // Caption accent keyword highlighting (strictly matte palette)
  const captionAccent = /crash|offline|fail|diverging|terabytes/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /hinted|handoff|replay|merkle|dynamo|pillar|self-healing/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /quorum|exceeds|lsm-tree|blazing|milliseconds|sync|durability/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /consistent|ring|virtual|clockwise|petabyte/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  // Key positions on ring for conduits
  const keyEntryDeg = -114;
  const [keyEntryX, keyEntryY] = ringPoint(ringCx, ringCy, ringR, keyEntryDeg);
  const [n1X, n1Y] = ringPoint(ringCx, ringCy, ringR, -90);
  const [n2X, n2Y] = ringPoint(ringCx, ringCy, ringR, -30);
  const [n3X, n3Y] = ringPoint(ringCx, ringCy, ringR, 30);
  const [n4X, n4Y] = ringPoint(ringCx, ringCy, ringR, 90);

  // Replication arc end angle animates smoothly from -114° clockwise through N1(-90°), N2(-30°), N3(+30°)
  const repEndDeg = lerp(-114, 30, repArcProgress);

  // Binary Merkle Tree coordinates (Beat 3B lower canvas: y = 1020..1430)
  const mtRoot: [number, number] = [540, 1060];
  const mtL: [number, number] = [335, 1190];
  const mtR: [number, number] = [745, 1190];
  const mtLeaves: Array<{
    pos: [number, number];
    label: string;
    range: string;
    divergent: boolean;
  }> = [
    { pos: [215, 1338], label: "h0", range: "00–3F", divergent: false },
    { pos: [455, 1338], label: "h1", range: "40–7F", divergent: false },
    { pos: [625, 1338], label: "h2", range: "80–BF", divergent: true },
    { pos: [865, 1338], label: "h3", range: "C0–FF", divergent: false },
  ];

  // Dynamic color for the diverging branch (ice-steel -> crimson mismatch -> sage synced)
  const divColor =
    merkleHealed > 0.55
      ? SD_PALETTE.mint
      : merkleDiverge > 0.25
      ? SD_PALETTE.coral
      : SD_PALETTE.cyan;

  const healthyBranchColor = merkleDiverge > 0.25 ? SD_PALETTE.mint : SD_PALETTE.cyan;

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.10}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          LIVE FLUID ARCHITECTURE STAGE (Beats 1–3) — ZERO CHUNKY BOXES!
         =================================================================== */}
      {stageFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: stageFade }}
        >
          {/* --- A. CLIENT CONSTELLATION -> RING WRITE STREAM --- */}
          {clientOpacity > 0.02 && (
            <g opacity={clientOpacity}>
              {/* Incoming key hash stream to ring entry */}
              <PhotonConduit
                p0={[clientX - 42, clientY + 46]}
                p1={[clientX - 125, lerp(515, 430, ringLift)]}
                p2={[keyEntryX - 55, keyEntryY - 68]}
                p3={[keyEntryX, keyEntryY]}
                color={SD_PALETTE.cyan}
                count={5}
                speed={0.76}
                sec={sec}
                strokeWidth={2.2}
                particleRadius={5.5}
              />
              {/* Coordinator ACK return to clients once Quorum W=2 is active */}
              {quorumActive > 0.05 && (
                <PhotonConduit
                  p0={[n1X + 22, n1Y - nodeR - 6]}
                  p1={[n1X + 95, clientY + 125]}
                  p2={[clientX + 95, clientY + 80]}
                  p3={[clientX + 42, clientY + 46]}
                  color={SD_PALETTE.mint}
                  count={4}
                  speed={0.92}
                  sec={sec}
                  opacity={quorumActive * (1 - merkleEnter * 0.7)}
                  strokeWidth={2.2}
                  particleRadius={5.5}
                />
              )}

              {/* Minimal Client Swarm Ring */}
              <g transform={`translate(${clientX}, ${clientY})`}>
                <circle r={54} fill={SD_PALETTE.cyan} opacity={0.06} />
                <circle
                  r={44}
                  fill="rgba(10, 12, 16, 0.90)"
                  stroke="rgba(148,163,184,0.34)"
                  strokeWidth={1.5}
                  strokeDasharray="4 6"
                />
                {Array.from({ length: 6 }, (_, k) => {
                  const a = (k / 6) * Math.PI * 2 + sec * 0.45;
                  return (
                    <circle
                      key={k}
                      cx={Math.cos(a) * 44}
                      cy={Math.sin(a) * 44}
                      r={3.5}
                      fill={SD_PALETTE.hero}
                      opacity={0.78}
                    />
                  );
                })}
                <text y={-3} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={18} fontWeight={800}>
                  CLIENTS
                </text>
                <text
                  y={17}
                  textAnchor="middle"
                  fill={SD_PALETTE.cyan}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={13.5}
                  fontWeight={700}
                >
                  PUT / GET
                </text>
              </g>
            </g>
          )}

          {/* --- B. CONSISTENT HASHING RING INSTRUMENT DIAL --- */}
          <g opacity={ringAppear}>
            {/* Subtle outer & inner precision compass rings */}
            <circle
              cx={ringCx}
              cy={ringCy}
              r={ringR + 30}
              fill="none"
              stroke="rgba(148, 163, 184, 0.12)"
              strokeWidth={1}
              strokeDasharray="2 10"
            />
            <circle
              cx={ringCx}
              cy={ringCy}
              r={ringR - 26}
              fill="none"
              stroke="rgba(148, 163, 184, 0.10)"
              strokeWidth={1}
            />
            {/* Primary Hash Ring Hairline (0 .. 2^128) */}
            <circle
              cx={ringCx}
              cy={ringCy}
              r={ringR}
              fill="none"
              stroke="rgba(148, 163, 184, 0.34)"
              strokeWidth={2.2}
            />

            {/* 36 delicate compass graduation ticks */}
            {Array.from({ length: 36 }, (_, i) => {
              const deg = i * 10;
              const isMajor = i % 6 === 0;
              const [x1, y1] = ringPoint(ringCx, ringCy, ringR - (isMajor ? 10 : 5), deg);
              const [x2, y2] = ringPoint(ringCx, ringCy, ringR + (isMajor ? 10 : 5), deg);
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="rgba(148, 163, 184, 0.24)"
                  strokeWidth={isMajor ? 1.5 : 1}
                />
              );
            })}

            {/* Virtual Nodes (VNodes) distributed evenly around ring */}
            {RING_NODES.map((node, ni) =>
              node.vnodeAngles.map((vDeg, vi) => {
                const [vx, vy] = ringPoint(ringCx, ringCy, ringR, vDeg);
                const pulse = 0.55 + 0.45 * Math.sin(sec * 2.6 + ni * 1.1 + vi * 2.0);
                return (
                  <g key={`${node.id}-v-${vi}`}>
                    <circle
                      cx={vx}
                      cy={vy}
                      r={4.2 + vnodeGlow * 1.6}
                      fill={SD_PALETTE.cyan}
                      opacity={0.28 + vnodeGlow * 0.55 * pulse}
                    />
                    {vnodeGlow > 0.2 && (
                      <circle
                        cx={vx}
                        cy={vy}
                        r={8.5}
                        fill="none"
                        stroke={SD_PALETTE.cyan}
                        strokeWidth={1}
                        opacity={vnodeGlow * 0.32 * pulse}
                      />
                    )}
                  </g>
                );
              })
            )}

            {/* Incoming Key Entry Reticle at -114° */}
            {repArcProgress > 0.02 && (
              <g opacity={repArcProgress}>
                <circle cx={keyEntryX} cy={keyEntryY} r={11} fill={SD_PALETTE.amber} opacity={0.18} />
                <circle cx={keyEntryX} cy={keyEntryY} r={5.5} fill={SD_PALETTE.amber} />
                <text
                  x={keyEntryX - 18}
                  y={keyEntryY - 14}
                  textAnchor="end"
                  fill={SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={16}
                  fontWeight={700}
                >
                  hash(key)
                </text>
              </g>
            )}

            {/* N = 3 Clockwise Replication Arc (key -> N1 -> N2 -> N3) */}
            {repArcProgress > 0.02 && (
              <g opacity={1 - outageOn * 0.35}>
                <path
                  d={ringArcPath(ringCx, ringCy, ringR, -114, repEndDeg)}
                  fill="none"
                  stroke={outageOn > 0.3 ? SD_PALETTE.amber : SD_PALETTE.mint}
                  strokeWidth={5.5}
                  strokeLinecap="round"
                  opacity={0.85}
                />
                {/* Animated clockwise replication photons riding the ring arc */}
                {[0, 0.33, 0.66].map((offset, idx) => {
                  const t = (sec * 0.52 + offset) % 1;
                  const pDeg = lerp(-114, repEndDeg, t);
                  const [px, py] = ringPoint(ringCx, ringCy, ringR, pDeg);
                  const edgeFade = Math.min(1, t * 6, (1 - t) * 6);
                  return (
                    <g key={idx} opacity={edgeFade * repArcProgress}>
                      <circle cx={px} cy={py} r={11} fill={SD_PALETTE.mint} opacity={0.16} />
                      <circle cx={px} cy={py} r={5} fill="#FFFFFF" />
                    </g>
                  );
                })}
              </g>
            )}

            {/* HINTED HANDOFF DETOUR CONDUIT (Beat 3A: N2 -> bypasses downed N3 -> N4) */}
            {handoffOn > 0.02 && (
              <g opacity={handoffOn}>
                <PhotonConduit
                  p0={[n2X + 18, n2Y + 28]}
                  p1={[ringCx + ringR + 108, ringCy + 55]}
                  p2={[ringCx + ringR + 60, ringCy + ringR + 20]}
                  p3={[n4X + 28, n4Y + 10]}
                  color={SD_PALETTE.amber}
                  count={5}
                  speed={0.82}
                  sec={sec}
                  strokeWidth={3}
                  particleRadius={6.5}
                  dashed
                />
              </g>
            )}

            {/* HINT REPLAY STREAM (Beat 3A late: N4 replays buffered hint back to recovering N3) */}
            {replayOn > 0.02 && (
              <g opacity={replayOn}>
                <PhotonConduit
                  p0={[n4X + 16, n4Y - 20]}
                  p1={[ringCx + ringR * 0.42, ringCy + ringR * 0.68]}
                  p2={[ringCx + ringR * 0.62, ringCy + ringR * 0.50]}
                  p3={[n3X - 18, n3Y + 20]}
                  color={SD_PALETTE.mint}
                  count={4}
                  speed={1.05}
                  sec={sec}
                  strokeWidth={2.6}
                  particleRadius={5.5}
                />
              </g>
            )}

            {/* 6 Physical Storage Nodes on the Ring */}
            {RING_NODES.map((node) => {
              const [nx, ny] = ringPoint(ringCx, ringCy, ringR, node.deg);
              const isReplica = node.id === "N1" || node.id === "N2" || node.id === "N3";
              const isQuorumAck = (node.id === "N1" || node.id === "N2") && quorumActive > 0.25;
              const isN3Down = node.id === "N3" && outageOn > 0.25;
              const isN3Recovering = node.id === "N3" && replayOn > 0.3;
              const isN4Hint = node.id === "N4" && handoffOn > 0.25;

              let strokeCol = "rgba(148, 163, 184, 0.50)";
              let badgeCol = SD_PALETTE.muted;
              let subTag = "";

              if (isN3Down) {
                strokeCol = SD_PALETTE.coral;
                badgeCol = SD_PALETTE.coral;
                subTag = "OFFLINE";
              } else if (isN3Recovering) {
                strokeCol = SD_PALETTE.amber;
                badgeCol = SD_PALETTE.amber;
                subTag = "SYNCING";
              } else if (isN4Hint) {
                strokeCol = SD_PALETTE.amber;
                badgeCol = SD_PALETTE.amber;
                subTag = "HINT";
              } else if (isQuorumAck) {
                strokeCol = SD_PALETTE.mint;
                badgeCol = SD_PALETTE.mint;
                subTag = "W ACK";
              } else if (isReplica && repArcProgress > 0.7) {
                strokeCol = SD_PALETTE.cyan;
                badgeCol = SD_PALETTE.cyan;
                subTag = "REPLICA";
              }

              const pulse = 0.5 + 0.5 * Math.sin(sec * 5.2 + node.deg * 0.04);

              return (
                <g key={node.id} transform={`translate(${nx}, ${ny})`}>
                  {/* Quorum / Handoff / Outage Aura Halo */}
                  {(isQuorumAck || isN4Hint || isN3Down) && (
                    <circle
                      r={nodeR + 15 + pulse * 6}
                      fill={strokeCol}
                      opacity={isN3Down ? 0.14 + pulse * 0.08 : 0.11}
                    />
                  )}
                  {/* Outage expanding shockwave ring on N3 */}
                  {isN3Down && (
                    <circle
                      r={nodeR + ((sec * 56) % 44)}
                      fill="none"
                      stroke={SD_PALETTE.coral}
                      strokeWidth={1.8}
                      opacity={Math.max(0, 0.72 - (((sec * 56) % 44) / 44) * 0.72)}
                    />
                  )}
                  {/* Quorum crisp outer dashed halo */}
                  {isQuorumAck && (
                    <circle
                      r={nodeR + 11}
                      fill="none"
                      stroke={SD_PALETTE.mint}
                      strokeWidth={2}
                      strokeDasharray="6 5"
                      transform={`rotate(${sec * 24})`}
                      opacity={quorumActive * 0.85}
                    />
                  )}
                  {/* Hinted Handoff outer gold ring on N4 */}
                  {isN4Hint && (
                    <circle
                      r={nodeR + 12}
                      fill="none"
                      stroke={SD_PALETTE.amber}
                      strokeWidth={2.2}
                      strokeDasharray="5 5"
                      transform={`rotate(${-sec * 30})`}
                      opacity={handoffOn * 0.9}
                    />
                  )}
                  {/* Crisp Matte Obsidian Node Disc */}
                  <circle
                    r={nodeR}
                    fill={SD_PALETTE.bg}
                    stroke={strokeCol}
                    strokeWidth={isQuorumAck || isN3Down || isN4Hint ? 2.8 : 2}
                  />
                  <text
                    y={isN3Down ? 6 : 7}
                    textAnchor="middle"
                    fill={isN3Down ? SD_PALETTE.coral : SD_PALETTE.hero}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={lerp(20, 17, ringLift)}
                    fontWeight={800}
                  >
                    {node.id}
                  </text>
                  {/* Clean vector X strike-through when N3 is down */}
                  {isN3Down && (
                    <g opacity={outageOn}>
                      <line
                        x1={-nodeR * 0.65}
                        y1={-nodeR * 0.65}
                        x2={nodeR * 0.65}
                        y2={nodeR * 0.65}
                        stroke={SD_PALETTE.coral}
                        strokeWidth={2.5}
                      />
                      <line
                        x1={nodeR * 0.65}
                        y1={-nodeR * 0.65}
                        x2={-nodeR * 0.65}
                        y2={nodeR * 0.65}
                        stroke={SD_PALETTE.coral}
                        strokeWidth={2.5}
                      />
                    </g>
                  )}
                  {/* Micro status tag tucked cleanly outside node */}
                  {subTag && (
                    <text
                      y={nodeR + 21}
                      textAnchor="middle"
                      fill={badgeCol}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={13.5}
                      fontWeight={700}
                      letterSpacing="0.06em"
                    >
                      {subTag}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Center Ring Precision Telemetry (Pure floating editorial typography, ZERO box!) */}
            <g transform={`translate(${ringCx}, ${ringCy})`}>
              {sec < bRing.start + 1.5 ? (
                <>
                  <text
                    y={-18}
                    textAnchor="middle"
                    fill={SD_PALETTE.muted}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={16}
                    fontWeight={600}
                    letterSpacing="0.16em"
                  >
                    HASH SPACE
                  </text>
                  <text
                    y={18}
                    textAnchor="middle"
                    fill={SD_PALETTE.hero}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={34}
                    fontWeight={800}
                  >
                    0 → 2¹²⁸
                  </text>
                  <text
                    y={48}
                    textAnchor="middle"
                    fill={SD_PALETTE.cyan}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={16}
                    fontWeight={600}
                  >
                    6 NODES · 18 VNODES
                  </text>
                </>
              ) : outageOn > 0.25 || handoffOn > 0.25 ? (
                <>
                  <text
                    y={-22}
                    textAnchor="middle"
                    fill={SD_PALETTE.coral}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={15}
                    fontWeight={700}
                    letterSpacing="0.14em"
                  >
                    SLOPPY QUORUM
                  </text>
                  <text
                    y={14}
                    textAnchor="middle"
                    fill={SD_PALETTE.amber}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={30}
                    fontWeight={800}
                  >
                    N3 → N4
                  </text>
                  <text
                    y={42}
                    textAnchor="middle"
                    fill={SD_PALETTE.muted}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={15}
                    fontWeight={600}
                  >
                    0 WRITES DROPPED
                  </text>
                </>
              ) : merkleEnter > 0.3 ? (
                <>
                  <text
                    y={-14}
                    textAnchor="middle"
                    fill={SD_PALETTE.muted}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={14}
                    fontWeight={600}
                    letterSpacing="0.14em"
                  >
                    ANTI-ENTROPY
                  </text>
                  <text
                    y={18}
                    textAnchor="middle"
                    fill={merkleHealed > 0.5 ? SD_PALETTE.mint : SD_PALETTE.hero}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={26}
                    fontWeight={800}
                  >
                    {merkleHealed > 0.5 ? "IN SYNC" : "N2 ↔ N3"}
                  </text>
                </>
              ) : (
                <>
                  <text
                    y={-28}
                    textAnchor="middle"
                    fill={SD_PALETTE.mint}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={16}
                    fontWeight={700}
                    letterSpacing="0.14em"
                  >
                    QUORUM OVERLAP
                  </text>
                  <text
                    y={14}
                    textAnchor="middle"
                    fill={SD_PALETTE.hero}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={38}
                    fontWeight={800}
                  >
                    W + R &gt; N
                  </text>
                  <line
                    x1={-76}
                    y1={30}
                    x2={76}
                    y2={30}
                    stroke="rgba(148,163,184,0.28)"
                    strokeWidth={1}
                  />
                  <text
                    y={56}
                    textAnchor="middle"
                    fill={SD_PALETTE.amber}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={18}
                    fontWeight={700}
                  >
                    W=2 · R=2 · N=3
                  </text>
                </>
              )}
            </g>
          </g>

          {/* --- C. BEAT 1 OPEN TELEMETRY HORIZON (below Ring, zero boxes) --- */}
          {promptTelemetry > 0.02 && (
            <g opacity={promptTelemetry} transform="translate(0, 1235)">
              <line
                x1={110}
                y1={0}
                x2={970}
                y2={0}
                stroke="rgba(148, 163, 184, 0.24)"
                strokeWidth={1.2}
              />
              {[
                { x: 245, k: "SCALE", v: "PETABYTES", c: SD_PALETTE.cyan },
                { x: 540, k: "AVAILABILITY", v: "ALWAYS WRITABLE", c: SD_PALETTE.mint },
                { x: 835, k: "FAULTS", v: "ZERO LOST WRITES", c: SD_PALETTE.amber },
              ].map((m) => (
                <g key={m.k} transform={`translate(${m.x}, 42)`}>
                  <text
                    y={0}
                    textAnchor="middle"
                    fill={SD_PALETTE.muted}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={16}
                    fontWeight={600}
                    letterSpacing="0.14em"
                  >
                    {m.k}
                  </text>
                  <text
                    y={34}
                    textAnchor="middle"
                    fill={m.c}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={22}
                    fontWeight={800}
                  >
                    {m.v}
                  </text>
                </g>
              ))}
            </g>
          )}

          {/* --- D. BEAT 2 LATE: LOCAL LSM-TREE STORAGE ENGINE STRIP (Open hairline schematic) --- */}
          {lsmFade > 0.02 && (
            <g opacity={lsmFade} transform="translate(0, 1225)">
              <line
                x1={110}
                y1={0}
                x2={970}
                y2={0}
                stroke="rgba(110, 211, 166, 0.34)"
                strokeWidth={1.2}
              />
              <text
                x={540}
                y={36}
                textAnchor="middle"
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={17}
                fontWeight={700}
                letterSpacing="0.16em"
              >
                LOCAL ENGINE · LSM-TREE (O(1) SEQUENTIAL WRITES)
              </text>

              {/* Stage 1: WAL + MemTable (RAM) */}
              <g transform="translate(220, 108)">
                <circle r={34} fill="rgba(10,12,16,0.9)" stroke={SD_PALETTE.mint} strokeWidth={2.2} />
                <text y={6} textAnchor="middle" fill={SD_PALETTE.hero} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={16} fontWeight={800}>
                  RAM
                </text>
                <text y={62} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={20} fontWeight={700}>
                  MemTable
                </text>
                <text y={86} textAnchor="middle" fill={SD_PALETTE.muted} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={15}>
                  + Append WAL
                </text>
              </g>

              {/* Flow 1: MemTable -> L0 Flush */}
              <PhotonConduit
                p0={[262, 108]}
                p1={[350, 108]}
                p2={[410, 108]}
                p3={[480, 108]}
                color={SD_PALETTE.mint}
                count={3}
                speed={0.95}
                sec={sec}
                strokeWidth={2}
                particleRadius={4.8}
              />

              {/* Stage 2: Flush -> Immutable SSTables */}
              <g transform="translate(540, 108)">
                {/* Minimal stacked hairline horizontal segments representing sorted SSTable runs */}
                {[-18, 0, 18].map((dy, i) => (
                  <line
                    key={i}
                    x1={-46}
                    y1={dy}
                    x2={46}
                    y2={dy}
                    stroke={i === 0 ? SD_PALETTE.mint : SD_PALETTE.cyan}
                    strokeWidth={4}
                    strokeLinecap="round"
                    opacity={0.9 - i * 0.18}
                  />
                ))}
                <text y={62} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={20} fontWeight={700}>
                  SSTables
                </text>
                <text y={86} textAnchor="middle" fill={SD_PALETTE.muted} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={15}>
                  Sorted Runs
                </text>
              </g>

              {/* Flow 2: SSTable Compaction */}
              <PhotonConduit
                p0={[598, 108]}
                p1={[680, 108]}
                p2={[740, 108]}
                p3={[805, 108]}
                color={SD_PALETTE.cyan}
                count={2}
                speed={0.72}
                sec={sec}
                strokeWidth={2}
                particleRadius={4.5}
                dashed
              />

              {/* Stage 3: Compaction */}
              <g transform="translate(860, 108)">
                <circle r={34} fill="rgba(10,12,16,0.9)" stroke={SD_PALETTE.cyan} strokeWidth={2} strokeDasharray="6 5" />
                <text y={6} textAnchor="middle" fill={SD_PALETTE.cyan} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={15} fontWeight={800}>
                  L0→L2
                </text>
                <text y={62} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={20} fontWeight={700}>
                  Compaction
                </text>
                <text y={86} textAnchor="middle" fill={SD_PALETTE.muted} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={15}>
                  No random I/O
                </text>
              </g>
            </g>
          )}

          {/* --- E. BEAT 3B: BINARY MERKLE HASH TREE ANTI-ENTROPY (Lower stage) --- */}
          {merkleEnter > 0.02 && (
            <g opacity={merkleEnter}>
              {/* Hairline section divider + title */}
              <line
                x1={110}
                y1={965}
                x2={970}
                y2={965}
                stroke="rgba(148, 163, 184, 0.24)"
                strokeWidth={1.2}
              />
              <text
                x={540}
                y={1002}
                textAnchor="middle"
                fill={SD_PALETTE.amber}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={17}
                fontWeight={700}
                letterSpacing="0.16em"
              >
                MERKLE HASH TREE · N2 VS. N3 RANGE DIFF
              </text>

              {/* Tree Hairline Edges */}
              {/* Root -> Left (Healthy) */}
              <line
                x1={mtRoot[0]}
                y1={mtRoot[1]}
                x2={mtL[0]}
                y2={mtL[1]}
                stroke={healthyBranchColor}
                strokeWidth={2.2}
                strokeOpacity={0.62}
              />
              {/* Root -> Right (Diverging crimson branch!) */}
              <line
                x1={mtRoot[0]}
                y1={mtRoot[1]}
                x2={mtR[0]}
                y2={mtR[1]}
                stroke={divColor}
                strokeWidth={merkleDiverge > 0.25 ? 3.2 : 2.2}
                strokeOpacity={0.85}
              />
              {/* Left -> h0, h1 */}
              <line
                x1={mtL[0]}
                y1={mtL[1]}
                x2={mtLeaves[0].pos[0]}
                y2={mtLeaves[0].pos[1]}
                stroke={healthyBranchColor}
                strokeWidth={2}
                strokeOpacity={0.55}
              />
              <line
                x1={mtL[0]}
                y1={mtL[1]}
                x2={mtLeaves[1].pos[0]}
                y2={mtLeaves[1].pos[1]}
                stroke={healthyBranchColor}
                strokeWidth={2}
                strokeOpacity={0.55}
              />
              {/* Right -> h2 (Diverging!), h3 (Healthy) */}
              <line
                x1={mtR[0]}
                y1={mtR[1]}
                x2={mtLeaves[2].pos[0]}
                y2={mtLeaves[2].pos[1]}
                stroke={divColor}
                strokeWidth={merkleDiverge > 0.25 ? 3.2 : 2}
                strokeOpacity={0.9}
              />
              <line
                x1={mtR[0]}
                y1={mtR[1]}
                x2={mtLeaves[3].pos[0]}
                y2={mtLeaves[3].pos[1]}
                stroke={healthyBranchColor}
                strokeWidth={2}
                strokeOpacity={0.55}
              />

              {/* Upward Hash Verification Pulses along diverging branch */}
              {merkleDiverge > 0.15 && (
                <>
                  <PhotonConduit
                    p0={mtLeaves[2].pos}
                    p1={mtLeaves[2].pos}
                    p2={mtR}
                    p3={mtR}
                    color={divColor}
                    count={2}
                    speed={0.9}
                    sec={sec}
                    strokeWidth={1.5}
                    particleRadius={5.2}
                  />
                  <PhotonConduit
                    p0={mtR}
                    p1={mtR}
                    p2={mtRoot}
                    p3={mtRoot}
                    color={divColor}
                    count={2}
                    speed={0.9}
                    sec={sec}
                    strokeWidth={1.5}
                    particleRadius={5.2}
                  />
                </>
              )}

              {/* Root Hash Node */}
              <g transform={`translate(${mtRoot[0]}, ${mtRoot[1]})`}>
                <circle r={34} fill={divColor} opacity={0.10} />
                <circle r={28} fill={SD_PALETTE.bg} stroke={divColor} strokeWidth={2.6} />
                <text y={6} textAnchor="middle" fill={SD_PALETTE.hero} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={16} fontWeight={800}>
                  ROOT
                </text>
              </g>

              {/* Left Branch Node (Identical -> Skip entire half!) */}
              <g transform={`translate(${mtL[0]}, ${mtL[1]})`}>
                <circle r={25} fill={SD_PALETTE.bg} stroke={healthyBranchColor} strokeWidth={2.2} />
                <text y={5} textAnchor="middle" fill={healthyBranchColor} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={14} fontWeight={800}>
                  H01
                </text>
                {merkleDiverge > 0.3 && (
                  <text
                    x={-42}
                    y={6}
                    textAnchor="end"
                    fill={SD_PALETTE.mint}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={15}
                    fontWeight={700}
                  >
                    MATCH · SKIP
                  </text>
                )}
              </g>

              {/* Right Branch Node (Mismatch -> Descend!) */}
              <g transform={`translate(${mtR[0]}, ${mtR[1]})`}>
                {merkleDiverge > 0.25 && merkleHealed < 0.6 && (
                  <circle r={34} fill={SD_PALETTE.coral} opacity={0.14} />
                )}
                <circle r={25} fill={SD_PALETTE.bg} stroke={divColor} strokeWidth={2.5} />
                <text y={5} textAnchor="middle" fill={divColor} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={14} fontWeight={800}>
                  H23
                </text>
                {merkleDiverge > 0.3 && (
                  <text
                    x={42}
                    y={6}
                    textAnchor="start"
                    fill={divColor}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={15}
                    fontWeight={700}
                  >
                    {merkleHealed > 0.55 ? "HASH MATCH" : "DIFF ≠"}
                  </text>
                )}
              </g>

              {/* 4 Leaf Key-Range Buckets */}
              {mtLeaves.map((leaf) => {
                const isDiv = leaf.divergent;
                const col = isDiv ? divColor : healthyBranchColor;
                const pulse = isDiv && merkleDiverge > 0.3 && merkleHealed < 0.6 ? 0.5 + 0.5 * Math.sin(sec * 8) : 0;
                return (
                  <g key={leaf.label} transform={`translate(${leaf.pos[0]}, ${leaf.pos[1]})`}>
                    {isDiv && merkleDiverge > 0.25 && (
                      <circle r={32 + pulse * 8} fill={col} opacity={0.15 + pulse * 0.08} />
                    )}
                    <circle
                      r={24}
                      fill={SD_PALETTE.bg}
                      stroke={col}
                      strokeWidth={isDiv && merkleDiverge > 0.25 ? 2.8 : 2}
                    />
                    <text
                      y={5}
                      textAnchor="middle"
                      fill={SD_PALETTE.hero}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={15}
                      fontWeight={800}
                    >
                      {leaf.label}
                    </text>
                    <text
                      y={46}
                      textAnchor="middle"
                      fill={SD_PALETTE.muted}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={14}
                      fontWeight={600}
                    >
                      {leaf.range}
                    </text>
                    {isDiv && merkleDiverge > 0.3 && (
                      <text
                        y={70}
                        textAnchor="middle"
                        fill={col}
                        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                        fontSize={15}
                        fontWeight={800}
                      >
                        {merkleHealed > 0.55 ? "SYNCED · 1.2ms" : "1 KEY STALE"}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          )}

          {/* --- F. ORTHOGONAL HAIRLINE LEADER-LINE CALLOUTS --- */}

          {/* Beat 2: N=3 Replication & Quorum Callouts */}
          <LeaderCallout
            targetX={n2X + 30}
            targetY={n2Y - 12}
            labelX={815}
            labelY={585}
            badge="N = 3 RING"
            caption="Next 3 clockwise nodes"
            color={SD_PALETTE.cyan}
            align="right"
            opacity={repArcProgress * (1 - smooth(bAnti.start, bAnti.start + 0.5, sec))}
          />
          <LeaderCallout
            targetX={n1X - 30}
            targetY={n1Y + 4}
            labelX={270}
            labelY={585}
            badge="W=2 · R=2"
            caption="Guaranteed overlap"
            color={SD_PALETTE.mint}
            align="left"
            opacity={quorumActive * (1 - smooth(bAnti.start, bAnti.start + 0.5, sec))}
          />

          {/* Beat 3A: Outage + Hinted Handoff Callouts */}
          <LeaderCallout
            targetX={n3X + 22}
            targetY={n3Y - 26}
            labelX={865}
            labelY={820}
            badge="N3 CRASH"
            caption="Node temporarily down"
            color={SD_PALETTE.coral}
            align="right"
            opacity={outageOn}
          />
          <LeaderCallout
            targetX={n4X + 26}
            targetY={n4Y + 22}
            labelX={760}
            labelY={1155}
            badge="HINT BUFFER"
            caption="Replays on recovery"
            color={SD_PALETTE.amber}
            align="right"
            opacity={handoffOn * (1 - merkleEnter)}
          />

          {/* Beat 3B: Merkle Tree Targeted Sync Callout */}
          <LeaderCallout
            targetX={mtLeaves[2].pos[0] + 24}
            targetY={mtLeaves[2].pos[1] - 10}
            labelX={795}
            labelY={1455}
            badge={merkleHealed > 0.55 ? "O(log K) SYNC" : "1 BRANCH DIFF"}
            caption="Zero full-disk scan"
            color={divColor}
            align="right"
            opacity={merkleDiverge}
          />
        </svg>
      )}

      {/* ===================================================================
          BEAT 4: OPEN HAIRLINE SUMMARY — DYNAMO ARCHITECTURE (ZERO BOXES!)
         =================================================================== */}
      {tradeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 382,
            left: 78,
            right: 78,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 44,
          }}
        >
          {/* Pillar 1: Consistent Ring + VNodes */}
          <div
            style={{
              borderTop: "1.5px solid rgba(147, 197, 232, 0.45)",
              paddingTop: 24,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.cyan,
                }}
              />
              <span
                style={{
                  fontSize: 35,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Consistent Ring + VNodes
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 18,
                  fontWeight: 800,
                  color: SD_PALETTE.bg,
                  backgroundColor: SD_PALETTE.cyan,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                SCALE
              </span>
            </div>
            <div style={{ fontSize: 25, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>Even partitioning</strong> across heterogeneous hardware ·{" "}
              <strong style={{ color: SD_PALETTE.cyan }}>minimal key movement</strong> on node add/remove
            </div>
          </div>

          {/* Pillar 2: Quorum W + R > N + LSM-Tree */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.45)",
              paddingTop: 24,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.mint,
                }}
              />
              <span
                style={{
                  fontSize: 35,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Quorum W + R &gt; N
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 18,
                  fontWeight: 800,
                  color: SD_PALETTE.bg,
                  backgroundColor: SD_PALETTE.mint,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                CONSISTENCY DIAL
              </span>
            </div>
            <div style={{ fontSize: 25, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>Tune strong vs. eventual</strong> per query ·{" "}
              <strong style={{ color: SD_PALETTE.mint }}>LSM-Tree</strong> local engines sustain sequential write speed
            </div>
          </div>

          {/* Pillar 3: Hinted Handoff + Merkle Trees */}
          <div
            style={{
              borderTop: "1.5px solid rgba(230, 199, 122, 0.45)",
              paddingTop: 24,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.amber,
                }}
              />
              <span
                style={{
                  fontSize: 35,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Hinted Handoff + Merkle Trees
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 18,
                  fontWeight: 800,
                  color: SD_PALETTE.bg,
                  backgroundColor: SD_PALETTE.amber,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                SELF-HEALING
              </span>
            </div>
            <div style={{ fontSize: 25, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>Neighbors absorb writes</strong> during outages ·{" "}
              <strong style={{ color: SD_PALETTE.amber }}>O(log K) hash trees</strong> sync diverging keys in ms
            </div>
          </div>

          {/* Crisp Hairline Architectural Rule */}
          <div
            style={{
              borderTop: "1px solid rgba(148, 163, 184, 0.22)",
              paddingTop: 26,
              textAlign: "center",
              fontSize: 26,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.45,
            }}
          >
            Partition with <span style={{ color: SD_PALETTE.cyan }}>VNodes</span> · dial{" "}
            <span style={{ color: SD_PALETTE.mint }}>W + R &gt; N</span> · heal with{" "}
            <span style={{ color: SD_PALETTE.amber }}>Merkle Trees</span>.
          </div>
        </div>
      )}

      {/* Word-synced 1–2 word kinetic captions (zero box chrome!) */}
      <KineticCaption text={activeCaption} accent={captionAccent} y={1575} />

      {/* Source credit cleanly positioned above global @_RishabhSinha handle */}
      <SourceAttribution text={credit} />
    </FluidCanvas>
  );
};

export default DistributedKVScene;
