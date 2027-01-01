import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import {
  BareHeader,
  BeatTiming,
  buildKineticCaptions,
  ConcentricRingNode,
  evalCubicBezier,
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

/** Open cylindrical vector Storage Node matching SystemDesignPrimitives line art (ZERO chunky boxes) */
const StorageCylinderNode: React.FC<{
  cx: number;
  cy: number;
  label: string;
  statusText: string;
  accent: string;
  alertPulse: number;
  sec: number;
  opacity?: number;
}> = ({ cx, cy, label, statusText, accent, alertPulse, sec, opacity = 1 }) => {
  if (opacity <= 0.01) return null;
  const w = 144;
  const rx = w / 2;
  const ry = 22;
  const breathing = 0.25 + 0.25 * Math.sin(sec * (alertPulse > 0.3 ? 11 : 3));

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={opacity}>
      {/* Subtle radial atmosphere */}
      <circle
        r={108 + breathing * 16 + alertPulse * 14}
        fill={accent}
        opacity={0.06 + alertPulse * 0.11}
      />
      {/* Expanding shockwave ring during zombie corruption */}
      {alertPulse > 0.25 && (
        <circle
          r={88 + ((sec * 92) % 72)}
          fill="none"
          stroke={SD_PALETTE.coral}
          strokeWidth={2}
          opacity={alertPulse * Math.max(0, 0.72 - (((sec * 92) % 72) / 72) * 0.72)}
        />
      )}
      {/* 3 clean stacked vector cylinder discs */}
      <path
        d={`M ${-rx} -36 L ${-rx} 38 A ${rx} ${ry} 0 0 0 ${rx} 38 L ${rx} -36`}
        fill="rgba(14, 20, 34, 0.90)"
        stroke={accent}
        strokeWidth={2.4}
      />
      <ellipse
        cx={0}
        cy={-36}
        rx={rx}
        ry={ry}
        fill="rgba(20, 28, 44, 0.96)"
        stroke={accent}
        strokeWidth={2.4}
      />
      <path
        d={`M ${-rx} -10 A ${rx} ${ry} 0 0 0 ${rx} -10`}
        fill="none"
        stroke={accent}
        strokeOpacity={0.55}
        strokeWidth={1.7}
      />
      <path
        d={`M ${-rx} 15 A ${rx} ${ry} 0 0 0 ${rx} 15`}
        fill="none"
        stroke={accent}
        strokeOpacity={0.55}
        strokeWidth={1.7}
      />
      <text y={92} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={26} fontWeight={800}>
        {label}
      </text>
      <text
        y={121}
        textAnchor="middle"
        fill={accent}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={19.5}
        fontWeight={700}
      >
        {statusText}
      </text>
    </g>
  );
};

/** Traveling Monotonic Token Pill along a Bezier trajectory */
const TokenPacket: React.FC<{
  p0: [number, number];
  p1: [number, number];
  p2: [number, number];
  p3: [number, number];
  t: number;
  label: string;
  color: string;
  opacity: number;
}> = ({ p0, p1, p2, p3, t, label, color, opacity }) => {
  if (opacity <= 0.01) return null;
  const clamped = clamp01(t);
  const [x, y] = evalCubicBezier(clamped, p0, p1, p2, p3);
  const w = Math.max(58, label.length * 13 + 22);

  return (
    <g transform={`translate(${x}, ${y})`} opacity={opacity}>
      <circle r={28} fill={color} opacity={0.14} />
      <rect
        x={-w / 2}
        y={-15}
        width={w}
        height={30}
        rx={15}
        fill="#0A0C10"
        stroke={color}
        strokeWidth={2}
      />
      <text
        y={6}
        textAnchor="middle"
        fill={color}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={17}
        fontWeight={800}
      >
        {label}
      </text>
    </g>
  );
};

const DistributedLocksFencingScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 13);
  const bGc = beatRange(beats, "gc_pause_trap", 13, 19);
  const bFence = beatRange(beats, "fencing_tokens", 32, 21);
  const bTrade = beatRange(beats, "tradeoffs", 53, 17);

  const credit =
    manifest?.credits?.[0]?.display_text ||
    "Martin Kleppmann (How to Do Distributed Locking · DDIA Ch. 8)";

  // Master stage transitions
  const inGc = sec >= bGc.start && sec < bFence.start;
  const inFence = sec >= bFence.start && sec < bTrade.start;
  const inTradeoffs = sec >= bTrade.start;

  const stageFade = 1 - smooth(bTrade.start - 0.15, bTrade.start + 0.65, sec);
  const tradeFade = smooth(bTrade.start + 0.05, bTrade.start + 0.85, sec);

  // =========================================================================
  // BEAT 1 (prompt): Competing workers -> Redis TTL lock enters
  // =========================================================================
  const redisEnter = smooth(bPrompt.start + bPrompt.dur * 0.36, bPrompt.start + bPrompt.dur * 0.56, sec);
  const raceActive = 1 - redisEnter;

  // =========================================================================
  // BEAT 2 (gc_pause_trap): W1 GC freeze -> TTL drains -> W2 writes -> Zombie collision
  // =========================================================================
  const gcFrac = inGc ? clamp01((sec - bGc.start) / Math.max(1, bGc.dur)) : sec >= bFence.start ? 1 : 0;
  const w1Frozen =
    inGc
      ? smooth(0.08, 0.18, gcFrac) * (1 - smooth(0.66, 0.74, gcFrac))
      : 0;
  const ttlDrain =
    sec < bGc.start
      ? 1
      : inGc
      ? gcFrac < 0.42
        ? clamp01(1 - smooth(0.10, 0.39, gcFrac))
        : smooth(0.42, 0.52, gcFrac)
      : 1;
  const leaseExpiredFlash =
    inGc ? smooth(0.35, 0.40, gcFrac) * (1 - smooth(0.47, 0.54, gcFrac)) : 0;
  const w2HasLockGc = inGc ? smooth(0.42, 0.52, gcFrac) : 0;
  const w2WroteGc = inGc ? smooth(0.55, 0.65, gcFrac) : 0;
  const zombieWake = inGc ? smooth(0.68, 0.76, gcFrac) : 0;
  const zombieImpact = inGc ? smooth(0.77, 0.85, gcFrac) : 0;

  // =========================================================================
  // BEAT 3 (fencing_tokens): etcd/ZK issues #33 & #34 -> Storage Gate rejects #33 < #34
  // =========================================================================
  const ftFrac = inFence ? clamp01((sec - bFence.start) / Math.max(1, bFence.dur)) : 0;
  const fenceEnter = smooth(bFence.start, bFence.start + 0.9, sec) * (1 - tradeFade);
  const gateEnter = inFence ? smooth(0.08, 0.22, ftFrac) : 0;
  const tok33Issued = inFence ? smooth(0.18, 0.32, ftFrac) : 0;
  const tok34Issued = inFence ? smooth(0.34, 0.48, ftFrac) : 0;
  const w2PassGate = inFence ? smooth(0.46, 0.62, ftFrac) : 0;
  const gateMax34 = inFence ? smooth(0.54, 0.62, ftFrac) : 0;
  const zombie33Attack = inFence ? smooth(0.64, 0.74, ftFrac) : 0;
  const zombie33Blocked = inFence ? smooth(0.74, 0.82, ftFrac) : 0;

  // =========================================================================
  // NODE GEOMETRY (spacious, open vertical flow on 1080x1920)
  // =========================================================================
  const w1X = 265;
  const w1Y = 520;
  const w2X = 815;
  const w2Y = 520;
  const lockX = 540;
  const lockY = 845;
  const gateX = 540;
  const gateY = 1085;
  const dbX = 540;
  const dbY = 1295;

  // =========================================================================
  // DERIVED NODE TELEMETRY
  // =========================================================================
  // Worker 1
  let w1Color = SD_PALETTE.cyan;
  let w1Sub = "BOOKING SEAT #42";
  let w1Prog = 0.65 + 0.25 * Math.sin(sec * 3);
  let w1ProgLbl = "CONCURRENT";

  if (sec < bGc.start && redisEnter > 0.4) {
    w1Color = SD_PALETTE.mint;
    w1Sub = "LOCK HELD · W1";
    w1Prog = 1;
    w1ProgLbl = "LEASE ACTIVE";
  } else if (inGc) {
    if (zombieWake > 0.3) {
      w1Color = SD_PALETTE.coral;
      w1Sub = "W1 AWAKE · STALE";
      w1Prog = 1;
      w1ProgLbl = "ZOMBIE WRITE";
    } else if (w1Frozen > 0.2) {
      w1Color = SD_PALETTE.coral;
      w1Sub = "GC PAUSE · 12s";
      w1Prog = clamp01((gcFrac - 0.1) / 0.58);
      w1ProgLbl = "STOP-THE-WORLD";
    } else {
      w1Color = SD_PALETTE.mint;
      w1Sub = "LOCK HELD · W1";
      w1Prog = 1;
      w1ProgLbl = "LEASE ACTIVE";
    }
  } else if (inFence) {
    if (zombie33Attack > 0.2) {
      w1Color = SD_PALETTE.coral;
      w1Sub = "STALE WRITE · #33";
      w1Prog = 0.33;
      w1ProgLbl = "REJECTED";
    } else if (tok33Issued > 0.3) {
      w1Color = SD_PALETTE.amber;
      w1Sub = "TOKEN #33";
      w1Prog = 0.5;
      w1ProgLbl = "GC PAUSED";
    } else {
      w1Color = SD_PALETTE.cyan;
      w1Sub = "REQUEST LOCK";
      w1Prog = 0.4;
      w1ProgLbl = "WAITING";
    }
  }

  // Worker 2
  let w2Color = SD_PALETTE.cyan;
  let w2Sub = "BOOKING SEAT #42";
  let w2Prog = 0.65 + 0.25 * Math.cos(sec * 3);
  let w2ProgLbl = "CONCURRENT";

  if (sec < bGc.start && redisEnter > 0.4) {
    w2Color = SD_PALETTE.muted;
    w2Sub = "BLOCKED BY LOCK";
    w2Prog = 0.15;
    w2ProgLbl = "WAITING";
  } else if (inGc) {
    if (w2HasLockGc > 0.4) {
      w2Color = SD_PALETTE.mint;
      w2Sub = w2WroteGc > 0.5 ? "WRITE COMMITTED" : "LOCK HELD · W2";
      w2Prog = 1;
      w2ProgLbl = "VALID LEASE";
    } else {
      w2Color = SD_PALETTE.muted;
      w2Sub = "WAITING FOR TTL";
      w2Prog = 0.2;
      w2ProgLbl = "POLLING";
    }
  } else if (inFence) {
    if (w2PassGate > 0.4) {
      w2Color = SD_PALETTE.mint;
      w2Sub = "TOKEN #34 · SAFE";
      w2Prog = 1;
      w2ProgLbl = "COMMITTED";
    } else if (tok34Issued > 0.3) {
      w2Color = SD_PALETTE.amber;
      w2Sub = "TOKEN #34";
      w2Prog = 0.85;
      w2ProgLbl = "NEWEST LEASE";
    } else {
      w2Color = SD_PALETTE.muted;
      w2Sub = "NEXT ACQUIRE";
      w2Prog = 0.25;
      w2ProgLbl = "STANDBY";
    }
  }

  // Lock Service center ring (Redis TTL -> etcd/ZK Monotonic)
  let lockLabel = "REDIS LOCK";
  let lockSub = "MUTEX · W1";
  let lockColor = SD_PALETTE.mint;
  let lockProgress = ttlDrain;
  let lockProgLbl = "TTL 10.0s";

  if (inGc) {
    if (leaseExpiredFlash > 0.25) {
      lockColor = SD_PALETTE.coral;
      lockSub = "LEASE EXPIRED";
      lockProgLbl = "TTL 0.0s";
    } else if (w2HasLockGc > 0.4) {
      lockColor = SD_PALETTE.mint;
      lockSub = "OWNER · W2";
      lockProgLbl = "TTL 10.0s";
    } else {
      const rem = Math.max(0, 10 * ttlDrain);
      lockColor = rem < 3.5 ? SD_PALETTE.coral : rem < 6.5 ? SD_PALETTE.amber : SD_PALETTE.mint;
      lockSub = "OWNER · W1 (STALLED)";
      lockProgLbl = `TTL ${rem.toFixed(1)}s`;
    }
  } else if (inFence) {
    lockLabel = "ETCD · ZK";
    lockColor = SD_PALETTE.amber;
    lockProgress = tok34Issued > 0.3 ? 1 : tok33Issued > 0.3 ? 0.55 : 0.25;
    lockSub = tok34Issued > 0.3 ? "ISSUED #33 → #34" : tok33Issued > 0.3 ? "ISSUED #33" : "MONOTONIC LOG";
    lockProgLbl = tok34Issued > 0.3 ? "NEXT: #35" : "STRICTLY +1";
  }

  // Storage cylinder status
  let storageAccent = SD_PALETTE.amber;
  let storageStatus = "RACE · 2 WRITERS";
  let storageAlert = 0;

  if (sec < bGc.start && redisEnter > 0.45) {
    storageAccent = SD_PALETTE.mint;
    storageStatus = "SERIALIZED · 1 WRITER";
  } else if (inGc) {
    if (zombieImpact > 0.3) {
      storageAccent = SD_PALETTE.coral;
      storageStatus = "CORRUPTED · W1 OVERWROTE W2";
      storageAlert = zombieImpact;
    } else if (w2WroteGc > 0.4) {
      storageAccent = SD_PALETTE.mint;
      storageStatus = "BOOKED · WORKER 2";
    } else {
      storageAccent = SD_PALETTE.cyan;
      storageStatus = "IDLE · 1 SEAT LEFT";
    }
  } else if (inFence) {
    if (gateMax34 > 0.4) {
      storageAccent = SD_PALETTE.mint;
      storageStatus = "PROTECTED · MAX TOKEN #34";
    } else {
      storageAccent = SD_PALETTE.amber;
      storageStatus = "ENFORCING TOKEN ORDER";
    }
  }

  // =========================================================================
  // DYNAMIC BARE HEADER COPY
  // =========================================================================
  let headerEyebrow = "SYSTEM DESIGN · DISTRIBUTED LOCKS";
  let headerTitle = "One Seat, Two Workers";
  let headerSub = "Add a 10s Redis TTL lock so only one worker touches storage";
  let headerAccent = redisEnter > 0.5 ? SD_PALETTE.mint : SD_PALETTE.cyan;

  if (inGc) {
    if (zombieWake > 0.3) {
      headerEyebrow = "FAILURE MODE · ZOMBIE WRITE";
      headerTitle = "Silent State Corruption";
      headerSub = "Worker 1 wakes up thinking it owns the lock and overwrites Worker 2";
      headerAccent = SD_PALETTE.coral;
    } else {
      headerEyebrow = "SENIOR TRAP · STOP-THE-WORLD GC";
      headerTitle = "The 12-Second Pause";
      headerSub = "Worker 1 freezes longer than its 10s lease · Worker 2 legally takes over";
      headerAccent = SD_PALETTE.coral;
    }
  } else if (inFence) {
    if (zombie33Blocked > 0.25) {
      headerEyebrow = "STORAGE GUARD · MONOTONIC ORDER";
      headerTitle = "Zombie Write Stopped Cold";
      headerSub = "Storage remembers token #34 and rejects stale token #33 automatically";
      headerAccent = SD_PALETTE.amber;
    } else {
      headerEyebrow = "THE FIX · FENCING TOKENS";
      headerTitle = "Strictly Increasing Tokens";
      headerSub = "etcd / ZooKeeper issues #33, then #34 — every write carries its token";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (inTradeoffs) {
    headerEyebrow = "INTERVIEW TRADEOFF · LOCK PURPOSE";
    headerTitle = "Efficiency vs. Correctness";
    headerSub = "Never rely on a TTL lease alone when overlap corrupts data";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient canvas glow
  const bgAccent =
    zombieImpact > 0.2 || (inGc && w1Frozen > 0.3)
      ? SD_PALETTE.coral
      : inFence
      ? SD_PALETTE.amber
      : inTradeoffs
      ? SD_PALETTE.amber
      : redisEnter > 0.4
      ? SD_PALETTE.mint
      : SD_PALETTE.cyan;

  // Kinetic caption accent
  const captionAccent = /trap|freezes|twelve|expires|corrupting|zombie|rejects|lower/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /fencing|tokens|token|thirty-three|thirty-four|etcd|zookeeper|correctness/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /safely|efficiency|redis|solved/i.test(activeCaption)
    ? SD_PALETTE.mint
    : SD_PALETTE.hero;

  // Deflection pulse animation for Beat 3 blocked #33 packet
  const attackCycle = ((sec * 0.72) % 1 + 1) % 1;
  const hitGateAt = 0.68;
  const zombiePacketT = Math.min(1, attackCycle / hitGateAt);
  const deflectFlash =
    attackCycle >= hitGateAt ? Math.max(0, 1 - (attackCycle - hitGateAt) / (1 - hitGateAt)) : 0;

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.10}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACTS 1–3: LIVE FLUID ARCHITECTURE STAGE (ZERO CHUNKY BOXES!)
         =================================================================== */}
      {stageFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: stageFade }}
        >
          {/* --- A. BEAT 1 EARLY: COMPETING WORKERS -> STORAGE DIRECTLY --- */}
          {raceActive > 0.02 && sec < bGc.start && (
            <g opacity={raceActive}>
              <PhotonConduit
                p0={[w1X + 20, w1Y + 86]}
                p1={[w1X + 10, 880]}
                p2={[dbX - 180, 1080]}
                p3={[dbX - 54, dbY - 58]}
                color={SD_PALETTE.cyan}
                count={7}
                speed={0.76}
                sec={sec}
              />
              <PhotonConduit
                p0={[w2X - 20, w2Y + 86]}
                p1={[w2X - 10, 880]}
                p2={[dbX + 180, 1080]}
                p3={[dbX + 54, dbY - 58]}
                color={SD_PALETTE.amber}
                count={7}
                speed={0.79}
                sec={sec}
              />
            </g>
          )}

          {/* --- B. BEAT 1 LATE & BEAT 2: WORKERS <-> REDIS LOCK <-> STORAGE --- */}
          {redisEnter > 0.02 && !inFence && (
            <g opacity={redisEnter}>
              {/* W1 -> Redis Lock conduit */}
              <PhotonConduit
                p0={[w1X + 58, w1Y + 66]}
                p1={[w1X + 135, 690]}
                p2={[lockX - 135, 730]}
                p3={[lockX - 78, lockY - 72]}
                color={w1Frozen > 0.2 ? SD_PALETTE.coral : SD_PALETTE.mint}
                count={w1Frozen > 0.2 || w2HasLockGc > 0.3 ? 0 : 4}
                speed={0.72}
                sec={sec}
                dashed={w1Frozen > 0.2 || w2HasLockGc > 0.3}
                opacity={w2HasLockGc > 0.4 ? 0.3 : 1}
              />

              {/* W2 -> Redis Lock conduit */}
              <PhotonConduit
                p0={[w2X - 58, w2Y + 66]}
                p1={[w2X - 135, 690]}
                p2={[lockX + 135, 730]}
                p3={[lockX + 78, lockY - 72]}
                color={w2HasLockGc > 0.3 ? SD_PALETTE.mint : SD_PALETTE.muted}
                count={w2HasLockGc > 0.3 ? 5 : 0}
                speed={0.82}
                sec={sec}
                dashed={w2HasLockGc <= 0.3}
                opacity={w2HasLockGc > 0.3 ? 1 : 0.45}
              />

              {/* Valid authorized write path: Lock -> Storage */}
              <PhotonConduit
                p0={[lockX, lockY + 108]}
                p1={[lockX, 1040]}
                p2={[dbX, 1140]}
                p3={[dbX, dbY - 60]}
                color={SD_PALETTE.mint}
                count={inGc ? (w2HasLockGc > 0.3 ? 6 : 0) : 5}
                speed={0.82}
                sec={sec}
                opacity={inGc && w2HasLockGc < 0.3 ? 0.22 : 1}
                dashed={inGc && w2HasLockGc < 0.3}
              />

              {/* BEAT 2 CLIMAX: W1 ZOMBIE WRITE BYPASSES LOCK STRAIGHT INTO STORAGE! */}
              {zombieWake > 0.02 && (
                <g opacity={zombieWake}>
                  <PhotonConduit
                    p0={[w1X - 24, w1Y + 86]}
                    p1={[115, 860]}
                    p2={[185, 1160]}
                    p3={[dbX - 68, dbY - 18]}
                    color={SD_PALETTE.coral}
                    count={8}
                    speed={1.08}
                    sec={sec}
                    strokeWidth={3.2}
                    particleRadius={8}
                  />
                  {/* Collision crosshairs at Storage impact */}
                  {zombieImpact > 0.1 && (
                    <g transform={`translate(${dbX - 68}, ${dbY - 18})`} opacity={zombieImpact}>
                      <circle r={18 + 8 * Math.sin(sec * 16)} fill={SD_PALETTE.coral} opacity={0.28} />
                      <line x1={-14} y1={-14} x2={14} y2={14} stroke={SD_PALETTE.coral} strokeWidth={3} />
                      <line x1={14} y1={-14} x2={-14} y2={14} stroke={SD_PALETTE.coral} strokeWidth={3} />
                    </g>
                  )}
                </g>
              )}
            </g>
          )}

          {/* --- C. BEAT 3: ETCD / ZK FENCING TOKENS & OPTICAL STORAGE GATE --- */}
          {inFence && (
            <g opacity={fenceEnter}>
              {/* Token #33 issuance wire: ETCD -> W1 */}
              <PhotonConduit
                p0={[lockX - 78, lockY - 72]}
                p1={[lockX - 135, 725]}
                p2={[w1X + 135, 685]}
                p3={[w1X + 58, w1Y + 66]}
                color={SD_PALETTE.amber}
                count={tok33Issued > 0.1 && tok34Issued < 0.7 ? 2 : 0}
                speed={0.62}
                sec={sec}
                dashed
                opacity={0.75}
              />

              {/* Token #34 issuance wire: ETCD -> W2 */}
              <PhotonConduit
                p0={[lockX + 78, lockY - 72]}
                p1={[lockX + 135, 725]}
                p2={[w2X - 135, 685]}
                p3={[w2X - 58, w2Y + 66]}
                color={SD_PALETTE.amber}
                count={tok34Issued > 0.1 ? 3 : 0}
                speed={0.72}
                sec={sec}
                opacity={tok34Issued > 0.1 ? 0.95 : 0.3}
              />

              {/* W2 valid write (#34) -> Storage Gate -> Storage */}
              <PhotonConduit
                p0={[w2X + 18, w2Y + 86]}
                p1={[925, 815]}
                p2={[780, 1025]}
                p3={[gateX + 58, gateY - 12]}
                color={SD_PALETTE.mint}
                count={w2PassGate > 0.1 ? 5 : 0}
                speed={0.82}
                sec={sec}
                opacity={w2PassGate > 0.05 ? 1 : 0.2}
              />

              {/* Passing #34 badge on W2 -> Gate curve */}
              {w2PassGate > 0.05 && (
                <TokenPacket
                  p0={[w2X + 18, w2Y + 86]}
                  p1={[925, 815]}
                  p2={[780, 1025]}
                  p3={[gateX + 58, gateY - 12]}
                  t={((sec * 0.55) % 1 + 1) % 1}
                  label="#34"
                  color={SD_PALETTE.mint}
                  opacity={w2PassGate}
                />
              )}

              {/* Gate -> Storage (authorized #34 writes ONLY!) */}
              <PhotonConduit
                p0={[gateX, gateY + 52]}
                p1={[gateX, 1170]}
                p2={[dbX, 1205]}
                p3={[dbX, dbY - 60]}
                color={SD_PALETTE.mint}
                count={gateMax34 > 0.2 ? 4 : 0}
                speed={0.85}
                sec={sec}
                opacity={gateMax34 > 0.2 ? 1 : 0.25}
              />

              {/* W1 stale zombie write (#33) -> BLOCKED COLD at Optical Storage Gate! */}
              {zombie33Attack > 0.02 && (
                <g opacity={zombie33Attack}>
                  {/* Hairline trajectory stopping strictly at the gate rim */}
                  <path
                    d={`M ${w1X - 18} ${w1Y + 86} C 155 815, 300 1025, ${gateX - 66} ${gateY - 12}`}
                    fill="none"
                    stroke={SD_PALETTE.coral}
                    strokeOpacity={0.34}
                    strokeWidth={2.4}
                    strokeDasharray="7 9"
                  />
                  {/* Traveling stale #33 token packet that halts at gate */}
                  <TokenPacket
                    p0={[w1X - 18, w1Y + 86]}
                    p1={[155, 815]}
                    p2={[300, 1025]}
                    p3={[gateX - 70, gateY - 14]}
                    t={zombiePacketT}
                    label="#33"
                    color={SD_PALETTE.coral}
                    opacity={attackCycle < hitGateAt + 0.14 ? 1 : 0.2}
                  />
                  {/* Optical Shield Deflection Arc on left edge of Gate */}
                  <path
                    d={`M ${gateX - 62} ${gateY - 46} A 64 64 0 0 0 ${gateX - 62} ${gateY + 46}`}
                    fill="none"
                    stroke={SD_PALETTE.coral}
                    strokeWidth={3.6}
                    strokeLinecap="round"
                    opacity={0.45 + deflectFlash * 0.55}
                  />
                  {/* Deflected spark particles bouncing away from gate */}
                  {deflectFlash > 0.05 &&
                    [-1, 0, 1].map((dir) => {
                      const spread = (1 - deflectFlash) * 46;
                      return (
                        <circle
                          key={dir}
                          cx={gateX - 72 - spread}
                          cy={gateY - 12 + dir * spread * 0.7}
                          r={4.2 * deflectFlash}
                          fill={SD_PALETTE.coral}
                          opacity={deflectFlash}
                        />
                      );
                    })}
                </g>
              )}

              {/* Optical Storage Gate Iris at (gateX, gateY) */}
              {gateEnter > 0.02 && (
                <g
                  transform={`translate(${gateX}, ${gateY}) scale(${0.86 + 0.14 * gateEnter})`}
                  opacity={gateEnter}
                >
                  <circle r={68} fill={SD_PALETTE.amber} opacity={0.08} />
                  <circle
                    r={54}
                    fill="rgba(10, 12, 16, 0.94)"
                    stroke={gateMax34 > 0.3 ? SD_PALETTE.amber : SD_PALETTE.muted}
                    strokeWidth={2.6}
                  />
                  <circle
                    r={43}
                    fill="none"
                    stroke={SD_PALETTE.amber}
                    strokeOpacity={0.42}
                    strokeWidth={1.4}
                    strokeDasharray="6 6"
                    transform={`rotate(${sec * 32})`}
                  />
                  <text
                    y={-7}
                    textAnchor="middle"
                    fill={SD_PALETTE.muted}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={13.5}
                    fontWeight={700}
                    letterSpacing="0.08em"
                  >
                    GATE MAX
                  </text>
                  <text
                    y={20}
                    textAnchor="middle"
                    fill={SD_PALETTE.amber}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={25}
                    fontWeight={800}
                  >
                    {gateMax34 > 0.3 ? "#34" : tok33Issued > 0.3 ? "#33" : "#32"}
                  </text>
                </g>
              )}
            </g>
          )}

          {/* --- D. ICONIC OPEN NODES (Zero Rectangular Flowchart Boxes!) --- */}

          {/* 1. Worker 1 Concentric Ring Node (top-left) */}
          <ConcentricRingNode
            cx={w1X}
            cy={w1Y}
            radius={86}
            label="WORKER 1"
            sublabel={w1Sub}
            ringColor={w1Color}
            progress={w1Prog}
            progressLabel={w1ProgLbl}
            pulse={zombieWake > 0.2 || w1Frozen > 0.2 ? 0.5 + 0.5 * Math.sin(sec * 8) : 0.15}
          />

          {/* Pause bars overlay when Worker 1 is frozen in GC pause */}
          {w1Frozen > 0.1 && (
            <g transform={`translate(${w1X}, ${w1Y - 66})`} opacity={w1Frozen}>
              <rect x={-9} y={-10} width={6} height={20} rx={2} fill={SD_PALETTE.coral} />
              <rect x={3} y={-10} width={6} height={20} rx={2} fill={SD_PALETTE.coral} />
            </g>
          )}

          {/* 2. Worker 2 Concentric Ring Node (top-right) */}
          <ConcentricRingNode
            cx={w2X}
            cy={w2Y}
            radius={86}
            label="WORKER 2"
            sublabel={w2Sub}
            ringColor={w2Color}
            progress={w2Prog}
            progressLabel={w2ProgLbl}
            pulse={w2HasLockGc > 0.3 || w2PassGate > 0.3 ? 0.4 + 0.35 * Math.sin(sec * 5) : 0.12}
          />

          {/* 3. Lock Service Concentric Ring Node (center: Redis TTL -> etcd/ZK) */}
          <ConcentricRingNode
            cx={lockX}
            cy={lockY}
            radius={104}
            label={lockLabel}
            sublabel={lockSub}
            ringColor={lockColor}
            progress={lockProgress}
            progressLabel={lockProgLbl}
            pulse={leaseExpiredFlash > 0.2 ? 0.8 : inFence ? 0.25 + 0.2 * Math.sin(sec * 3) : 0.2}
            opacity={Math.max(redisEnter, inFence ? 1 : 0)}
            scale={0.88 + 0.12 * Math.max(redisEnter, inFence ? 1 : 0)}
          />

          {/* 4. Storage Open Cylindrical Disc Node (bottom) */}
          <StorageCylinderNode
            cx={dbX}
            cy={dbY}
            label="STORAGE · SEAT #42"
            statusText={storageStatus}
            accent={storageAccent}
            alertPulse={storageAlert}
            sec={sec}
          />

          {/* --- E. ORTHOGONAL HAIRLINE LEADER-LINE CALLOUTS --- */}

          {/* Beat 1 Callout: Redis TTL Lock */}
          <LeaderCallout
            targetX={lockX + 106}
            targetY={lockY - 14}
            labelX={775}
            labelY={785}
            badge="TTL · 10.0s"
            caption="Auto-release on crash"
            color={SD_PALETTE.mint}
            align="right"
            opacity={redisEnter * (sec >= bGc.start ? 0 : 1)}
          />

          {/* Beat 2 Callouts: GC Freeze -> W2 Acquires -> Zombie Write */}
          <LeaderCallout
            targetX={w1X - 18}
            targetY={w1Y + 90}
            labelX={295}
            labelY={725}
            badge="GC PAUSE · 12s"
            caption="Longer than 10s TTL"
            color={SD_PALETTE.coral}
            align="left"
            opacity={w1Frozen}
          />
          <LeaderCallout
            targetX={w2X + 10}
            targetY={w2Y + 90}
            labelX={775}
            labelY={725}
            badge="LEASE · W2"
            caption="Valid lock, safe write"
            color={SD_PALETTE.mint}
            align="right"
            opacity={w2HasLockGc * (1 - zombieImpact * 0.35)}
          />
          <LeaderCallout
            targetX={dbX - 72}
            targetY={dbY - 18}
            labelX={295}
            labelY={1180}
            badge="ZOMBIE WRITE"
            caption="W1 overwrites W2 silently"
            color={SD_PALETTE.coral}
            align="left"
            opacity={zombieImpact}
          />

          {/* Beat 3 Callouts: Storage Gate Rejects #33 < #34 */}
          <LeaderCallout
            targetX={gateX - 64}
            targetY={gateY}
            labelX={312}
            labelY={1075}
            badge="REJECT #33 < #34"
            caption="Stale token stopped cold"
            color={SD_PALETTE.coral}
            align="left"
            opacity={zombie33Blocked}
          />
          <LeaderCallout
            targetX={gateX + 60}
            targetY={gateY}
            labelX={768}
            labelY={1075}
            badge="MAX TOKEN #34"
            caption="Storage enforces order"
            color={SD_PALETTE.amber}
            align="right"
            opacity={gateMax34}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN EDITORIAL HAIRLINE TRADEOFF VIEW (ZERO CHUNKY BOXES!)
         =================================================================== */}
      {tradeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 390,
            left: 78,
            right: 78,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 54,
          }}
        >
          {/* Option 1: Efficiency Lock */}
          <div
            style={{
              borderTop: "1.5px solid rgba(147, 197, 232, 0.45)",
              paddingTop: 28,
              display: "flex",
              flexDirection: "column",
              gap: 14,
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
                  fontSize: 38,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Efficiency Lock
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 700,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.cyan,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                REDIS TTL
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Prevents duplicate work</strong> (fast,
              low latency) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Rare overlap</strong> if GC pauses
              outlast TTL
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 21,
                color: "rgba(147, 197, 232, 0.88)",
                paddingLeft: 30,
              }}
            >
              Safe when overlap is harmless: cache rebuilds, dedup jobs
            </div>
          </div>

          {/* Option 2: Correctness Lock */}
          <div
            style={{
              borderTop: "1.5px solid rgba(230, 199, 122, 0.48)",
              paddingTop: 28,
              display: "flex",
              flexDirection: "column",
              gap: 14,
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
                  fontSize: 38,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Correctness Lock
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
                ETCD / ZK + FENCING
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Strictly ordered writes</strong>{" "}
              (storage rejects stale tokens) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Storage must check</strong> token
              monotonicity
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 21,
                color: "rgba(230, 199, 122, 0.90)",
                paddingLeft: 30,
              }}
            >
              Mandatory for: billing, inventory, seat booking, ledgers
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
            A lock alone cannot stop a paused client — pair{" "}
            <span style={{ color: SD_PALETTE.amber }}>Fencing Tokens</span> with{" "}
            <span style={{ color: SD_PALETTE.mint }}>Storage Validation</span>.
          </div>
        </div>
      )}

      {/* Word-synced 1–2 word kinetic captions (zero box chrome) */}
      <KineticCaption text={activeCaption} accent={captionAccent} y={1575} />

      {/* Source credit cleanly above global @_RishabhSinha handle */}
      <SourceAttribution text={credit} />
    </FluidCanvas>
  );
};

export default DistributedLocksFencingScene;
