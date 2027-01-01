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

/** Open circular replica ring — refined instrument geometry, ZERO chunky rectangle boxes */
const ReplicaRingNode: React.FC<{
  cx: number;
  cy: number;
  radius: number;
  name: string;
  versionLabel: string;
  statusLabel: string;
  ringColor: string;
  progress?: number;
  haloColor?: string;
  haloStrength?: number;
  shockwaveColor?: string;
  sec: number;
  dimmed?: boolean;
  opacity?: number;
  scale?: number;
}> = ({
  cx,
  cy,
  radius,
  name,
  versionLabel,
  statusLabel,
  ringColor,
  progress = 1,
  haloColor,
  haloStrength = 0,
  shockwaveColor,
  sec,
  dimmed = false,
  opacity = 1,
  scale = 1,
}) => {
  if (opacity <= 0.01) return null;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ * (1 - clamp01(progress));
  const breathe = 0.5 + 0.5 * Math.sin(sec * 3.6);

  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`} opacity={opacity}>
      {/* Illuminated Quorum Intersection / active halo */}
      {haloStrength > 0.01 && haloColor && (
        <g opacity={haloStrength}>
          <circle r={radius + 46 + breathe * 12} fill={haloColor} opacity={0.1} />
          <circle
            r={radius + 28 + breathe * 6}
            fill="none"
            stroke={haloColor}
            strokeWidth={2.2}
            strokeOpacity={0.72}
          />
          <circle
            r={radius + 42}
            fill="none"
            stroke={haloColor}
            strokeWidth={1.3}
            strokeOpacity={0.42}
            strokeDasharray="6 10"
            transform={`rotate(${sec * 18})`}
          />
        </g>
      )}

      {/* Subtle ambient glow */}
      <circle r={radius + 22} fill={ringColor} opacity={dimmed ? 0.03 : 0.075} />

      {/* Expanding shockwave for stale read or rejected write */}
      {shockwaveColor && (
        <circle
          r={radius + 6 + ((sec * 78) % 58)}
          fill="none"
          stroke={shockwaveColor}
          strokeWidth={2}
          opacity={Math.max(0, 0.68 - (((sec * 78) % 58) / 58) * 0.68)}
        />
      )}

      {/* Hairline outer calibration ring */}
      <circle
        r={radius + 11}
        fill="none"
        stroke={ringColor}
        strokeOpacity={dimmed ? 0.14 : 0.24}
        strokeWidth={1.2}
        strokeDasharray="4 8"
      />

      {/* Matte obsidian inner disc */}
      <circle
        r={radius - 5}
        fill="rgba(12, 16, 24, 0.92)"
        stroke="rgba(148, 163, 184, 0.22)"
        strokeWidth={1.4}
      />

      {/* Track ring */}
      <circle r={radius} fill="none" stroke="rgba(148, 163, 184, 0.14)" strokeWidth={5.5} />

      {/* Active progress arc */}
      <circle
        r={radius}
        fill="none"
        stroke={ringColor}
        strokeWidth={6}
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={dashOffset}
        strokeOpacity={dimmed ? 0.55 : 0.96}
        transform="rotate(-90)"
      />

      {/* Crisp centered typography */}
      <text
        y={-22}
        textAnchor="middle"
        fill={dimmed ? SD_PALETTE.muted : SD_PALETTE.hero}
        fontSize={22}
        fontWeight={800}
        letterSpacing="0.06em"
      >
        {name}
      </text>
      <text
        y={10}
        textAnchor="middle"
        fill={ringColor}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={27}
        fontWeight={800}
      >
        {versionLabel}
      </text>
      <text
        y={36}
        textAnchor="middle"
        fill={dimmed ? "rgba(148,163,184,0.6)" : SD_PALETTE.muted}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={14.5}
        fontWeight={600}
        letterSpacing="0.05em"
      >
        {statusLabel}
      </text>
    </g>
  );
};

/** Compact open circular client / coordinator constellation */
const ClientConstellation: React.FC<{
  cx: number;
  cy: number;
  radius?: number;
  title: string;
  subtitle: string;
  accent: string;
  sec: number;
  opacity?: number;
}> = ({ cx, cy, radius = 52, title, subtitle, accent, sec, opacity = 1 }) => {
  if (opacity <= 0.01) return null;
  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={opacity}>
      <circle r={radius + 18} fill={accent} opacity={0.07} />
      <circle
        r={radius}
        fill="rgba(12, 16, 24, 0.9)"
        stroke="rgba(148, 163, 184, 0.34)"
        strokeWidth={1.6}
        strokeDasharray="5 7"
      />
      {Array.from({ length: 6 }, (_, k) => {
        const a = (k / 6) * Math.PI * 2 + sec * 0.45;
        return (
          <circle
            key={k}
            cx={Math.cos(a) * radius}
            cy={Math.sin(a) * radius}
            r={3.8}
            fill={accent}
            opacity={0.85}
          />
        );
      })}
      <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={20} fontWeight={800} letterSpacing="0.05em">
        {title}
      </text>
      <text
        y={19}
        textAnchor="middle"
        fill={accent}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={15}
        fontWeight={700}
      >
        {subtitle}
      </text>
    </g>
  );
};

/** Mini inline 3-replica quorum visual for Act 4 open editorial rows */
const MiniQuorumDots: React.FC<{ w: number; r: number; accent: string }> = ({ w, r, accent }) => {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18, paddingLeft: 32, marginTop: 2 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span
          style={{
            fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
            fontSize: 16,
            color: SD_PALETTE.muted,
            marginRight: 4,
          }}
        >
          W:
        </span>
        {[0, 1, 2].map((idx) => (
          <div
            key={`w-${idx}`}
            style={{
              width: 12,
              height: 12,
              borderRadius: "50%",
              border: `1.8px solid ${idx < w ? SD_PALETTE.mint : "rgba(148,163,184,0.32)"}`,
              backgroundColor: idx < w ? SD_PALETTE.mint : "transparent",
            }}
          />
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span
          style={{
            fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
            fontSize: 16,
            color: SD_PALETTE.muted,
            marginRight: 4,
          }}
        >
          R:
        </span>
        {[0, 1, 2].map((idx) => {
          const inRead = idx >= 3 - r;
          const overlap = idx < w && inRead;
          return (
            <div
              key={`r-${idx}`}
              style={{
                width: 12,
                height: 12,
                borderRadius: "50%",
                border: `1.8px solid ${
                  overlap ? SD_PALETTE.amber : inRead ? SD_PALETTE.cyan : "rgba(148,163,184,0.32)"
                }`,
                backgroundColor: overlap ? SD_PALETTE.amber : inRead ? SD_PALETTE.cyan : "transparent",
              }}
            />
          );
        })}
      </div>
      <span
        style={{
          fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
          fontSize: 16,
          color: accent,
          opacity: 0.9,
        }}
      >
        {`W + R = ${w + r} > 3`}
      </span>
    </div>
  );
};

const ReplicationQuorumConsistencyScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 14);
  const bQuorum = beatRange(beats, "quorum", 14, 21);
  const bCap = beatRange(beats, "cap", 35, 20);
  const bTrade = beatRange(beats, "tradeoffs", 55, 15);

  const credit =
    manifest?.credits?.[0]?.display_text || "Kleppmann (DDIA Ch. 5) · Brewer CAP / Abadi PACELC";

  // Stage transitions
  const promptFade = 1 - smooth(bQuorum.start - 0.15, bQuorum.start + 0.55, sec);
  const triangleEnter = smooth(bQuorum.start, bQuorum.start + 0.7, sec);
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.75, sec);
  const triangleFade = triangleEnter * (1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec));

  // --- Beat 1 sub-phases (Leader -> Follower stale read) ---
  const pFrac = clamp01((sec - bPrompt.start) / Math.max(1, bPrompt.dur));
  const leaderUpdated = smooth(bPrompt.start + bPrompt.dur * 0.24, bPrompt.start + bPrompt.dur * 0.34, sec);
  const staleReadHit = smooth(bPrompt.start + bPrompt.dur * 0.5, bPrompt.start + bPrompt.dur * 0.62, sec);
  const lagPulseProgress = ((sec * 0.22) % 1 + 1) % 1;

  // --- Beat 2 sub-phases (Leaderless Quorum W=2, R=2, Overlap, Read Repair) ---
  const qWriteEnter = smooth(bQuorum.start + bQuorum.dur * 0.08, bQuorum.start + bQuorum.dur * 0.2, sec);
  const qReadEnter = smooth(bQuorum.start + bQuorum.dur * 0.34, bQuorum.start + bQuorum.dur * 0.44, sec);
  const qOverlapGlow =
    smooth(bQuorum.start + bQuorum.dur * 0.44, bQuorum.start + bQuorum.dur * 0.56, sec) *
    (1 - smooth(bCap.start - 0.2, bCap.start + 0.35, sec));
  const qRepairEnter =
    smooth(bQuorum.start + bQuorum.dur * 0.72, bQuorum.start + bQuorum.dur * 0.82, sec) *
    (1 - smooth(bCap.start - 0.15, bCap.start + 0.3, sec));
  const n3Repaired = smooth(bQuorum.start + bQuorum.dur * 0.84, bQuorum.start + bQuorum.dur * 0.94, sec);

  // --- Beat 3 sub-phases (Partition -> CP -> AP) ---
  const capActive = sec >= bCap.start;
  const partitionDraw = smooth(bCap.start + 0.1, bCap.start + bCap.dur * 0.18, sec);
  const cpMode =
    smooth(bCap.start + bCap.dur * 0.24, bCap.start + bCap.dur * 0.33, sec) *
    (1 - smooth(bCap.start + bCap.dur * 0.59, bCap.start + bCap.dur * 0.67, sec));
  const apMode = smooth(bCap.start + bCap.dur * 0.62, bCap.start + bCap.dur * 0.71, sec);
  const reconcileHint = smooth(bCap.start + bCap.dur * 0.84, bCap.start + bCap.dur * 0.94, sec);

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · REPLICATION";
  let headerTitle = "The Stale Read Trap";
  let headerSub = "Async read replicas scale Postgres — until a user reads their own stale write";
  let headerAccent = staleReadHit > 0.3 ? SD_PALETTE.coral : SD_PALETTE.cyan;

  if (sec >= bQuorum.start && sec < bCap.start) {
    if (qRepairEnter > 0.35) {
      headerEyebrow = "LEADERLESS QUORUM · READ REPAIR";
      headerTitle = "Return v2 & Heal Stale Nodes";
      headerSub = "Client returns the newest version and repairs lagging replicas in the background";
      headerAccent = SD_PALETTE.mint;
    } else {
      headerEyebrow = "LEADERLESS QUORUM · W + R > N";
      headerTitle = "Guaranteed Overlap";
      headerSub = "Across N=3 replicas, write W=2 and read R=2 — overlap is mathematically certain";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (sec >= bCap.start && sec < bTrade.start) {
    if (apMode > 0.35) {
      headerEyebrow = "CAP THEOREM · AP MODE";
      headerTitle = "Stay Writable Everywhere (W = 1)";
      headerSub = "Both sides accept writes independently — reconcile conflicting versions later";
      headerAccent = SD_PALETTE.cyan;
    } else if (cpMode > 0.35) {
      headerEyebrow = "CAP THEOREM · CP MODE";
      headerTitle = "Protect Consistency (W = 2)";
      headerSub = "Majority {N1, N2} commits safely · isolated minority N3 rejects writes";
      headerAccent = SD_PALETTE.mint;
    } else {
      headerEyebrow = "FAILURE MODE · NETWORK PARTITION";
      headerTitle = "Node 3 Is Isolated";
      headerSub = "Links snap across the cluster — under CAP, pick consistency or availability";
      headerAccent = SD_PALETTE.coral;
    }
  } else if (sec >= bTrade.start) {
    headerEyebrow = "QUORUM DIAL · W + R > N (N = 3)";
    headerTitle = "Tune Your Consistency";
    headerSub = "Balance write latency, read latency, and fault tolerance explicitly";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient background glow
  const bgAccent =
    sec < bQuorum.start
      ? staleReadHit > 0.35
        ? SD_PALETTE.coral
        : SD_PALETTE.mint
      : sec < bCap.start
      ? qOverlapGlow > 0.35
        ? SD_PALETTE.amber
        : SD_PALETTE.mint
      : sec < bTrade.start
      ? apMode > 0.35
        ? SD_PALETTE.cyan
        : cpMode > 0.35
        ? SD_PALETTE.mint
        : SD_PALETTE.coral
      : SD_PALETTE.amber;

  // Caption highlight color
  const captionAccent = /stale|lagging|partition|isolates|rejects|conflicts/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /quorums|overlap|cap|greater|dial|strong/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /repair|newest|consistency|majority|writable|fast/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /ap|cp|replicas|postgres/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  // Geometry constants
  // Beat 1: Leader & Follower
  const b1ClientX = 540;
  const b1ClientY = 420;
  const leaderX = 295;
  const leaderY = 925;
  const followerX = 785;
  const followerY = 925;

  // Beats 2 & 3: Clean Equilateral Triangle of 3 Replicas
  const coordX = 540;
  const coordY = 398;
  const n1: [number, number] = [540, 705]; // Top apex — Quorum Intersection (W ∩ R)
  const n2: [number, number] = [295, 1125]; // Bottom-left — Majority partner
  const n3: [number, number] = [785, 1125]; // Bottom-right — Stale / Repaired / Partition-isolated

  // Replica states across Beat 2 & Beat 3
  let n1Ver = qWriteEnter > 0.45 ? "v2" : "v1";
  let n1Status = qOverlapGlow > 0.45 ? "W ∩ R OVERLAP" : qWriteEnter > 0.45 ? "WRITTEN · W" : "REPLICA";
  let n1Color = qOverlapGlow > 0.45 ? SD_PALETTE.amber : qWriteEnter > 0.45 ? SD_PALETTE.mint : SD_PALETTE.cyan;

  let n2Ver = qWriteEnter > 0.45 ? "v2" : "v1";
  let n2Status = qWriteEnter > 0.45 ? "WRITTEN · W" : "REPLICA";
  let n2Color = qWriteEnter > 0.45 ? SD_PALETTE.mint : SD_PALETTE.cyan;

  let n3Ver = n3Repaired > 0.5 ? "v2" : "v1";
  let n3Status = n3Repaired > 0.5 ? "REPAIRED" : qReadEnter > 0.45 ? "STALE · R" : "LAGGING";
  let n3Color = n3Repaired > 0.5 ? SD_PALETTE.mint : qReadEnter > 0.45 ? SD_PALETTE.coral : SD_PALETTE.muted;

  if (capActive) {
    if (apMode > 0.35) {
      n1Ver = "v3a";
      n1Status = "WRITABLE · W=1";
      n1Color = SD_PALETTE.cyan;

      n2Ver = "v3a";
      n2Status = "MAJORITY · 2/3";
      n2Color = SD_PALETTE.cyan;

      n3Ver = "v3b";
      n3Status = "200 OK · FORK";
      n3Color = SD_PALETTE.amber;
    } else if (cpMode > 0.35) {
      n1Ver = "v3";
      n1Status = "COMMIT · W=2";
      n1Color = SD_PALETTE.mint;

      n2Ver = "v3";
      n2Status = "COMMIT · W=2";
      n2Color = SD_PALETTE.mint;

      n3Ver = "v2";
      n3Status = "503 REJECTED";
      n3Color = SD_PALETTE.coral;
    } else {
      n1Ver = "v2";
      n1Status = "MAJORITY · 2/3";
      n1Color = SD_PALETTE.mint;

      n2Ver = "v2";
      n2Status = "MAJORITY · 2/3";
      n2Color = SD_PALETTE.mint;

      n3Ver = "v2";
      n3Status = "ISOLATED · 1/3";
      n3Color = SD_PALETTE.coral;
    }
  }

  // Jagged network partition fault line slicing cleanly between {N1, N2} and {N3}
  const faultPath =
    "M 815 760 L 735 835 L 758 860 L 662 915 L 688 955 L 615 1045 L 636 1072 L 589 1125 L 610 1165 L 545 1275";
  const faultLength = 760;

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.11}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACT 1: LEADER–FOLLOWER REPLICATION LAG & STALE READ
         =================================================================== */}
      {promptFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: promptFade }}
        >
          {/* Write stream: User -> Leader (sage emerald) */}
          <PhotonConduit
            p0={[b1ClientX - 48, b1ClientY + 46]}
            p1={[b1ClientX - 185, 585]}
            p2={[leaderX - 30, 710]}
            p3={[leaderX, leaderY - 98]}
            color={SD_PALETTE.mint}
            count={6}
            speed={0.72}
            sec={sec}
            opacity={0.92}
          />
          <text
            x={330}
            y={640}
            textAnchor="end"
            fill={SD_PALETTE.mint}
            fontFamily="Menlo, Monaco, 'SF Mono', monospace"
            fontSize={18}
            fontWeight={700}
          >
            WRITE avatar = v2
          </text>

          {/* Slow dashed async replication lag stream: Leader -> Follower */}
          <path
            d={`M ${leaderX + 102} ${leaderY} Q 540 ${leaderY + 34} ${followerX - 102} ${followerY}`}
            fill="none"
            stroke={SD_PALETTE.amber}
            strokeOpacity={0.38}
            strokeWidth={2}
            strokeDasharray="7 9"
          />
          {/* One slow lagging WAL packet crawling halfway across */}
          <circle
            cx={leaderX + 108 + lagPulseProgress * (followerX - leaderX - 216)}
            cy={leaderY + Math.sin(lagPulseProgress * Math.PI) * 17}
            r={6}
            fill={SD_PALETTE.amber}
            opacity={0.85}
          />
          <text
            x={540}
            y={leaderY - 26}
            textAnchor="middle"
            fill={SD_PALETTE.amber}
            fontFamily="Menlo, Monaco, 'SF Mono', monospace"
            fontSize={17}
            fontWeight={700}
            opacity={0.88}
          >
            ASYNC WAL · 500ms LAG
          </text>

          {/* Immediate Read request: User -> Follower */}
          <PhotonConduit
            p0={[b1ClientX + 48, b1ClientY + 46]}
            p1={[b1ClientX + 185, 585]}
            p2={[followerX + 30, 710]}
            p3={[followerX, followerY - 98]}
            color={SD_PALETTE.cyan}
            count={5}
            speed={0.8}
            sec={sec}
            opacity={smooth(bPrompt.start + bPrompt.dur * 0.36, bPrompt.start + bPrompt.dur * 0.48, sec)}
          />

          {/* Stale Read response returning crimson v1 back to User */}
          <PhotonConduit
            p0={[followerX - 42, followerY - 90]}
            p1={[followerX - 115, 705]}
            p2={[b1ClientX + 95, 595]}
            p3={[b1ClientX + 18, b1ClientY + 54]}
            color={SD_PALETTE.coral}
            count={7}
            speed={0.96}
            sec={sec}
            opacity={staleReadHit}
          />
          {staleReadHit > 0.1 && (
            <text
              x={768}
              y={640}
              textAnchor="start"
              fill={SD_PALETTE.coral}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={18}
              fontWeight={700}
              opacity={staleReadHit}
            >
              RETURNS v1 (STALE!)
            </text>
          )}

          {/* Open circular nodes */}
          <ClientConstellation
            cx={b1ClientX}
            cy={b1ClientY}
            radius={54}
            title="USER"
            subtitle={staleReadHit > 0.45 ? "SEES OLD v1" : "AVATAR UPDATE"}
            accent={staleReadHit > 0.45 ? SD_PALETTE.coral : SD_PALETTE.cyan}
            sec={sec}
          />

          <ReplicaRingNode
            cx={leaderX}
            cy={leaderY}
            radius={90}
            name="LEADER"
            versionLabel={leaderUpdated > 0.5 ? "v2" : "v1"}
            statusLabel={leaderUpdated > 0.5 ? "FRESH · PRIMARY" : "PRIMARY"}
            ringColor={leaderUpdated > 0.5 ? SD_PALETTE.mint : SD_PALETTE.cyan}
            progress={0.98}
            sec={sec}
          />

          <ReplicaRingNode
            cx={followerX}
            cy={followerY}
            radius={90}
            name="FOLLOWER"
            versionLabel="v1"
            statusLabel={staleReadHit > 0.4 ? "STALE READ" : "REPLICA · LAG"}
            ringColor={staleReadHit > 0.4 ? SD_PALETTE.coral : SD_PALETTE.muted}
            progress={0.42 + pFrac * 0.25}
            shockwaveColor={staleReadHit > 0.4 ? SD_PALETTE.coral : undefined}
            sec={sec}
          />

          {/* Hairline Orthogonal Leader Callouts */}
          <LeaderCallout
            targetX={leaderX + 20}
            targetY={leaderY + 95}
            labelX={270}
            labelY={1205}
            badge="WRITE · v2"
            caption="Committed on leader"
            color={SD_PALETTE.mint}
            align="left"
            opacity={leaderUpdated}
          />
          <LeaderCallout
            targetX={followerX - 20}
            targetY={followerY + 95}
            labelX={785}
            labelY={1205}
            badge="STALE · v1"
            caption="500ms replica lag"
            color={SD_PALETTE.coral}
            align="right"
            opacity={staleReadHit}
          />
        </svg>
      )}

      {/* ===================================================================
          ACTS 2 & 3: EQUILATERAL QUORUM TRIANGLE + CAP NETWORK PARTITION
         =================================================================== */}
      {triangleFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: triangleFade }}
        >
          {/* --- A. TRIANGLE MESH CONDUITS --- */}
          {/* N1 <-> N2 edge (always healthy — Majority backbone!) */}
          <line
            x1={n1[0]}
            y1={n1[1]}
            x2={n2[0]}
            y2={n2[1]}
            stroke={capActive ? SD_PALETTE.mint : "rgba(148, 163, 184, 0.30)"}
            strokeOpacity={capActive ? 0.55 : 0.4}
            strokeWidth={capActive ? 2.6 : 1.8}
          />
          {/* N1 <-> N3 edge (snaps during partition!) */}
          <line
            x1={n1[0]}
            y1={n1[1]}
            x2={n3[0]}
            y2={n3[1]}
            stroke={capActive ? SD_PALETTE.coral : "rgba(148, 163, 184, 0.30)"}
            strokeOpacity={capActive ? 0.22 : 0.4}
            strokeWidth={1.8}
            strokeDasharray={capActive ? "6 10" : undefined}
          />
          {/* N2 <-> N3 edge (snaps during partition!) */}
          <line
            x1={n2[0]}
            y1={n2[1]}
            x2={n3[0]}
            y2={n3[1]}
            stroke={capActive ? SD_PALETTE.coral : "rgba(148, 163, 184, 0.30)"}
            strokeOpacity={capActive ? 0.22 : 0.4}
            strokeWidth={1.8}
            strokeDasharray={capActive ? "6 10" : undefined}
          />

          {/* --- B. BEAT 2 QUORUM SET ARCS & PHOTON STREAMS --- */}
          {!capActive && (
            <g>
              {/* Soft open curved contour highlighting Write Quorum W=2 {N1, N2} */}
              <path
                d="M 480 610 C 340 660, 195 920, 210 1165 C 235 1255, 365 1250, 415 1145 C 480 1010, 585 845, 615 745"
                fill="none"
                stroke={SD_PALETTE.mint}
                strokeOpacity={0.32 * qWriteEnter}
                strokeWidth={2}
                strokeDasharray="8 9"
              />
              {/* Soft open curved contour highlighting Read Quorum R=2 {N1, N3} */}
              <path
                d="M 600 610 C 740 660, 885 920, 870 1165 C 845 1255, 715 1250, 665 1145 C 600 1010, 495 845, 465 745"
                fill="none"
                stroke={SD_PALETTE.cyan}
                strokeOpacity={0.32 * qReadEnter}
                strokeWidth={2}
                strokeDasharray="8 9"
              />

              {/* WRITE W=2 photon streams: Coordinator -> N1 and Coordinator -> N2 */}
              <PhotonConduit
                p0={[coordX - 18, coordY + 48]}
                p1={[coordX - 38, 520]}
                p2={[n1[0] - 26, 575]}
                p3={[n1[0] - 12, n1[1] - 88]}
                color={SD_PALETTE.mint}
                count={5}
                speed={0.85}
                sec={sec}
                opacity={qWriteEnter}
              />
              <PhotonConduit
                p0={[coordX - 44, coordY + 26]}
                p1={[250, 540]}
                p2={[185, 840]}
                p3={[n2[0] - 32, n2[1] - 84]}
                color={SD_PALETTE.mint}
                count={6}
                speed={0.72}
                sec={sec}
                opacity={qWriteEnter}
              />

              {/* READ R=2 photon streams: Coordinator -> N1 and Coordinator -> N3 */}
              <PhotonConduit
                p0={[coordX + 18, coordY + 48]}
                p1={[coordX + 38, 520]}
                p2={[n1[0] + 26, 575]}
                p3={[n1[0] + 12, n1[1] - 88]}
                color={SD_PALETTE.cyan}
                count={5}
                speed={0.9}
                sec={sec}
                opacity={qReadEnter}
              />
              <PhotonConduit
                p0={[coordX + 44, coordY + 26]}
                p1={[830, 540]}
                p2={[895, 840]}
                p3={[n3[0] + 32, n3[1] - 84]}
                color={SD_PALETTE.cyan}
                count={6}
                speed={0.74}
                sec={sec}
                opacity={qReadEnter}
              />

              {/* Background READ REPAIR photon pulse: N1 -> N3 */}
              {qRepairEnter > 0.02 && (
                <PhotonConduit
                  p0={[n1[0] + 44, n1[1] + 74]}
                  p1={[655, 860]}
                  p2={[710, 960]}
                  p3={[n3[0] - 42, n3[1] - 74]}
                  color={SD_PALETTE.mint}
                  count={5}
                  speed={0.95}
                  sec={sec}
                  opacity={qRepairEnter}
                  particleRadius={7.5}
                  strokeWidth={2.8}
                />
              )}
            </g>
          )}

          {/* --- C. BEAT 3 CAP PARTITION FAULT LINE & CP / AP FLOWS --- */}
          {capActive && (
            <g>
              {/* Jagged editorial-crimson network partition fault line */}
              <path
                d={faultPath}
                fill="none"
                stroke={SD_PALETTE.coral}
                strokeWidth={10}
                strokeOpacity={0.14 * partitionDraw}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={faultLength}
                strokeDashoffset={faultLength * (1 - partitionDraw)}
              />
              <path
                d={faultPath}
                fill="none"
                stroke={SD_PALETTE.coral}
                strokeWidth={3.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={faultLength}
                strokeDashoffset={faultLength * (1 - partitionDraw)}
              />

              {/* Clean crimson break X markers where mesh links snapped */}
              {partitionDraw > 0.45 && (
                <g opacity={smooth(0.45, 0.75, partitionDraw)}>
                  {[
                    [662, 915],
                    [589, 1125],
                  ].map(([bx, by], idx) => (
                    <g key={idx} transform={`translate(${bx}, ${by})`}>
                      <circle r={15} fill="#0A0C10" stroke={SD_PALETTE.coral} strokeWidth={1.8} />
                      <line x1={-6} y1={-6} x2={6} y2={6} stroke={SD_PALETTE.coral} strokeWidth={2.2} />
                      <line x1={6} y1={-6} x2={-6} y2={6} stroke={SD_PALETTE.coral} strokeWidth={2.2} />
                    </g>
                  ))}
                </g>
              )}

              {/* CP MODE: Majority writes succeed (W=2 on N1 & N2), Minority write to N3 rejected */}
              {cpMode > 0.02 && (
                <g opacity={cpMode}>
                  <PhotonConduit
                    p0={[coordX - 24, coordY + 46]}
                    p1={[coordX - 55, 525]}
                    p2={[n1[0] - 25, 585]}
                    p3={[n1[0] - 10, n1[1] - 88]}
                    color={SD_PALETTE.mint}
                    count={5}
                    speed={0.85}
                    sec={sec}
                  />
                  <PhotonConduit
                    p0={[coordX - 46, coordY + 26]}
                    p1={[250, 540]}
                    p2={[185, 840]}
                    p3={[n2[0] - 32, n2[1] - 84]}
                    color={SD_PALETTE.mint}
                    count={5}
                    speed={0.76}
                    sec={sec}
                  />
                  {/* Attempted minority write blocked before N3 */}
                  <PhotonConduit
                    p0={[940, 965]}
                    p1={[915, 1005]}
                    p2={[895, 1030]}
                    p3={[868, 1058]}
                    color={SD_PALETTE.coral}
                    count={3}
                    speed={0.9}
                    sec={sec}
                    dashed
                  />
                  <g transform="translate(866, 1056)">
                    <circle r={16} fill="#0A0C10" stroke={SD_PALETTE.coral} strokeWidth={2.2} />
                    <line x1={-6} y1={-6} x2={6} y2={6} stroke={SD_PALETTE.coral} strokeWidth={2.4} />
                    <line x1={6} y1={-6} x2={-6} y2={6} stroke={SD_PALETTE.coral} strokeWidth={2.4} />
                  </g>
                </g>
              )}

              {/* AP MODE: Both sides stay writable (W=1) — Majority gets v3a, N3 gets v3b */}
              {apMode > 0.02 && (
                <g opacity={apMode}>
                  <PhotonConduit
                    p0={[coordX - 24, coordY + 46]}
                    p1={[coordX - 55, 525]}
                    p2={[n1[0] - 25, 585]}
                    p3={[n1[0] - 10, n1[1] - 88]}
                    color={SD_PALETTE.cyan}
                    count={5}
                    speed={0.85}
                    sec={sec}
                  />
                  {/* Direct minority write accepted on N3 */}
                  <PhotonConduit
                    p0={[960, 945]}
                    p1={[935, 995]}
                    p2={[895, 1035]}
                    p3={[n3[0] + 62, n3[1] - 62]}
                    color={SD_PALETTE.amber}
                    count={5}
                    speed={0.86}
                    sec={sec}
                  />
                  {/* Reconciliation hint arc once link heals */}
                  {reconcileHint > 0.05 && (
                    <g opacity={reconcileHint}>
                      <path
                        d={`M ${n2[0] + 84} ${n2[1] + 55} Q 540 1290 ${n3[0] - 84} ${n3[1] + 55}`}
                        fill="none"
                        stroke={SD_PALETTE.amber}
                        strokeWidth={2}
                        strokeDasharray="6 8"
                      />
                      <text
                        x={540}
                        y={1272}
                        textAnchor="middle"
                        fill={SD_PALETTE.amber}
                        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                        fontSize={17}
                        fontWeight={700}
                      >
                        MERGE v3a ⊕ v3b ON HEAL
                      </text>
                    </g>
                  )}
                </g>
              )}
            </g>
          )}

          {/* --- D. COORDINATOR + 3 OPEN CIRCULAR REPLICA RINGS --- */}
          <ClientConstellation
            cx={coordX}
            cy={coordY}
            radius={46}
            title="CLIENT"
            subtitle={
              capActive
                ? apMode > 0.35
                  ? "AP · W = 1"
                  : cpMode > 0.35
                  ? "CP · W = 2"
                  : "PARTITIONED"
                : qReadEnter > 0.45
                ? "W=2 · R=2"
                : "COORDINATOR"
            }
            accent={
              capActive
                ? apMode > 0.35
                  ? SD_PALETTE.cyan
                  : cpMode > 0.35
                  ? SD_PALETTE.mint
                  : SD_PALETTE.coral
                : SD_PALETTE.amber
            }
            sec={sec}
          />

          {/* NODE 1 (Top Apex — Illuminated Champagne-Gold Quorum Intersection in Beat 2!) */}
          <ReplicaRingNode
            cx={n1[0]}
            cy={n1[1]}
            radius={82}
            name="NODE 1"
            versionLabel={n1Ver}
            statusLabel={n1Status}
            ringColor={n1Color}
            progress={0.98}
            haloColor={SD_PALETTE.amber}
            haloStrength={qOverlapGlow}
            sec={sec}
          />

          {/* NODE 2 (Bottom-Left) */}
          <ReplicaRingNode
            cx={n2[0]}
            cy={n2[1]}
            radius={82}
            name="NODE 2"
            versionLabel={n2Ver}
            statusLabel={n2Status}
            ringColor={n2Color}
            progress={0.96}
            sec={sec}
          />

          {/* NODE 3 (Bottom-Right — Stale -> Repaired -> Partition Isolated) */}
          <ReplicaRingNode
            cx={n3[0]}
            cy={n3[1]}
            radius={82}
            name="NODE 3"
            versionLabel={n3Ver}
            statusLabel={n3Status}
            ringColor={n3Color}
            progress={capActive && apMode < 0.35 ? 0.35 : n3Repaired > 0.5 ? 0.98 : 0.48}
            shockwaveColor={
              (capActive && cpMode > 0.35) || (!capActive && qReadEnter > 0.45 && n3Repaired < 0.5)
                ? SD_PALETTE.coral
                : undefined
            }
            dimmed={capActive && apMode < 0.35}
            sec={sec}
          />

          {/* --- E. FLOATING QUORUM MATH LINE (Beat 2) --- */}
          {!capActive && (
            <g opacity={qWriteEnter}>
              <line
                x1={230}
                y1={1316}
                x2={850}
                y2={1316}
                stroke="rgba(230, 199, 122, 0.28)"
                strokeWidth={1.2}
              />
              <text
                x={540}
                y={1366}
                textAnchor="middle"
                fill={SD_PALETTE.amber}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={28}
                fontWeight={800}
                letterSpacing="0.06em"
              >
                W + R &gt; N   ·   2 + 2 &gt; 3
              </text>
              <text
                x={540}
                y={1402}
                textAnchor="middle"
                fill={SD_PALETTE.muted}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={18}
                fontWeight={600}
              >
                {qRepairEnter > 0.35
                  ? "OVERLAP GUARANTEED · READ REPAIR HEALING N3"
                  : "AT LEAST 1 NODE ALWAYS HOLDS THE LATEST WRITE"}
              </text>
            </g>
          )}

          {/* --- F. ORTHOGONAL HAIRLINE LEADER CALLOUTS --- */}
          {/* Beat 2 Callouts */}
          <LeaderCallout
            targetX={335}
            targetY={865}
            labelX={245}
            labelY={695}
            badge="WRITE · W=2"
            caption="N1 & N2 store v2"
            color={SD_PALETTE.mint}
            align="left"
            opacity={qWriteEnter * (capActive ? 0 : 1)}
          />
          <LeaderCallout
            targetX={n1[0] + 108}
            targetY={n1[1] - 12}
            labelX={765}
            labelY={605}
            badge="W ∩ R · v2"
            caption="Guaranteed overlap"
            color={SD_PALETTE.amber}
            align="right"
            opacity={qOverlapGlow}
          />
          <LeaderCallout
            targetX={n3[0] - 58}
            targetY={n3[1] - 72}
            labelX={775}
            labelY={905}
            badge="READ REPAIR"
            caption="Async heal v1 → v2"
            color={SD_PALETTE.mint}
            align="right"
            opacity={qRepairEnter}
          />

          {/* Beat 3 Callouts */}
          <LeaderCallout
            targetX={662}
            targetY={915}
            labelX={765}
            labelY={735}
            badge="PARTITION"
            caption="Node 3 isolated"
            color={SD_PALETTE.coral}
            align="right"
            opacity={partitionDraw * (1 - cpMode) * (1 - apMode)}
          />
          <LeaderCallout
            targetX={375}
            targetY={915}
            labelX={270}
            labelY={795}
            badge="CP · W=2 ✓"
            caption="Majority commits v3"
            color={SD_PALETTE.mint}
            align="left"
            opacity={cpMode}
          />
          <LeaderCallout
            targetX={n3[0]}
            targetY={n3[1] + 92}
            labelX={735}
            labelY={1355}
            badge="503 REJECT"
            caption="Zero split-brain"
            color={SD_PALETTE.coral}
            align="right"
            opacity={cpMode}
          />
          <LeaderCallout
            targetX={375}
            targetY={915}
            labelX={270}
            labelY={795}
            badge="AP · W=1"
            caption="Writes v3a locally"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={apMode}
          />
          <LeaderCallout
            targetX={n3[0]}
            targetY={n3[1] + 92}
            labelX={725}
            labelY={1355}
            badge="200 OK · v3b"
            caption="Reconcile later"
            color={SD_PALETTE.amber}
            align="right"
            opacity={apMode}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN EDITORIAL QUORUM DIAL (Hairline rules, ZERO heavy boxes!)
         =================================================================== */}
      {tradeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 370,
            left: 78,
            right: 78,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 40,
          }}
        >
          {/* Option 1: Strong Overlap (W=2, R=2) */}
          <div
            style={{
              borderTop: "1.5px solid rgba(230, 199, 122, 0.45)",
              paddingTop: 22,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              opacity: smooth(bTrade.start + 0.2, bTrade.start + 1.0, sec),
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
                  fontSize: 36,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Strong Overlap
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.amber,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                W = 2 · R = 2
              </span>
            </div>
            <div style={{ fontSize: 25, color: SD_PALETTE.muted, lineHeight: 1.4, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Balanced latency</strong> · tolerates{" "}
              <strong style={{ color: SD_PALETTE.mint }}>1 node failure</strong> on reads &amp; writes
            </div>
            <MiniQuorumDots w={2} r={2} accent={SD_PALETTE.amber} />
          </div>

          {/* Option 2: Fast Writes (W=1, R=3) */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.45)",
              paddingTop: 22,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              opacity: smooth(bTrade.start + bTrade.dur * 0.34, bTrade.start + bTrade.dur * 0.46, sec),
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
                  fontSize: 36,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Fast Writes
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.mint,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                W = 1 · R = 3
              </span>
            </div>
            <div style={{ fontSize: 25, color: SD_PALETTE.muted, lineHeight: 1.4, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Single-hop writes</strong> ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− reads stall</strong> if any replica is down
            </div>
            <MiniQuorumDots w={1} r={3} accent={SD_PALETTE.mint} />
          </div>

          {/* Option 3: Fast Reads (W=3, R=1) */}
          <div
            style={{
              borderTop: "1.5px solid rgba(147, 197, 232, 0.45)",
              paddingTop: 22,
              display: "flex",
              flexDirection: "column",
              gap: 10,
              opacity: smooth(bTrade.start + bTrade.dur * 0.62, bTrade.start + bTrade.dur * 0.74, sec),
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 15,
                  height: 15,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.cyan,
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
                Fast Reads
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.cyan,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                W = 3 · R = 1
              </span>
            </div>
            <div style={{ fontSize: 25, color: SD_PALETTE.muted, lineHeight: 1.4, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Local single-node reads</strong> ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− writes block</strong> on any replica outage
            </div>
            <MiniQuorumDots w={3} r={1} accent={SD_PALETTE.cyan} />
          </div>

          {/* Bottom Hairline Rule Summary */}
          <div
            style={{
              borderTop: "1px solid rgba(148, 163, 184, 0.22)",
              paddingTop: 22,
              textAlign: "center",
              fontSize: 25,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.4,
            }}
          >
            Drop below <span style={{ color: SD_PALETTE.amber }}>W + R &gt; N</span> and you trade into{" "}
            <span style={{ color: SD_PALETTE.coral }}>eventual consistency</span>.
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

export default ReplicationQuorumConsistencyScene;
