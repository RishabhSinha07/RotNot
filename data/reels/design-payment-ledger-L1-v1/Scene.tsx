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

const MONO = "Menlo, Monaco, 'SF Mono', monospace";

/** Minimal open cylinder icon (reusable hairline vector, zero chunky fills) */
const OpenCylinderIcon: React.FC<{
  cx: number;
  cy: number;
  rx?: number;
  ry?: number;
  height?: number;
  stroke: string;
  label: string;
  sublabel: string;
  sublabelColor?: string;
  pulse?: number;
}> = ({ cx, cy, rx = 58, ry = 18, height = 64, stroke, label, sublabel, sublabelColor, pulse = 0 }) => {
  const halfH = height / 2;
  return (
    <g transform={`translate(${cx}, ${cy})`}>
      <circle r={rx + 28 + pulse * 10} fill={stroke} opacity={0.05 + pulse * 0.04} />
      <path
        d={`M ${-rx} ${-halfH} L ${-rx} ${halfH} A ${rx} ${ry} 0 0 0 ${rx} ${halfH} L ${rx} ${-halfH}`}
        fill="rgba(10, 12, 16, 0.90)"
        stroke={stroke}
        strokeWidth={2.2}
      />
      <ellipse cx={0} cy={-halfH} rx={rx} ry={ry} fill="rgba(18, 22, 30, 0.96)" stroke={stroke} strokeWidth={2.2} />
      <path
        d={`M ${-rx} ${-halfH + 22} A ${rx} ${ry} 0 0 0 ${rx} ${-halfH + 22}`}
        fill="none"
        stroke={stroke}
        strokeOpacity={0.48}
        strokeWidth={1.5}
      />
      <path
        d={`M ${-rx} ${-halfH + 44} A ${rx} ${ry} 0 0 0 ${rx} ${-halfH + 44}`}
        fill="none"
        stroke={stroke}
        strokeOpacity={0.48}
        strokeWidth={1.5}
      />
      <text y={halfH + 48} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={23} fontWeight={800} letterSpacing="0.03em">
        {label}
      </text>
      <text
        y={halfH + 74}
        textAnchor="middle"
        fill={sublabelColor || stroke}
        fontFamily={MONO}
        fontSize={17}
        fontWeight={700}
      >
        {sublabel}
      </text>
    </g>
  );
};

const DesignPaymentLedgerScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 14);
  const bDouble = beatRange(beats, "double_entry", 14, 22);
  const bOutbox = beatRange(beats, "idempotent_outbox", 36, 22);
  const bTrade = beatRange(beats, "tradeoffs", 58, 12);

  const credit =
    manifest?.credits?.[0]?.display_text || "Stripe & Uber Payment Ledger Architecture · Alex Xu";

  // Smooth crossfade envelopes for each act (zero abrupt jumps)
  const act1Alpha = 1 - smooth(bDouble.start - 0.3, bDouble.start + 0.55, sec);
  const act2Alpha =
    smooth(bDouble.start - 0.1, bDouble.start + 0.65, sec) *
    (1 - smooth(bOutbox.start - 0.3, bOutbox.start + 0.55, sec));
  const act3Alpha =
    smooth(bOutbox.start - 0.1, bOutbox.start + 0.65, sec) *
    (1 - smooth(bTrade.start - 0.3, bTrade.start + 0.55, sec));
  const act4Alpha = smooth(bTrade.start - 0.05, bTrade.start + 0.7, sec);

  // Beat 1 sub-phases: initial $100 -> first -$50 -> retry double-debit -> corruption
  const pFrac = clamp01((sec - bPrompt.start) / Math.max(1, bPrompt.dur));
  const firstDebitHit = smooth(0.24, 0.34, pFrac);
  const retrySurge = smooth(0.48, 0.58, pFrac);
  const corruptedState = smooth(0.62, 0.74, pFrac);
  const mutableBalance =
    pFrac < 0.28 ? "$100.00" : pFrac < 0.58 ? "$50.00" : "$0.00";
  const mutableDeltaLabel =
    pFrac < 0.28
      ? "balance = 100.00"
      : pFrac < 0.58
      ? "UPDATE balance -= 50"
      : "RETRY · balance -= 50 AGAIN";

  // Beat 2 sub-phases: dual-arc balance draws in -> rows append atomically -> zero-sum proof locks
  const dFrac = clamp01((sec - bDouble.start) / Math.max(1, bDouble.dur));
  const arcDraw = smooth(0.08, 0.38, dFrac);
  const tx1Append = smooth(0.26, 0.42, dFrac);
  const tx2Append = smooth(0.56, 0.70, dFrac);
  const sumLock = smooth(0.66, 0.82, dFrac);

  // Beat 3 sub-phases: Idempotency Gate -> Atomic Outbox -> Card Network & Nightly Reconciliation
  const oFrac = clamp01((sec - bOutbox.start) / Math.max(1, bOutbox.dur));
  const idemActive = smooth(0.04, 0.16, oFrac);
  const outboxActive = smooth(0.32, 0.46, oFrac);
  const reconActive = smooth(0.60, 0.74, oFrac);
  const reconChecking = oFrac >= 0.72 && oFrac < 0.86;
  const reconVerified = smooth(0.86, 0.94, oFrac);

  // Dynamic Header Copy synced cleanly to each beat
  let headerEyebrow = "SYSTEM DESIGN · PAYMENT ARCHITECTURE";
  let headerTitle = "Design a Payment Ledger";
  let headerSub = "Why mutating a balance column in place silently corrupts money";
  let headerAccent = SD_PALETTE.coral;

  if (sec >= bDouble.start && sec < bOutbox.start) {
    headerEyebrow = "CORE INVARIANT · DOUBLE-ENTRY LEDGER";
    headerTitle = "Append-Only Zero-Sum Truth";
    headerSub = "Every transfer writes balanced debit + credit rows in one ACID commit";
    headerAccent = SD_PALETTE.amber;
  } else if (sec >= bOutbox.start && sec < bTrade.start) {
    if (reconActive < 0.35) {
      headerEyebrow = "RELIABILITY · IDEMPOTENCY + OUTBOX";
      headerTitle = "Exactly-Once Payment Flow";
      headerSub = "Deduplicate retries at the edge · relay payouts via Transactional Outbox";
      headerAccent = SD_PALETTE.cyan;
    } else {
      headerEyebrow = "NIGHTLY INTEGRITY · RECONCILIATION";
      headerTitle = "Ledger vs. Bank Settlement";
      headerSub = "Cross-check every posted entry to catch even a $0.01 mismatch";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (sec >= bTrade.start) {
    headerEyebrow = "ARCHITECTURE SUMMARY · FOUR PILLARS";
    headerTitle = "Payment Ledger Blueprint";
    headerSub = "Four guarantees that keep every dollar provably accounted for";
    headerAccent = SD_PALETTE.amber;
  }

  // Subtle ambient background glow tracks active stage
  const bgAccent =
    sec < bDouble.start
      ? SD_PALETTE.coral
      : sec < bOutbox.start
      ? SD_PALETTE.amber
      : sec < bTrade.start
      ? reconActive > 0.4
        ? SD_PALETTE.amber
        : SD_PALETTE.cyan
      : SD_PALETTE.amber;

  // Editorial caption accenting for domain keywords
  const captionAccent = /corrupt|fail|crash|crashes|zero|mismatch|double-charge|subtracting/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /double-entry|ledger|acid|reconciliation|pillars|impossible|settlement/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /credit|outbox|append-only|immutable|balanced/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /idempotency|debit|stripe|api|key|keys|retries/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  // Beat 2 Dual-Arc geometry
  const eqCx = 540;
  const eqCy = 740;
  const eqR = 132;
  const halfCirc = Math.PI * eqR;
  const buyerX = 188;
  const buyerY = 740;
  const merchX = 892;
  const merchY = 740;

  // Beat 3 Pipeline geometry
  const gateX = 540;
  const gateY = 468;
  const ledgerDbX = 335;
  const ledgerDbY = 805;
  const outboxX = 745;
  const outboxY = 805;
  const internalRecX = 275;
  const bankRecX = 805;
  const recY = 1175;

  const pillars = [
    {
      title: "Double-Entry Ledger",
      badge: "Σ = $0.00",
      color: SD_PALETTE.amber,
      line1: "Append-only debit + credit rows committed in one ACID transaction",
      line2: "Immutable audit trail · silent money creation is impossible",
    },
    {
      title: "Idempotency Keys",
      badge: "EXACTLY-ONCE API",
      color: SD_PALETTE.cyan,
      line1: "Client-generated key deduplicates timeouts and network retries",
      line2: "Returns the original cached response · never double-charges",
    },
    {
      title: "Transactional Outbox",
      badge: "ATOMIC PAYOUTS",
      color: SD_PALETTE.mint,
      line1: "Persist ledger rows + payout event in the exact same DB commit",
      line2: "Async relay guarantees card-network delivery without dual-write bugs",
    },
    {
      title: "Async Bank Reconciliation",
      badge: "NIGHTLY DIFF",
      color: SD_PALETTE.coral,
      line1: "Automated nightly job cross-checks ledger entries vs. settlement files",
      line2: "Flags every $0.01 discrepancy across external payment rails",
    },
  ];

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.09}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACT 1: MUTABLE `balance -= 50` CORRUPTION (Beat 1: prompt)
         =================================================================== */}
      {act1Alpha > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act1Alpha }}
        >
          {/* Incoming API charge & duplicate retry conduits */}
          <PhotonConduit
            p0={[540, 498]}
            p1={[540, 620]}
            p2={[540, 690]}
            p3={[540, 765]}
            color={SD_PALETTE.cyan}
            count={4}
            speed={0.68}
            sec={sec}
          />
          {retrySurge > 0.02 && (
            <g opacity={retrySurge}>
              <PhotonConduit
                p0={[460, 488]}
                p1={[330, 600]}
                p2={[360, 710]}
                p3={[435, 795]}
                color={SD_PALETTE.coral}
                count={7}
                speed={1.08}
                sec={sec}
              />
              <PhotonConduit
                p0={[620, 488]}
                p1={[750, 600]}
                p2={[720, 710]}
                p3={[645, 795]}
                color={SD_PALETTE.coral}
                count={7}
                speed={1.02}
                sec={sec}
              />
            </g>
          )}

          {/* Top Emitter: Payment API Request Node */}
          <g transform="translate(540, 442)">
            <circle r={66} fill={retrySurge > 0.3 ? SD_PALETTE.coral : SD_PALETTE.cyan} opacity={0.07} />
            <circle
              r={54}
              fill="rgba(10, 12, 16, 0.90)"
              stroke={retrySurge > 0.3 ? SD_PALETTE.coral : "rgba(148,163,184,0.42)"}
              strokeWidth={1.8}
              strokeDasharray="5 7"
            />
            {Array.from({ length: 6 }, (_, k) => {
              const a = (k / 6) * Math.PI * 2 + sec * (retrySurge > 0.3 ? 1.8 : 0.6);
              return (
                <circle
                  key={k}
                  cx={Math.cos(a) * 54}
                  cy={Math.sin(a) * 54}
                  r={4}
                  fill={retrySurge > 0.3 ? SD_PALETTE.coral : SD_PALETTE.hero}
                  opacity={0.85}
                />
              );
            })}
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={21} fontWeight={800}>
              POST /pay
            </text>
            <text y={21} textAnchor="middle" fill={retrySurge > 0.3 ? SD_PALETTE.coral : SD_PALETTE.cyan} fontFamily={MONO} fontSize={16} fontWeight={700}>
              {retrySurge > 0.3 ? "TIMEOUT · RETRY ×2" : "CHARGE $50"}
            </text>
          </g>

          {/* Center Focal Ring: Mutable Single-Column Balance Row (Anti-Pattern) */}
          <g transform="translate(540, 910)">
            {/* Subtle crimson fracture shockwave when double-debited */}
            {corruptedState > 0.05 && (
              <>
                <circle
                  r={148 + ((sec * 75) % 62)}
                  fill="none"
                  stroke={SD_PALETTE.coral}
                  strokeWidth={1.8}
                  opacity={corruptedState * Math.max(0, 0.65 - (((sec * 75) % 62) / 62) * 0.65)}
                />
                {/* Fractured outer dashed arc */}
                <circle
                  r={154}
                  fill="none"
                  stroke={SD_PALETTE.coral}
                  strokeOpacity={0.48 * corruptedState}
                  strokeWidth={2}
                  strokeDasharray="18 14 6 20"
                  transform={`rotate(${-sec * 18})`}
                />
              </>
            )}

            {/* Inner obsidian disc */}
            <circle
              r={136}
              fill="rgba(12, 15, 22, 0.92)"
              stroke={corruptedState > 0.2 ? SD_PALETTE.coral : "rgba(148,163,184,0.28)"}
              strokeWidth={2.2}
            />
            <circle r={120} fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth={1.2} />

            {/* Live balance readout */}
            <text y={-48} textAnchor="middle" fill={SD_PALETTE.muted} fontFamily={MONO} fontSize={17} fontWeight={600} letterSpacing="0.08em">
              accounts.balance
            </text>
            <text
              y={14}
              textAnchor="middle"
              fill={corruptedState > 0.3 ? SD_PALETTE.coral : SD_PALETTE.hero}
              fontSize={58}
              fontWeight={800}
              letterSpacing="-0.02em"
            >
              {mutableBalance}
            </text>
            <text
              y={54}
              textAnchor="middle"
              fill={firstDebitHit > 0.2 ? SD_PALETTE.coral : SD_PALETTE.cyan}
              fontFamily={MONO}
              fontSize={16.5}
              fontWeight={700}
            >
              {mutableDeltaLabel}
            </text>
            {corruptedState > 0.2 && (
              <text
                y={84}
                textAnchor="middle"
                fill={SD_PALETTE.coral}
                fontFamily={MONO}
                fontSize={15}
                fontWeight={700}
                opacity={corruptedState}
              >
                $50.00 VANISHED
              </text>
            )}
          </g>

          {/* Open Hairline Audit Trail Void (bottom of Act 1 — ZERO chunky box!) */}
          <g transform="translate(150, 1185)">
            <line x1={0} y1={0} x2={780} y2={0} stroke={SD_PALETTE.coral} strokeOpacity={0.42} strokeWidth={1.2} />
            <text x={0} y={32} fill={SD_PALETTE.muted} fontFamily={MONO} fontSize={17} fontWeight={700} letterSpacing="0.1em">
              PREVIOUS STATE
            </text>
            <text x={780} y={32} textAnchor="end" fill={SD_PALETTE.coral} fontFamily={MONO} fontSize={17} fontWeight={700}>
              OVERWRITTEN IN PLACE
            </text>
            <line x1={0} y1={52} x2={780} y2={52} stroke="rgba(148,163,184,0.18)" strokeWidth={1} strokeDasharray="6 8" />
            <text x={390} y={92} textAnchor="middle" fill={SD_PALETTE.coral} fontFamily={MONO} fontSize={20} fontWeight={700} opacity={0.85 + 0.15 * Math.sin(sec * 5)}>
              ZERO AUDIT TRAIL · CANNOT PROVE WHO OWES WHAT
            </text>
            <line x1={0} y1={116} x2={780} y2={116} stroke={SD_PALETTE.coral} strokeOpacity={0.28} strokeWidth={1.2} />
          </g>

          {/* Orthogonal Hairline Leader Callouts */}
          <LeaderCallout
            targetX={408}
            targetY={868}
            labelX={272}
            labelY={730}
            badge="RETRY BUG"
            caption="Debited twice on timeout"
            color={SD_PALETTE.coral}
            align="left"
            opacity={retrySurge}
          />
          <LeaderCallout
            targetX={672}
            targetY={945}
            labelX={808}
            labelY={1045}
            badge="NO HISTORY"
            caption="Silent state mutation"
            color={SD_PALETTE.coral}
            align="right"
            opacity={corruptedState}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 2: APPEND-ONLY DOUBLE-ENTRY LEDGER (Beat 2: double_entry)
         =================================================================== */}
      {act2Alpha > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act2Alpha }}
        >
          {/* Symmetrical Dual-Arc Flow: Buyer -> Equilibrium Ring -> Merchant */}
          <PhotonConduit
            p0={[buyerX + 76, buyerY - 22]}
            p1={[325, 595]}
            p2={[395, 595]}
            p3={[eqCx - 98, eqCy - 92]}
            color={SD_PALETTE.cyan}
            count={6}
            speed={0.62}
            sec={sec}
            opacity={arcDraw}
          />
          <PhotonConduit
            p0={[eqCx + 98, eqCy - 92]}
            p1={[685, 595]}
            p2={[755, 595]}
            p3={[merchX - 76, merchY - 22]}
            color={SD_PALETTE.mint}
            count={6}
            speed={0.62}
            sec={sec}
            opacity={arcDraw}
          />
          {/* Lower counter-balance arc showing closed-loop conservation */}
          <PhotonConduit
            p0={[merchX - 76, merchY + 26]}
            p1={[735, 895]}
            p2={[345, 895]}
            p3={[buyerX + 76, buyerY + 26]}
            color={SD_PALETTE.amber}
            count={4}
            speed={0.42}
            sec={sec}
            opacity={sumLock * 0.78}
            dashed
            strokeWidth={1.8}
            particleRadius={5}
          />

          {/* Left Node: Buyer Account Ring */}
          <g transform={`translate(${buyerX}, ${buyerY})`}>
            <circle r={82} fill={SD_PALETTE.cyan} opacity={0.05} />
            <circle r={72} fill="rgba(10, 12, 16, 0.90)" stroke={SD_PALETTE.cyan} strokeWidth={2.2} />
            <circle r={59} fill="none" stroke={SD_PALETTE.cyan} strokeOpacity={0.25} strokeWidth={1.2} strokeDasharray="4 6" />
            <text y={-14} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={22} fontWeight={800}>
              BUYER
            </text>
            <text y={14} textAnchor="middle" fill={SD_PALETTE.cyan} fontFamily={MONO} fontSize={21} fontWeight={800}>
              -$50.00
            </text>
            <text y={38} textAnchor="middle" fill={SD_PALETTE.muted} fontFamily={MONO} fontSize={14} fontWeight={600}>
              DEBIT
            </text>
          </g>

          {/* Right Node: Merchant Account Ring */}
          <g transform={`translate(${merchX}, ${merchY})`}>
            <circle r={82} fill={SD_PALETTE.mint} opacity={0.05} />
            <circle r={72} fill="rgba(10, 12, 16, 0.90)" stroke={SD_PALETTE.mint} strokeWidth={2.2} />
            <circle r={59} fill="none" stroke={SD_PALETTE.mint} strokeOpacity={0.25} strokeWidth={1.2} strokeDasharray="4 6" />
            <text y={-14} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={22} fontWeight={800}>
              MERCHANT
            </text>
            <text y={14} textAnchor="middle" fill={SD_PALETTE.mint} fontFamily={MONO} fontSize={21} fontWeight={800}>
              +$50.00
            </text>
            <text y={38} textAnchor="middle" fill={SD_PALETTE.muted} fontFamily={MONO} fontSize={14} fontWeight={600}>
              CREDIT
            </text>
          </g>

          {/* Center Focal Piece: Champagne-Gold Σ = $0.00 Equilibrium Ring */}
          <g transform={`translate(${eqCx}, ${eqCy})`}>
            {/* Subtle ambient gold field */}
            <circle r={eqR + 34} fill={SD_PALETTE.amber} opacity={0.055 + 0.025 * Math.sin(sec * 2.5)} />
            {/* Precision outer vernier ticks */}
            <circle
              r={eqR + 18}
              fill="none"
              stroke={SD_PALETTE.amber}
              strokeOpacity={0.28}
              strokeWidth={1.2}
              strokeDasharray="3 11"
              transform={`rotate(${sec * 10})`}
            />
            {/* Matte obsidian core */}
            <circle r={eqR - 10} fill="rgba(10, 12, 16, 0.94)" stroke="rgba(230, 199, 122, 0.25)" strokeWidth={1.5} />
            {/* Track ring */}
            <circle r={eqR} fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth={6} />

            {/* Left Semicircular Debit Arc (Ice-Steel) */}
            <circle
              r={eqR}
              fill="none"
              stroke={SD_PALETTE.cyan}
              strokeWidth={6.5}
              strokeLinecap="round"
              strokeDasharray={`${halfCirc * arcDraw} ${halfCirc * 2}`}
              transform="rotate(90)"
            />
            {/* Right Semicircular Credit Arc (Muted Sage) */}
            <circle
              r={eqR}
              fill="none"
              stroke={SD_PALETTE.mint}
              strokeWidth={6.5}
              strokeLinecap="round"
              strokeDasharray={`${halfCirc * arcDraw} ${halfCirc * 2}`}
              transform="rotate(-90)"
            />
            {/* Inner Champagne Gold Equilibrium Hairline */}
            <circle
              r={eqR - 18}
              fill="none"
              stroke={SD_PALETTE.amber}
              strokeWidth={2}
              strokeOpacity={0.35 + 0.55 * sumLock}
            />

            {/* Crisp Typography inside Equilibrium Ring */}
            <text y={-44} textAnchor="middle" fill={SD_PALETTE.muted} fontFamily={MONO} fontSize={16} fontWeight={700} letterSpacing="0.14em">
              ZERO-SUM INVARIANT
            </text>
            <text y={14} textAnchor="middle" fill={SD_PALETTE.amber} fontSize={52} fontWeight={800} letterSpacing="-0.02em">
              Σ = $0.00
            </text>
            <text y={48} textAnchor="middle" fill={SD_PALETTE.hero} fontFamily={MONO} fontSize={17} fontWeight={700}>
              -$50 + $50 = 0
            </text>
            <text y={76} textAnchor="middle" fill={SD_PALETTE.amber} fontFamily={MONO} fontSize={14.5} fontWeight={600} opacity={0.85}>
              1 ACID TRANSACTION
            </text>
          </g>

          {/* Hairline Callouts for Dual-Arc Balance */}
          <LeaderCallout
            targetX={eqCx - 122}
            targetY={eqCy - 56}
            labelX={290}
            labelY={535}
            badge="DEBIT -$50"
            caption="Buyer account leg"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={arcDraw}
          />
          <LeaderCallout
            targetX={eqCx + 122}
            targetY={eqCy - 56}
            labelX={790}
            labelY={535}
            badge="CREDIT +$50"
            caption="Merchant account leg"
            color={SD_PALETTE.mint}
            align="right"
            opacity={arcDraw}
          />

          {/* Append-Only Ledger Table (Pure open hairline rows — ZERO chunky card!) */}
          <g transform="translate(105, 1025)">
            <text x={0} y={0} fill={SD_PALETTE.amber} fontFamily={MONO} fontSize={17} fontWeight={700} letterSpacing="0.14em">
              LEDGER_ENTRIES · APPEND-ONLY (NO UPDATE / DELETE)
            </text>
            <line x1={0} y1={16} x2={870} y2={16} stroke="rgba(230,199,122,0.38)" strokeWidth={1.3} />

            {/* Column headers */}
            <g fill={SD_PALETTE.muted} fontFamily={MONO} fontSize={16} fontWeight={600}>
              <text x={32} y={46}>TX_ID</text>
              <text x={205} y={46}>ACCOUNT</text>
              <text x={495} y={46}>TYPE</text>
              <text x={858} y={46} textAnchor="end">AMOUNT</text>
            </g>
            <line x1={0} y1={62} x2={870} y2={62} stroke="rgba(148,163,184,0.18)" strokeWidth={1} />

            {/* ACID Transaction #1 Pair */}
            <g opacity={tx1Append} transform={`translate(0, ${(1 - tx1Append) * 14})`}>
              {/* Champagne-gold ACID hairline bracket linking both rows */}
              <path d="M 14 78 L 6 78 L 6 154 L 14 154" fill="none" stroke={SD_PALETTE.amber} strokeWidth={2} />
              <text x={32} y={102} fill={SD_PALETTE.hero} fontFamily={MONO} fontSize={21} fontWeight={700}>tx_8491</text>
              <text x={205} y={102} fill={SD_PALETTE.hero} fontFamily={MONO} fontSize={21} fontWeight={600}>buyer_01</text>
              <text x={495} y={102} fill={SD_PALETTE.cyan} fontFamily={MONO} fontSize={20} fontWeight={700}>DEBIT</text>
              <text x={858} y={102} textAnchor="end" fill={SD_PALETTE.cyan} fontFamily={MONO} fontSize={23} fontWeight={800}>-$50.00</text>
              <line x1={32} y1={118} x2={870} y2={118} stroke="rgba(148,163,184,0.12)" strokeWidth={1} />

              <text x={32} y={150} fill={SD_PALETTE.hero} fontFamily={MONO} fontSize={21} fontWeight={700}>tx_8491</text>
              <text x={205} y={150} fill={SD_PALETTE.hero} fontFamily={MONO} fontSize={21} fontWeight={600}>merch_99</text>
              <text x={495} y={150} fill={SD_PALETTE.mint} fontFamily={MONO} fontSize={20} fontWeight={700}>CREDIT</text>
              <text x={858} y={150} textAnchor="end" fill={SD_PALETTE.mint} fontFamily={MONO} fontSize={23} fontWeight={800}>+$50.00</text>
              <line x1={0} y1={168} x2={870} y2={168} stroke="rgba(148,163,184,0.22)" strokeWidth={1} />
            </g>

            {/* ACID Transaction #2 Pair (shows continuous append-only stream) */}
            <g opacity={tx2Append} transform={`translate(0, ${(1 - tx2Append) * 14})`}>
              <path d="M 14 184 L 6 184 L 6 260 L 14 260" fill="none" stroke={SD_PALETTE.amber} strokeWidth={2} />
              <text x={32} y={208} fill={SD_PALETTE.hero} fontFamily={MONO} fontSize={21} fontWeight={700}>tx_8492</text>
              <text x={205} y={208} fill={SD_PALETTE.hero} fontFamily={MONO} fontSize={21} fontWeight={600}>merch_99</text>
              <text x={495} y={208} fill={SD_PALETTE.cyan} fontFamily={MONO} fontSize={20} fontWeight={700}>DEBIT</text>
              <text x={858} y={208} textAnchor="end" fill={SD_PALETTE.cyan} fontFamily={MONO} fontSize={23} fontWeight={800}>-$1.75</text>
              <line x1={32} y1={224} x2={870} y2={224} stroke="rgba(148,163,184,0.12)" strokeWidth={1} />

              <text x={32} y={256} fill={SD_PALETTE.hero} fontFamily={MONO} fontSize={21} fontWeight={700}>tx_8492</text>
              <text x={205} y={256} fill={SD_PALETTE.hero} fontFamily={MONO} fontSize={21} fontWeight={600}>fee_stripe</text>
              <text x={495} y={256} fill={SD_PALETTE.mint} fontFamily={MONO} fontSize={20} fontWeight={700}>CREDIT</text>
              <text x={858} y={256} textAnchor="end" fill={SD_PALETTE.mint} fontFamily={MONO} fontSize={23} fontWeight={800}>+$1.75</text>
              <line x1={0} y1={276} x2={870} y2={276} stroke="rgba(230,199,122,0.45)" strokeWidth={1.5} />
            </g>

            {/* Ledger Checksum Footer Hairline */}
            <g opacity={sumLock}>
              <text x={32} y={314} fill={SD_PALETTE.amber} fontFamily={MONO} fontSize={20} fontWeight={800}>
                SELECT SUM(amount) FROM ledger_entries
              </text>
              <text x={858} y={314} textAnchor="end" fill={SD_PALETTE.amber} fontFamily={MONO} fontSize={24} fontWeight={800}>
                = $0.00
              </text>
            </g>
          </g>
        </svg>
      )}

      {/* ===================================================================
          ACT 3: IDEMPOTENCY GATE + OUTBOX + RECONCILIATION (Beat 3)
         =================================================================== */}
      {act3Alpha > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act3Alpha }}
        >
          {/* --- A. INCOMING RETRIES -> IDEMPOTENCY GATE --- */}
          <PhotonConduit
            p0={[260, 355]}
            p1={[360, 385]}
            p2={[435, 425]}
            p3={[gateX - 72, gateY - 12]}
            color={SD_PALETTE.cyan}
            count={4}
            speed={0.75}
            sec={sec}
            opacity={idemActive}
          />
          <PhotonConduit
            p0={[260, 468]}
            p1={[360, 468]}
            p2={[425, 468]}
            p3={[gateX - 76, gateY]}
            color={SD_PALETTE.amber}
            count={5}
            speed={0.82}
            sec={sec}
            opacity={idemActive}
          />
          {/* Deflected duplicate retry returning cached 200 OK */}
          <PhotonConduit
            p0={[gateX + 74, gateY - 14]}
            p1={[715, 415]}
            p2={[780, 370]}
            p3={[875, 355]}
            color={SD_PALETTE.amber}
            count={3}
            speed={0.68}
            sec={sec}
            opacity={idemActive}
            dashed
          />

          {/* Single deduplicated photon from Idempotency Gate -> Atomic DB Boundary */}
          <PhotonConduit
            p0={[gateX, gateY + 76]}
            p1={[gateX, 610]}
            p2={[ledgerDbX + 24, 650]}
            p3={[ledgerDbX, ledgerDbY - 62]}
            color={SD_PALETTE.mint}
            count={2}
            speed={0.58}
            sec={sec}
            opacity={idemActive}
            particleRadius={8}
            strokeWidth={3}
          />

          {/* --- B. ATOMIC BOUNDARY: LEDGER DB + TRANSACTIONAL OUTBOX --- */}
          <g opacity={outboxActive}>
            {/* Open dashed champagne-gold ellipse uniting Ledger + Outbox in 1 ACID TX */}
            <ellipse
              cx={540}
              cy={825}
              rx={352}
              ry={146}
              fill="rgba(230, 199, 122, 0.025)"
              stroke={SD_PALETTE.amber}
              strokeOpacity={0.5}
              strokeWidth={1.6}
              strokeDasharray="8 8"
            />
            <text
              x={540}
              y={704}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily={MONO}
              fontSize={16.5}
              fontWeight={800}
              letterSpacing="0.14em"
            >
              SINGLE ACID TRANSACTION BOUNDARY
            </text>

            {/* Hairline conduit syncing Ledger DB -> Outbox Table */}
            <PhotonConduit
              p0={[ledgerDbX + 76, ledgerDbY]}
              p1={[480, ledgerDbY - 24]}
              p2={[600, outboxY - 24]}
              p3={[outboxX - 96, outboxY]}
              color={SD_PALETTE.amber}
              count={3}
              speed={0.64}
              sec={sec}
              strokeWidth={2.4}
            />

            {/* Outbox Relay -> External Card Network / Bank */}
            <PhotonConduit
              p0={[outboxX + 18, outboxY + 104]}
              p1={[outboxX + 72, 1005]}
              p2={[bankRecX + 35, 1030]}
              p3={[bankRecX, recY - 98]}
              color={SD_PALETTE.cyan}
              count={5}
              speed={0.68}
              sec={sec}
            />
            {/* Internal Ledger -> Reconciliation Snapshot */}
            <PhotonConduit
              p0={[ledgerDbX - 16, ledgerDbY + 114]}
              p1={[ledgerDbX - 60, 1005]}
              p2={[internalRecX - 24, 1035]}
              p3={[internalRecX, recY - 98]}
              color={SD_PALETTE.mint}
              count={4}
              speed={0.56}
              sec={sec}
              opacity={reconActive}
              dashed
            />
          </g>

          {/* --- C. NIGHTLY RECONCILIATION CROSS-CHECK --- */}
          {reconActive > 0.02 && (
            <g opacity={reconActive}>
              {/* Bidirectional verification conduits into center Recon Diff Reticle */}
              <PhotonConduit
                p0={[internalRecX + 94, recY]}
                p1={[412, recY]}
                p2={[442, recY]}
                p3={[474, recY]}
                color={SD_PALETTE.mint}
                count={3}
                speed={0.75}
                sec={sec}
                particleRadius={5.5}
              />
              <PhotonConduit
                p0={[bankRecX - 94, recY]}
                p1={[668, recY]}
                p2={[638, recY]}
                p3={[606, recY]}
                color={SD_PALETTE.cyan}
                count={3}
                speed={0.75}
                sec={sec}
                particleRadius={5.5}
              />

              {/* Internal Ledger Totals Node */}
              <ConcentricRingNode
                cx={internalRecX}
                cy={recY}
                radius={86}
                label="LEDGER"
                sublabel="$1,482,910"
                ringColor={SD_PALETTE.mint}
                progress={reconActive}
                progressLabel="INTERNAL"
                pulse={0.25 + 0.25 * Math.sin(sec * 3)}
              />

              {/* Center Recon Comparator Reticle */}
              <g transform={`translate(540, ${recY})`}>
                <circle
                  r={64}
                  fill="rgba(10, 12, 16, 0.94)"
                  stroke={reconChecking ? SD_PALETTE.coral : SD_PALETTE.amber}
                  strokeWidth={2.4}
                />
                <circle
                  r={76}
                  fill="none"
                  stroke={reconChecking ? SD_PALETTE.coral : SD_PALETTE.amber}
                  strokeOpacity={0.45}
                  strokeWidth={1.3}
                  strokeDasharray="6 8"
                  transform={`rotate(${sec * 32})`}
                />
                <text
                  y={-12}
                  textAnchor="middle"
                  fill={SD_PALETTE.muted}
                  fontFamily={MONO}
                  fontSize={13.5}
                  fontWeight={700}
                >
                  RECON DIFF
                </text>
                <text
                  y={16}
                  textAnchor="middle"
                  fill={reconChecking ? SD_PALETTE.coral : reconVerified > 0.3 ? SD_PALETTE.mint : SD_PALETTE.amber}
                  fontFamily={MONO}
                  fontSize={22}
                  fontWeight={800}
                >
                  {reconChecking ? "Δ $0.01?" : "Δ $0.00"}
                </text>
                <text
                  y={39}
                  textAnchor="middle"
                  fill={reconChecking ? SD_PALETTE.coral : SD_PALETTE.amber}
                  fontFamily={MONO}
                  fontSize={12.5}
                  fontWeight={700}
                >
                  {reconChecking ? "PENNY CHECK" : "VERIFIED"}
                </text>
              </g>

              {/* Bottom Open Hairline Reconciliation Telemetry */}
              <g transform="translate(135, 1345)">
                <line x1={0} y1={0} x2={810} y2={0} stroke="rgba(230,199,122,0.40)" strokeWidth={1.2} />
                <text x={405} y={36} textAnchor="middle" fill={SD_PALETTE.amber} fontFamily={MONO} fontSize={19} fontWeight={700}>
                  NIGHTLY RECONCILIATION · LEDGER Σ == BANK SETTLEMENT FILE
                </text>
                <line x1={0} y1={56} x2={810} y2={56} stroke="rgba(230,199,122,0.22)" strokeWidth={1} />
              </g>
            </g>
          )}

          {/* --- D. PRIMARY NODES FOR ACT 3 --- */}
          {/* 1. Idempotency Gate Node (Top Center) */}
          <g transform={`translate(${gateX}, ${gateY})`} opacity={idemActive}>
            <circle r={88} fill={SD_PALETTE.amber} opacity={0.055} />
            {/* Rotating precision iris ring */}
            <circle
              r={74}
              fill="rgba(10, 12, 16, 0.94)"
              stroke={SD_PALETTE.amber}
              strokeWidth={2.5}
            />
            <circle
              r={60}
              fill="none"
              stroke={SD_PALETTE.amber}
              strokeOpacity={0.42}
              strokeWidth={1.3}
              strokeDasharray="7 7"
              transform={`rotate(${sec * 28})`}
            />
            <text y={-14} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={20} fontWeight={800} letterSpacing="0.04em">
              IDEMPOTENCY
            </text>
            <text y={14} textAnchor="middle" fill={SD_PALETTE.amber} fontFamily={MONO} fontSize={16.5} fontWeight={800}>
              key: pay_9f2a
            </text>
            <text y={38} textAnchor="middle" fill={SD_PALETTE.mint} fontFamily={MONO} fontSize={13.5} fontWeight={700}>
              1 EXEC · REPLAYS CACHED
            </text>
          </g>

          {/* 2. Atomic Ledger DB Disc (Middle Left) */}
          <g opacity={outboxActive}>
            <OpenCylinderIcon
              cx={ledgerDbX}
              cy={ledgerDbY}
              stroke={SD_PALETTE.mint}
              label="LEDGER DB"
              sublabel="Σ = $0.00 COMMIT"
              pulse={0.25 + 0.25 * Math.sin(sec * 3)}
            />
          </g>

          {/* 3. Transactional Outbox Ring (Middle Right) */}
          <ConcentricRingNode
            cx={outboxX}
            cy={outboxY}
            radius={84}
            label="OUTBOX"
            sublabel="PAYOUT EVENT"
            ringColor={SD_PALETTE.amber}
            progress={outboxActive}
            progressLabel="ATOMIC RELAY"
            pulse={0.2 + 0.2 * Math.sin(sec * 3.6)}
            opacity={outboxActive}
          />

          {/* 4. External Card Network / Bank Node (Lower Right) */}
          <ConcentricRingNode
            cx={bankRecX}
            cy={recY}
            radius={86}
            label="BANK"
            sublabel={reconActive > 0.3 ? "$1,482,910" : "VISA · ACH"}
            ringColor={SD_PALETTE.cyan}
            progress={outboxActive}
            progressLabel={reconActive > 0.3 ? "SETTLEMENT" : "CARD RAILS"}
            pulse={0.2 + 0.2 * Math.sin(sec * 2.8)}
            opacity={outboxActive}
          />

          {/* Orthogonal Hairline Callouts for Act 3 */}
          <LeaderCallout
            targetX={gateX + 74}
            targetY={gateY - 22}
            labelX={810}
            labelY={475}
            badge="CACHED 200"
            caption="Retry never double-charges"
            color={SD_PALETTE.amber}
            align="right"
            opacity={idemActive * (1 - reconActive * 0.85)}
          />
          <LeaderCallout
            targetX={ledgerDbX - 66}
            targetY={ledgerDbY}
            labelX={215}
            labelY={655}
            badge="1 COMMIT"
            caption="No dual-write drift"
            color={SD_PALETTE.mint}
            align="left"
            opacity={outboxActive * (1 - reconActive * 0.85)}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN HAIRLINE SUMMARY OF 4 PAYMENT PILLARS (Beat 4)
         =================================================================== */}
      {act4Alpha > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 375,
            left: 78,
            right: 78,
            opacity: act4Alpha,
            display: "flex",
            flexDirection: "column",
            gap: 34,
          }}
        >
          {pillars.map((p, idx) => {
            const stagger = smooth(bTrade.start + idx * 0.55, bTrade.start + idx * 0.55 + 0.55, sec);
            const translateY = interpolate(stagger, [0, 1], [18, 0]);
            return (
              <div
                key={p.title}
                style={{
                  borderTop: `1.5px solid ${p.color}66`,
                  paddingTop: 22,
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  opacity: stagger,
                  transform: `translateY(${translateY}px)`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <div
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: "50%",
                      backgroundColor: p.color,
                      flexShrink: 0,
                    }}
                  />
                  <span
                    style={{
                      fontSize: 34,
                      fontWeight: 800,
                      color: SD_PALETTE.hero,
                      letterSpacing: "-0.01em",
                    }}
                  >
                    {p.title}
                  </span>
                  <span
                    style={{
                      marginLeft: "auto",
                      fontFamily: MONO,
                      fontSize: 18,
                      fontWeight: 800,
                      color: SD_PALETTE.bg,
                      backgroundColor: p.color,
                      padding: "4px 12px",
                      borderRadius: 4,
                    }}
                  >
                    {p.badge}
                  </span>
                </div>
                <div style={{ fontSize: 24, color: SD_PALETTE.hero, lineHeight: 1.38, paddingLeft: 28, fontWeight: 500 }}>
                  {p.line1}
                </div>
                <div
                  style={{
                    fontFamily: MONO,
                    fontSize: 19,
                    color: p.color,
                    opacity: 0.88,
                    paddingLeft: 28,
                  }}
                >
                  {p.line2}
                </div>
              </div>
            );
          })}

          {/* Open Editorial Closing Rule */}
          <div
            style={{
              borderTop: "1px solid rgba(148,163,184,0.22)",
              paddingTop: 24,
              textAlign: "center",
              fontSize: 25,
              fontWeight: 600,
              color: SD_PALETTE.muted,
              lineHeight: 1.4,
            }}
          >
            Never mutate a balance —{" "}
            <span style={{ color: SD_PALETTE.amber }}>append</span>,{" "}
            <span style={{ color: SD_PALETTE.cyan }}>deduplicate</span>,{" "}
            <span style={{ color: SD_PALETTE.mint }}>outbox</span>, and{" "}
            <span style={{ color: SD_PALETTE.coral }}>reconcile</span>.
          </div>
        </div>
      )}

      {/* Word-synced 1–2 word kinetic captions (zero box chrome) */}
      <KineticCaption text={activeCaption} accent={captionAccent} y={1575} />

      {/* Source attribution cleanly above global @_RishabhSinha handle */}
      <SourceAttribution text={credit} />
    </FluidCanvas>
  );
};

export default DesignPaymentLedgerScene;
