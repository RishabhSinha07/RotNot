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

/** Open Vector Cylindrical Postgres Disc (matches matte obsidian scientific aesthetic, zero chunky boxes) */
const OpenPostgresNode: React.FC<{
  cx: number;
  cy: number;
  accent: string;
  title: string;
  sublabel: string;
  sec: number;
  scale?: number;
  opacity?: number;
  pulse?: number;
}> = ({ cx, cy, accent, title, sublabel, sec, scale = 1, opacity = 1, pulse = 0 }) => {
  if (opacity <= 0.01) return null;
  const rx = 68;
  const ry = 21;
  const breath = 0.25 + 0.25 * Math.sin(sec * 3.2) + pulse * 0.4;

  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`} opacity={opacity}>
      <circle r={108 + breath * 14} fill={accent} opacity={0.07 + pulse * 0.06} />
      <path
        d={`M ${-rx} -34 L ${-rx} 36 A ${rx} ${ry} 0 0 0 ${rx} 36 L ${rx} -34`}
        fill="rgba(14, 18, 26, 0.92)"
        stroke={accent}
        strokeWidth={2.2}
      />
      <ellipse cx={0} cy={-34} rx={rx} ry={ry} fill="rgba(20, 26, 38, 0.96)" stroke={accent} strokeWidth={2.2} />
      <path
        d={`M ${-rx} -9 A ${rx} ${ry} 0 0 0 ${rx} -9`}
        fill="none"
        stroke={accent}
        strokeOpacity={0.52}
        strokeWidth={1.6}
      />
      <path
        d={`M ${-rx} 15 A ${rx} ${ry} 0 0 0 ${rx} 15`}
        fill="none"
        stroke={accent}
        strokeOpacity={0.52}
        strokeWidth={1.6}
      />
      <text y={86} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={25} fontWeight={800} letterSpacing="0.04em">
        {title}
      </text>
      <text
        y={114}
        textAnchor="middle"
        fill={accent}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={18}
        fontWeight={700}
      >
        {sublabel}
      </text>
    </g>
  );
};

const CdcTransactionalOutboxScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 18);
  const bOutbox = beatRange(beats, "outbox", 18, 17);
  const bCdc = beatRange(beats, "cdc_wal", 35, 18);
  const bTrade = beatRange(beats, "tradeoffs", 53, 17);

  const credit =
    manifest?.credits?.[0]?.display_text || "Kleppmann (DDIA Ch. 11) · Debezium CDC Architecture";

  // Smooth stage phase blends
  const toOutbox = smooth(bOutbox.start - 0.15, bOutbox.start + 0.95, sec);
  const toCdc = smooth(bCdc.start - 0.15, bCdc.start + 0.95, sec);
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.85, sec);
  const stageFade = 1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec);

  // Beat 1 sub-phases: Dual-Write attempt -> Crash between calls -> Crimson silent drift
  const pFrac = clamp01((sec - bPrompt.start) / Math.max(1, bPrompt.dur));
  const crashT = smooth(0.42, 0.52, pFrac) * (1 - toOutbox);
  const driftT = smooth(0.56, 0.68, pFrac) * (1 - toOutbox);
  const promptOnly = 1 - toOutbox;

  // Beat 2 sub-phases: Unified ACID ring opens -> orders + outbox_events commit together
  const oFrac = clamp01((sec - bOutbox.start) / Math.max(1, bOutbox.dur));
  const outboxActive = toOutbox * (1 - toCdc);
  const acidArc = smooth(0.14, 0.58, oFrac);
  const acidLocked = smooth(0.56, 0.68, oFrac);
  const acidLockPulse = acidLocked * Math.max(0, 1 - (oFrac - 0.56) * 4.5);

  // Beat 3 sub-phases: WAL golden ribbon tails Postgres -> Debezium prism -> Kafka, Search, Redis
  const cFrac = clamp01((sec - bCdc.start) / Math.max(1, bCdc.dur));
  const cdcActive = toCdc * stageFade;
  const walFlow = smooth(0.08, 0.28, cFrac) * cdcActive;
  const fanOut = smooth(0.26, 0.48, cFrac) * cdcActive;

  // Morphing Postgres coordinates across Acts 1 -> 2 -> 3
  const pgX = interpolate(toOutbox, [0, 1], [275, 540]);
  const pgY = interpolate(toCdc, [0, 1], [interpolate(toOutbox, [0, 1], [1075, 878]), 495]);
  const pgScale = interpolate(toCdc, [0, 1], [interpolate(toOutbox, [0, 1], [0.96, 0.8]), 0.86]);

  const pgAccent =
    toCdc > 0.45
      ? SD_PALETTE.amber
      : toOutbox > 0.45
      ? acidLocked > 0.5
        ? SD_PALETTE.mint
        : SD_PALETTE.amber
      : SD_PALETTE.mint;

  const pgSublabel =
    toCdc > 0.45
      ? "WAL STREAM · 0 READ QUERIES"
      : toOutbox > 0.45
      ? acidLocked > 0.5
        ? "TX COMMITTED · ATOMIC"
        : "TX OPEN · 2 TABLES"
      : "ORDER #4821 · COMMITTED";

  // Order Service node position (Acts 1 & 2, fades gracefully as Act 3 focuses on WAL -> CDC)
  const svcX = 540;
  const svcY = interpolate(toOutbox, [0, 1], [475, 435]);
  const svcOpacity = (1 - toCdc) * stageFade;
  const svcAccent = crashT > 0.35 ? SD_PALETTE.coral : toOutbox > 0.4 ? SD_PALETTE.amber : SD_PALETTE.cyan;

  // Header copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · DATA CONSISTENCY";
  let headerTitle = "The Dual-Write Bug";
  let headerSub = "Writing to Postgres and Kafka separately breaks on a single crash";
  let headerAccent = crashT > 0.3 ? SD_PALETTE.coral : SD_PALETTE.cyan;

  if (sec >= bOutbox.start && sec < bCdc.start) {
    headerEyebrow = "PATTERN · TRANSACTIONAL OUTBOX";
    headerTitle = "One Atomic ACID Commit";
    headerSub = "Write orders and outbox_events in the exact same Postgres transaction";
    headerAccent = acidLocked > 0.5 ? SD_PALETTE.mint : SD_PALETTE.amber;
  } else if (sec >= bCdc.start && sec < bTrade.start) {
    headerEyebrow = "STREAMING · WAL-BASED CDC";
    headerTitle = "Tail the Write-Ahead Log";
    headerSub = "Debezium streams committed rows in milliseconds — zero DB polling";
    headerAccent = SD_PALETTE.amber;
  } else if (sec >= bTrade.start) {
    headerEyebrow = "INTERVIEW TRADEOFF · EVENT RELAY";
    headerTitle = "Polling Outbox vs. WAL CDC";
    headerSub = "Weigh operational simplicity against millisecond streaming latency";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient background glow follows system health
  const bgAccent =
    sec >= bTrade.start
      ? SD_PALETTE.amber
      : toCdc > 0.45
      ? SD_PALETTE.amber
      : toOutbox > 0.45
      ? acidLocked > 0.5
        ? SD_PALETTE.mint
        : SD_PALETTE.amber
      : crashT > 0.3
      ? SD_PALETTE.coral
      : SD_PALETTE.cyan;

  // Keyword highlight for kinetic captions
  const captionAccent = /crash|crashes|dual-write|bug|drift|lag/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /outbox|acid|commit|wal|write-ahead|debezium|cdc|tradeoff/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /idempotent|millisecond|milliseconds|zero|order|redis|same/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /kafka|postgres|elasticsearch|polling|search/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  // Act 3 geometry
  const prismX = 540;
  const prismY = 895;
  const kafka3X = 215;
  const kafka3Y = 1265;
  const search3X = 540;
  const search3Y = 1320;
  const redis3X = 865;
  const redis3Y = 1265;

  // Act 2 ACID Ring geometry
  const acidCx = 540;
  const acidCy = 960;
  const acidR = 248;
  const acidCirc = 2 * Math.PI * acidR;

  // WAL Ribbon LSN segments
  const walRows = [0, 1, 2, 3, 4];

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.1}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          LIVE FLUID ARCHITECTURE STAGE (Acts 1–3) — ZERO CHUNKY BOXES
         =================================================================== */}
      {stageFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: stageFade }}
        >
          {/* -----------------------------------------------------------------
              ACT 1: DUAL-WRITE CONDUITS, MID-AIR CRASH & CRIMSON SILENT DRIFT
             ----------------------------------------------------------------- */}
          {promptOnly > 0.01 && (
            <g opacity={promptOnly}>
              {/* Call #1: Order Service -> Postgres (succeeds in sage mint) */}
              <PhotonConduit
                p0={[svcX - 58, svcY + 54]}
                p1={[390, 650]}
                p2={[305, 815]}
                p3={[275, 1005]}
                color={SD_PALETTE.mint}
                count={4}
                speed={0.68}
                sec={sec}
                opacity={1 - crashT * 0.35}
              />

              {/* Call #2 (Pre-Crash): Order Service -> Kafka intact ice-steel path */}
              <PhotonConduit
                p0={[svcX + 58, svcY + 54]}
                p1={[690, 650]}
                p2={[775, 815]}
                p3={[805, 965]}
                color={SD_PALETTE.cyan}
                count={4}
                speed={0.62}
                sec={sec}
                opacity={Math.max(0, 1 - crashT * 1.4)}
              />

              {/* Call #2 (Post-Crash): Snapped crimson conduit halting mid-air */}
              {crashT > 0.02 && (
                <g opacity={crashT}>
                  {/* Upper half still trying to send */}
                  <path
                    d={`M ${svcX + 58} ${svcY + 54} C 660 610, 700 665, 722 722`}
                    fill="none"
                    stroke={SD_PALETTE.coral}
                    strokeWidth={2.6}
                    strokeOpacity={0.78}
                  />
                  {/* Lower half dead dashed line into starved Kafka */}
                  <path
                    d="M 744 778 C 772 842, 792 902, 805 965"
                    fill="none"
                    stroke={SD_PALETTE.coral}
                    strokeWidth={2}
                    strokeOpacity={0.34}
                    strokeDasharray="7 11"
                  />
                  {/* Mid-air fracture reticle */}
                  <g transform="translate(733, 750)">
                    <circle
                      r={24 + ((sec * 42) % 34)}
                      fill="none"
                      stroke={SD_PALETTE.coral}
                      strokeWidth={1.6}
                      opacity={Math.max(0, 0.72 - (((sec * 42) % 34) / 34) * 0.72)}
                    />
                    <circle r={22} fill="rgba(10, 12, 16, 0.92)" stroke={SD_PALETTE.coral} strokeWidth={2.2} />
                    <line x1={-8} y1={-8} x2={8} y2={8} stroke={SD_PALETTE.coral} strokeWidth={2.8} strokeLinecap="round" />
                    <line x1={8} y1={-8} x2={-8} y2={8} stroke={SD_PALETTE.coral} strokeWidth={2.8} strokeLinecap="round" />
                  </g>
                </g>
              )}

              {/* Act 1 Kafka Ring (bottom-right) */}
              <ConcentricRingNode
                cx={805}
                cy={1075}
                radius={106}
                label="KAFKA"
                sublabel={crashT > 0.35 ? "0 EVENTS · LOST" : "EVENT STREAM"}
                ringColor={crashT > 0.35 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                progress={crashT > 0.35 ? 0.04 : 0.72}
                progressLabel={crashT > 0.35 ? "ORDER #4821 ✗" : "SEARCH · BI"}
                pulse={crashT > 0.35 ? 0.5 + 0.5 * Math.sin(sec * 8) : 0.15}
                opacity={promptOnly}
              />

              {/* Crimson Silent Drift Bridge connecting Postgres (✓) <-> Kafka (✗) */}
              {driftT > 0.02 && (
                <g opacity={driftT}>
                  <line
                    x1={385}
                    y1={1075}
                    x2={675}
                    y2={1075}
                    stroke={SD_PALETTE.coral}
                    strokeWidth={2}
                    strokeDasharray="6 9"
                    strokeOpacity={0.78}
                  />
                  <circle cx={385} cy={1075} r={4.5} fill={SD_PALETTE.mint} />
                  <circle cx={675} cy={1075} r={4.5} fill={SD_PALETTE.coral} />
                  {/* Crisp editorial drift telemetry directly over the gap (no heavy card!) */}
                  <text
                    x={530}
                    y={1054}
                    textAnchor="middle"
                    fill={SD_PALETTE.coral}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={19}
                    fontWeight={800}
                    letterSpacing="0.08em"
                  >
                    SILENT DRIFT
                  </text>
                  <text
                    x={530}
                    y={1106}
                    textAnchor="middle"
                    fill={SD_PALETTE.muted}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={16}
                    fontWeight={600}
                  >
                    DB ✓  ≠  KAFKA ✗
                  </text>
                </g>
              )}

              {/* Act 1 Leader Callouts */}
              <LeaderCallout
                targetX={345}
                targetY={770}
                labelX={270}
                labelY={720}
                badge="CALL 1 · OK"
                caption="Row committed"
                color={SD_PALETTE.mint}
                align="left"
                opacity={smooth(0.18, 0.3, pFrac) * promptOnly}
              />
              <LeaderCallout
                targetX={755}
                targetY={750}
                labelX={810}
                labelY={670}
                badge="CALL 2 · LOST"
                caption="Crash before publish"
                color={SD_PALETTE.coral}
                align="right"
                opacity={crashT}
              />
              <LeaderCallout
                targetX={745}
                targetY={1165}
                labelX={795}
                labelY={1300}
                badge="STALE INDEX"
                caption="Search & Analytics blind"
                color={SD_PALETTE.coral}
                align="right"
                opacity={driftT}
              />
            </g>
          )}

          {/* -----------------------------------------------------------------
              ACT 2: UNIFIED ATOMIC ACID RING (orders + outbox_events together)
             ----------------------------------------------------------------- */}
          {outboxActive > 0.01 && (
            <g opacity={outboxActive}>
              {/* Single unified write conduit: Service -> ACID Transaction Ring */}
              <PhotonConduit
                p0={[svcX, svcY + 62]}
                p1={[svcX, 585]}
                p2={[acidCx, 655]}
                p3={[acidCx, acidCy - acidR - 4]}
                color={acidLocked > 0.5 ? SD_PALETTE.mint : SD_PALETTE.amber}
                count={4}
                speed={0.75}
                sec={sec}
                strokeWidth={2.8}
                particleRadius={7.5}
              />

              {/* Unified Atomic ACID Ring */}
              <g transform={`translate(${acidCx}, ${acidCy})`}>
                {/* Soft atmospheric inner field */}
                <circle
                  r={acidR + 28}
                  fill={acidLocked > 0.5 ? SD_PALETTE.mint : SD_PALETTE.amber}
                  opacity={0.055 + acidLockPulse * 0.08}
                />
                {/* Lock expansion pulse on commit */}
                {acidLockPulse > 0.01 && (
                  <circle
                    r={acidR + (1 - acidLockPulse) * 75}
                    fill="none"
                    stroke={SD_PALETTE.mint}
                    strokeWidth={2.4}
                    opacity={acidLockPulse * 0.8}
                  />
                )}
                {/* Outer hairline vernier compass circle */}
                <circle
                  r={acidR + 16}
                  fill="none"
                  stroke={acidLocked > 0.5 ? SD_PALETTE.mint : SD_PALETTE.amber}
                  strokeOpacity={0.22}
                  strokeWidth={1.3}
                  strokeDasharray="3 9"
                  transform={`rotate(${sec * 12})`}
                />
                {/* Base transaction track */}
                <circle
                  r={acidR}
                  fill="rgba(12, 16, 24, 0.54)"
                  stroke="rgba(148, 163, 184, 0.2)"
                  strokeWidth={4}
                />
                {/* Active ACID commit sweep arc */}
                <circle
                  r={acidR}
                  fill="none"
                  stroke={acidLocked > 0.5 ? SD_PALETTE.mint : SD_PALETTE.amber}
                  strokeWidth={5.5}
                  strokeLinecap="round"
                  strokeDasharray={acidCirc}
                  strokeDashoffset={acidCirc * (1 - acidArc)}
                  transform="rotate(-90)"
                />

                {/* Top arc badge (bare floating monospace — no chunky card) */}
                <text
                  y={-acidR + 40}
                  textAnchor="middle"
                  fill={acidLocked > 0.5 ? SD_PALETTE.mint : SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={19}
                  fontWeight={800}
                  letterSpacing="0.12em"
                >
                  {acidLocked > 0.5 ? "ACID COMMIT · ATOMIC" : "BEGIN TRANSACTION"}
                </text>

                {/* Two coupled hairline table tracks inside the same ACID ring */}
                {/* Hairline divider + covalent gold bridge linking orders <-> outbox_events */}
                <path
                  d="M -104 92 Q 0 116 104 92"
                  fill="none"
                  stroke={acidLocked > 0.5 ? SD_PALETTE.mint : SD_PALETTE.amber}
                  strokeWidth={1.8}
                  strokeOpacity={0.68}
                  strokeDasharray={acidLocked > 0.5 ? undefined : "5 6"}
                />

                {/* Left Table Track: orders */}
                <g transform="translate(-104, 92)">
                  <circle
                    r={11}
                    fill={acidLocked > 0.5 ? SD_PALETTE.mint : SD_PALETTE.amber}
                    opacity={0.18}
                  />
                  <circle
                    r={5.5}
                    fill={acidLocked > 0.5 ? SD_PALETTE.mint : SD_PALETTE.amber}
                  />
                  <text
                    y={32}
                    textAnchor="middle"
                    fill={SD_PALETTE.hero}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={20}
                    fontWeight={800}
                  >
                    orders
                  </text>
                  <text
                    y={56}
                    textAnchor="middle"
                    fill={SD_PALETTE.muted}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={15.5}
                    fontWeight={600}
                  >
                    id: 4821 · $89
                  </text>
                </g>

                {/* Right Table Track: outbox_events */}
                <g transform="translate(104, 92)">
                  <circle
                    r={11}
                    fill={acidLocked > 0.5 ? SD_PALETTE.mint : SD_PALETTE.amber}
                    opacity={0.18}
                  />
                  <circle
                    r={5.5}
                    fill={acidLocked > 0.5 ? SD_PALETTE.mint : SD_PALETTE.amber}
                  />
                  <text
                    y={32}
                    textAnchor="middle"
                    fill={SD_PALETTE.hero}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={20}
                    fontWeight={800}
                  >
                    outbox_events
                  </text>
                  <text
                    y={56}
                    textAnchor="middle"
                    fill={acidLocked > 0.5 ? SD_PALETTE.mint : SD_PALETTE.amber}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={15.5}
                    fontWeight={600}
                  >
                    order.created
                  </text>
                </g>

                {/* Bottom invariant line cleanly below the ACID ring */}
                <text
                  y={acidR + 46}
                  textAnchor="middle"
                  fill={acidLocked > 0.5 ? SD_PALETTE.mint : SD_PALETTE.muted}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={18}
                  fontWeight={700}
                  letterSpacing="0.08em"
                >
                  BOTH COMMIT  OR  BOTH ROLL BACK
                </text>
              </g>

              {/* Act 2 Leader Callouts */}
              <LeaderCallout
                targetX={acidCx - acidR + 14}
                targetY={acidCy - 60}
                labelX={245}
                labelY={690}
                badge="1 TX · 2 ROWS"
                caption="Same DB commit"
                color={SD_PALETTE.amber}
                align="left"
                opacity={smooth(0.18, 0.34, oFrac) * outboxActive}
              />
              <LeaderCallout
                targetX={acidCx + acidR - 14}
                targetY={acidCy + 42}
                labelX={810}
                labelY={1330}
                badge="ZERO DRIFT"
                caption="Atomic invariant"
                color={SD_PALETTE.mint}
                align="right"
                opacity={acidLocked * outboxActive}
              />
            </g>
          )}

          {/* -----------------------------------------------------------------
              ACT 3: GOLDEN WAL LOG-TAIL RIBBON -> DEBEZIUM CDC PRISM -> FAN-OUT
             ----------------------------------------------------------------- */}
          {cdcActive > 0.01 && (
            <g opacity={cdcActive}>
              {/* Golden WAL Log-Tail Ribbon emerging from Postgres base to CDC Prism */}
              <g opacity={walFlow}>
                {/* Twin hairline champagne-gold WAL rails */}
                <path
                  d="M 508 625 C 508 690, 524 735, 524 812"
                  fill="none"
                  stroke={SD_PALETTE.amber}
                  strokeWidth={1.8}
                  strokeOpacity={0.5}
                />
                <path
                  d="M 572 625 C 572 690, 556 735, 556 812"
                  fill="none"
                  stroke={SD_PALETTE.amber}
                  strokeWidth={1.8}
                  strokeOpacity={0.5}
                />
                {/* Center photon spine */}
                <PhotonConduit
                  p0={[540, 622]}
                  p1={[540, 690]}
                  p2={[540, 745]}
                  p3={[540, 814]}
                  color={SD_PALETTE.amber}
                  count={5}
                  speed={0.85}
                  sec={sec}
                  strokeWidth={2.6}
                  particleRadius={6.5}
                />
                {/* Flowing sequential LSN commit ticks descending in exact order */}
                {walRows.map((idx) => {
                  const t = ((sec * 0.55 + idx / walRows.length) % 1 + 1) % 1;
                  const ry = interpolate(t, [0, 1], [634, 804]);
                  const halfW = interpolate(t, [0, 1], [27, 14]);
                  const edgeFade = Math.min(1, t * 5, (1 - t) * 5);
                  return (
                    <g key={idx} opacity={edgeFade * 0.92}>
                      <line
                        x1={540 - halfW}
                        y1={ry}
                        x2={540 + halfW}
                        y2={ry}
                        stroke={SD_PALETTE.amber}
                        strokeWidth={2.4}
                        strokeLinecap="round"
                      />
                      <circle cx={540 - halfW - 6} cy={ry} r={2.4} fill={SD_PALETTE.hero} opacity={0.75} />
                    </g>
                  );
                })}
              </g>

              {/* Fan-out Optical Conduits: CDC Prism -> Kafka, Elasticsearch, Redis */}
              <g opacity={fanOut}>
                {/* Left: Prism -> Kafka (Champagne Gold) */}
                <PhotonConduit
                  p0={[prismX - 38, prismY + 38]}
                  p1={[395, 1020]}
                  p2={[255, 1075]}
                  p3={[kafka3X + 18, kafka3Y - 94]}
                  color={SD_PALETTE.amber}
                  count={5}
                  speed={0.82}
                  sec={sec}
                  strokeWidth={2.4}
                />
                {/* Center: Prism -> Elasticsearch (Ice-Steel) */}
                <PhotonConduit
                  p0={[prismX, prismY + 52]}
                  p1={[540, 1065]}
                  p2={[540, 1130]}
                  p3={[search3X, search3Y - 96]}
                  color={SD_PALETTE.cyan}
                  count={5}
                  speed={0.88}
                  sec={sec}
                  strokeWidth={2.4}
                />
                {/* Right: Prism -> Redis (Muted Sage) */}
                <PhotonConduit
                  p0={[prismX + 38, prismY + 38]}
                  p1={[685, 1020]}
                  p2={[825, 1075]}
                  p3={[redis3X - 18, redis3Y - 94]}
                  color={SD_PALETTE.mint}
                  count={5}
                  speed={0.84}
                  sec={sec}
                  strokeWidth={2.4}
                />
              </g>

              {/* Iconic Optical CDC Prism (Debezium) */}
              <g transform={`translate(${prismX}, ${prismY})`}>
                {/* Soft champagne aura */}
                <circle r={92 + 8 * Math.sin(sec * 3.5)} fill={SD_PALETTE.amber} opacity={0.09} />
                <circle
                  r={76}
                  fill="none"
                  stroke={SD_PALETTE.amber}
                  strokeOpacity={0.22}
                  strokeWidth={1.2}
                  strokeDasharray="4 8"
                  transform={`rotate(${-sec * 18})`}
                />
                {/* Outer precision prism crystal (open vector diamond/triangle) */}
                <polygon
                  points="0,-68 68,26 0,58 -68,26"
                  fill="rgba(14, 18, 28, 0.94)"
                  stroke={SD_PALETTE.amber}
                  strokeWidth={2.4}
                  strokeLinejoin="round"
                />
                {/* Internal optical facet hairlines */}
                <line x1={0} y1={-68} x2={0} y2={58} stroke={SD_PALETTE.hero} strokeOpacity={0.28} strokeWidth={1.3} />
                <line x1={-68} y1={26} x2={68} y2={26} stroke={SD_PALETTE.amber} strokeOpacity={0.35} strokeWidth={1.3} />
                {/* Glowing refraction core */}
                <circle r={7} fill={SD_PALETTE.hero} opacity={0.9} />
                <circle r={15} fill={SD_PALETTE.amber} opacity={0.24} />
                {/* Crisp floating typography beside/below prism */}
                <text
                  x={86}
                  y={-4}
                  textAnchor="start"
                  fill={SD_PALETTE.hero}
                  fontSize={24}
                  fontWeight={800}
                  letterSpacing="0.04em"
                >
                  DEBEZIUM
                </text>
                <text
                  x={86}
                  y={22}
                  textAnchor="start"
                  fill={SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={16.5}
                  fontWeight={700}
                >
                  CDC PRISM · &lt;5 ms
                </text>
              </g>

              {/* 3 Downstream Consumer Rings */}
              <ConcentricRingNode
                cx={kafka3X}
                cy={kafka3Y}
                radius={88}
                label="KAFKA"
                sublabel="EVENT BUS"
                ringColor={SD_PALETTE.amber}
                progress={0.96 * fanOut}
                progressLabel="IN ORDER"
                pulse={0.3 + 0.3 * Math.sin(sec * 4.2)}
                opacity={cdcActive}
                scale={0.88 + 0.12 * fanOut}
              />
              <ConcentricRingNode
                cx={search3X}
                cy={search3Y}
                radius={88}
                label="SEARCH"
                sublabel="ELASTIC"
                ringColor={SD_PALETTE.cyan}
                progress={0.94 * fanOut}
                progressLabel="<5 ms"
                pulse={0.3 + 0.3 * Math.sin(sec * 4.2 + 1.2)}
                opacity={cdcActive}
                scale={0.88 + 0.12 * fanOut}
              />
              <ConcentricRingNode
                cx={redis3X}
                cy={redis3Y}
                radius={88}
                label="REDIS"
                sublabel="CACHE SYNC"
                ringColor={SD_PALETTE.mint}
                progress={0.98 * fanOut}
                progressLabel="FRESH"
                pulse={0.3 + 0.3 * Math.sin(sec * 4.2 + 2.4)}
                opacity={cdcActive}
                scale={0.88 + 0.12 * fanOut}
              />

              {/* Act 3 Leader Callouts */}
              <LeaderCallout
                targetX={512}
                targetY={718}
                labelX={310}
                labelY={695}
                badge="WAL LOG TAIL"
                caption="Exact commit order"
                color={SD_PALETTE.amber}
                align="left"
                opacity={walFlow}
              />
              <LeaderCallout
                targetX={610}
                targetY={500}
                labelX={765}
                labelY={540}
                badge="0 READ LOAD"
                caption="No polling queries"
                color={SD_PALETTE.mint}
                align="right"
                opacity={walFlow}
              />
            </g>
          )}

          {/* -----------------------------------------------------------------
              SHARED MORPHING HERO NODES (Order Service + Postgres)
             ----------------------------------------------------------------- */}

          {/* Order Service Ring (Acts 1 & 2) */}
          {svcOpacity > 0.01 && (
            <g transform={`translate(${svcX}, ${svcY})`} opacity={svcOpacity}>
              <circle r={76} fill={svcAccent} opacity={crashT > 0.35 ? 0.13 : 0.07} />
              {crashT > 0.35 && (
                <circle
                  r={64 + ((sec * 62) % 48)}
                  fill="none"
                  stroke={SD_PALETTE.coral}
                  strokeWidth={1.8}
                  opacity={Math.max(0, 0.72 - (((sec * 62) % 48) / 48) * 0.72)}
                />
              )}
              <circle
                r={60}
                fill="rgba(14, 18, 26, 0.92)"
                stroke={svcAccent}
                strokeOpacity={crashT > 0.35 ? 0.88 : 0.52}
                strokeWidth={2}
                strokeDasharray={crashT > 0.35 ? "10 7" : "5 7"}
              />
              {Array.from({ length: 6 }, (_, k) => {
                const a = (k / 6) * Math.PI * 2 + sec * (crashT > 0.35 ? 0.05 : 0.5);
                return (
                  <circle
                    key={k}
                    cx={Math.cos(a) * 60}
                    cy={Math.sin(a) * 60}
                    r={4}
                    fill={crashT > 0.35 ? SD_PALETTE.coral : SD_PALETTE.hero}
                    opacity={0.85}
                  />
                );
              })}
              <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={21} fontWeight={800} letterSpacing="0.04em">
                ORDER API
              </text>
              <text
                y={22}
                textAnchor="middle"
                fill={svcAccent}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={16}
                fontWeight={700}
              >
                {crashT > 0.35 ? "CRASH · SIGKILL" : toOutbox > 0.4 ? "1 ACID WRITE" : "2 WRITES"}
              </text>
            </g>
          )}

          {/* Morphing Postgres Cylindrical Disc Node (Acts 1 -> 2 -> 3) */}
          <OpenPostgresNode
            cx={pgX}
            cy={pgY}
            accent={pgAccent}
            title="POSTGRES"
            sublabel={pgSublabel}
            sec={sec}
            scale={pgScale}
            pulse={acidLockPulse}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN HAIRLINE TRADEOFF VIEW (ZERO CHUNKY CARDS, ZERO NEON)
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
            gap: 50,
          }}
        >
          {/* Option 1: Polling Outbox */}
          <div
            style={{
              borderTop: "1.5px solid rgba(147, 197, 232, 0.42)",
              paddingTop: 26,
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
                Polling Outbox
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
                SELECT · 1s TICK
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Simple to ship</strong> (no extra infra) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− DB read load &amp; polling lag</strong>
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(147, 197, 232, 0.85)",
                paddingLeft: 30,
              }}
            >
              Best for: modest write volume &amp; lean teams
            </div>
          </div>

          {/* Option 2: WAL-Based CDC */}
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
                WAL-Based CDC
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
                DEBEZIUM · &lt;5ms
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Millisecond latency &amp; zero query load</strong> ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Extra connector ops</strong>
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(230, 199, 122, 0.88)",
                paddingLeft: 30,
              }}
            >
              Best for: high-throughput events, Search &amp; Redis sync
            </div>
          </div>

          {/* Critical Interview Invariant: Idempotent Consumers */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.42)",
              paddingTop: 28,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 18,
            }}
          >
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 19,
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: SD_PALETTE.mint,
                textTransform: "uppercase",
              }}
            >
              AT-LEAST-ONCE DELIVERY GUARANTEE
            </div>
            <div
              style={{
                textAlign: "center",
                fontSize: 29,
                fontWeight: 700,
                color: SD_PALETTE.hero,
                lineHeight: 1.38,
                maxWidth: 860,
              }}
            >
              Downstream consumers must still be{" "}
              <span style={{ color: SD_PALETTE.mint }}>idempotent</span> — deduplicate every message by{" "}
              <span
                style={{
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  color: SD_PALETTE.amber,
                }}
              >
                event_id
              </span>
              .
            </div>
            {/* Hairline inline dedupe schematic */}
            <svg width={820} height={74} style={{ overflow: "visible" }}>
              <line x1={80} y1={37} x2={340} y2={37} stroke={SD_PALETTE.amber} strokeOpacity={0.5} strokeWidth={1.6} />
              <line x1={480} y1={37} x2={740} y2={37} stroke={SD_PALETTE.mint} strokeOpacity={0.55} strokeWidth={1.6} />
              <circle cx={80} cy={37} r={5} fill={SD_PALETTE.amber} />
              <text
                x={80}
                y={66}
                textAnchor="middle"
                fill={SD_PALETTE.amber}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={16}
                fontWeight={700}
              >
                #4821 (×2)
              </text>
              <circle cx={410} cy={37} r={24} fill="rgba(14,18,26,0.9)" stroke={SD_PALETTE.mint} strokeWidth={1.8} />
              <text
                x={410}
                y={43}
                textAnchor="middle"
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={15}
                fontWeight={800}
              >
                SET
              </text>
              <text
                x={410}
                y={74}
                textAnchor="middle"
                fill={SD_PALETTE.muted}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={15}
              >
                DEDUPE KEY
              </text>
              <circle cx={740} cy={37} r={5} fill={SD_PALETTE.mint} />
              <text
                x={740}
                y={66}
                textAnchor="middle"
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={16}
                fontWeight={700}
              >
                APPLIED ×1 ✓
              </text>
            </svg>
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

export default CdcTransactionalOutboxScene;
