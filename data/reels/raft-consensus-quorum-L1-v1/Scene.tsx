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

/** Build a smooth cubic Bezier between two node centers, trimmed to their outer ring radius */
function curveBetween(
  a: [number, number],
  b: [number, number],
  bend = 0,
  trimStart = 76,
  trimEnd = 76
): {
  p0: [number, number];
  p1: [number, number];
  p2: [number, number];
  p3: [number, number];
} {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dist = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / dist;
  const uy = dy / dist;
  const nx = -uy;
  const ny = ux;

  const p0: [number, number] = [a[0] + ux * trimStart, a[1] + uy * trimStart];
  const p3: [number, number] = [b[0] - ux * trimEnd, b[1] - uy * trimEnd];
  const p1: [number, number] = [
    p0[0] + (p3[0] - p0[0]) * 0.34 + nx * bend,
    p0[1] + (p3[1] - p0[1]) * 0.34 + ny * bend,
  ];
  const p2: [number, number] = [
    p0[0] + (p3[0] - p0[0]) * 0.66 + nx * bend,
    p0[1] + (p3[1] - p0[1]) * 0.66 + ny * bend,
  ];
  return { p0, p1, p2, p3 };
}

type NodeVisualRole = "leader" | "candidate" | "follower" | "crashed" | "stale";

interface ClusterNodeRingProps {
  cx: number;
  cy: number;
  idLabel: string;
  role: NodeVisualRole;
  termLabel: string;
  subText: string;
  ringColor: string;
  timeoutProgress?: number; // 0..1 radial countdown ring when election timers run
  timeoutColor?: string;
  showTimeoutRing?: boolean;
  voteCheck?: boolean;
  logSynced?: boolean;
  pulse?: number;
  sec: number;
  dimmed?: boolean;
}

/** Circular Raft Cluster Node Ring — Matte Obsidian + Fine Concentric Arcs (Zero Chunky Boxes) */
const ClusterNodeRing: React.FC<ClusterNodeRingProps> = ({
  cx,
  cy,
  idLabel,
  role,
  termLabel,
  subText,
  ringColor,
  timeoutProgress = 0,
  timeoutColor = SD_PALETTE.cyan,
  showTimeoutRing = false,
  voteCheck = false,
  logSynced = false,
  pulse = 0,
  sec,
  dimmed = false,
}) => {
  const r = 64;
  const outerR = 78;
  const outerCirc = 2 * Math.PI * outerR;
  const clampedTimeout = clamp01(timeoutProgress);
  const timeoutDashOffset = outerCirc * (1 - clampedTimeout);
  const isLeader = role === "leader";
  const isCrashed = role === "crashed";
  const isStale = role === "stale";
  const isCandidate = role === "candidate";

  const rippleR = isLeader
    ? r + 14 + ((sec * 42) % 42)
    : isCrashed || isStale
    ? r + 10 + ((sec * 52) % 38)
    : r;
  const rippleOp = isLeader
    ? Math.max(0, 0.36 - (((sec * 42) % 42) / 42) * 0.36)
    : isCrashed || isStale
    ? Math.max(0, 0.45 - (((sec * 52) % 38) / 38) * 0.45)
    : 0;

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={dimmed ? 0.56 : 1}>
      {/* Ambient aura */}
      <circle
        r={r + 24 + pulse * 10}
        fill={ringColor}
        opacity={isLeader || isCandidate ? 0.11 + pulse * 0.05 : isCrashed ? 0.10 : 0.05}
      />

      {/* Expanding heartbeat / alert shockwave ring */}
      {rippleOp > 0.01 && (
        <circle
          r={rippleR}
          fill="none"
          stroke={ringColor}
          strokeWidth={1.6}
          opacity={rippleOp}
        />
      )}

      {/* Leader crown orbit hairline */}
      {isLeader && (
        <circle
          r={r + 13}
          fill="none"
          stroke={ringColor}
          strokeOpacity={0.55}
          strokeWidth={1.5}
          strokeDasharray="6 7"
          transform={`rotate(${sec * 18})`}
        />
      )}

      {/* Randomized Election Timeout Outer Radial Arc */}
      {showTimeoutRing && (
        <g>
          <circle
            r={outerR}
            fill="none"
            stroke="rgba(148, 163, 184, 0.14)"
            strokeWidth={4.5}
          />
          <circle
            r={outerR}
            fill="none"
            stroke={timeoutColor}
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={outerCirc}
            strokeDashoffset={timeoutDashOffset}
            transform="rotate(-90)"
          />
        </g>
      )}

      {/* Inner matte obsidian disc */}
      <circle
        r={r - 4}
        fill="rgba(12, 16, 24, 0.94)"
        stroke={isCrashed ? SD_PALETTE.coral : "rgba(148, 163, 184, 0.22)"}
        strokeOpacity={isCrashed ? 0.45 : 1}
        strokeWidth={1.4}
      />

      {/* Main status ring */}
      <circle
        r={r}
        fill="none"
        stroke={ringColor}
        strokeWidth={isLeader || isCandidate ? 4.4 : 2.6}
        strokeDasharray={isCrashed ? "7 7" : isStale ? "10 5" : undefined}
        strokeOpacity={isCrashed ? 0.78 : 0.95}
      />

      {/* Subtle crash diagonal slash marks when offline */}
      {isCrashed && (
        <g stroke={SD_PALETTE.coral} strokeWidth={1.6} strokeOpacity={0.35}>
          <line x1={-36} y1={-36} x2={36} y2={36} />
          <line x1={36} y1={-36} x2={-36} y2={36} />
        </g>
      )}

      {/* Node ID */}
      <text
        y={-15}
        textAnchor="middle"
        fill={isCrashed ? SD_PALETTE.coral : SD_PALETTE.hero}
        fontSize={25}
        fontWeight={800}
        letterSpacing="0.03em"
      >
        {idLabel}
      </text>

      {/* Role / Status */}
      <text
        y={9}
        textAnchor="middle"
        fill={ringColor}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={13.5}
        fontWeight={700}
        letterSpacing="0.06em"
      >
        {subText}
      </text>

      {/* Term tag inside lower arc */}
      <text
        y={32}
        textAnchor="middle"
        fill={SD_PALETTE.muted}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={14}
        fontWeight={600}
      >
        {termLabel}
      </text>

      {/* Small floating Vote / Commit Checkdot on upper-right rim */}
      {(voteCheck || logSynced) && (
        <g transform={`translate(${r * 0.74}, ${-r * 0.74})`}>
          <circle
            r={13}
            fill={SD_PALETTE.bg}
            stroke={logSynced ? SD_PALETTE.mint : SD_PALETTE.amber}
            strokeWidth={2}
          />
          <path
            d="M -5 0 L -1.5 3.8 L 5.5 -4"
            fill="none"
            stroke={logSynced ? SD_PALETTE.mint : SD_PALETTE.amber}
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </g>
  );
};

const RaftConsensusQuorumScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 14);
  const bElection = beatRange(beats, "election", 14, 22);
  const bLog = beatRange(beats, "log_replication", 36, 20);
  const bTrade = beatRange(beats, "tradeoffs", 56, 14);

  const credit =
    manifest?.credits?.[0]?.display_text ||
    "Ongaro & Ousterhout (Raft, USENIX ATC 2014) · DDIA";

  // Global cross-fade into Act 4 Tradeoffs
  const inTradeoffs = sec >= bTrade.start;
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.85, sec);
  const stageFade = 1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec);

  // Beat 1 sub-phases: healthy leader -> N1 crash -> split-brain threat
  const n1Crashed = sec >= bPrompt.start + bPrompt.dur * 0.24 && sec < bLog.start + bLog.dur * 0.52;
  const crashEnter = smooth(
    bPrompt.start + bPrompt.dur * 0.22,
    bPrompt.start + bPrompt.dur * 0.30,
    sec
  );
  const splitThreat =
    sec < bElection.start
      ? smooth(bPrompt.start + bPrompt.dur * 0.54, bPrompt.start + bPrompt.dur * 0.66, sec)
      : 1 - smooth(bElection.start, bElection.start + 0.6, sec);

  // Beat 2 sub-phases: randomized timeouts -> N2 candidate + RequestVote -> 3/5 golden majority
  const eFrac = clamp01((sec - bElection.start) / Math.max(1, bElection.dur));
  const inElection = sec >= bElection.start && sec < bLog.start;
  const timersActive =
    sec >= bElection.start + bElection.dur * 0.04 &&
    sec < bElection.start + bElection.dur * 0.68;

  // Individual randomized timeout countdowns (N2 expires first at eFrac = 0.36!)
  const timerPhase = clamp01((eFrac - 0.06) / 0.30);
  const n2TimeoutRem = clamp01(1 - timerPhase);
  const n5TimeoutRem = clamp01(1 - timerPhase * 0.72);
  const n3TimeoutRem = clamp01(1 - timerPhase * 0.62);
  const n4TimeoutRem = clamp01(1 - timerPhase * 0.53);

  const n2Candidate =
    sec >= bElection.start + bElection.dur * 0.36 &&
    sec < bElection.start + bElection.dur * 0.74;
  const reqVoteFlow =
    sec >= bElection.start + bElection.dur * 0.40 && sec < bLog.start
      ? smooth(bElection.start + bElection.dur * 0.40, bElection.start + bElection.dur * 0.48, sec) *
        (1 - smooth(bElection.start + bElection.dur * 0.80, bElection.start + bElection.dur * 0.90, sec))
      : 0;
  const voteYesFlow =
    sec >= bElection.start + bElection.dur * 0.56 && sec < bLog.start
      ? smooth(bElection.start + bElection.dur * 0.56, bElection.start + bElection.dur * 0.64, sec) *
        (1 - smooth(bElection.start + bElection.dur * 0.84, bElection.start + bElection.dur * 0.94, sec))
      : 0;
  const n2Elected = sec >= bElection.start + bElection.dur * 0.70;
  const electedFade = smooth(
    bElection.start + bElection.dur * 0.68,
    bElection.start + bElection.dur * 0.78,
    sec
  );

  // Vote count progression during Beat 2
  const voteCount =
    sec < bElection.start + bElection.dur * 0.36
      ? 0
      : sec < bElection.start + bElection.dur * 0.60
      ? 1
      : sec < bElection.start + bElection.dur * 0.68
      ? 2
      : 3;

  // Beat 3 sub-phases: Client write -> AppendEntries fan-out -> 3/5 Commit -> Old N1 returns stale T1 -> steps down
  const lFrac = clamp01((sec - bLog.start) / Math.max(1, bLog.dur));
  const inLog = sec >= bLog.start && sec < bTrade.start;
  const clientWriteFade = inLog
    ? smooth(bLog.start + 0.3, bLog.start + 1.1, sec) *
      (1 - smooth(bLog.start + bLog.dur * 0.52, bLog.start + bLog.dur * 0.62, sec))
    : 0;
  const appendFlow = inLog
    ? smooth(bLog.start + bLog.dur * 0.12, bLog.start + bLog.dur * 0.20, sec) *
      (1 - smooth(bLog.start + bLog.dur * 0.50, bLog.start + bLog.dur * 0.60, sec))
    : 0;
  const ackFlow = inLog
    ? smooth(bLog.start + bLog.dur * 0.28, bLog.start + bLog.dur * 0.35, sec) *
      (1 - smooth(bLog.start + bLog.dur * 0.52, bLog.start + bLog.dur * 0.62, sec))
    : 0;
  const logCommitted = sec >= bLog.start + bLog.dur * 0.38;
  const commitFade = smooth(
    bLog.start + bLog.dur * 0.36,
    bLog.start + bLog.dur * 0.45,
    sec
  );

  // Stale old leader N1 returns at lFrac = 0.52, sees Term 2 at lFrac = 0.72, steps down by 0.80
  const staleReturns =
    sec >= bLog.start + bLog.dur * 0.52 && sec < bLog.start + bLog.dur * 0.78;
  const staleReturnFade = inLog
    ? smooth(bLog.start + bLog.dur * 0.52, bLog.start + bLog.dur * 0.58, sec)
    : 0;
  const stepDownActive = sec >= bLog.start + bLog.dur * 0.76;
  const termChallengeFlow = inLog
    ? smooth(bLog.start + bLog.dur * 0.62, bLog.start + bLog.dur * 0.68, sec) *
      (1 - smooth(bLog.start + bLog.dur * 0.86, bLog.start + bLog.dur * 0.94, sec))
    : 0;
  const stepDownFade = smooth(
    bLog.start + bLog.dur * 0.75,
    bLog.start + bLog.dur * 0.83,
    sec
  );

  // Pentagon coordinates (centered at 540, 905; radius 285 -> wide negative space)
  const center: [number, number] = [540, 905];
  const pentR = 285;
  const nodes: Array<{ id: string; pos: [number, number] }> = [0, 1, 2, 3, 4].map((idx) => {
    const angle = (-90 + idx * 72) * (Math.PI / 180);
    return {
      id: `N${idx + 1}`,
      pos: [
        Math.round(center[0] + pentR * Math.cos(angle)),
        Math.round(center[1] + pentR * Math.sin(angle)),
      ],
    };
  });

  const [n1, n2, n3, n4, n5] = nodes;
  const clientPos: [number, number] = [880, 520];

  // Current cluster Term & Quorum telemetry
  const currentTerm = sec >= bElection.start + bElection.dur * 0.36 ? 2 : 1;

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · DISTRIBUTED CONSENSUS";
  let headerTitle = "When the Leader Crashes";
  let headerSub = "5-node cluster · how do survivors elect 1 leader without split-brain?";
  let headerAccent = SD_PALETTE.coral;

  if (inElection) {
    if (!n2Elected) {
      headerEyebrow = "RAFT · LEADER ELECTION";
      headerTitle = "Randomized Timeouts";
      headerSub = "N2 expires first (158 ms) · bumps to Term 2 · requests peer votes";
      headerAccent = SD_PALETTE.amber;
    } else {
      headerEyebrow = "RAFT · QUORUM VOTE";
      headerTitle = "Majority Wins the Term";
      headerSub = "Strict majority (3 of 5) guarantees at most one leader per term";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (inLog) {
    if (lFrac < 0.52) {
      headerEyebrow = "RAFT · LOG REPLICATION";
      headerTitle = "Commit Only on Majority";
      headerSub = "Leader appends locally → AppendEntries fan-out → 3/5 ACK commits";
      headerAccent = SD_PALETTE.mint;
    } else {
      headerEyebrow = "RAFT · PARTITION RECOVERY";
      headerTitle = "Higher Term Wins Instantly";
      headerSub = "Old leader returns with Term 1 → sees Term 2 → steps down";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (inTradeoffs) {
    headerEyebrow = "SYSTEM DESIGN · TRADEOFFS";
    headerTitle = "What Consensus Buys vs. Costs";
    headerSub = "Linearizable safety — paid for in write latency & quorum availability";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient background glow tracks narrative energy
  const bgAccent =
    (sec < bElection.start && n1Crashed) || staleReturns
      ? SD_PALETTE.coral
      : inElection || (inLog && lFrac >= 0.52 && !stepDownActive) || inTradeoffs
      ? SD_PALETTE.amber
      : SD_PALETTE.mint;

  // Compute each node's visual state cleanly
  const n1Role: NodeVisualRole =
    sec < bPrompt.start + bPrompt.dur * 0.24
      ? "leader"
      : n1Crashed
      ? "crashed"
      : staleReturns
      ? "stale"
      : "follower";

  const n1Color =
    n1Role === "leader"
      ? SD_PALETTE.mint
      : n1Role === "crashed" || n1Role === "stale"
      ? SD_PALETTE.coral
      : SD_PALETTE.cyan;

  const n1Sub =
    n1Role === "leader"
      ? "LEADER"
      : n1Role === "crashed"
      ? "OFFLINE"
      : n1Role === "stale"
      ? "STALE LDR"
      : "FOLLOWER";

  const n1Term = n1Role === "follower" ? "TERM 2" : "TERM 1";

  const n2Role: NodeVisualRole = n2Elected
    ? "leader"
    : n2Candidate
    ? "candidate"
    : "follower";

  const n2Color =
    n2Role === "leader"
      ? inLog && lFrac < 0.52
        ? SD_PALETTE.mint
        : SD_PALETTE.amber
      : n2Role === "candidate"
      ? SD_PALETTE.amber
      : SD_PALETTE.cyan;

  const n2Sub =
    n2Role === "leader"
      ? "LEADER"
      : n2Role === "candidate"
      ? "CANDIDATE"
      : timersActive
      ? `${Math.max(0, Math.round(n2TimeoutRem * 158))} ms`
      : "FOLLOWER";

  const n2Term = currentTerm === 2 ? "TERM 2" : "TERM 1";

  const followerSub = (rem: number, baseMs: number, synced: boolean) => {
    if (inLog && synced && logCommitted && lFrac < 0.56) return "ACK · #42";
    if (inElection && timersActive && !n2Elected) return `${Math.max(12, Math.round(rem * baseMs))} ms`;
    return "FOLLOWER";
  };

  const followerColor = (voted: boolean, synced: boolean) => {
    if (inLog && synced && logCommitted) return SD_PALETTE.mint;
    if (inElection && voted && sec >= bElection.start + bElection.dur * 0.56) return SD_PALETTE.amber;
    return SD_PALETTE.cyan;
  };

  const followerTerm = sec >= bElection.start + bElection.dur * 0.56 ? "TERM 2" : "TERM 1";

  // Telemetry strip status text
  let telemetryStatus = "LEADER N1 · HEARTBEATS OK";
  let telemetryColor = SD_PALETTE.mint;
  let telemetryQuorum = "5 / 5 ONLINE";

  if (sec < bElection.start && n1Crashed) {
    telemetryStatus = "N1 CRASHED · HEARTBEATS STOPPED";
    telemetryColor = SD_PALETTE.coral;
    telemetryQuorum = "4 / 5 SURVIVING";
  } else if (inElection) {
    if (!n2Candidate && !n2Elected) {
      telemetryStatus = "RANDOMIZED TIMEOUTS RUNNING";
      telemetryColor = SD_PALETTE.cyan;
      telemetryQuorum = "NEED 3 / 5";
    } else if (n2Candidate) {
      telemetryStatus = "CANDIDATE N2 · REQUESTVOTE";
      telemetryColor = SD_PALETTE.amber;
      telemetryQuorum = `VOTES ${voteCount} / 5`;
    } else {
      telemetryStatus = "SOLE LEADER N2 ELECTED";
      telemetryColor = SD_PALETTE.amber;
      telemetryQuorum = "QUORUM 3 / 5";
    }
  } else if (inLog) {
    if (lFrac < 0.38) {
      telemetryStatus = "STREAMING APPENDENTRIES · #42";
      telemetryColor = SD_PALETTE.mint;
      telemetryQuorum = "REPLICATING";
    } else if (lFrac < 0.52) {
      telemetryStatus = "LOG #42 COMMITTED BY MAJORITY";
      telemetryColor = SD_PALETTE.mint;
      telemetryQuorum = "QUORUM 3 / 5";
    } else if (staleReturns) {
      telemetryStatus = "OLD LEADER N1 RETURNS · STALE T1";
      telemetryColor = SD_PALETTE.coral;
      telemetryQuorum = "TERM 2 > 1";
    } else {
      telemetryStatus = "N1 STEPPED DOWN · ZERO SPLIT-BRAIN";
      telemetryColor = SD_PALETTE.mint;
      telemetryQuorum = "5 / 5 TERM 2";
    }
  }

  // Caption highlight color for key technical words
  const captionAccent = /crash|crashes|split|splitting|corrupt|stale|cost|unavailability|fails|partition/i.test(
    activeCaption
  )
    ? SD_PALETTE.coral
    : /raft|term|timeout|timeouts|random|timer|vote|votes|majority|three|sole|leader|tradeoff/i.test(
        activeCaption
      )
    ? SD_PALETTE.amber
    : /append|appendentries|commit|commits|acknowledges|zero|linearizable|etcd|cockroachdb/i.test(
        activeCaption
      )
    ? SD_PALETTE.mint
    : SD_PALETTE.hero;

  // Precompute healthy heartbeat paths (N1 -> N2, N3, N4, N5)
  const hbTargets = [n2, n3, n4, n5];
  // Precompute election RequestVote & VoteYes paths (N2 <-> N3, N4, N5)
  const votePeers = [
    { node: n3, votesYes: true, bend: 34 },
    { node: n4, votesYes: true, bend: -28 },
    { node: n5, votesYes: false, bend: 26 },
  ];
  // Precompute AppendEntries & ACK paths (N2 <-> N3, N4, N5)
  const repPeers = [
    { node: n3, acks: true, bend: 34 },
    { node: n4, acks: true, bend: -28 },
    { node: n5, acks: false, bend: 24 },
  ];

  // Center Quorum Dial dots (5 dots representing cluster nodes)
  const activeQuorumDots =
    sec < bPrompt.start + bPrompt.dur * 0.24
      ? 5
      : sec < bElection.start + bElection.dur * 0.36
      ? 0
      : inElection
      ? voteCount
      : inLog && !logCommitted
      ? 1
      : inLog && stepDownActive
      ? 5
      : 3;

  const centerDialColor =
    sec < bElection.start && n1Crashed
      ? SD_PALETTE.coral
      : inElection
      ? SD_PALETTE.amber
      : inLog && staleReturns
      ? SD_PALETTE.coral
      : SD_PALETTE.mint;

  const centerDialMain =
    sec < bPrompt.start + bPrompt.dur * 0.24
      ? "TERM 1"
      : sec < bElection.start
      ? "NO LEADER"
      : inElection && !n2Candidate && !n2Elected
      ? "TIMEOUTS"
      : inElection
      ? `${voteCount} / 5`
      : inLog && lFrac < 0.38
      ? "LOG #42"
      : inLog && lFrac < 0.52
      ? "3 / 5 ACK"
      : inLog && staleReturns
      ? "T1 < T2"
      : "TERM 2";

  const centerDialSub =
    sec < bPrompt.start + bPrompt.dur * 0.24
      ? "HEALTHY"
      : sec < bElection.start
      ? "SPLIT RISK"
      : inElection && !n2Candidate && !n2Elected
      ? "WAITING"
      : inElection && !n2Elected
      ? "QUORUM"
      : inElection
      ? "ELECTED"
      : inLog && lFrac < 0.38
      ? "APPENDING"
      : inLog && lFrac < 0.52
      ? "COMMITTED"
      : inLog && staleReturns
      ? "REJECTED"
      : "SAFE";

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.10}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACTS 1–3: OPEN 5-NODE PENTAGON RAFT CLUSTER (ZERO CHUNKY BOXES!)
         =================================================================== */}
      {stageFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: stageFade }}
        >
          {/* --- A. HAIRLINE LIVE TELEMETRY STRIP (Top of stage, y = 392) --- */}
          <g transform="translate(0, 392)">
            <line
              x1={84}
              y1={24}
              x2={996}
              y2={24}
              stroke="rgba(148, 163, 184, 0.18)"
              strokeWidth={1}
            />
            <text
              x={84}
              y={8}
              fill={currentTerm === 2 ? SD_PALETTE.amber : SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={19}
              fontWeight={700}
              letterSpacing="0.08em"
            >
              {`TERM ${currentTerm}`}
            </text>
            <circle cx={302} cy={2} r={5} fill={telemetryColor} />
            <text
              x={318}
              y={8}
              fill={SD_PALETTE.hero}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={17.5}
              fontWeight={600}
              letterSpacing="0.04em"
            >
              {telemetryStatus}
            </text>
            <text
              x={996}
              y={8}
              textAnchor="end"
              fill={telemetryColor}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={18}
              fontWeight={700}
              letterSpacing="0.06em"
            >
              {telemetryQuorum}
            </text>
          </g>

          {/* --- B. SUBTLE PENTAGON TOPOLOGY ORBIT & MESH HAIRLINES --- */}
          <circle
            cx={center[0]}
            cy={center[1]}
            r={pentR}
            fill="none"
            stroke="rgba(148, 163, 184, 0.12)"
            strokeWidth={1.2}
            strokeDasharray="4 10"
          />
          {nodes.map((a, i) => {
            const b = nodes[(i + 1) % nodes.length];
            const c = curveBetween(a.pos, b.pos, 0, 70, 70);
            return (
              <line
                key={`edge-${i}`}
                x1={c.p0[0]}
                y1={c.p0[1]}
                x2={c.p3[0]}
                y2={c.p3[1]}
                stroke="rgba(148, 163, 184, 0.14)"
                strokeWidth={1.2}
              />
            );
          })}

          {/* --- C. BEAT 1: HEALTHY HEARTBEATS -> SPLIT-BRAIN TENSION --- */}
          {sec < bPrompt.start + bPrompt.dur * 0.28 && (
            <g opacity={1 - crashEnter}>
              {hbTargets.map((target, idx) => {
                const c = curveBetween(n1.pos, target.pos, idx % 2 === 0 ? 18 : -18, 72, 72);
                return (
                  <PhotonConduit
                    key={`hb-${idx}`}
                    p0={c.p0}
                    p1={c.p1}
                    p2={c.p2}
                    p3={c.p3}
                    color={SD_PALETTE.mint}
                    count={2}
                    speed={0.62}
                    sec={sec}
                    particleRadius={5}
                    strokeWidth={1.8}
                  />
                );
              })}
            </g>
          )}

          {/* Split-brain competing-leader tension arcs (Beat 1 late) */}
          {splitThreat > 0.02 && (
            <g opacity={splitThreat}>
              {(() => {
                const clash = curveBetween(n5.pos, n2.pos, -28, 74, 74);
                return (
                  <>
                    <PhotonConduit
                      p0={clash.p0}
                      p1={clash.p1}
                      p2={clash.p2}
                      p3={clash.p3}
                      color={SD_PALETTE.coral}
                      count={3}
                      speed={0.55}
                      sec={sec}
                      dashed
                      particleRadius={5}
                    />
                    <PhotonConduit
                      p0={clash.p3}
                      p1={clash.p2}
                      p2={clash.p1}
                      p3={clash.p0}
                      color={SD_PALETTE.coral}
                      count={3}
                      speed={0.55}
                      sec={sec}
                      dashed
                      particleRadius={5}
                    />
                  </>
                );
              })()}
            </g>
          )}

          {/* --- D. BEAT 2: GOLDEN REQUESTVOTE & 3/5 MAJORITY VOTE RETURN --- */}
          {reqVoteFlow > 0.02 && (
            <g opacity={reqVoteFlow}>
              {votePeers.map((peer, idx) => {
                const c = curveBetween(n2.pos, peer.node.pos, peer.bend, 78, 76);
                return (
                  <PhotonConduit
                    key={`rv-${idx}`}
                    p0={c.p0}
                    p1={c.p1}
                    p2={c.p2}
                    p3={c.p3}
                    color={SD_PALETTE.amber}
                    count={2}
                    speed={0.78}
                    sec={sec}
                    particleRadius={5.8}
                    strokeWidth={2.2}
                    dashed
                  />
                );
              })}
            </g>
          )}

          {voteYesFlow > 0.02 && (
            <g opacity={voteYesFlow}>
              {votePeers
                .filter((p) => p.votesYes)
                .map((peer, idx) => {
                  const c = curveBetween(peer.node.pos, n2.pos, peer.bend, 76, 78);
                  return (
                    <PhotonConduit
                      key={`vy-${idx}`}
                      p0={c.p0}
                      p1={c.p1}
                      p2={c.p2}
                      p3={c.p3}
                      color={SD_PALETTE.amber}
                      count={3}
                      speed={0.92}
                      sec={sec}
                      particleRadius={6.5}
                      strokeWidth={2.8}
                    />
                  );
                })}
            </g>
          )}

          {/* --- E. BEAT 3: CLIENT WRITE -> APPENDENTRIES -> MAJORITY ACK --- */}
          {clientWriteFade > 0.02 && (
            <g opacity={clientWriteFade}>
              {/* Minimal floating Client Write orb (top right, zero boxes) */}
              <g transform={`translate(${clientPos[0]}, ${clientPos[1]})`}>
                <circle r={44} fill={SD_PALETTE.cyan} opacity={0.08} />
                <circle
                  r={34}
                  fill="rgba(12, 16, 24, 0.92)"
                  stroke={logCommitted ? SD_PALETTE.mint : SD_PALETTE.cyan}
                  strokeWidth={2}
                />
                <text
                  y={-3}
                  textAnchor="middle"
                  fill={SD_PALETTE.hero}
                  fontSize={16}
                  fontWeight={800}
                  letterSpacing="0.04em"
                >
                  CLIENT
                </text>
                <text
                  y={16}
                  textAnchor="middle"
                  fill={logCommitted ? SD_PALETTE.mint : SD_PALETTE.cyan}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={13}
                  fontWeight={700}
                >
                  {logCommitted ? "OK · #42" : "SET x=9"}
                </text>
              </g>
              {/* Write conduit: Client -> Leader N2 */}
              {(() => {
                const c = curveBetween(clientPos, n2.pos, 26, 40, 74);
                return (
                  <PhotonConduit
                    p0={c.p0}
                    p1={c.p1}
                    p2={c.p2}
                    p3={c.p3}
                    color={SD_PALETTE.cyan}
                    count={2}
                    speed={0.85}
                    sec={sec}
                    particleRadius={5.5}
                  />
                );
              })()}
              {/* Commit ACK return: Leader N2 -> Client */}
              {commitFade > 0.02 &&
                (() => {
                  const c = curveBetween(n2.pos, clientPos, 26, 74, 40);
                  return (
                    <PhotonConduit
                      p0={c.p0}
                      p1={c.p1}
                      p2={c.p2}
                      p3={c.p3}
                      color={SD_PALETTE.mint}
                      count={2}
                      speed={0.95}
                      sec={sec}
                      opacity={commitFade}
                      particleRadius={5.8}
                    />
                  );
                })()}
            </g>
          )}

          {/* AppendEntries fan-out (N2 -> N3, N4, N5) */}
          {appendFlow > 0.02 && (
            <g opacity={appendFlow}>
              {repPeers.map((peer, idx) => {
                const c = curveBetween(n2.pos, peer.node.pos, peer.bend, 76, 74);
                return (
                  <PhotonConduit
                    key={`ae-${idx}`}
                    p0={c.p0}
                    p1={c.p1}
                    p2={c.p2}
                    p3={c.p3}
                    color={SD_PALETTE.mint}
                    count={3}
                    speed={0.88}
                    sec={sec}
                    particleRadius={6}
                    strokeWidth={2.4}
                  />
                );
              })}
            </g>
          )}

          {/* Majority ACK return (N3, N4 -> N2) */}
          {ackFlow > 0.02 && (
            <g opacity={ackFlow}>
              {repPeers
                .filter((p) => p.acks)
                .map((peer, idx) => {
                  const c = curveBetween(peer.node.pos, n2.pos, peer.bend, 74, 76);
                  return (
                    <PhotonConduit
                      key={`ack-${idx}`}
                      p0={c.p0}
                      p1={c.p1}
                      p2={c.p2}
                      p3={c.p3}
                      color={SD_PALETTE.mint}
                      count={2}
                      speed={1.02}
                      sec={sec}
                      particleRadius={6}
                      strokeWidth={2.6}
                    />
                  );
                })}
            </g>
          )}

          {/* --- F. BEAT 3 LATE: STALE OLD LEADER N1 RETURNS -> TERM 2 STEP-DOWN --- */}
          {staleReturns &&
            (() => {
              const staleHb = curveBetween(n1.pos, n2.pos, -28, 72, 74);
              return (
                <PhotonConduit
                  p0={staleHb.p0}
                  p1={staleHb.p1}
                  p2={staleHb.p2}
                  p3={staleHb.p3}
                  color={SD_PALETTE.coral}
                  count={2}
                  speed={0.62}
                  sec={sec}
                  opacity={staleReturnFade}
                  dashed
                  particleRadius={5}
                />
              );
            })()}

          {termChallengeFlow > 0.02 &&
            (() => {
              const reply = curveBetween(n2.pos, n1.pos, -26, 74, 72);
              return (
                <PhotonConduit
                  p0={reply.p0}
                  p1={reply.p1}
                  p2={reply.p2}
                  p3={reply.p3}
                  color={SD_PALETTE.amber}
                  count={3}
                  speed={0.95}
                  sec={sec}
                  opacity={termChallengeFlow}
                  particleRadius={6.5}
                  strokeWidth={2.8}
                />
              );
            })()}

          {/* Post step-down healthy Term 2 heartbeats (N2 -> N1, N3, N4, N5) */}
          {stepDownFade > 0.02 && (
            <g opacity={stepDownFade}>
              {[n1, n3, n4, n5].map((peer, idx) => {
                const c = curveBetween(n2.pos, peer.pos, idx % 2 === 0 ? 16 : -16, 74, 72);
                return (
                  <PhotonConduit
                    key={`t2hb-${idx}`}
                    p0={c.p0}
                    p1={c.p1}
                    p2={c.p2}
                    p3={c.p3}
                    color={SD_PALETTE.mint}
                    count={1}
                    speed={0.65}
                    sec={sec}
                    particleRadius={5}
                    strokeWidth={1.8}
                  />
                );
              })}
            </g>
          )}

          {/* --- G. CENTER QUORUM MEDALLION (Pure Open Concentric Instrument) --- */}
          <g transform={`translate(${center[0]}, ${center[1]})`}>
            <circle r={82} fill="rgba(10, 12, 16, 0.84)" />
            <circle
              r={76}
              fill="none"
              stroke={centerDialColor}
              strokeOpacity={0.28}
              strokeWidth={1.5}
            />
            <circle
              r={64}
              fill="none"
              stroke={centerDialColor}
              strokeOpacity={0.16}
              strokeWidth={1}
              strokeDasharray="3 6"
            />
            <text
              y={-12}
              textAnchor="middle"
              fill={SD_PALETTE.hero}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={24}
              fontWeight={800}
              letterSpacing="0.03em"
            >
              {centerDialMain}
            </text>
            <text
              y={14}
              textAnchor="middle"
              fill={centerDialColor}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={13.5}
              fontWeight={700}
              letterSpacing="0.10em"
            >
              {centerDialSub}
            </text>
            {/* 5-node quorum dots */}
            <g transform="translate(0, 36)">
              {[-32, -16, 0, 16, 32].map((dx, i) => {
                const filled = i < activeQuorumDots;
                return (
                  <circle
                    key={i}
                    cx={dx}
                    cy={0}
                    r={4.2}
                    fill={filled ? centerDialColor : "none"}
                    stroke={filled ? centerDialColor : "rgba(148, 163, 184, 0.35)"}
                    strokeWidth={1.4}
                  />
                );
              })}
            </g>
          </g>

          {/* --- H. 5 CIRCULAR CLUSTER RINGS IN PENTAGON --- */}
          {/* Node 1 (Top): Original Leader -> Crashed -> Stale Return -> Steps Down */}
          <ClusterNodeRing
            cx={n1.pos[0]}
            cy={n1.pos[1]}
            idLabel="N1"
            role={n1Role}
            termLabel={n1Term}
            subText={n1Sub}
            ringColor={n1Color}
            sec={sec}
            pulse={n1Role === "leader" ? 0.5 + 0.5 * Math.sin(sec * 3.5) : 0}
            dimmed={n1Role === "crashed" && sec >= bElection.start}
          />

          {/* Node 2 (Upper Right): Shortest Random Timer -> Candidate -> Sole Term 2 Leader */}
          <ClusterNodeRing
            cx={n2.pos[0]}
            cy={n2.pos[1]}
            idLabel="N2"
            role={n2Role}
            termLabel={n2Term}
            subText={n2Sub}
            ringColor={n2Color}
            showTimeoutRing={inElection && timersActive && !n2Elected}
            timeoutProgress={n2TimeoutRem}
            timeoutColor={SD_PALETTE.amber}
            voteCheck={inElection && (n2Candidate || n2Elected)}
            logSynced={inLog && logCommitted}
            pulse={n2Role === "leader" || n2Role === "candidate" ? 0.5 + 0.5 * Math.sin(sec * 4) : 0}
            sec={sec}
          />

          {/* Node 3 (Lower Right): Follower -> Votes Yes -> ACKs AppendEntries */}
          <ClusterNodeRing
            cx={n3.pos[0]}
            cy={n3.pos[1]}
            idLabel="N3"
            role="follower"
            termLabel={followerTerm}
            subText={followerSub(n3TimeoutRem, 240, true)}
            ringColor={followerColor(true, true)}
            showTimeoutRing={inElection && timersActive && !n2Elected}
            timeoutProgress={n3TimeoutRem}
            timeoutColor={SD_PALETTE.cyan}
            voteCheck={inElection && sec >= bElection.start + bElection.dur * 0.60}
            logSynced={inLog && logCommitted}
            sec={sec}
          />

          {/* Node 4 (Lower Left): Follower -> Votes Yes -> ACKs AppendEntries */}
          <ClusterNodeRing
            cx={n4.pos[0]}
            cy={n4.pos[1]}
            idLabel="N4"
            role="follower"
            termLabel={followerTerm}
            subText={followerSub(n4TimeoutRem, 275, true)}
            ringColor={followerColor(true, true)}
            showTimeoutRing={inElection && timersActive && !n2Elected}
            timeoutProgress={n4TimeoutRem}
            timeoutColor={SD_PALETTE.cyan}
            voteCheck={inElection && sec >= bElection.start + bElection.dur * 0.68}
            logSynced={inLog && logCommitted}
            sec={sec}
          />

          {/* Node 5 (Upper Left): Follower (slow / partitioned from immediate ACK) */}
          <ClusterNodeRing
            cx={n5.pos[0]}
            cy={n5.pos[1]}
            idLabel="N5"
            role="follower"
            termLabel={followerTerm}
            subText={followerSub(n5TimeoutRem, 215, false)}
            ringColor={followerColor(false, false)}
            showTimeoutRing={inElection && timersActive && !n2Elected}
            timeoutProgress={n5TimeoutRem}
            timeoutColor={SD_PALETTE.cyan}
            sec={sec}
          />

          {/* --- I. OPEN HAIRLINE REPLICATED LOG RIBBON (Beat 3, y = 1365) --- */}
          {inLog && (
            <g
              transform="translate(0, 1365)"
              opacity={smooth(bLog.start + 0.4, bLog.start + 1.2, sec)}
            >
              <line
                x1={110}
                y1={0}
                x2={970}
                y2={0}
                stroke="rgba(148, 163, 184, 0.22)"
                strokeWidth={1.2}
              />
              <text
                x={110}
                y={-18}
                fill={SD_PALETTE.muted}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={16}
                fontWeight={700}
                letterSpacing="0.10em"
              >
                REPLICATED LOG
              </text>
              <text
                x={970}
                y={-18}
                textAnchor="end"
                fill={logCommitted ? SD_PALETTE.mint : SD_PALETTE.amber}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={16}
                fontWeight={700}
                letterSpacing="0.06em"
              >
                {logCommitted ? "ENTRY #42 · COMMITTED (3/5)" : "ENTRY #42 · UNCOMMITTED (1/5)"}
              </text>

              {/* Minimal tick-mark log entries along open rail (zero bulky boxes) */}
              {[
                { idx: "#40", val: "x=4", x: 240, committed: true },
                { idx: "#41", val: "y=7", x: 540, committed: true },
                { idx: "#42", val: "x=9", x: 840, committed: logCommitted },
              ].map((entry) => {
                const col = entry.committed ? SD_PALETTE.mint : SD_PALETTE.amber;
                return (
                  <g key={entry.idx} transform={`translate(${entry.x}, 0)`}>
                    <line
                      x1={0}
                      y1={-10}
                      x2={0}
                      y2={10}
                      stroke={col}
                      strokeWidth={2}
                    />
                    <circle
                      cx={0}
                      cy={0}
                      r={6.5}
                      fill={entry.committed ? col : SD_PALETTE.bg}
                      stroke={col}
                      strokeWidth={2.2}
                    />
                    <text
                      y={36}
                      textAnchor="middle"
                      fill={SD_PALETTE.hero}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={18}
                      fontWeight={700}
                    >
                      {`${entry.idx} · ${entry.val}`}
                    </text>
                    <text
                      y={58}
                      textAnchor="middle"
                      fill={col}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={14}
                      fontWeight={600}
                      letterSpacing="0.06em"
                    >
                      {entry.committed ? "COMMITTED" : "APPENDING"}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* --- J. ORTHOGONAL HAIRLINE LEADER-LINE CALLOUTS --- */}
          {/* Beat 1: N1 Crashed */}
          <LeaderCallout
            targetX={n1.pos[0] + 68}
            targetY={n1.pos[1] - 12}
            labelX={705}
            labelY={518}
            badge="N1 CRASHED"
            caption="Heartbeats halted"
            color={SD_PALETTE.coral}
            align="right"
            opacity={
              sec < bElection.start
                ? crashEnter
                : 1 - smooth(bElection.start, bElection.start + 0.5, sec)
            }
          />

          {/* Beat 1: Split-Brain Threat */}
          <LeaderCallout
            targetX={365}
            targetY={775}
            labelX={360}
            labelY={518}
            badge="SPLIT-BRAIN?"
            caption="2 leaders corrupt writes"
            color={SD_PALETTE.coral}
            align="left"
            opacity={splitThreat}
          />

          {/* Beat 2 Early: Randomized Timeout Fires First on N2 */}
          <LeaderCallout
            targetX={n2.pos[0]}
            targetY={n2.pos[1] - 80}
            labelX={730}
            labelY={518}
            badge="158 ms · 1ST"
            caption="Random timer fires"
            color={SD_PALETTE.amber}
            align="right"
            opacity={
              inElection
                ? smooth(bElection.start + 0.5, bElection.start + 1.2, sec) *
                  (1 - smooth(bElection.start + bElection.dur * 0.42, bElection.start + bElection.dur * 0.50, sec))
                : 0
            }
          />

          {/* Beat 2 Late: Strict Majority Elected */}
          <LeaderCallout
            targetX={540 - 60}
            targetY={820 - 40}
            labelX={345}
            labelY={518}
            badge="3 / 5 VOTES"
            caption="Sole Term 2 leader"
            color={SD_PALETTE.amber}
            align="left"
            opacity={inElection ? electedFade : 0}
          />

          {/* Beat 3 Early: Majority ACK Commit */}
          <LeaderCallout
            targetX={n3.pos[0] + 64}
            targetY={n3.pos[1] + 12}
            labelX={745}
            labelY={1255}
            badge="3 / 5 ACK"
            caption="Majority commits #42"
            color={SD_PALETTE.mint}
            align="right"
            opacity={
              inLog
                ? commitFade * (1 - smooth(bLog.start + bLog.dur * 0.50, bLog.start + bLog.dur * 0.58, sec))
                : 0
            }
          />

          {/* Beat 3 Late: Stale Old Leader Steps Down */}
          <LeaderCallout
            targetX={n1.pos[0] - 68}
            targetY={n1.pos[1] - 12}
            labelX={375}
            labelY={518}
            badge={stepDownActive ? "STEP DOWN" : "T1 < T2"}
            caption={stepDownActive ? "Zero split-brain" : "Stale term rejected"}
            color={stepDownActive ? SD_PALETTE.mint : SD_PALETTE.amber}
            align="left"
            opacity={inLog ? staleReturnFade : 0}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN HAIRLINE TRADEOFF SUMMARY (ZERO CHUNKY BOXES!)
         =================================================================== */}
      {tradeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 392,
            left: 78,
            right: 78,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 54,
          }}
        >
          {/* Section 1: What Consensus Buys */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.45)",
              paddingTop: 28,
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.mint,
                  boxShadow: "0 0 12px rgba(110, 211, 166, 0.45)",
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
                What Consensus Buys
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
                LINEARIZABLE
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.46, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Zero split-brain</strong> via strict
              majority terms ·{" "}
              <strong style={{ color: SD_PALETTE.hero }}>+ Linearizable metadata</strong> &amp;
              leader leases
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(110, 211, 166, 0.88)",
                paddingLeft: 30,
              }}
            >
              Production: etcd · CockroachDB · TiKV · Consul
            </div>
          </div>

          {/* Section 2: What Consensus Costs */}
          <div
            style={{
              borderTop: "1.5px solid rgba(224, 108, 117, 0.45)",
              paddingTop: 28,
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.coral,
                  boxShadow: "0 0 12px rgba(224, 108, 117, 0.45)",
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
                What Consensus Costs
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 700,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.coral,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                QUORUM TAX
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.46, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.coral }}>− Extra network RTT</strong> on every
              write (majority ACK) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Unavailability</strong> if majority
              fails
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(224, 108, 117, 0.88)",
                paddingLeft: 30,
              }}
            >
              Quorum math: N = 2f + 1 · 5 nodes tolerate f = 2 crashes
            </div>
          </div>

          {/* Hairline Interview Principle */}
          <div
            style={{
              borderTop: "1px solid rgba(230, 199, 122, 0.32)",
              paddingTop: 30,
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div
              style={{
                fontSize: 28,
                fontWeight: 600,
                color: SD_PALETTE.hero,
                lineHeight: 1.4,
              }}
            >
              Keep Raft on{" "}
              <span style={{ color: SD_PALETTE.mint }}>small, critical control planes</span> —
              never on the <span style={{ color: SD_PALETTE.amber }}>high-throughput data path</span>.
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 19,
                color: SD_PALETTE.muted,
                letterSpacing: "0.05em",
              }}
            >
              RANDOM TIMEOUTS · MONOTONIC TERMS · MAJORITY QUORUM
            </div>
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

export default RaftConsensusQuorumScene;
