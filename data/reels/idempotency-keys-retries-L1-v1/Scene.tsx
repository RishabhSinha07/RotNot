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

/** Single deterministic photon traveling along a cubic Bezier curve at progress t in [0, 1] */
const SinglePhoton: React.FC<{
  p0: [number, number];
  p1: [number, number];
  p2: [number, number];
  p3: [number, number];
  t: number;
  color: string;
  radius?: number;
  opacity?: number;
  tag?: string;
}> = ({ p0, p1, p2, p3, t, color, radius = 8, opacity = 1, tag }) => {
  if (opacity <= 0.01 || t <= 0 || t >= 1) return null;
  const [hx, hy] = evalCubicBezier(t, p0, p1, p2, p3);
  const fadeEdge = Math.min(1, t * 8, (1 - t) * 8) * opacity;
  const trailSteps = [0.025, 0.055, 0.09];

  return (
    <g opacity={fadeEdge}>
      {trailSteps.map((dt, ti) => {
        const tt = Math.max(0, t - dt);
        const [tx, ty] = evalCubicBezier(tt, p0, p1, p2, p3);
        return (
          <circle
            key={ti}
            cx={tx}
            cy={ty}
            r={radius * (0.8 - ti * 0.2)}
            fill={color}
            opacity={0.44 - ti * 0.13}
          />
        );
      })}
      <circle cx={hx} cy={hy} r={radius * 2.0} fill={color} opacity={0.16} />
      <circle cx={hx} cy={hy} r={radius * 0.92} fill="#FFFFFF" />
      <circle cx={hx} cy={hy} r={radius * 1.15} fill={color} opacity={0.62} />
      {tag ? (
        <text
          x={hx}
          y={hy - radius - 12}
          textAnchor="middle"
          fill={color}
          fontFamily="Menlo, Monaco, 'SF Mono', monospace"
          fontSize={16}
          fontWeight={800}
        >
          {tag}
        </text>
      ) : null}
    </g>
  );
};

/** Open vector cylindrical Payment Ledger (matches SystemDesignPrimitives line-art language, zero chunky boxes) */
const LedgerDiscNode: React.FC<{
  cx: number;
  cy: number;
  accent: string;
  chargeText: string;
  statusText: string;
  sec: number;
  shockwave?: boolean;
  atomicRing?: number;
  opacity?: number;
}> = ({
  cx,
  cy,
  accent,
  chargeText,
  statusText,
  sec,
  shockwave = false,
  atomicRing = 0,
  opacity = 1,
}) => {
  if (opacity <= 0.01) return null;
  const pulse = shockwave ? 0.5 + 0.5 * Math.sin(sec * 11) : 0.2 + 0.2 * Math.sin(sec * 3);
  const rx = 74;
  const ry = 22;

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={opacity}>
      {/* Ambient radial aura */}
      <circle r={116 + pulse * 18} fill={accent} opacity={shockwave ? 0.15 + pulse * 0.1 : 0.07} />
      {shockwave && (
        <circle
          r={96 + ((sec * 92) % 72)}
          fill="none"
          stroke={SD_PALETTE.coral}
          strokeWidth={2.2}
          opacity={Math.max(0, 0.78 - (((sec * 92) % 72) / 72) * 0.78)}
        />
      )}

      {/* Atomic transaction dashed orbit ring (Act 2 & 3) */}
      {atomicRing > 0.02 && (
        <g opacity={atomicRing}>
          <ellipse
            cx={0}
            cy={2}
            rx={112}
            ry={74}
            fill="none"
            stroke={SD_PALETTE.amber}
            strokeWidth={1.6}
            strokeDasharray="6 8"
            strokeOpacity={0.72}
          />
          <text
            y={-82}
            textAnchor="middle"
            fill={SD_PALETTE.amber}
            fontFamily="Menlo, Monaco, 'SF Mono', monospace"
            fontSize={16}
            fontWeight={700}
            letterSpacing="0.08em"
          >
            BEGIN TXN · CHARGE + KEY · COMMIT
          </text>
        </g>
      )}

      {/* Open vector stacked cylinder discs */}
      <path
        d={`M ${-rx} -36 L ${-rx} 38 A ${rx} ${ry} 0 0 0 ${rx} 38 L ${rx} -36`}
        fill="rgba(14, 20, 34, 0.92)"
        stroke={accent}
        strokeWidth={2.4}
      />
      <ellipse
        cx={0}
        cy={-36}
        rx={rx}
        ry={ry}
        fill="rgba(22, 32, 52, 0.96)"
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

      {/* Crisp charge readout centered on cylinder face */}
      <text
        y={10}
        textAnchor="middle"
        fill={SD_PALETTE.hero}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={22}
        fontWeight={800}
      >
        {chargeText}
      </text>

      {/* Node title & telemetry directly beneath */}
      <text y={92} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={26} fontWeight={800}>
        LEDGER · POSTGRES
      </text>
      <text
        y={120}
        textAnchor="middle"
        fill={accent}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={20}
        fontWeight={700}
      >
        {statusText}
      </text>
    </g>
  );
};

const IdempotencyKeysRetriesScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 14);
  const bKey = beatRange(beats, "idempotency_key", 14, 21);
  const bRace = beatRange(beats, "concurrent_race", 35, 20);
  const bTrade = beatRange(beats, "tradeoffs", 55, 15);

  const credit =
    manifest?.credits?.[0]?.display_text || "Stripe Engineering · Kleppmann (DDIA Ch. 11)";

  // Stage & Tradeoffs crossfade
  const inTradeoffs = sec >= bTrade.start;
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.8, sec);
  const stageFade = 1 - smooth(bTrade.start - 0.1, bTrade.start + 0.6, sec);

  // ---------------------------------------------------------------------------
  // BEAT 1 (prompt): Pay $99 -> Wi-Fi drops 200 OK -> Retry -> Double Charge $198
  // ---------------------------------------------------------------------------
  const pFrac = clamp01((sec - bPrompt.start) / Math.max(1, bPrompt.dur));
  const inPrompt = sec < bKey.start;

  // Sub-phase 1A: First payment travels down (pFrac 0.04 -> 0.30)
  const firstDownT = clamp01((pFrac - 0.04) / 0.26);
  const firstCharged = smooth(0.28, 0.34, pFrac);

  // Sub-phase 1B: 200 OK travels halfway back up and breaks at Wi-Fi fracture (pFrac 0.34 -> 0.56)
  const returnDropT = clamp01((pFrac - 0.34) / 0.22);
  const wifiDropVis = inPrompt
    ? smooth(0.46, 0.54, pFrac) * (1 - smooth(bKey.start - 0.3, bKey.start, sec))
    : 0;

  // Sub-phase 1C: Client retries -> double-charges $198 (pFrac 0.60 -> 0.86)
  const retryDownT = clamp01((pFrac - 0.60) / 0.22);
  const doubleCharged = inPrompt ? smooth(0.80, 0.87, pFrac) : 0;

  // ---------------------------------------------------------------------------
  // BEAT 2 (idempotency_key): UUID attached -> Atomic TXN -> Replay 200 OK
  // ---------------------------------------------------------------------------
  const kFrac = clamp01((sec - bKey.start) / Math.max(1, bKey.dur));
  const keyGateEnter = smooth(bKey.start + 0.3, bKey.start + 1.4, sec);
  const atomicPhase =
    sec >= bKey.start && sec < bRace.start
      ? smooth(0.18, 0.28, kFrac) * (1 - smooth(0.56, 0.66, kFrac))
      : 0;
  const cachedReady =
    sec >= bKey.start && sec < bRace.start ? smooth(0.44, 0.54, kFrac) : 0;
  const replayActive =
    sec >= bKey.start && sec < bRace.start ? smooth(0.56, 0.66, kFrac) : 0;

  // ---------------------------------------------------------------------------
  // BEAT 3 (concurrent_race): Simultaneous twin-photon collision -> Amber UNIQUE lock iris
  // ---------------------------------------------------------------------------
  const rFrac = clamp01((sec - bRace.start) / Math.max(1, bRace.dur));
  const inRace = sec >= bRace.start && sec < bTrade.start;

  // Twin photons collide before lock snaps (rFrac 0.06 -> 0.36)
  const twinCycleT = inRace ? ((rFrac * 2.6) % 1) : 0;
  const collisionAlert = inRace
    ? smooth(0.08, 0.16, rFrac) * (1 - smooth(0.40, 0.50, rFrac))
    : 0;

  // Amber UNIQUE(key) + IN_PROGRESS lock iris activates (rFrac 0.38 -> 1.0)
  const lockEnter = inRace ? smooth(0.36, 0.46, rFrac) : 0;
  const lockResolved = inRace ? smooth(0.78, 0.88, rFrac) : 0;

  // ---------------------------------------------------------------------------
  // Node geometry (spacious vertical alignment, zero overlapping boxes!)
  // ---------------------------------------------------------------------------
  const clientX = 540;
  const clientY = 425;
  const gateX = 540;
  const gateY = 815;
  const irisX = 540;
  const irisY = 1045;
  const dbX = 540;
  const dbY = 1300;

  // ---------------------------------------------------------------------------
  // Live Header Copy synced to active beat
  // ---------------------------------------------------------------------------
  let headerEyebrow = "SYSTEM DESIGN · PAYMENT RELIABILITY";
  let headerTitle = "The Double-Charge Trap";
  let headerSub = "Wi-Fi drops before 200 OK returns — automatic retry charges $198";
  let headerAccent = SD_PALETTE.coral;

  if (sec >= bKey.start && sec < bRace.start) {
    headerEyebrow = "PATTERN · IDEMPOTENCY KEY";
    headerTitle = "Attach a Client UUID";
    headerSub = "Commit charge + receipt in one transaction · replay 200 OK on retry";
    headerAccent = replayActive > 0.3 ? SD_PALETTE.mint : SD_PALETTE.cyan;
  } else if (inRace) {
    if (lockEnter < 0.25) {
      headerEyebrow = "FAILURE MODE · CONCURRENT RACE";
      headerTitle = "Twin Retries at 0.0 ms";
      headerSub = "Two identical requests arrive before the first charge finishes committing";
      headerAccent = SD_PALETTE.coral;
    } else {
      headerEyebrow = "MITIGATION · UNIQUE LOCK";
      headerTitle = "UNIQUE(key) + IN_PROGRESS";
      headerSub = "One writer commits once · second request waits or gets 409 Conflict";
      headerAccent = lockResolved > 0.5 ? SD_PALETTE.mint : SD_PALETTE.amber;
    }
  } else if (inTradeoffs) {
    headerEyebrow = "INTERVIEW TRADEOFF · DELIVERY SEMANTICS";
    headerTitle = "Idempotency vs. True 2PC";
    headerSub = "Practical production standard vs. expensive distributed coordination";
    headerAccent = SD_PALETTE.amber;
  }

  // ---------------------------------------------------------------------------
  // Live Ledger Telemetry & Key Gate Ring State
  // ---------------------------------------------------------------------------
  let ledgerAccent = SD_PALETTE.cyan;
  let ledgerCharge = "BAL · $0";
  let ledgerStatus = "READY · 0 CHARGES";
  let ledgerShockwave = false;

  if (inPrompt) {
    if (doubleCharged > 0.4) {
      ledgerAccent = SD_PALETTE.coral;
      ledgerCharge = "-$198.00";
      ledgerStatus = "2× DUPLICATE CHARGE!";
      ledgerShockwave = true;
    } else if (firstCharged > 0.4) {
      ledgerAccent = SD_PALETTE.mint;
      ledgerCharge = "-$99.00";
      ledgerStatus = "1× COMMITTED · NO KEY";
    }
  } else if (sec >= bKey.start && sec < bRace.start) {
    if (replayActive > 0.4) {
      ledgerAccent = SD_PALETTE.mint;
      ledgerCharge = "-$99.00";
      ledgerStatus = "UNTOUCHED · 0 NEW WRITES";
    } else if (atomicPhase > 0.2) {
      ledgerAccent = SD_PALETTE.amber;
      ledgerCharge = "-$99.00";
      ledgerStatus = "ATOMIC TXN · KEY SAVED";
    } else {
      ledgerAccent = SD_PALETTE.cyan;
      ledgerCharge = "-$99.00";
      ledgerStatus = "AWAITING KEYED WRITE";
    }
  } else if (inRace) {
    if (lockResolved > 0.4) {
      ledgerAccent = SD_PALETTE.mint;
      ledgerCharge = "-$99.00";
      ledgerStatus = "EXACTLY-ONCE · COMMITTED";
    } else if (lockEnter > 0.25) {
      ledgerAccent = SD_PALETTE.amber;
      ledgerCharge = "LOCKED · $99";
      ledgerStatus = "1 WRITER · UNIQUE(key)";
    } else {
      ledgerAccent = SD_PALETTE.coral;
      ledgerCharge = "RACE RISK";
      ledgerStatus = "2 WRITES IN FLIGHT";
      ledgerShockwave = true;
    }
  }

  // Key Gate ConcentricRingNode state (Beats 2 & 3)
  const gateColor =
    inRace && collisionAlert > 0.25
      ? SD_PALETTE.coral
      : inRace && lockEnter > 0.2 && lockResolved < 0.5
      ? SD_PALETTE.amber
      : replayActive > 0.35 || lockResolved > 0.4
      ? SD_PALETTE.mint
      : SD_PALETTE.cyan;

  const gateSub =
    inRace && collisionAlert > 0.25
      ? "2× SAME MS · RACE"
      : inRace && lockEnter > 0.2 && lockResolved < 0.5
      ? "STATE: IN_PROGRESS"
      : inRace && lockResolved >= 0.5
      ? "LOCKED · 1× COMMIT"
      : replayActive > 0.35
      ? "HIT · REPLAY 200 OK"
      : "KEY: 7f3a-9c2e";

  const gateProgressLbl =
    inRace && lockEnter > 0.2 && lockResolved < 0.5
      ? "409 / WAIT"
      : replayActive > 0.35 || lockResolved >= 0.5
      ? "SAVED · 200 OK"
      : "LOOKUP UUID";

  const gateProgress =
    inRace && collisionAlert > 0.25
      ? 0.25
      : inRace && lockEnter > 0.2 && lockResolved < 0.5
      ? 0.65
      : replayActive > 0.35 || lockResolved >= 0.5
      ? 1
      : 0.35 + 0.55 * cachedReady;

  // Ambient glow
  const bgAccent =
    doubleCharged > 0.3 || collisionAlert > 0.3
      ? SD_PALETTE.coral
      : (inRace && lockEnter > 0.2 && lockResolved < 0.5) || atomicPhase > 0.3
      ? SD_PALETTE.amber
      : replayActive > 0.3 || lockResolved > 0.4
      ? SD_PALETTE.mint
      : SD_PALETTE.cyan;

  // Caption highlight color
  const captionAccent = /double-charged|drops|ninety-eight|trap|millisecond|conflict|four/i.test(
    activeCaption
  )
    ? SD_PALETTE.coral
    : /unique|lock|in-progress|transaction|two-phase|twenty-four|ttl/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /idempotency|uuid|replay|two|exactly-once|short-circuit/i.test(activeCaption)
    ? SD_PALETTE.mint
    : SD_PALETTE.hero;

  // Client badge state
  const showUuidHeader = sec >= bKey.start + 0.4;
  const clientStatus =
    doubleCharged > 0.4
      ? "BILLED $198!"
      : replayActive > 0.4 || lockResolved > 0.5
      ? "200 OK · $99"
      : wifiDropVis > 0.4
      ? "TIMEOUT · RETRY"
      : "PAY $99";
  const clientStatusColor =
    doubleCharged > 0.4 || wifiDropVis > 0.4
      ? SD_PALETTE.coral
      : replayActive > 0.4 || lockResolved > 0.5
      ? SD_PALETTE.mint
      : SD_PALETTE.cyan;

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
          {/* ===============================================================
              ACT 1: UNPROTECTED PAYMENT FLOW -> WI-FI DROP -> DOUBLE CHARGE
             =============================================================== */}
          {keyGateEnter < 0.96 && (
            <g opacity={1 - keyGateEnter}>
              {/* Left downward request rail: Client -> Payment API -> Ledger */}
              <path
                d={`M ${clientX - 42} ${clientY + 54} C ${clientX - 125} 615, ${gateX - 125} 675, ${gateX - 42} ${gateY - 56}`}
                fill="none"
                stroke={doubleCharged > 0.2 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                strokeOpacity={0.28}
                strokeWidth={2.4}
              />
              <path
                d={`M ${gateX - 36} ${gateY + 58} C ${gateX - 100} 1020, ${dbX - 100} 1130, ${dbX - 36} ${dbY - 58}`}
                fill="none"
                stroke={doubleCharged > 0.2 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                strokeOpacity={0.28}
                strokeWidth={2.4}
              />

              {/* Right return rail (severed in middle at y=620 when Wi-Fi drops!) */}
              <path
                d={`M ${dbX + 36} ${dbY - 58} C ${dbX + 100} 1130, ${gateX + 100} 1020, ${gateX + 36} ${gateY + 58}`}
                fill="none"
                stroke={SD_PALETTE.mint}
                strokeOpacity={0.26}
                strokeWidth={2.2}
                strokeDasharray="6 8"
              />
              <path
                d={`M ${gateX + 42} ${gateY - 56} C ${gateX + 125} 675, ${clientX + 125} 615, ${clientX + 42} ${clientY + 54}`}
                fill="none"
                stroke={wifiDropVis > 0.2 ? SD_PALETTE.coral : SD_PALETTE.mint}
                strokeOpacity={wifiDropVis > 0.2 ? 0.34 : 0.26}
                strokeWidth={2.2}
                strokeDasharray={wifiDropVis > 0.2 ? "5 11" : "6 8"}
              />

              {/* First Pay $99 photon traveling down */}
              {firstDownT > 0 && firstDownT < 0.5 && (
                <SinglePhoton
                  p0={[clientX - 42, clientY + 54]}
                  p1={[clientX - 125, 615]}
                  p2={[gateX - 125, 675]}
                  p3={[gateX - 42, gateY - 56]}
                  t={firstDownT * 2}
                  color={SD_PALETTE.cyan}
                  tag="POST /pay $99"
                />
              )}
              {firstDownT >= 0.5 && firstDownT < 1 && (
                <SinglePhoton
                  p0={[gateX - 36, gateY + 58]}
                  p1={[gateX - 100, 1020]}
                  p2={[dbX - 100, 1130]}
                  p3={[dbX - 36, dbY - 58]}
                  t={(firstDownT - 0.5) * 2}
                  color={SD_PALETTE.cyan}
                  tag="CHARGE $99"
                />
              )}

              {/* 200 OK photon returning up -> dies halfway at Wi-Fi drop */}
              {returnDropT > 0 && returnDropT < 0.55 && (
                <SinglePhoton
                  p0={[dbX + 36, dbY - 58]}
                  p1={[dbX + 100, 1130]}
                  p2={[gateX + 100, 1020]}
                  p3={[gateX + 36, gateY + 58]}
                  t={returnDropT / 0.55}
                  color={SD_PALETTE.mint}
                  tag="200 OK"
                />
              )}
              {returnDropT >= 0.55 && returnDropT < 1 && (
                <SinglePhoton
                  p0={[gateX + 42, gateY - 56]}
                  p1={[gateX + 125, 675]}
                  p2={[clientX + 125, 615]}
                  p3={[clientX + 42, clientY + 54]}
                  t={((returnDropT - 0.55) / 0.45) * 0.52}
                  color={SD_PALETTE.coral}
                  opacity={1 - smooth(0.84, 1, returnDropT)}
                  tag="200 OK LOST"
                />
              )}

              {/* Wi-Fi Drop Fracture Icon on right return rail */}
              {wifiDropVis > 0.02 && (
                <g transform={`translate(${clientX + 108}, 618)`} opacity={wifiDropVis}>
                  <circle r={34} fill="rgba(10, 12, 16, 0.92)" stroke={SD_PALETTE.coral} strokeWidth={2.2} strokeDasharray="5 5" />
                  {/* Broken signal arcs + crisp X */}
                  <line x1={-12} y1={-12} x2={12} y2={12} stroke={SD_PALETTE.coral} strokeWidth={3} strokeLinecap="round" />
                  <line x1={12} y1={-12} x2={-12} y2={12} stroke={SD_PALETTE.coral} strokeWidth={3} strokeLinecap="round" />
                </g>
              )}

              {/* Second Retry photon (crimson) -> hits Ledger again -> $198! */}
              {retryDownT > 0 && retryDownT < 0.5 && (
                <SinglePhoton
                  p0={[clientX - 42, clientY + 54]}
                  p1={[clientX - 125, 615]}
                  p2={[gateX - 125, 675]}
                  p3={[gateX - 42, gateY - 56]}
                  t={retryDownT * 2}
                  color={SD_PALETTE.coral}
                  radius={9}
                  tag="RETRY $99"
                />
              )}
              {retryDownT >= 0.5 && retryDownT < 1 && (
                <SinglePhoton
                  p0={[gateX - 36, gateY + 58]}
                  p1={[gateX - 100, 1020]}
                  p2={[dbX - 100, 1130]}
                  p3={[dbX - 36, dbY - 58]}
                  t={(retryDownT - 0.5) * 2}
                  color={SD_PALETTE.coral}
                  radius={9}
                  tag="2× CHARGE!"
                />
              )}

              {/* Bare pass-through Payment API Ring (before Idempotency Key Gate is added) */}
              <g transform={`translate(${gateX}, ${gateY})`}>
                <circle r={72} fill={SD_PALETTE.cyan} opacity={0.05} />
                <circle
                  r={58}
                  fill="rgba(14, 20, 34, 0.88)"
                  stroke={doubleCharged > 0.3 ? SD_PALETTE.coral : "rgba(148,163,184,0.42)"}
                  strokeWidth={2}
                  strokeDasharray="6 6"
                />
                <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={22} fontWeight={800}>
                  PAY API
                </text>
                <text
                  y={20}
                  textAnchor="middle"
                  fill={doubleCharged > 0.3 ? SD_PALETTE.coral : SD_PALETTE.muted}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={15}
                  fontWeight={700}
                >
                  STATELESS
                </text>
              </g>
            </g>
          )}

          {/* ===============================================================
              ACT 2: CLIENT UUID KEY GATE + ATOMIC TXN + REPLAY 200 OK
             =============================================================== */}
          {keyGateEnter > 0.02 && !inRace && (
            <g opacity={keyGateEnter}>
              {/* Incoming keyed request (Client -> Key Gate) */}
              <PhotonConduit
                p0={[clientX - 66, clientY + 52]}
                p1={[clientX - 160, 595]}
                p2={[gateX - 150, 665]}
                p3={[gateX - 58, gateY - 98]}
                color={replayActive > 0.3 ? SD_PALETTE.amber : SD_PALETTE.cyan}
                count={replayActive > 0.3 ? 4 : 3}
                speed={0.72}
                sec={sec}
              />

              {/* Short-Circuit Replay Loop (Key Gate -> Client, luminous muted sage!) */}
              <PhotonConduit
                p0={[gateX + 58, gateY - 98]}
                p1={[gateX + 190, 665]}
                p2={[clientX + 185, 590]}
                p3={[clientX + 66, clientY + 52]}
                color={SD_PALETTE.mint}
                count={6}
                speed={0.95}
                sec={sec}
                opacity={replayActive}
                strokeWidth={3}
              />

              {/* Atomic Commit Conduit (Key Gate -> Ledger, active ONLY on 1st write, quiet on replay!) */}
              <PhotonConduit
                p0={[gateX - 36, gateY + 110]}
                p1={[gateX - 95, 1020]}
                p2={[dbX - 95, 1135]}
                p3={[dbX - 36, dbY - 58]}
                color={SD_PALETTE.amber}
                count={2}
                speed={0.56}
                sec={sec}
                opacity={1 - replayActive * 0.85}
                dashed
              />
              <PhotonConduit
                p0={[dbX + 36, dbY - 58]}
                p1={[dbX + 95, 1135]}
                p2={[gateX + 95, 1020]}
                p3={[gateX + 36, gateY + 110]}
                color={SD_PALETTE.mint}
                count={2}
                speed={0.56}
                sec={sec}
                opacity={1 - replayActive * 0.85}
                dashed
              />
            </g>
          )}

          {/* ===============================================================
              ACT 3: SIMULTANEOUS TWIN-PHOTON COLLISION -> AMBER UNIQUE LOCK IRIS
             =============================================================== */}
          {inRace && (
            <g>
              {/* Dual symmetrical twin-retry conduits (Client -> Key Gate) */}
              <path
                d={`M ${clientX - 68} ${clientY + 50} C ${clientX - 180} 585, ${gateX - 165} 660, ${gateX - 58} ${gateY - 98}`}
                fill="none"
                stroke={collisionAlert > 0.25 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                strokeOpacity={0.32}
                strokeWidth={2.4}
              />
              <path
                d={`M ${clientX + 68} ${clientY + 50} C ${clientX + 180} 585, ${gateX + 165} 660, ${gateX + 58} ${gateY - 98}`}
                fill="none"
                stroke={collisionAlert > 0.25 ? SD_PALETTE.coral : SD_PALETTE.amber}
                strokeOpacity={0.32}
                strokeWidth={2.4}
              />

              {/* Simultaneous twin photons racing side-by-side at Δt = 0.0ms */}
              <SinglePhoton
                p0={[clientX - 68, clientY + 50]}
                p1={[clientX - 180, 585]}
                p2={[gateX - 165, 660]}
                p3={[gateX - 58, gateY - 98]}
                t={twinCycleT}
                color={collisionAlert > 0.25 ? SD_PALETTE.coral : SD_PALETTE.amber}
                radius={8.5}
                opacity={1 - lockResolved * 0.6}
                tag="REQ #1"
              />
              <SinglePhoton
                p0={[clientX + 68, clientY + 50]}
                p1={[clientX + 180, 585]}
                p2={[gateX + 165, 660]}
                p3={[gateX + 58, gateY - 98]}
                t={twinCycleT}
                color={collisionAlert > 0.25 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                radius={8.5}
                opacity={1 - lockResolved * 0.6}
                tag="REQ #2"
              />

              {/* Pre-lock race danger conduits (both trying to hit Ledger at once!) */}
              {collisionAlert > 0.02 && (
                <g opacity={collisionAlert}>
                  <PhotonConduit
                    p0={[gateX - 42, gateY + 108]}
                    p1={[gateX - 125, 1020]}
                    p2={[dbX - 115, 1140]}
                    p3={[dbX - 42, dbY - 58]}
                    color={SD_PALETTE.coral}
                    count={5}
                    speed={1.08}
                    sec={sec}
                  />
                  <PhotonConduit
                    p0={[gateX + 42, gateY + 108]}
                    p1={[gateX + 125, 1020]}
                    p2={[dbX + 115, 1140]}
                    p3={[dbX + 42, dbY - 58]}
                    color={SD_PALETTE.coral}
                    count={5}
                    speed={1.08}
                    sec={sec}
                  />
                </g>
              )}

              {/* AMBER UNIQUE(key) LOCK IRIS (Mitigation) */}
              {lockEnter > 0.02 && (
                <g opacity={lockEnter}>
                  {/* Single winning leader photon passing cleanly down into Ledger */}
                  <PhotonConduit
                    p0={[irisX, irisY + 52]}
                    p1={[irisX, 1145]}
                    p2={[dbX, 1190]}
                    p3={[dbX, dbY - 58]}
                    color={lockResolved > 0.4 ? SD_PALETTE.mint : SD_PALETTE.amber}
                    count={1}
                    speed={0.65}
                    sec={sec}
                    particleRadius={9.5}
                    strokeWidth={3.2}
                  />

                  {/* Deflected duplicate photon bouncing off iris -> 409 CONFLICT */}
                  <PhotonConduit
                    p0={[irisX + 46, irisY - 12]}
                    p1={[irisX + 150, irisY - 65]}
                    p2={[irisX + 245, irisY - 95]}
                    p3={[irisX + 310, irisY - 155]}
                    color={SD_PALETTE.coral}
                    count={2}
                    speed={0.78}
                    sec={sec}
                    opacity={1 - lockResolved * 0.45}
                    dashed
                  />
                  {/* Crisp 409 Conflict badge at deflection endpoint */}
                  <g
                    transform={`translate(${irisX + 310}, ${irisY - 172})`}
                    opacity={lockEnter * (1 - lockResolved * 0.35)}
                  >
                    <rect
                      x={-76}
                      y={-18}
                      width={152}
                      height={32}
                      rx={4}
                      fill="rgba(10,12,16,0.92)"
                      stroke={SD_PALETTE.coral}
                      strokeWidth={1.6}
                    />
                    <text
                      y={4}
                      textAnchor="middle"
                      fill={SD_PALETTE.coral}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={16}
                      fontWeight={800}
                    >
                      409 CONFLICT
                    </text>
                  </g>

                  {/* Optical Lock Iris Ring */}
                  <g transform={`translate(${irisX}, ${irisY})`}>
                    <circle
                      r={62}
                      fill={lockResolved > 0.4 ? SD_PALETTE.mint : SD_PALETTE.amber}
                      opacity={0.09}
                    />
                    <circle
                      r={52}
                      fill="rgba(10, 12, 16, 0.94)"
                      stroke={lockResolved > 0.4 ? SD_PALETTE.mint : SD_PALETTE.amber}
                      strokeWidth={2.8}
                    />
                    {/* Rotating inner aperture ring */}
                    <circle
                      r={39}
                      fill="none"
                      stroke={lockResolved > 0.4 ? SD_PALETTE.mint : SD_PALETTE.amber}
                      strokeOpacity={0.55}
                      strokeWidth={1.6}
                      strokeDasharray="7 6"
                      transform={`rotate(${sec * 58})`}
                    />
                    <text
                      y={-3}
                      textAnchor="middle"
                      fill={lockResolved > 0.4 ? SD_PALETTE.mint : SD_PALETTE.amber}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={15}
                      fontWeight={800}
                    >
                      UNIQUE(key)
                    </text>
                    <text
                      y={18}
                      textAnchor="middle"
                      fill={SD_PALETTE.hero}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={13}
                      fontWeight={700}
                    >
                      {lockResolved > 0.4 ? "COMMITTED" : "IN_PROGRESS"}
                    </text>
                  </g>
                </g>
              )}

              {/* Final confirmed replay arc back to client once lock resolves */}
              {lockResolved > 0.05 && (
                <PhotonConduit
                  p0={[gateX + 58, gateY - 98]}
                  p1={[gateX + 190, 665]}
                  p2={[clientX + 185, 590]}
                  p3={[clientX + 66, clientY + 52]}
                  color={SD_PALETTE.mint}
                  count={5}
                  speed={0.95}
                  sec={sec}
                  opacity={lockResolved}
                  strokeWidth={2.8}
                />
              )}
            </g>
          )}

          {/* ===============================================================
              ICONIC OPEN NODES (Zero Rectangular Flowchart Cards!)
             =============================================================== */}

          {/* 1. Client / Checkout Ring (top) */}
          <g transform={`translate(${clientX}, ${clientY})`}>
            <circle r={74} fill={clientStatusColor} opacity={0.07} />
            <circle
              r={58}
              fill="rgba(14, 20, 34, 0.90)"
              stroke={clientStatusColor}
              strokeOpacity={0.55}
              strokeWidth={2}
              strokeDasharray="5 7"
            />
            {Array.from({ length: 6 }, (_, k) => {
              const a = (k / 6) * Math.PI * 2 + sec * 0.45;
              return (
                <circle
                  key={k}
                  cx={Math.cos(a) * 58}
                  cy={Math.sin(a) * 58}
                  r={4}
                  fill={SD_PALETTE.hero}
                  opacity={0.82}
                />
              );
            })}
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={23} fontWeight={800}>
              CLIENT
            </text>
            <text
              y={22}
              textAnchor="middle"
              fill={clientStatusColor}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16.5}
              fontWeight={700}
            >
              {clientStatus}
            </text>

            {/* Clean floating UUID header pill beneath client ring (Beats 2 & 3) */}
            {showUuidHeader && (
              <g transform="translate(0, 82)" opacity={keyGateEnter}>
                <line
                  x1={0}
                  y1={-24}
                  x2={0}
                  y2={-12}
                  stroke={SD_PALETTE.amber}
                  strokeOpacity={0.55}
                  strokeWidth={1.5}
                />
                <text
                  y={4}
                  textAnchor="middle"
                  fill={SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={17}
                  fontWeight={700}
                >
                  Header: Idempotency-Key: 7f3a-9c2e
                </text>
              </g>
            )}
          </g>

          {/* 2. Concentric UUID Key Gate Ring (middle, Beats 2 & 3) */}
          <ConcentricRingNode
            cx={gateX}
            cy={gateY}
            radius={108}
            label="KEY GATE"
            sublabel={gateSub}
            ringColor={gateColor}
            progress={gateProgress}
            progressLabel={gateProgressLbl}
            pulse={
              collisionAlert > 0.2
                ? collisionAlert
                : replayActive > 0.4 || lockResolved > 0.4
                ? 0.45 + 0.45 * Math.sin(sec * 4)
                : 0.15
            }
            opacity={keyGateEnter}
            scale={0.88 + 0.12 * keyGateEnter}
          />

          {/* 3. Payment Ledger Open Cylindrical Disc Node (bottom) */}
          <LedgerDiscNode
            cx={dbX}
            cy={dbY}
            accent={ledgerAccent}
            chargeText={ledgerCharge}
            statusText={ledgerStatus}
            sec={sec}
            shockwave={ledgerShockwave}
            atomicRing={atomicPhase}
          />

          {/* ===============================================================
              ORTHOGONAL HAIRLINE LEADER-LINE CALLOUTS (Scientific Style!)
             =============================================================== */}

          {/* Act 1 Callouts: Wi-Fi Drop & Double Charge */}
          <LeaderCallout
            targetX={clientX + 144}
            targetY={618}
            labelX={790}
            labelY={580}
            badge="WI-FI DROP"
            caption="200 OK lost in transit"
            color={SD_PALETTE.coral}
            align="right"
            opacity={wifiDropVis}
          />
          <LeaderCallout
            targetX={dbX - 80}
            targetY={dbY - 8}
            labelX={295}
            labelY={1210}
            badge="CHARGED $198"
            caption="Retry billed card twice"
            color={SD_PALETTE.coral}
            align="left"
            opacity={doubleCharged}
          />

          {/* Act 2 Callouts: Atomic TXN & Cached Replay */}
          <LeaderCallout
            targetX={dbX - 84}
            targetY={dbY - 4}
            labelX={295}
            labelY={1185}
            badge="1 ATOMIC TXN"
            caption="Charge + save key together"
            color={SD_PALETTE.amber}
            align="left"
            opacity={atomicPhase}
          />
          <LeaderCallout
            targetX={gateX + 114}
            targetY={gateY - 22}
            labelX={780}
            labelY={705}
            badge="REPLAY 200 OK"
            caption="Ledger stays untouched"
            color={SD_PALETTE.mint}
            align="right"
            opacity={replayActive}
          />

          {/* Act 3 Callouts: Twin Collision & UNIQUE Lock */}
          <LeaderCallout
            targetX={gateX - 112}
            targetY={gateY - 12}
            labelX={295}
            labelY={755}
            badge="Δt = 0.0ms"
            caption="Twin retries collide"
            color={SD_PALETTE.coral}
            align="left"
            opacity={collisionAlert}
          />
          <LeaderCallout
            targetX={irisX - 58}
            targetY={irisY}
            labelX={295}
            labelY={1035}
            badge="1× EXECUTION"
            caption="2nd waits or gets 409"
            color={SD_PALETTE.amber}
            align="left"
            opacity={lockEnter}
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
            gap: 50,
          }}
        >
          {/* Option 1: At-Least-Once + Idempotency Key */}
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
                  width: 15,
                  height: 15,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.mint,
                  boxShadow: `0 0 14px ${SD_PALETTE.mint}`,
                  flexShrink: 0,
                }}
              />
              <span
                style={{
                  fontSize: 36,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.015em",
                }}
              >
                At-Least-Once + Key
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
                  flexShrink: 0,
                }}
              >
                PROD STANDARD
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 31 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Fast local DB commit</strong> (single{" "}
              <code style={{ color: SD_PALETTE.mint }}>UNIQUE</code> txn) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Client persists UUID</strong> across retries
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(110, 211, 166, 0.88)",
                paddingLeft: 31,
              }}
            >
              Best for: Stripe charges, checkout APIs, order creation, webhooks
            </div>
          </div>

          {/* Option 2: True Distributed Exactly-Once (2PC) */}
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
                  width: 15,
                  height: 15,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.amber,
                  boxShadow: `0 0 14px ${SD_PALETTE.amber}`,
                  flexShrink: 0,
                }}
              />
              <span
                style={{
                  fontSize: 36,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.015em",
                }}
              >
                Distributed Exactly-Once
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
                  flexShrink: 0,
                }}
              >
                2PC PROTOCOL
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 31 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Protocol-level atomicity</strong> ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Expensive locks & stalls</strong> under network partitions
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(230, 199, 122, 0.88)",
                paddingLeft: 31,
              }}
            >
              Cost: multi-node 2-phase commit hurts p99 latency & availability
            </div>
          </div>

          {/* 24h Key TTL Cleanup Rule */}
          <div
            style={{
              borderTop: "1px solid rgba(148, 163, 184, 0.24)",
              paddingTop: 30,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: SD_PALETTE.cyan,
                textTransform: "uppercase",
              }}
            >
              HYGIENE RULE · 24H KEY TTL
            </div>
            <div
              style={{
                textAlign: "center",
                fontSize: 27,
                fontWeight: 600,
                color: SD_PALETTE.hero,
                lineHeight: 1.42,
              }}
            >
              Expire stored keys after{" "}
              <span style={{ color: SD_PALETTE.amber }}>24 hours</span> — keeps your{" "}
              <span style={{ color: SD_PALETTE.mint }}>idempotency table</span> lean while covering retries.
            </div>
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

export default IdempotencyKeysRetriesScene;
