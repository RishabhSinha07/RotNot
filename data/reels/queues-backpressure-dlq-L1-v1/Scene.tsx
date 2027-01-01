import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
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

/** Custom curved partitioned arc buffer (Kafka / SQS) with FIFO offset ticks and gliding messages */
const PartitionArcLane: React.FC<{
  id: string;
  p0: [number, number];
  p1: [number, number];
  p2: [number, number];
  p3: [number, number];
  color: string;
  count: number;
  speed: number;
  sec: number;
  highlightPoison?: boolean;
  lagMode?: number;
}> = ({ id, p0, p1, p2, p3, color, count, speed, sec, highlightPoison = false, lagMode = 0 }) => {
  const d = `M ${p0[0]} ${p0[1]} C ${p1[0]} ${p1[1]}, ${p2[0]} ${p2[1]}, ${p3[0]} ${p3[1]}`;
  const ticks = [0.14, 0.28, 0.42, 0.56, 0.70, 0.84];
  const msgs = Array.from({ length: count }, (_, i) => i);

  return (
    <g>
      {/* Subtle outer arc glow */}
      <path
        d={d}
        fill="none"
        stroke={lagMode > 0.35 ? SD_PALETTE.amber : color}
        strokeOpacity={0.12 + lagMode * 0.14}
        strokeWidth={14}
        strokeLinecap="round"
      />
      {/* Hairline partition rail */}
      <path
        d={d}
        fill="none"
        stroke={lagMode > 0.4 ? SD_PALETTE.amber : color}
        strokeOpacity={0.48}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      {/* Ordered offset tick marks */}
      {ticks.map((t, ti) => {
        const [tx, ty] = evalCubicBezier(t, p0, p1, p2, p3);
        return (
          <line
            key={ti}
            x1={tx}
            y1={ty - 6}
            x2={tx}
            y2={ty + 6}
            stroke="rgba(148, 163, 184, 0.35)"
            strokeWidth={1.2}
          />
        );
      })}
      {/* Left partition label */}
      <text
        x={p0[0] - 24}
        y={p0[1] + 5}
        textAnchor="end"
        fill={lagMode > 0.4 ? SD_PALETTE.amber : SD_PALETTE.muted}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={16}
        fontWeight={700}
      >
        {id}
      </text>
      {/* FIFO ordered message photons gliding smoothly left -> right */}
      {msgs.map((idx) => {
        const t = ((sec * speed + idx / Math.max(1, count)) % 1 + 1) % 1;
        const [mx, my] = evalCubicBezier(t, p0, p1, p2, p3);
        const edgeFade = Math.min(1, t * 8, (1 - t) * 8);
        const isPoison = highlightPoison && idx === 0;
        const dotColor = isPoison ? SD_PALETTE.coral : lagMode > 0.45 && t < 0.45 ? SD_PALETTE.amber : color;
        return (
          <g key={idx} opacity={edgeFade}>
            <circle cx={mx} cy={my} r={isPoison ? 13 : 9} fill={dotColor} opacity={isPoison ? 0.28 : 0.18} />
            <circle cx={mx} cy={my} r={isPoison ? 6.2 : 4.6} fill={dotColor} />
            <circle cx={mx} cy={my} r={isPoison ? 2.8 : 2.1} fill="#FFFFFF" />
          </g>
        );
      })}
    </g>
  );
};

const QueuesBackpressureDlqScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 14);
  const bBuffer = beatRange(beats, "buffer_partitions", 14, 18);
  const bBpDlq = beatRange(beats, "backpressure_dlq", 32, 23);
  const bTrade = beatRange(beats, "tradeoffs", 55, 15);

  const credit =
    manifest?.credits?.[0]?.display_text || "Kleppmann (DDIA Ch. 11) · Apache Kafka & AWS SQS";

  // Stage transition weights
  const inTradeoffs = sec >= bTrade.start;
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.8, sec);
  const stageFade = 1 - smooth(bTrade.start - 0.1, bTrade.start + 0.6, sec);

  // Beat 2: Partitioned Buffer enters smoothly
  const queueEnter = smooth(bBuffer.start + 0.3, bBuffer.start + 1.5, sec);
  const steadyPull = smooth(bBuffer.start + 4.2, bBuffer.start + 6.0, sec);

  // Beat 3: Backpressure & Poison Pill -> DLQ sub-phases
  const bpElapsed = sec - bBpDlq.start;
  const bpFrac = clamp01(bpElapsed / Math.max(1, bBpDlq.dur));

  const lagSpike =
    sec >= bBpDlq.start
      ? smooth(bBpDlq.start + 0.4, bBpDlq.start + bBpDlq.dur * 0.14, sec) *
        (1 - smooth(bBpDlq.start + bBpDlq.dur * 0.48, bBpDlq.start + bBpDlq.dur * 0.62, sec))
      : 0;

  const poisonRetry =
    sec >= bBpDlq.start + bBpDlq.dur * 0.10
      ? smooth(bBpDlq.start + bBpDlq.dur * 0.10, bBpDlq.start + bBpDlq.dur * 0.20, sec)
      : 0;

  const backpressureActive =
    sec >= bBpDlq.start + bBpDlq.dur * 0.34
      ? smooth(bBpDlq.start + bBpDlq.dur * 0.34, bBpDlq.start + bBpDlq.dur * 0.46, sec)
      : 0;

  const dlqShunt =
    sec >= bBpDlq.start + bBpDlq.dur * 0.56
      ? smooth(bBpDlq.start + bBpDlq.dur * 0.56, bBpDlq.start + bBpDlq.dur * 0.68, sec)
      : 0;

  const healthyRestored =
    sec >= bBpDlq.start + bBpDlq.dur * 0.72
      ? smooth(bBpDlq.start + bBpDlq.dur * 0.72, bBpDlq.start + bBpDlq.dur * 0.84, sec)
      : 0;

  // Retry counter 1/3 -> 2/3 -> 3/3 during poison loop
  const retryStep =
    bpFrac < 0.26 ? 1 : bpFrac < 0.42 ? 2 : 3;

  // Dynamic worker loads (0..1)
  let orderLoad = 0.22 + 0.76 * smooth(bPrompt.start + 2.0, bPrompt.start + 6.2, sec);
  let emailLoad = 0.18 + 0.80 * smooth(bPrompt.start + 2.4, bPrompt.start + 6.6, sec);
  if (sec >= bBuffer.start) {
    orderLoad = interpolate(steadyPull, [0, 1], [0.96, 0.26]);
    emailLoad = interpolate(steadyPull, [0, 1], [0.96, 0.22]);
  }
  if (sec >= bBpDlq.start) {
    orderLoad = 0.26 + 0.34 * lagSpike * (1 - backpressureActive * 0.7) - 0.04 * healthyRestored;
    emailLoad = 0.22 + 0.48 * poisonRetry * (1 - dlqShunt) - 0.02 * healthyRestored;
  }
  orderLoad = clamp01(orderLoad);
  emailLoad = clamp01(emailLoad);

  const orderColor =
    orderLoad >= 0.75 ? SD_PALETTE.coral : orderLoad >= 0.45 ? SD_PALETTE.amber : SD_PALETTE.mint;
  const emailColor =
    emailLoad >= 0.75 ? SD_PALETTE.coral : emailLoad >= 0.45 ? SD_PALETTE.amber : SD_PALETTE.mint;

  const orderSub =
    orderLoad >= 0.75
      ? "98% · TIMEOUT"
      : orderLoad >= 0.45
      ? "LAG BUILDING"
      : healthyRestored > 0.4
      ? "24% · FLOWING"
      : "26% · PULLING";

  const emailSub =
    emailLoad >= 0.75
      ? "99% · DROPPED"
      : poisonRetry > 0.3 && dlqShunt < 0.5
      ? `RETRY ${retryStep}/3`
      : healthyRestored > 0.4
      ? "20% · FLOWING"
      : "22% · PULLING";

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · ASYNC RELIABILITY";
  let headerTitle = "Queues, Backpressure & DLQ";
  let headerSub = "10× flash-sale spike — why synchronous calls drop paid orders";
  let headerAccent = SD_PALETTE.coral;

  if (sec >= bBuffer.start && sec < bBpDlq.start) {
    headerEyebrow = "PATTERN · PARTITIONED QUEUE";
    headerTitle = "Decouple With Ordered Buffers";
    headerSub = "Producers append in 2 ms → consumer groups pull at steady pace";
    headerAccent = SD_PALETTE.mint;
  } else if (sec >= bBpDlq.start && sec < bTrade.start) {
    if (dlqShunt < 0.2) {
      headerEyebrow = "FAILURE MODE · LAG & POISON PILLS";
      headerTitle = "Backpressure & Retry Storms";
      headerSub = "Pull-based rate control + 429 edge shedding stop cascading crashes";
      headerAccent = SD_PALETTE.coral;
    } else {
      headerEyebrow = "MITIGATION · BACKPRESSURE + DLQ";
      headerTitle = "Isolate Poison Pills After 3×";
      headerSub = "Shunt malformed events to a Dead-Letter Queue · healthy orders flow";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (inTradeoffs) {
    headerEyebrow = "INTERVIEW TRADEOFF · QUEUE MODEL";
    headerTitle = "Log Queue vs. Work Queue";
    headerSub = "Choose replayable ordered partitions vs. simple per-message acks";
    headerAccent = SD_PALETTE.amber;
  }

  // Geometry constants (1080x1920 vertical flow, generous spacing, zero overlap)
  const apiX = 540;
  const apiY = 425;

  // Partitioned curved arcs (P0, P1, P2) spanning x = 250..830, y = 705..815
  const p0Curve: [[number, number], [number, number], [number, number], [number, number]] = [
    [255, 705],
    [425, 665],
    [655, 665],
    [825, 705],
  ];
  const p1Curve: [[number, number], [number, number], [number, number], [number, number]] = [
    [240, 760],
    [425, 720],
    [655, 720],
    [840, 760],
  ];
  const p2Curve: [[number, number], [number, number], [number, number], [number, number]] = [
    [255, 815],
    [425, 775],
    [655, 775],
    [825, 815],
  ];

  // Retry loop & isolated DLQ ring in Act 3
  const retryX = 520;
  const retryY = 1030;
  const dlqX = 835;
  const dlqY = 1030;

  // Bottom worker consumer rings
  const orderX = 310;
  const orderY = 1325;
  const emailX = 770;
  const emailY = 1325;

  // Ambient glow color tracks active system state
  const bgAccent =
    (sec < bBuffer.start && sec > 2.2) || (poisonRetry > 0.25 && dlqShunt < 0.3)
      ? SD_PALETTE.coral
      : dlqShunt > 0.25 && healthyRestored < 0.5
      ? SD_PALETTE.amber
      : inTradeoffs
      ? SD_PALETTE.cyan
      : SD_PALETTE.mint;

  // Kinetic caption keyword color
  const captionAccent =
    /saturate|drop|time|poison|crashes|infinite|retry|lag|explodes|failed/i.test(activeCaption)
      ? SD_PALETTE.coral
      : /backpressure|429|shedding|dead-letter|shunt|isolated|sqs|work|retries/i.test(activeCaption)
      ? SD_PALETTE.amber
      : /kafka|partitioned|partitions|asynchronous|milliseconds|sustainable|healthy|flowing|uninterrupted|replayable/i.test(
          activeCaption
        )
      ? SD_PALETTE.mint
      : SD_PALETTE.hero;

  // Poison pill traveling along the shunt arc into the amber DLQ ring
  const shuntOrbT = dlqShunt > 0.05 ? ((sec * 0.72) % 1 + 1) % 1 : 0;
  const [shuntOrbX, shuntOrbY] = evalCubicBezier(
    shuntOrbT,
    [retryX + 48, retryY],
    [retryX + 125, retryY - 56],
    [dlqX - 135, dlqY - 56],
    [dlqX - 76, dlqY]
  );

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.11}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          LIVE FLUID ARCHITECTURE STAGE (Acts 1–3) — ZERO CHUNKY BOXES!
         =================================================================== */}
      {stageFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: stageFade }}
        >
          {/* --- A. ACT 1: SYNCHRONOUS FLOOD (Checkout API -> Workers directly) --- */}
          {queueEnter < 0.96 && (
            <g opacity={1 - queueEnter}>
              {/* Flood to Order Worker */}
              <PhotonConduit
                p0={[apiX - 48, apiY + 52]}
                p1={[apiX - 245, 720]}
                p2={[orderX - 110, 1020]}
                p3={[orderX - 24, orderY - 96]}
                color={SD_PALETTE.coral}
                count={11}
                speed={0.94}
                sec={sec}
              />
              <PhotonConduit
                p0={[apiX - 18, apiY + 58]}
                p1={[apiX - 110, 760]}
                p2={[orderX + 45, 1030]}
                p3={[orderX + 26, orderY - 96]}
                color={SD_PALETTE.coral}
                count={9}
                speed={0.86}
                sec={sec}
              />
              {/* Flood to Email Worker */}
              <PhotonConduit
                p0={[apiX + 18, apiY + 58]}
                p1={[apiX + 110, 760]}
                p2={[emailX - 45, 1030]}
                p3={[emailX - 26, emailY - 96]}
                color={SD_PALETTE.coral}
                count={9}
                speed={0.88}
                sec={sec}
              />
              <PhotonConduit
                p0={[apiX + 48, apiY + 52]}
                p1={[apiX + 245, 720]}
                p2={[emailX + 110, 1020]}
                p3={[emailX + 24, emailY - 96]}
                color={SD_PALETTE.coral}
                count={11}
                speed={0.96}
                sec={sec}
              />
            </g>
          )}

          {/* --- B. ACT 2 & 3: PRODUCER APPEND + CURVED PARTITIONED BUFFER + CONSUMER PULL --- */}
          {queueEnter > 0.02 && (
            <g opacity={queueEnter}>
              {/* Producers -> Left Append Head of Partitioned Buffer (fast 2ms async writes) */}
              <PhotonConduit
                p0={[apiX - 44, apiY + 50]}
                p1={[apiX - 210, 540]}
                p2={[215, 610]}
                p3={[255, 705]}
                color={SD_PALETTE.cyan}
                count={6}
                speed={0.92}
                sec={sec}
              />
              <PhotonConduit
                p0={[apiX - 18, apiY + 58]}
                p1={[apiX - 175, 575]}
                p2={[190, 665]}
                p3={[240, 760]}
                color={SD_PALETTE.cyan}
                count={6}
                speed={0.85}
                sec={sec}
              />
              <PhotonConduit
                p0={[apiX + 6, apiY + 58]}
                p1={[apiX - 120, 600]}
                p2={[200, 735]}
                p3={[255, 815]}
                color={SD_PALETTE.cyan}
                count={5}
                speed={0.78}
                sec={sec}
              />

              {/* Fast 2ms non-blocking ACK return arc back to Producers */}
              <PhotonConduit
                p0={[825, 705]}
                p1={[865, 575]}
                p2={[apiX + 225, 520]}
                p3={[apiX + 54, apiY + 42]}
                color={SD_PALETTE.mint}
                count={4}
                speed={1.08}
                sec={sec}
                dashed
                opacity={0.75}
              />

              {/* Bare section eyebrow above curved partitions */}
              <text
                x={540}
                y={648}
                textAnchor="middle"
                fill={lagSpike > 0.35 ? SD_PALETTE.amber : SD_PALETTE.muted}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={17}
                fontWeight={700}
                letterSpacing="0.16em"
              >
                {lagSpike > 0.35
                  ? "PARTITIONED BUFFER · LAG RISING"
                  : "PARTITIONED BUFFER · KAFKA / SQS"}
              </text>

              {/* 3 Curved Partition Arc Lanes (P0, P1, P2) */}
              <PartitionArcLane
                id="P0"
                p0={p0Curve[0]}
                p1={p0Curve[1]}
                p2={p0Curve[2]}
                p3={p0Curve[3]}
                color={SD_PALETTE.cyan}
                count={6}
                speed={0.34}
                sec={sec}
                lagMode={lagSpike * 0.7}
              />
              <PartitionArcLane
                id="P1"
                p0={p1Curve[0]}
                p1={p1Curve[1]}
                p2={p1Curve[2]}
                p3={p1Curve[3]}
                color={SD_PALETTE.mint}
                count={6}
                speed={0.30}
                sec={sec}
                lagMode={lagSpike * 0.85}
              />
              <PartitionArcLane
                id="P2"
                p0={p2Curve[0]}
                p1={p2Curve[1]}
                p2={p2Curve[2]}
                p3={p2Curve[3]}
                color={SD_PALETTE.cyan}
                count={5}
                speed={0.27}
                sec={sec}
                highlightPoison={poisonRetry > 0.15}
                lagMode={lagSpike}
              />

              {/* Steady Pull-Based Consumer Streams (Buffer -> Order & Email Workers) */}
              <PhotonConduit
                p0={[360, 800]}
                p1={[310, 960]}
                p2={[orderX - 30, 1110]}
                p3={[orderX, orderY - 98]}
                color={SD_PALETTE.mint}
                count={6}
                speed={0.56}
                sec={sec}
                opacity={Math.max(0.25, steadyPull)}
              />
              <PhotonConduit
                p0={[720, 800]}
                p1={[710, 975]}
                p2={[emailX - 45, 1125]}
                p3={[emailX - 18, emailY - 98]}
                color={SD_PALETTE.mint}
                count={6}
                speed={0.54}
                sec={sec}
                opacity={Math.max(0.25, steadyPull) * (1 - poisonRetry * 0.35 * (1 - dlqShunt))}
              />
            </g>
          )}

          {/* --- C. ACT 3: BACKPRESSURE 429 SHEDDING + POISON PILL RETRY -> ISOLATED DLQ --- */}
          {backpressureActive > 0.02 && (
            <g opacity={backpressureActive}>
              {/* Curved 429 edge load-shedding deflection arc to the left of Checkout API */}
              <PhotonConduit
                p0={[apiX - 58, apiY + 4]}
                p1={[apiX - 155, apiY + 12]}
                p2={[275, 455]}
                p3={[195, 520]}
                color={SD_PALETTE.amber}
                count={4}
                speed={0.82}
                sec={sec}
                dashed
              />
              {/* Backpressure amber throttle iris around Checkout API */}
              <circle
                cx={apiX}
                cy={apiY}
                r={70}
                fill="none"
                stroke={SD_PALETTE.amber}
                strokeWidth={2.4}
                strokeDasharray="10 8"
                transform={`rotate(${-sec * 42} ${apiX} ${apiY})`}
                opacity={0.88}
              />
            </g>
          )}

          {/* Poison Pill Conduit (P2 -> Retry Loop) & Retry Gate Ring */}
          {poisonRetry > 0.02 && (
            <g opacity={poisonRetry}>
              {/* Poison message drops from P2 into Retry Gate */}
              <PhotonConduit
                p0={[540, 786]}
                p1={[535, 870]}
                p2={[retryX, 920]}
                p3={[retryX, retryY - 50]}
                color={SD_PALETTE.coral}
                count={2}
                speed={0.62}
                sec={sec}
                particleRadius={7.5}
              />

              {/* Retry Loop Gate Ring */}
              <g transform={`translate(${retryX}, ${retryY})`}>
                <circle
                  r={60 + 8 * Math.sin(sec * 8)}
                  fill={dlqShunt > 0.4 ? SD_PALETTE.amber : SD_PALETTE.coral}
                  opacity={0.10}
                />
                <circle
                  r={48}
                  fill="rgba(10, 12, 16, 0.92)"
                  stroke={dlqShunt > 0.4 ? SD_PALETTE.amber : SD_PALETTE.coral}
                  strokeWidth={2.5}
                />
                <circle
                  r={36}
                  fill="none"
                  stroke={dlqShunt > 0.4 ? SD_PALETTE.amber : SD_PALETTE.coral}
                  strokeOpacity={0.55}
                  strokeWidth={1.6}
                  strokeDasharray="7 6"
                  transform={`rotate(${sec * (dlqShunt > 0.4 ? 45 : 150)})`}
                />
                {/* Orbiting glowing crimson poison pill during retry loop */}
                {dlqShunt < 0.85 &&
                  (() => {
                    const ang = sec * 5.2;
                    const px = Math.cos(ang) * 48;
                    const py = Math.sin(ang) * 48;
                    return (
                      <g opacity={1 - dlqShunt * 0.85}>
                        <circle cx={px} cy={py} r={14} fill={SD_PALETTE.coral} opacity={0.32} />
                        <circle cx={px} cy={py} r={7.2} fill={SD_PALETTE.coral} />
                        <circle cx={px} cy={py} r={3.2} fill="#FFFFFF" />
                      </g>
                    );
                  })()}
                <text
                  y={-3}
                  textAnchor="middle"
                  fill={dlqShunt > 0.4 ? SD_PALETTE.amber : SD_PALETTE.coral}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={15}
                  fontWeight={800}
                >
                  {dlqShunt > 0.4 ? "SHUNT" : "POISON"}
                </text>
                <text
                  y={17}
                  textAnchor="middle"
                  fill={SD_PALETTE.hero}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={15}
                  fontWeight={700}
                >
                  {dlqShunt > 0.4 ? "→ DLQ" : `TRY ${retryStep}/3`}
                </text>
              </g>
            </g>
          )}

          {/* Shunt Bezier Conduit + Isolated Amber DLQ Ring */}
          {dlqShunt > 0.02 && (
            <g opacity={dlqShunt}>
              {/* Curved shunt conduit from Retry Gate -> Isolated DLQ Ring */}
              <path
                d={`M ${retryX + 48} ${retryY} C ${retryX + 125} ${retryY - 56}, ${dlqX - 135} ${dlqY - 56}, ${dlqX - 76} ${dlqY}`}
                fill="none"
                stroke={SD_PALETTE.amber}
                strokeOpacity={0.52}
                strokeWidth={2.6}
                strokeDasharray="7 7"
              />
              {/* Glowing crimson poison pill actively shunted across into amber DLQ */}
              <circle cx={shuntOrbX} cy={shuntOrbY} r={16} fill={SD_PALETTE.coral} opacity={0.28} />
              <circle cx={shuntOrbX} cy={shuntOrbY} r={8} fill={SD_PALETTE.coral} />
              <circle cx={shuntOrbX} cy={shuntOrbY} r={3.4} fill="#FFFFFF" />

              {/* Isolated Amber DLQ Concentric Ring Node */}
              <ConcentricRingNode
                cx={dlqX}
                cy={dlqY}
                radius={76}
                label="DLQ"
                sublabel="ISOLATED"
                ringColor={SD_PALETTE.amber}
                progress={dlqShunt}
                progressLabel="3× FAILED"
                pulse={0.4 + 0.4 * Math.sin(sec * 4.5)}
                opacity={dlqShunt}
                scale={0.86 + 0.14 * dlqShunt}
              />
            </g>
          )}

          {/* --- D. ICONIC OPEN NODES (Zero Rectangular Boxes!) --- */}

          {/* 1. Checkout API / Producer Constellation Ring (top) */}
          <g transform={`translate(${apiX}, ${apiY})`}>
            <circle
              r={76}
              fill={
                sec < bBuffer.start
                  ? SD_PALETTE.coral
                  : backpressureActive > 0.3
                  ? SD_PALETTE.amber
                  : SD_PALETTE.cyan
              }
              opacity={0.08}
            />
            <circle
              r={58}
              fill="rgba(14, 20, 34, 0.90)"
              stroke={
                sec < bBuffer.start
                  ? SD_PALETTE.coral
                  : backpressureActive > 0.3
                  ? SD_PALETTE.amber
                  : "rgba(148,163,184,0.42)"
              }
              strokeWidth={1.8}
              strokeDasharray="5 7"
            />
            {Array.from({ length: 8 }, (_, k) => {
              const a = (k / 8) * Math.PI * 2 + sec * (sec < bBuffer.start ? 1.4 : 0.55);
              return (
                <circle
                  key={k}
                  cx={Math.cos(a) * 58}
                  cy={Math.sin(a) * 58}
                  r={4.2}
                  fill={sec < bBuffer.start ? SD_PALETTE.coral : SD_PALETTE.hero}
                  opacity={0.88}
                />
              );
            })}
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={21} fontWeight={800}>
              {sec < bBuffer.start ? "CHECKOUT" : "PRODUCERS"}
            </text>
            <text
              y={22}
              textAnchor="middle"
              fill={
                sec < bBuffer.start
                  ? SD_PALETTE.coral
                  : backpressureActive > 0.3
                  ? SD_PALETTE.amber
                  : SD_PALETTE.cyan
              }
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={700}
            >
              {sec < bBuffer.start
                ? "10× SPIKE"
                : backpressureActive > 0.3
                ? "429 THROTTLE"
                : "APPEND · 2ms"}
            </text>
          </g>

          {/* 2. Bottom Consumer Worker Rings (Orders & Emails) */}
          {/* Shockwave rings when overloaded in Act 1 */}
          {orderLoad >= 0.75 && (
            <circle
              cx={orderX}
              cy={orderY}
              r={102 + ((sec * 82) % 58)}
              fill="none"
              stroke={SD_PALETTE.coral}
              strokeWidth={2}
              opacity={Math.max(0, 0.65 - (((sec * 82) % 58) / 58) * 0.65)}
            />
          )}
          {emailLoad >= 0.75 && (
            <circle
              cx={emailX}
              cy={emailY}
              r={102 + (((sec + 0.35) * 82) % 58)}
              fill="none"
              stroke={SD_PALETTE.coral}
              strokeWidth={2}
              opacity={Math.max(0, 0.65 - ((((sec + 0.35) * 82) % 58) / 58) * 0.65)}
            />
          )}

          <ConcentricRingNode
            cx={orderX}
            cy={orderY}
            radius={94}
            label="ORDERS"
            sublabel={orderSub}
            ringColor={orderColor}
            progress={orderLoad}
            progressLabel={orderLoad >= 0.75 ? "SYNC BLOCKED" : "CONSUMER A"}
            pulse={orderLoad >= 0.75 ? 0.5 + 0.5 * Math.sin(sec * 10) : 0.25 + 0.25 * Math.sin(sec * 3)}
          />

          <ConcentricRingNode
            cx={emailX}
            cy={emailY}
            radius={94}
            label="EMAILS"
            sublabel={emailSub}
            ringColor={emailColor}
            progress={emailLoad}
            progressLabel={emailLoad >= 0.75 ? "SYNC BLOCKED" : "CONSUMER B"}
            pulse={emailLoad >= 0.75 ? 0.5 + 0.5 * Math.sin(sec * 10 + 1) : 0.25 + 0.25 * Math.sin(sec * 3 + 1)}
          />

          {/* --- E. ORTHOGONAL HAIRLINE LEADER-LINE CALLOUTS --- */}

          {/* Act 1 Callout: Synchronous Timeout */}
          <LeaderCallout
            targetX={emailX + 94}
            targetY={emailY - 26}
            labelX={745}
            labelY={1125}
            badge="504 TIMEOUT"
            caption="Paid orders dropped"
            color={SD_PALETTE.coral}
            align="right"
            opacity={smooth(bPrompt.start + 3.2, bPrompt.start + 4.6, sec) * (1 - queueEnter)}
          />

          {/* Act 2 Callouts: Fast Append & Pull Pace */}
          <LeaderCallout
            targetX={248}
            targetY={718}
            labelX={270}
            labelY={565}
            badge="APPEND · 2ms"
            caption="Async producer ACK"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={queueEnter * (1 - (sec >= bBpDlq.start ? 1 : 0))}
          />
          <LeaderCallout
            targetX={orderX + 54}
            targetY={orderY - 82}
            labelX={745}
            labelY={1085}
            badge="PULL · ORDERED"
            caption="Sustainable worker pace"
            color={SD_PALETTE.mint}
            align="right"
            opacity={steadyPull * (1 - (sec >= bBpDlq.start ? 1 : 0))}
          />

          {/* Act 3 Callouts: 429 Backpressure, Poison Retry Loop, and Isolated DLQ */}
          <LeaderCallout
            targetX={230}
            targetY={498}
            labelX={270}
            labelY={575}
            badge="429 SHED"
            caption="Edge backpressure"
            color={SD_PALETTE.amber}
            align="left"
            opacity={backpressureActive}
          />
          <LeaderCallout
            targetX={retryX - 50}
            targetY={retryY}
            labelX={270}
            labelY={1015}
            badge="POISON PILL"
            caption="Infinite retry trap"
            color={SD_PALETTE.coral}
            align="left"
            opacity={poisonRetry * (1 - dlqShunt)}
          />
          <LeaderCallout
            targetX={dlqX}
            targetY={dlqY - 78}
            labelX={755}
            labelY={895}
            badge="ISOLATED DLQ"
            caption="Shunted after 3 retries"
            color={SD_PALETTE.amber}
            align="right"
            opacity={dlqShunt}
          />
          <LeaderCallout
            targetX={orderX - 66}
            targetY={orderY - 68}
            labelX={255}
            labelY={1135}
            badge="HEALTHY FLOW"
            caption="Zero blocked orders"
            color={SD_PALETTE.mint}
            align="left"
            opacity={healthyRestored}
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
            top: 390,
            left: 78,
            right: 78,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 54,
          }}
        >
          {/* Option 1: Log Queue (Kafka) */}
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
                Log Queue (Kafka)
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
                ORDERED LOG
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Replayable partitions</strong> &amp; multi-consumer fan-out ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Higher ops</strong> &amp; partition key design
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 21,
                color: "rgba(147, 197, 232, 0.88)",
                paddingLeft: 32,
              }}
            >
              Best for: event streams, audit logs, CDC, analytics
            </div>
          </div>

          {/* Option 2: Work Queue (SQS) */}
          <div
            style={{
              borderTop: "1.5px solid rgba(230, 199, 122, 0.45)",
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
                  backgroundColor: SD_PALETTE.amber,
                  boxShadow: `0 0 18px ${SD_PALETTE.amber}`,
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
                Work Queue (SQS)
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 20,
                  fontWeight: 700,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.amber,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                PER-MSG ACK
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Simple auto-scaling</strong> &amp; per-item retries ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Single consumer</strong> (consumed once, no replay)
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 21,
                color: "rgba(230, 199, 122, 0.88)",
                paddingLeft: 32,
              }}
            >
              Best for: order emails, webhooks, async background jobs
            </div>
          </div>

          {/* Interview Rule Summary Line */}
          <div
            style={{
              borderTop: "1px solid rgba(148,163,184,0.22)",
              paddingTop: 28,
              textAlign: "center",
              fontSize: 27,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.4,
            }}
          >
            Always pair <span style={{ color: SD_PALETTE.mint }}>Pull Backpressure</span> with an{" "}
            <span style={{ color: SD_PALETTE.amber }}>Isolated DLQ</span> on retry limits.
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

export default QueuesBackpressureDlqScene;
