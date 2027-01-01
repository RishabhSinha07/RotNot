import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import {
  BareHeader,
  BeatTiming,
  buildKineticCaptions,
  ConcentricRingNode,
  DatabaseDiscNode,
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

const DesignJobSchedulerScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 17);
  const bBuckets = beatRange(beats, "time_buckets", 17, 18);
  const bLeases = beatRange(beats, "leases_backoff", 35, 20);
  const bTrade = beatRange(beats, "tradeoffs", 55, 15);

  const credit =
    manifest?.credits?.[0]?.display_text || "Distributed Cron & Notification Systems · Alex Xu";

  // Smooth crossfades between the 4 architectural acts
  const act1Opacity = 1 - smooth(bBuckets.start - 0.15, bBuckets.start + 0.55, sec);
  const act2Opacity =
    smooth(bBuckets.start, bBuckets.start + 0.65, sec) *
    (1 - smooth(bLeases.start - 0.15, bLeases.start + 0.55, sec));
  const act3Opacity =
    smooth(bLeases.start, bLeases.start + 0.65, sec) *
    (1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec));
  const act4Opacity = smooth(bTrade.start, bTrade.start + 0.75, sec);

  // =========================================================================
  // ACT 1 TIMING: Polling Lock & Duplicate Collision
  // =========================================================================
  const pFrac = clamp01((sec - bPrompt.start) / Math.max(1, bPrompt.dur));
  const dbCpu = 24 + 75 * smooth(bPrompt.start + 2.0, bPrompt.start + 8.5, sec);
  const dupWave = smooth(bPrompt.start + 7.5, bPrompt.start + 9.2, sec);
  const dbStatus = dbCpu >= 75 ? "ROW LOCKS · 2× EXEC" : "SCANNING 10M ROWS";

  // =========================================================================
  // ACT 2 TIMING: Circular 60-Tick Time-Wheel -> Priority Queues
  // =========================================================================
  const tbElapsed = Math.max(0, sec - bBuckets.start);
  const tbFrac = clamp01(tbElapsed / Math.max(1, bBuckets.dur));
  const wheelTickIndex = Math.floor((42 + tbElapsed * 1.15) % 60);
  const activeTickAngleDeg = wheelTickIndex * 6 - 90; // 0 tick at 12 o'clock
  const activeTickRad = (activeTickAngleDeg * Math.PI) / 180;
  const pqEnter = smooth(bBuckets.start + 4.8, bBuckets.start + 6.8, sec);
  const dispatcherEnter = smooth(bBuckets.start + 2.4, bBuckets.start + 4.2, sec);

  // =========================================================================
  // ACT 3 TIMING: Visibility Leases, Crash Handoff, Exponential Backoff -> DLQ
  // =========================================================================
  const lbElapsed = Math.max(0, sec - bLeases.start);
  const lbFrac = clamp01(lbElapsed / Math.max(1, bLeases.dur));
  const crashMoment = bLeases.start + bLeases.dur * 0.30;
  const handoffMoment = bLeases.start + bLeases.dur * 0.42;
  const backoffMoment = bLeases.start + bLeases.dur * 0.56;
  const dlqMoment = bLeases.start + bLeases.dur * 0.78;

  const isCrashed = sec >= crashMoment;
  const leaseADrain =
    sec < crashMoment
      ? 0.92 - 0.16 * ((lbElapsed % 2.4) / 2.4)
      : clamp01(1 - (sec - crashMoment) / 1.4) * 0.72;
  const handoffFade = smooth(handoffMoment, handoffMoment + 1.1, sec);
  const backoffEnter = smooth(backoffMoment, backoffMoment + 1.1, sec);
  const dlqEnter = smooth(dlqMoment, dlqMoment + 1.0, sec);
  const inBackoffPhase = sec >= backoffMoment;

  // =========================================================================
  // DYNAMIC EDITORIAL HEADER COPY
  // =========================================================================
  let headerEyebrow = "SYSTEM DESIGN · JOB SCHEDULER";
  let headerTitle = "10M Scheduled Jobs / Min";
  let headerSub = "Polling one SQL table locks rows and double-fires across racing workers";
  let headerAccent = SD_PALETTE.coral;

  if (sec >= bBuckets.start && sec < bLeases.start) {
    headerEyebrow = "SHARDING · TIME-WHEEL BUCKETS";
    headerTitle = "Minute-Level Time Buckets";
    headerSub = "bucket = floor(run_at / 60) → claim active minute → isolate Priority Queues";
    headerAccent = SD_PALETTE.amber;
  } else if (sec >= bLeases.start && sec < bTrade.start) {
    if (!inBackoffPhase) {
      headerEyebrow = "FAULT TOLERANCE · VISIBILITY LEASE";
      headerTitle = isCrashed ? "Crash → Lease Expiry Handoff" : "Atomic Leases & Heartbeats";
      headerSub = isCrashed
        ? "Worker A drops heartbeats → lease expires → Worker B retries idempotently"
        : "Workers lock jobs with a visibility lease and renew via steady heartbeats";
      headerAccent = isCrashed ? SD_PALETTE.coral : SD_PALETTE.mint;
    } else {
      headerEyebrow = "RELIABILITY · IDEMPOTENT BACKOFF";
      headerTitle = "Backoff + Jitter → DLQ";
      headerSub = "Idempotency keys prevent double-exec · permanent failures quarantine in DLQ";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (sec >= bTrade.start) {
    headerEyebrow = "ARCHITECTURE SUMMARY · 3 PILLARS";
    headerTitle = "Distributed Job Scheduler";
    headerSub = "Scale reminders & billing to 10M/min with zero duplicate side effects";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient background glow tracks active architectural state
  const bgAccent =
    sec < bBuckets.start
      ? SD_PALETTE.coral
      : sec < bLeases.start
      ? SD_PALETTE.amber
      : sec < bTrade.start
      ? isCrashed && !inBackoffPhase
        ? SD_PALETTE.coral
        : inBackoffPhase
        ? SD_PALETTE.amber
        : SD_PALETTE.mint
      : SD_PALETTE.cyan;

  // Caption highlight accent for key domain terms
  const captionAccent = /locks|saturates|duplicate|crashes|crash|expires|failures|dead-letter|full-table/i.test(
    activeCaption
  )
    ? SD_PALETTE.coral
    : /time|buckets|bucket|priority|otp|exponential|backoff|jitter|sharding/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /lease|leases|heartbeats|idempotency|idempotent|safely|safety|isolation/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /queues|queue|dispatchers|bulk|workers/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  // Act 1 racing worker coordinates
  const pollWorkers = [
    { id: "W-1", x: 180, y: 475 },
    { id: "W-2", x: 360, y: 440 },
    { id: "W-3", x: 540, y: 428 },
    { id: "W-4", x: 720, y: 440 },
    { id: "W-5", x: 900, y: 475 },
  ];

  // Act 2 geometry
  const wheelCx = 540;
  const wheelCy = 615;
  const wheelOuterR = 196;
  const wheelInnerR = 136;
  const dispX = 540;
  const dispY = 928;
  const otpX = 288;
  const otpY = 1248;
  const bulkX = 792;
  const bulkY = 1248;

  // Act 3 geometry
  const qHubX = 540;
  const qHubY = 432;
  const wAx = 278;
  const wAy = 735;
  const wBx = 802;
  const wBy = 735;
  const boBaseY = 1272;
  const dlqX = 865;
  const dlqY = 1255;

  // Exponential backoff arc definitions (x0 -> x1, peak height)
  const backoffArcs: Array<{
    p0: [number, number];
    p1: [number, number];
    p2: [number, number];
    p3: [number, number];
    label: string;
    color: string;
  }> = [
    {
      p0: [120, boBaseY],
      p1: [148, boBaseY - 76],
      p2: [204, boBaseY - 76],
      p3: [232, boBaseY],
      label: "1s ± jit",
      color: SD_PALETTE.cyan,
    },
    {
      p0: [232, boBaseY],
      p1: [275, boBaseY - 126],
      p2: [365, boBaseY - 126],
      p3: [408, boBaseY],
      label: "4s ± jit",
      color: SD_PALETTE.amber,
    },
    {
      p0: [408, boBaseY],
      p1: [468, boBaseY - 178],
      p2: [586, boBaseY - 178],
      p3: [646, boBaseY],
      label: "16s ± jit",
      color: SD_PALETTE.coral,
    },
  ];

  // Animated backoff hopping photon across the 3 arcs
  const hopCycle = ((sec - backoffMoment) * 0.42) % 1;
  const hopPhase = hopCycle < 0 ? 0 : hopCycle;
  let hopPos: [number, number] = [120, boBaseY];
  let hopColor = SD_PALETTE.cyan;
  if (hopPhase < 0.28) {
    const t = hopPhase / 0.28;
    hopPos = evalCubicBezier(t, backoffArcs[0].p0, backoffArcs[0].p1, backoffArcs[0].p2, backoffArcs[0].p3);
    hopColor = backoffArcs[0].color;
  } else if (hopPhase < 0.62) {
    const t = (hopPhase - 0.28) / 0.34;
    hopPos = evalCubicBezier(t, backoffArcs[1].p0, backoffArcs[1].p1, backoffArcs[1].p2, backoffArcs[1].p3);
    hopColor = backoffArcs[1].color;
  } else {
    const t = (hopPhase - 0.62) / 0.38;
    hopPos = evalCubicBezier(t, backoffArcs[2].p0, backoffArcs[2].p1, backoffArcs[2].p2, backoffArcs[2].p3);
    hopColor = backoffArcs[2].color;
  }

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.10}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* =====================================================================
          ACT 1: CRIMSON POLLING COLLISION (SQL Table Contention + Duplicate Exec)
         ===================================================================== */}
      {act1Opacity > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act1Opacity }}
        >
          {/* Racing polling conduits from all 5 workers straight into shared SQL table */}
          {pollWorkers.map((w, idx) => {
            const targetOffset = (idx - 2) * 28;
            return (
              <PhotonConduit
                key={w.id}
                p0={[w.x, w.y + 38]}
                p1={[w.x * 0.65 + 540 * 0.35, 720]}
                p2={[540 + targetOffset * 2.1, 900]}
                p3={[540 + targetOffset, 1042]}
                color={SD_PALETTE.coral}
                count={7 + (idx % 3)}
                speed={0.82 + (idx % 3) * 0.14}
                sec={sec}
                strokeWidth={2.2}
                particleRadius={5.8}
              />
            );
          })}

          {/* Open hairline SQL query strip (zero chunky card!) */}
          <g transform="translate(540, 646)">
            <line x1={-370} y1={-24} x2={370} y2={-24} stroke={SD_PALETTE.coral} strokeOpacity={0.34} strokeWidth={1.2} />
            <line x1={-370} y1={24} x2={370} y2={24} stroke={SD_PALETTE.coral} strokeOpacity={0.34} strokeWidth={1.2} />
            <rect x={-370} y={-23} width={740} height={46} fill="rgba(10, 12, 16, 0.78)" />
            <text
              y={6}
              textAnchor="middle"
              fill={SD_PALETTE.hero}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={21}
              fontWeight={700}
              letterSpacing="0.02em"
            >
              {"SELECT * FROM jobs WHERE "}
              <tspan fill={SD_PALETTE.coral}>{"run_at <= NOW()"}</tspan>
            </text>
          </g>

          {/* Duplicate execution collision reticle between W-2 & W-3 beams */}
          {dupWave > 0.02 && (
            <g transform="translate(458, 842)" opacity={dupWave}>
              <circle
                r={26 + ((sec * 42) % 34)}
                fill="none"
                stroke={SD_PALETTE.coral}
                strokeWidth={1.8}
                opacity={Math.max(0, 0.75 - (((sec * 42) % 34) / 34) * 0.75)}
              />
              <circle r={24} fill="rgba(10, 12, 16, 0.90)" stroke={SD_PALETTE.coral} strokeWidth={2.2} />
              <text
                y={6}
                textAnchor="middle"
                fill={SD_PALETTE.coral}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={16}
                fontWeight={800}
              >
                2×
              </text>
            </g>
          )}

          {/* 5 Racing Worker Open Rings */}
          {pollWorkers.map((w, idx) => {
            const jitter = 0.5 + 0.5 * Math.sin(sec * 7 + idx * 1.3);
            return (
              <g key={w.id} transform={`translate(${w.x}, ${w.y})`}>
                <circle r={42} fill={SD_PALETTE.coral} opacity={0.06 + jitter * 0.06} />
                <circle
                  r={33}
                  fill="rgba(14, 18, 26, 0.92)"
                  stroke={idx === 1 || idx === 2 ? SD_PALETTE.coral : "rgba(224,108,117,0.58)"}
                  strokeWidth={2}
                />
                <circle
                  r={39}
                  fill="none"
                  stroke={SD_PALETTE.coral}
                  strokeOpacity={0.32}
                  strokeWidth={1.1}
                  strokeDasharray="4 6"
                  transform={`rotate(${sec * (idx % 2 === 0 ? 48 : -48)})`}
                />
                <text
                  y={6}
                  textAnchor="middle"
                  fill={SD_PALETTE.hero}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={18}
                  fontWeight={700}
                >
                  {w.id}
                </text>
              </g>
            );
          })}

          {/* Shared SQL Jobs Table Disc Node */}
          <DatabaseDiscNode
            cx={540}
            cy={1100}
            label="JOBS · SQL TABLE"
            cpuPct={dbCpu}
            statusText={dbStatus}
            sec={sec}
          />

          {/* Orthogonal Hairline Leader Callouts */}
          <LeaderCallout
            targetX={432}
            targetY={842}
            labelX={272}
            labelY={826}
            badge="2× DUPLICATE"
            caption="Racing workers claim row"
            color={SD_PALETTE.coral}
            align="left"
            opacity={dupWave}
          />
          <LeaderCallout
            targetX={614}
            targetY={1088}
            labelX={792}
            labelY={1255}
            badge="TABLE LOCK"
            caption="Full scan every second"
            color={SD_PALETTE.coral}
            align="right"
            opacity={smooth(bPrompt.start + 3.2, bPrompt.start + 4.8, sec)}
          />
        </svg>
      )}

      {/* =====================================================================
          ACT 2: CIRCULAR 60-TICK TIME-WHEEL -> PRIORITY QUEUE ISOLATION
         ===================================================================== */}
      {act2Opacity > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act2Opacity }}
        >
          {/* Conduit: Active Wheel Rim -> Lightweight Dispatcher */}
          {dispatcherEnter > 0.02 && (
            <PhotonConduit
              p0={[wheelCx, wheelCy + wheelOuterR + 8]}
              p1={[wheelCx, wheelCy + wheelOuterR + 42]}
              p2={[dispX, dispY - 72]}
              p3={[dispX, dispY - 48]}
              color={SD_PALETTE.amber}
              count={5}
              speed={1.05}
              sec={sec}
              opacity={dispatcherEnter}
              strokeWidth={2.6}
            />
          )}

          {/* Diverging Priority Conduits: Dispatcher -> High-Priority OTP (Gold) & Low-Priority Bulk (Ice-Steel) */}
          {pqEnter > 0.02 && (
            <g opacity={pqEnter}>
              {/* Fast High-Priority OTP Stream (Champagne Gold) */}
              <PhotonConduit
                p0={[dispX - 36, dispY + 34]}
                p1={[dispX - 180, dispY + 110]}
                p2={[otpX + 35, otpY - 170]}
                p3={[otpX, otpY - 98]}
                color={SD_PALETTE.amber}
                count={10}
                speed={1.18}
                sec={sec}
                strokeWidth={3}
                particleRadius={6.8}
              />
              {/* Steady Low-Priority Bulk Stream (Ice-Steel) */}
              <PhotonConduit
                p0={[dispX + 36, dispY + 34]}
                p1={[dispX + 180, dispY + 110]}
                p2={[bulkX - 35, bulkY - 170]}
                p3={[bulkX, bulkY - 98]}
                color={SD_PALETTE.cyan}
                count={6}
                speed={0.55}
                sec={sec}
                strokeWidth={2.2}
                particleRadius={5.8}
                dashed
              />
            </g>
          )}

          {/* --- SLEEK 60-TICK CIRCULAR TIME-WHEEL --- */}
          <g transform={`translate(${wheelCx}, ${wheelCy})`}>
            {/* Ambient champagne halo */}
            <circle r={wheelOuterR + 40} fill={SD_PALETTE.amber} opacity={0.055} />
            {/* Precision outer hairline ring */}
            <circle
              r={wheelOuterR + 12}
              fill="none"
              stroke="rgba(148, 163, 184, 0.20)"
              strokeWidth={1.2}
              strokeDasharray="3 9"
            />
            <circle
              r={wheelOuterR}
              fill="rgba(12, 16, 24, 0.88)"
              stroke="rgba(148, 163, 184, 0.28)"
              strokeWidth={1.5}
            />

            {/* 60 radial minute-bucket ticks */}
            {Array.from({ length: 60 }, (_, i) => {
              const deg = i * 6 - 90;
              const rad = (deg * Math.PI) / 180;
              const isMajor = i % 5 === 0;
              const distFromActive = ((wheelTickIndex - i) % 60 + 60) % 60;
              const isActive = distFromActive === 0;
              const isTrail = distFromActive > 0 && distFromActive <= 5;
              const r1 = wheelOuterR - (isActive ? 34 : isMajor ? 24 : 15);
              const r2 = wheelOuterR - 4;
              const strokeCol = isActive
                ? SD_PALETTE.amber
                : isTrail
                ? SD_PALETTE.amber
                : isMajor
                ? "rgba(243, 245, 248, 0.56)"
                : "rgba(148, 163, 184, 0.28)";
              const strokeOp = isActive ? 1 : isTrail ? 0.62 - distFromActive * 0.1 : 1;
              return (
                <line
                  key={i}
                  x1={Math.cos(rad) * r1}
                  y1={Math.sin(rad) * r1}
                  x2={Math.cos(rad) * r2}
                  y2={Math.sin(rad) * r2}
                  stroke={strokeCol}
                  strokeOpacity={strokeOp}
                  strokeWidth={isActive ? 4.2 : isMajor ? 2.2 : 1.3}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Highlighted active minute pointer beacon */}
            <circle
              cx={Math.cos(activeTickRad) * (wheelOuterR - 4)}
              cy={Math.sin(activeTickRad) * (wheelOuterR - 4)}
              r={10}
              fill={SD_PALETTE.amber}
              opacity={0.25}
            />
            <circle
              cx={Math.cos(activeTickRad) * (wheelOuterR - 4)}
              cy={Math.sin(activeTickRad) * (wheelOuterR - 4)}
              r={4.8}
              fill={SD_PALETTE.hero}
            />

            {/* Inner dial hairline */}
            <circle
              r={wheelInnerR}
              fill="rgba(10, 12, 16, 0.94)"
              stroke={SD_PALETTE.amber}
              strokeOpacity={0.42}
              strokeWidth={1.6}
            />
            <circle
              r={wheelInnerR - 14}
              fill="none"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth={1}
              strokeDasharray="4 8"
              transform={`rotate(${sec * 16})`}
            />

            {/* Center Telemetry Copy */}
            <text
              y={-38}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={700}
              letterSpacing="0.14em"
            >
              {`BUCKET :${String(wheelTickIndex).padStart(2, "0")}`}
            </text>
            <text
              y={2}
              textAnchor="middle"
              fill={SD_PALETTE.hero}
              fontSize={31}
              fontWeight={800}
              letterSpacing="0.02em"
            >
              TIME WHEEL
            </text>
            <text
              y={34}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={17}
              fontWeight={600}
            >
              floor(run_at / 60)
            </text>
            <text
              y={64}
              textAnchor="middle"
              fill={SD_PALETTE.muted}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={15}
              fontWeight={600}
            >
              60 SHARDS · O(1) CLAIM
            </text>
          </g>

          {/* Lightweight Dispatcher Iris Node */}
          {dispatcherEnter > 0.02 && (
            <g
              transform={`translate(${dispX}, ${dispY}) scale(${0.88 + 0.12 * dispatcherEnter})`}
              opacity={dispatcherEnter}
            >
              <circle r={54} fill={SD_PALETTE.mint} opacity={0.07} />
              <circle
                r={46}
                fill="rgba(12, 16, 24, 0.94)"
                stroke={SD_PALETTE.mint}
                strokeWidth={2.2}
              />
              <circle
                r={36}
                fill="none"
                stroke={SD_PALETTE.mint}
                strokeOpacity={0.42}
                strokeWidth={1.3}
                strokeDasharray="6 6"
                transform={`rotate(${-sec * 50})`}
              />
              <text
                y={-2}
                textAnchor="middle"
                fill={SD_PALETTE.hero}
                fontSize={17}
                fontWeight={800}
                letterSpacing="0.05em"
              >
                DISPATCH
              </text>
              <text
                y={18}
                textAnchor="middle"
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={13}
                fontWeight={700}
              >
                1 BUCKET
              </text>
            </g>
          )}

          {/* Priority Queue 0: High-Priority OTP Alerts (Champagne Gold) */}
          <ConcentricRingNode
            cx={otpX}
            cy={otpY}
            radius={92}
            label="P0 · OTP"
            sublabel="< 50 ms SLA"
            ringColor={SD_PALETTE.amber}
            progress={0.94 * pqEnter}
            progressLabel="HIGH PRIORITY"
            pulse={0.5 + 0.5 * Math.sin(sec * 5)}
            opacity={pqEnter}
            scale={0.88 + 0.12 * pqEnter}
          />

          {/* Priority Queue 2: Low-Priority Bulk Marketing (Ice-Steel) */}
          <ConcentricRingNode
            cx={bulkX}
            cy={bulkY}
            radius={92}
            label="P2 · BULK"
            sublabel="MARKETING"
            ringColor={SD_PALETTE.cyan}
            progress={0.62 * pqEnter}
            progressLabel="ISOLATED LANE"
            pulse={0.25 + 0.25 * Math.sin(sec * 2.5)}
            opacity={pqEnter}
            scale={0.88 + 0.12 * pqEnter}
          />

          {/* Subtle center divider hairline between isolated queues */}
          {pqEnter > 0.1 && (
            <g opacity={pqEnter * 0.72}>
              <line
                x1={540}
                y1={1152}
                x2={540}
                y2={1342}
                stroke="rgba(148, 163, 184, 0.26)"
                strokeWidth={1.3}
                strokeDasharray="5 8"
              />
              <text
                x={540}
                y={1418}
                textAnchor="middle"
                fill={SD_PALETTE.muted}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={18}
                fontWeight={600}
                letterSpacing="0.06em"
              >
                ZERO HEAD-OF-LINE BLOCKING
              </text>
            </g>
          )}

          {/* Orthogonal Hairline Callouts */}
          <LeaderCallout
            targetX={wheelCx + 150}
            targetY={wheelCy - 125}
            labelX={810}
            labelY={404}
            badge="O(1) CLAIM"
            caption="Active minute only"
            color={SD_PALETTE.amber}
            align="right"
            opacity={smooth(bBuckets.start + 1.5, bBuckets.start + 2.8, sec)}
          />
          <LeaderCallout
            targetX={otpX - 74}
            targetY={otpY - 62}
            labelX={245}
            labelY={1048}
            badge="URGENT OTP"
            caption="Dedicated fast lane"
            color={SD_PALETTE.amber}
            align="left"
            opacity={pqEnter}
          />
          <LeaderCallout
            targetX={bulkX + 74}
            targetY={bulkY - 62}
            labelX={835}
            labelY={1048}
            badge="BULK MAIL"
            caption="Rate-capped lane"
            color={SD_PALETTE.cyan}
            align="right"
            opacity={pqEnter}
          />
        </svg>
      )}

      {/* =====================================================================
          ACT 3: VISIBILITY LEASES, CRASH HANDOFF, EXPONENTIAL BACKOFF + DLQ
         ===================================================================== */}
      {act3Opacity > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act3Opacity }}
        >
          {/* Queue -> Worker A delivery conduit (active before crash, faded crimson after) */}
          <PhotonConduit
            p0={[qHubX - 42, qHubY + 40]}
            p1={[qHubX - 180, qHubY + 95]}
            p2={[wAx + 40, wAy - 155]}
            p3={[wAx, wAy - 88]}
            color={isCrashed ? SD_PALETTE.coral : SD_PALETTE.mint}
            count={isCrashed ? 2 : 6}
            speed={isCrashed ? 0.25 : 0.85}
            sec={sec}
            opacity={isCrashed ? 0.28 : 0.92}
            dashed={isCrashed}
          />

          {/* Heartbeat return pulse from Worker A -> Queue while healthy */}
          {!isCrashed && (
            <PhotonConduit
              p0={[wAx + 54, wAy - 68]}
              p1={[wAx + 115, wAy - 175]}
              p2={[qHubX - 95, qHubY + 125]}
              p3={[qHubX - 18, qHubY + 56]}
              color={SD_PALETTE.mint}
              count={4}
              speed={0.95}
              sec={sec}
              strokeWidth={1.8}
              particleRadius={5}
            />
          )}

          {/* Crash Recovery Handoff Conduit: Queue -> Worker B (Idempotent retry) */}
          {handoffFade > 0.02 && (
            <PhotonConduit
              p0={[qHubX + 42, qHubY + 40]}
              p1={[qHubX + 180, qHubY + 95]}
              p2={[wBx - 40, wBy - 155]}
              p3={[wBx, wBy - 88]}
              color={SD_PALETTE.amber}
              count={7}
              speed={0.92}
              sec={sec}
              opacity={handoffFade}
              strokeWidth={2.8}
            />
          )}

          {/* Top Priority Queue Hub */}
          <g transform={`translate(${qHubX}, ${qHubY})`}>
            <circle r={66} fill={SD_PALETTE.cyan} opacity={0.07} />
            <circle
              r={54}
              fill="rgba(12, 16, 24, 0.92)"
              stroke={SD_PALETTE.cyan}
              strokeWidth={2.2}
            />
            <circle
              r={62}
              fill="none"
              stroke={SD_PALETTE.cyan}
              strokeOpacity={0.28}
              strokeWidth={1.2}
              strokeDasharray="5 7"
              transform={`rotate(${sec * 24})`}
            />
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={20} fontWeight={800}>
              QUEUE
            </text>
            <text
              y={19}
              textAnchor="middle"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={14}
              fontWeight={700}
            >
              LEASE: 30s
            </text>
          </g>

          {/* Worker A: Holds Lease -> Crashes -> Lease Expires */}
          <ConcentricRingNode
            cx={wAx}
            cy={wAy}
            radius={84}
            label="WORKER A"
            sublabel={isCrashed ? "CRASHED" : "HEARTBEAT OK"}
            ringColor={isCrashed ? SD_PALETTE.coral : SD_PALETTE.mint}
            progress={leaseADrain}
            progressLabel={isCrashed ? "LEASE 0.0s" : "LEASE 28s"}
            pulse={isCrashed ? 0 : 0.45 + 0.45 * Math.sin(sec * 6)}
          />

          {/* Crisp Crash Reticle X overlay on Worker A */}
          {isCrashed && (
            <g transform={`translate(${wAx + 64}, ${wAy - 64})`}>
              <circle r={20} fill="rgba(10, 12, 16, 0.94)" stroke={SD_PALETTE.coral} strokeWidth={2} />
              <line x1={-7} y1={-7} x2={7} y2={7} stroke={SD_PALETTE.coral} strokeWidth={2.6} strokeLinecap="round" />
              <line x1={7} y1={-7} x2={-7} y2={7} stroke={SD_PALETTE.coral} strokeWidth={2.6} strokeLinecap="round" />
            </g>
          )}

          {/* Worker B: Standby -> Claims Expired Lease Safely with Idempotency Key */}
          <ConcentricRingNode
            cx={wBx}
            cy={wBy}
            radius={84}
            label="WORKER B"
            sublabel={handoffFade > 0.35 ? "SAFE RETRY" : "STANDBY"}
            ringColor={handoffFade > 0.35 ? SD_PALETTE.mint : SD_PALETTE.cyan}
            progress={handoffFade > 0.1 ? 0.88 * handoffFade : 0.18}
            progressLabel={handoffFade > 0.35 ? "KEY: idemp_84a" : "IDLE"}
            pulse={handoffFade > 0.35 ? 0.4 + 0.4 * Math.sin(sec * 5) : 0}
            opacity={0.45 + 0.55 * handoffFade}
          />

          {/* Worker A & B Leader Callouts */}
          <LeaderCallout
            targetX={wAx}
            targetY={wAy + 88}
            labelX={276}
            labelY={918}
            badge={isCrashed ? "LEASE EXPIRED" : "HEARTBEAT"}
            caption={isCrashed ? "Auto-requeued on timeout" : "Renews lease every 10s"}
            color={isCrashed ? SD_PALETTE.coral : SD_PALETTE.mint}
            align="left"
            opacity={smooth(bLeases.start + 0.8, bLeases.start + 1.8, sec)}
          />
          <LeaderCallout
            targetX={wBx}
            targetY={wBy + 88}
            labelX={792}
            labelY={918}
            badge="IDEMPOTENT"
            caption="Deduped via unique key"
            color={SD_PALETTE.mint}
            align="right"
            opacity={handoffFade}
          />

          {/* --- LOWER STAGE: EXPONENTIAL BACKOFF + JITTER ARC -> DLQ ISOLATION --- */}
          {backoffEnter > 0.02 && (
            <g opacity={backoffEnter}>
              {/* Open section hairline divider */}
              <line
                x1={84}
                y1={1012}
                x2={996}
                y2={1012}
                stroke="rgba(148, 163, 184, 0.18)"
                strokeWidth={1.2}
              />
              <text
                x={382}
                y={1054}
                textAnchor="middle"
                fill={SD_PALETTE.amber}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={18}
                fontWeight={700}
                letterSpacing="0.14em"
              >
                EXPONENTIAL BACKOFF + JITTER
              </text>

              {/* Baseline timeline axis */}
              <line
                x1={104}
                y1={boBaseY}
                x2={668}
                y2={boBaseY}
                stroke="rgba(148, 163, 184, 0.32)"
                strokeWidth={1.6}
              />

              {/* 3 Progressive Exponential Retry Arcs */}
              {backoffArcs.map((arc, i) => {
                const d = `M ${arc.p0[0]} ${arc.p0[1]} C ${arc.p1[0]} ${arc.p1[1]}, ${arc.p2[0]} ${arc.p2[1]}, ${arc.p3[0]} ${arc.p3[1]}`;
                const midX = (arc.p0[0] + arc.p3[0]) / 2;
                const peakY = arc.p1[1] * 0.75 + arc.p0[1] * 0.25;
                return (
                  <g key={arc.label}>
                    <path
                      d={d}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth={2.4}
                      strokeOpacity={0.78}
                      strokeDasharray={i === 2 ? "6 6" : undefined}
                    />
                    {/* Jitter uncertainty tick marks around landing point */}
                    <line
                      x1={arc.p3[0] - 10}
                      y1={boBaseY - 7}
                      x2={arc.p3[0] - 10}
                      y2={boBaseY + 7}
                      stroke={arc.color}
                      strokeOpacity={0.45}
                      strokeWidth={1.2}
                    />
                    <line
                      x1={arc.p3[0] + 10}
                      y1={boBaseY - 7}
                      x2={arc.p3[0] + 10}
                      y2={boBaseY + 7}
                      stroke={arc.color}
                      strokeOpacity={0.45}
                      strokeWidth={1.2}
                    />
                    <circle cx={arc.p3[0]} cy={boBaseY} r={5.5} fill={arc.color} />
                    <text
                      x={midX}
                      y={peakY - 12}
                      textAnchor="middle"
                      fill={arc.color}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={16}
                      fontWeight={700}
                    >
                      {arc.label}
                    </text>
                    <text
                      x={arc.p3[0]}
                      y={boBaseY + 30}
                      textAnchor="middle"
                      fill={SD_PALETTE.muted}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={15}
                      fontWeight={600}
                    >
                      {`TRY ${i + 1}`}
                    </text>
                  </g>
                );
              })}

              {/* Origin marker */}
              <circle cx={120} cy={boBaseY} r={6} fill={SD_PALETTE.hero} />
              <text
                x={120}
                y={boBaseY + 30}
                textAnchor="middle"
                fill={SD_PALETTE.muted}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={15}
                fontWeight={600}
              >
                FAIL
              </text>

              {/* Animated hopping retry photon */}
              <circle cx={hopPos[0]} cy={hopPos[1]} r={12} fill={hopColor} opacity={0.22} />
              <circle cx={hopPos[0]} cy={hopPos[1]} r={5.8} fill={SD_PALETTE.hero} />

              {/* Permanent Failure Conduit -> DLQ Quarantine */}
              {dlqEnter > 0.02 && (
                <PhotonConduit
                  p0={[646, boBaseY]}
                  p1={[705, boBaseY]}
                  p2={[742, dlqY]}
                  p3={[dlqX - 78, dlqY]}
                  color={SD_PALETTE.coral}
                  count={4}
                  speed={0.78}
                  sec={sec}
                  opacity={dlqEnter}
                  strokeWidth={2.5}
                />
              )}

              {/* Dead-Letter Queue (DLQ) Open Quarantine Ring */}
              <ConcentricRingNode
                cx={dlqX}
                cy={dlqY}
                radius={72}
                label="DLQ"
                sublabel="QUARANTINE"
                ringColor={SD_PALETTE.coral}
                progress={0.76 * dlqEnter}
                progressLabel="MAX RETRIES"
                pulse={0.35 + 0.35 * Math.sin(sec * 4.5)}
                opacity={dlqEnter}
                scale={0.86 + 0.14 * dlqEnter}
              />

              <LeaderCallout
                targetX={dlqX}
                targetY={dlqY - 78}
                labelX={792}
                labelY={1088}
                badge="DLQ ISOLATE"
                caption="Alert + safe replay"
                color={SD_PALETTE.coral}
                align="right"
                opacity={dlqEnter}
              />
            </g>
          )}
        </svg>
      )}

      {/* =====================================================================
          ACT 4: OPEN HAIRLINE SUMMARY (Zero chunky boxes, matte obsidian editorial)
         ===================================================================== */}
      {act4Opacity > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 368,
            left: 76,
            right: 76,
            opacity: act4Opacity,
            display: "flex",
            flexDirection: "column",
            gap: 44,
          }}
        >
          {/* Pillar 1: Time-Bucket Sharding */}
          <div
            style={{
              borderTop: `1.5px solid rgba(230, 199, 122, 0.45)`,
              paddingTop: 24,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              opacity: smooth(bTrade.start + 0.1, bTrade.start + 1.0, sec),
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.amber,
                  boxShadow: `0 0 14px rgba(230, 199, 122, 0.55)`,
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
                Time-Bucket Sharding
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
                floor(run_at / 60)
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>Zero full-table scans</strong> · Dispatchers claim only the active minute&apos;s partition
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(230, 199, 122, 0.85)",
                paddingLeft: 30,
              }}
            >
              10M jobs/min → horizontal shard scaling in O(1)
            </div>
          </div>

          {/* Pillar 2: Priority Isolation */}
          <div
            style={{
              borderTop: `1.5px solid rgba(147, 197, 232, 0.45)`,
              paddingTop: 24,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              opacity: smooth(bTrade.start + 3.2, bTrade.start + 4.4, sec),
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.cyan,
                  boxShadow: `0 0 14px rgba(147, 197, 232, 0.55)`,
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
                Priority Isolation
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
                P0 OTP · P2 BULK
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>OTP never stuck behind bulk mail</strong> · Separate queues + worker pools per lane
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(147, 197, 232, 0.85)",
                paddingLeft: 30,
              }}
            >
              Strict latency SLAs for auth &amp; billing alerts
            </div>
          </div>

          {/* Pillar 3: Lease + Idempotent Backoff */}
          <div
            style={{
              borderTop: `1.5px solid rgba(110, 211, 166, 0.45)`,
              paddingTop: 24,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              opacity: smooth(bTrade.start + 6.5, bTrade.start + 7.8, sec),
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.mint,
                  boxShadow: `0 0 14px rgba(110, 211, 166, 0.55)`,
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
                Lease + Idempotent Backoff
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
                AT-LEAST-ONCE
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>Crash-safe retries</strong> · Heartbeat leases + Idempotency Keys + jittered backoff →{" "}
              <strong style={{ color: SD_PALETTE.coral }}>DLQ</strong>
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(110, 211, 166, 0.85)",
                paddingLeft: 30,
              }}
            >
              Zero dropped jobs · zero duplicate charges on retry
            </div>
          </div>

          {/* Closing Editorial Rule */}
          <div
            style={{
              borderTop: "1px solid rgba(148,163,184,0.22)",
              paddingTop: 24,
              textAlign: "center",
              fontSize: 26,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.4,
              opacity: smooth(bTrade.start + 9.2, bTrade.start + 10.4, sec),
            }}
          >
            <span style={{ color: SD_PALETTE.amber }}>Bucket by time</span> ·{" "}
            <span style={{ color: SD_PALETTE.cyan }}>Isolate by priority</span> ·{" "}
            <span style={{ color: SD_PALETTE.mint }}>Deduplicate on retry</span>
          </div>
        </div>
      )}

      {/* Word-synced kinetic captions */}
      <KineticCaption text={activeCaption} accent={captionAccent} y={1575} />

      {/* Subtle source attribution cleanly above @_RishabhSinha handle */}
      <SourceAttribution text={credit} />
    </FluidCanvas>
  );
};

export default DesignJobSchedulerScene;
