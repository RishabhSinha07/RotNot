import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import {
  BareHeader,
  BeatTiming,
  buildKineticCaptions,
  ConcentricRingNode,
  DatabaseDiscNode,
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

/** Pointy-top hexagon SVG polygon points centered at (cx, cy) with circumradius r */
function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const rad = ((60 * i - 30) * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(rad)).toFixed(1)},${(cy + r * Math.sin(rad)).toFixed(1)}`);
  }
  return pts.join(" ");
}

interface HexCell {
  q: number;
  r: number;
  dist: number;
  angleIdx: number;
  x: number;
  y: number;
}

function buildH3Lattice(centerX: number, centerY: number, radius: number): HexCell[] {
  const cells: HexCell[] = [];
  const sqrt3 = Math.sqrt(3);
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (dist <= 2) {
        const x = centerX + radius * sqrt3 * (q + r / 2);
        const y = centerY + radius * 1.5 * r;
        const ang = Math.atan2(y - centerY, x - centerX);
        const angleIdx = ((ang + Math.PI) / (2 * Math.PI)) * 6;
        cells.push({ q, r, dist, angleIdx, x, y });
      }
    }
  }
  return cells;
}

interface DriverSpec {
  id: string;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  inRing: boolean;
  eta?: string;
  winner?: boolean;
}

const DesignRideMatcherScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 14);
  const bH3 = beatRange(beats, "h3_location", 14, 23);
  const bDispatch = beatRange(beats, "atomic_dispatch", 37, 19);
  const bTrade = beatRange(beats, "tradeoffs", 56, 14);

  const credit =
    manifest?.credits?.[0]?.display_text || "Uber Dispatch & H3 Engineering · Alex Xu";

  // Smooth stage visibility envelopes (zero abrupt cuts!)
  const promptFade = 1 - smooth(bH3.start - 0.15, bH3.start + 0.65, sec);
  const h3Fade =
    smooth(bH3.start, bH3.start + 0.85, sec) *
    (1 - smooth(bDispatch.start - 0.15, bDispatch.start + 0.65, sec));
  const dispatchFade =
    smooth(bDispatch.start, bDispatch.start + 0.8, sec) *
    (1 - smooth(bTrade.start - 0.15, bTrade.start + 0.65, sec));
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.8, sec);

  // Beat 1 sub-timing: GPS surge saturates disk
  const diskCpu = Math.max(
    18,
    Math.min(100, 22 + 77 * smooth(bPrompt.start + 1.8, bPrompt.start + 6.5, sec))
  );
  const diskStatus = diskCpu >= 75 ? "I/O WALL · 1.25M WPS" : "WARMING UP";

  // Beat 2 sub-timing: H3 grid -> k-ring scan -> Street ETA ranking
  const kRingLight = smooth(bH3.start + bH3.dur * 0.34, bH3.start + bH3.dur * 0.52, sec);
  const etaRank = smooth(bH3.start + bH3.dur * 0.68, bH3.start + bH3.dur * 0.82, sec);
  const ttlCycle = 1 - ((sec * 0.09) % 1);
  const ttlRemainingSec = Math.max(1, Math.ceil(ttlCycle * 15));

  // Beat 3 sub-timing: Colliding Rider A & B -> Champagne-gold NX LOCK optical gate
  const dispElapsed = Math.max(0, sec - bDispatch.start);
  const dispFrac = clamp01(dispElapsed / Math.max(1, bDispatch.dur));
  const raceActive =
    sec >= bDispatch.start
      ? smooth(bDispatch.start + 0.4, bDispatch.start + 1.6, sec) *
        (1 - smooth(bDispatch.start + bDispatch.dur * 0.4, bDispatch.start + bDispatch.dur * 0.5, sec))
      : 0;
  const lockGateEnter = smooth(
    bDispatch.start + bDispatch.dur * 0.38,
    bDispatch.start + bDispatch.dur * 0.5,
    sec
  );
  const offerSent = smooth(
    bDispatch.start + bDispatch.dur * 0.58,
    bDispatch.start + bDispatch.dur * 0.72,
    sec
  );
  const lockTtlProgress =
    lockGateEnter > 0.05
      ? clamp01(1 - Math.max(0, (dispFrac - 0.5) / 0.5) * 0.32)
      : 0;

  // Geometry constants (spacious 1080x1920 vertical layout)
  const hexCenterX = 540;
  const hexCenterY = 825;
  const hexR = 80;
  const hexCells = React.useMemo(
    () => buildH3Lattice(hexCenterX, hexCenterY, hexR),
    [hexCenterX, hexCenterY, hexR]
  );

  // Moving driver photons distributed across H3 cells
  const drivers: DriverSpec[] = React.useMemo(
    () => [
      { id: "#42", baseX: 540 + 58, baseY: 825 - 26, vx: 6, vy: 4, inRing: true, eta: "2.1m", winner: true },
      { id: "#17", baseX: 540 - 118, baseY: 825 - 48, vx: 8, vy: -5, inRing: true, eta: "3.4m" },
      { id: "#09", baseX: 540 + 76, baseY: 825 + 114, vx: -7, vy: 4, inRing: true, eta: "4.2m" },
      { id: "#31", baseX: 540 - 82, baseY: 825 + 122, vx: 5, vy: -6, inRing: true },
      { id: "#64", baseX: 540 + 148, baseY: 825 - 8, vx: -6, vy: 5, inRing: true },
      { id: "#88", baseX: 540 - 62, baseY: 825 - 124, vx: 6, vy: 5, inRing: true },
      // Outer k=2 city drivers (outside active k-ring)
      { id: "#03", baseX: 540 - 255, baseY: 825 - 115, vx: 5, vy: 4, inRing: false },
      { id: "#19", baseX: 540 + 258, baseY: 825 + 120, vx: -6, vy: -4, inRing: false },
      { id: "#55", baseX: 540 + 14, baseY: 825 - 245, vx: 7, vy: 2, inRing: false },
      { id: "#72", baseX: 540 - 18, baseY: 825 + 248, vx: -6, vy: -3, inRing: false },
    ],
    []
  );

  // Beat 3 node positions
  const riderAX = 265;
  const riderAY = 505;
  const riderBX = 815;
  const riderBY = 505;
  const gateX = 540;
  const gateY = 845;
  const driverNodeX = 540;
  const driverNodeY = 1215;

  // Dynamic editorial header synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · GEOSPATIAL DISPATCH";
  let headerTitle = "Design a Ride-Matcher";
  let headerSub = "5M drivers × 4s GPS pings = 1.25M writes/s · < 2s match SLA";
  let headerAccent = SD_PALETTE.coral;

  if (sec >= bH3.start && sec < bDispatch.start) {
    if (etaRank < 0.25) {
      headerEyebrow = "SPATIAL INDEX · H3 HEXAGONS";
      headerTitle = "In-Memory H3 k-Ring";
      headerSub = "hex_id → driver_set (15s TTL) · center + 6 neighbors in 2 ms";
      headerAccent = SD_PALETTE.mint;
    } else {
      headerEyebrow = "RANKING · TRUE STREET ETA";
      headerTitle = "From k-Ring to Best Driver";
      headerSub = "Narrow 5M drivers to 7 cells in RAM, then rank by road ETA";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (sec >= bDispatch.start && sec < bTrade.start) {
    if (lockGateEnter < 0.2) {
      headerEyebrow = "SENIOR TRAP · RACE CONDITION";
      headerTitle = "Two Riders, Same Driver";
      headerSub = "Competing dispatch workers match Driver #42 in the same ms";
      headerAccent = SD_PALETTE.coral;
    } else {
      headerEyebrow = "ATOMIC DISPATCH · DISTRIBUTED LOCK";
      headerTitle = "Lock Before WebSocket Offer";
      headerSub = "SET driver:42 LOCKED NX EX 15 — zero colliding rides";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (sec >= bTrade.start) {
    headerEyebrow = "INTERVIEW TRADEOFFS · ARCHITECTURE";
    headerTitle = "Ephemeral RAM & Batch ETA";
    headerSub = "State storage separation and matching window explicitly";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient atmospheric glow follows active system state
  const bgAccent =
    sec < bH3.start
      ? SD_PALETTE.coral
      : sec < bDispatch.start
      ? etaRank > 0.4
        ? SD_PALETTE.amber
        : SD_PALETTE.mint
      : sec < bTrade.start
      ? lockGateEnter > 0.25
        ? SD_PALETTE.amber
        : SD_PALETTE.coral
      : SD_PALETTE.cyan;

  // Kinetic caption accent highlighting key technical terms
  const captionAccent = /million|disk|trap|colliding|exact|same/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /lock|locked|nx|forty-two|batch|tradeoffs|eta/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /h3|hexagonal|k-ring|neighbors|two|ttl|websocket|in-memory/i.test(activeCaption)
    ? SD_PALETTE.mint
    : SD_PALETTE.hero;

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.11}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACT 1: 1.25M/s GPS STREAM -> DISK BOTTLENECK
         =================================================================== */}
      {promptFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: promptFade }}
        >
          {/* Five-channel 1.25M/s GPS write flood pouring downward */}
          <PhotonConduit
            p0={[540 - 135, 488]}
            p1={[540 - 265, 760]}
            p2={[540 - 220, 1020]}
            p3={[540 - 64, 1175]}
            color={SD_PALETTE.coral}
            count={10}
            speed={0.92}
            sec={sec}
          />
          <PhotonConduit
            p0={[540 - 62, 505]}
            p1={[540 - 120, 770]}
            p2={[540 - 100, 1025]}
            p3={[540 - 28, 1172]}
            color={SD_PALETTE.coral}
            count={11}
            speed={1.04}
            sec={sec}
          />
          <PhotonConduit
            p0={[540, 512]}
            p1={[540, 780]}
            p2={[540, 1020]}
            p3={[540, 1172]}
            color={SD_PALETTE.coral}
            count={13}
            speed={1.12}
            sec={sec}
          />
          <PhotonConduit
            p0={[540 + 62, 505]}
            p1={[540 + 120, 770]}
            p2={[540 + 100, 1025]}
            p3={[540 + 28, 1172]}
            color={SD_PALETTE.coral}
            count={11}
            speed={0.98}
            sec={sec}
          />
          <PhotonConduit
            p0={[540 + 135, 488]}
            p1={[540 + 265, 760]}
            p2={[540 + 220, 1020]}
            p3={[540 + 64, 1175]}
            color={SD_PALETTE.coral}
            count={10}
            speed={0.88}
            sec={sec}
          />

          {/* Top Driver Fleet Constellation Ring */}
          <g transform="translate(540, 442)">
            <circle r={88} fill={SD_PALETTE.cyan} opacity={0.07} />
            <circle
              r={70}
              fill="rgba(14, 20, 34, 0.90)"
              stroke={SD_PALETTE.cyan}
              strokeOpacity={0.45}
              strokeWidth={1.8}
              strokeDasharray="6 7"
            />
            {Array.from({ length: 12 }, (_, k) => {
              const a = (k / 12) * Math.PI * 2 + sec * 0.52;
              return (
                <circle
                  key={k}
                  cx={Math.cos(a) * 70}
                  cy={Math.sin(a) * 70}
                  r={4.2}
                  fill={k % 3 === 0 ? SD_PALETTE.cyan : SD_PALETTE.hero}
                  opacity={0.86}
                />
              );
            })}
            <text y={-8} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={23} fontWeight={800}>
              5M DRIVERS
            </text>
            <text
              y={18}
              textAnchor="middle"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16.5}
              fontWeight={700}
            >
              GPS PING · q4s
            </text>
          </g>

          {/* Bottom Disk DB under 1.25M writes/s collapse */}
          <DatabaseDiscNode
            cx={540}
            cy={1235}
            label="DISK · LOCATION DB"
            cpuPct={diskCpu}
            statusText={diskStatus}
            sec={sec}
          />

          {/* Orthogonal Hairline Callouts */}
          <LeaderCallout
            targetX={430}
            targetY={835}
            labelX={295}
            labelY={765}
            badge="1.25M WPS"
            caption="Ephemeral GPS stream"
            color={SD_PALETTE.coral}
            align="left"
            opacity={smooth(bPrompt.start + 1.5, bPrompt.start + 2.8, sec)}
          />
          <LeaderCallout
            targetX={618}
            targetY={1225}
            labelX={775}
            labelY={1120}
            badge="SLA < 2s"
            caption="Disk I/O breaks match"
            color={SD_PALETTE.cyan}
            align="right"
            opacity={smooth(bPrompt.start + 4.0, bPrompt.start + 5.4, sec)}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 2: LUMINOUS H3 HEXAGONAL GRID + k-RING (1 + 6) + STREET ETA
         =================================================================== */}
      {h3Fade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: h3Fade }}
        >
          {/* Expanding subtle radar sweep from rider center cell */}
          {kRingLight > 0.05 && (
            <circle
              cx={hexCenterX}
              cy={hexCenterY}
              r={42 + ((sec * 92) % 210)}
              fill="none"
              stroke={SD_PALETTE.mint}
              strokeWidth={1.6}
              opacity={
                kRingLight *
                Math.max(0, 0.52 - (((sec * 92) % 210) / 210) * 0.52)
              }
            />
          )}

          {/* 19-cell H3 Hexagonal Lattice: k=2 ghost ring, k=1 active ring, k=0 rider center */}
          {hexCells.map((cell) => {
            const isCenter = cell.dist === 0;
            const isRing1 = cell.dist === 1;
            const ringCellLit = isRing1
              ? clamp01(kRingLight * 1.45 - cell.angleIdx * 0.07)
              : 0;

            const fill = isCenter
              ? "rgba(147, 197, 232, 0.14)"
              : isRing1
              ? `rgba(110, 211, 166, ${(0.03 + ringCellLit * 0.1).toFixed(3)})`
              : "rgba(14, 20, 34, 0.25)";

            const stroke = isCenter
              ? SD_PALETTE.cyan
              : isRing1
              ? ringCellLit > 0.25
                ? SD_PALETTE.mint
                : "rgba(148, 163, 184, 0.34)"
              : "rgba(148, 163, 184, 0.18)";

            const strokeWidth = isCenter ? 2.8 : isRing1 ? 1.4 + ringCellLit * 1.2 : 1.0;

            return (
              <g key={`${cell.q}_${cell.r}`}>
                <polygon
                  points={hexPoints(cell.x, cell.y, hexR - 2.5)}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                />
                {isRing1 && ringCellLit > 0.3 && (
                  <text
                    x={cell.x}
                    y={cell.y + 56}
                    textAnchor="middle"
                    fill={SD_PALETTE.mint}
                    fillOpacity={0.55 * ringCellLit}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={13}
                    fontWeight={600}
                  >
                    k=1
                  </text>
                )}
              </g>
            );
          })}

          {/* Street ETA candidate ranking arcs from Rider to top 3 drivers */}
          {etaRank > 0.02 &&
            drivers
              .filter((d) => d.eta)
              .map((d, idx) => {
                const dx = d.baseX + Math.sin(sec * 0.9 + idx * 1.7) * d.vx;
                const dy = d.baseY + Math.cos(sec * 0.8 + idx * 1.3) * d.vy;
                const midX = (hexCenterX + dx) / 2 + (idx === 0 ? 18 : -22);
                const midY = (hexCenterY + dy) / 2 - 22;
                const col = d.winner ? SD_PALETTE.amber : SD_PALETTE.mint;
                return (
                  <g key={`eta_${d.id}`} opacity={etaRank}>
                    <path
                      d={`M ${hexCenterX} ${hexCenterY} Q ${midX} ${midY} ${dx} ${dy}`}
                      fill="none"
                      stroke={col}
                      strokeWidth={d.winner ? 3 : 1.6}
                      strokeDasharray={d.winner ? undefined : "5 6"}
                      strokeOpacity={d.winner ? 0.9 : 0.55}
                    />
                    <text
                      x={dx + (d.winner ? 16 : -14)}
                      y={dy - 14}
                      textAnchor={d.winner ? "start" : "end"}
                      fill={col}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={d.winner ? 18 : 15.5}
                      fontWeight={800}
                    >
                      {`${d.id} · ${d.eta}`}
                    </text>
                  </g>
                );
              })}

          {/* Moving Driver Photons across the H3 grid */}
          {drivers.map((d, idx) => {
            const x = d.baseX + Math.sin(sec * 0.9 + idx * 1.7) * d.vx;
            const y = d.baseY + Math.cos(sec * 0.8 + idx * 1.3) * d.vy;
            const isHighlighted = d.inRing && kRingLight > 0.2;
            const isWinner = Boolean(d.winner && etaRank > 0.35);
            const col = isWinner
              ? SD_PALETTE.amber
              : isHighlighted
              ? SD_PALETTE.mint
              : SD_PALETTE.muted;
            const r = isWinner ? 8.5 : isHighlighted ? 6.2 : 4.2;

            return (
              <g key={d.id} opacity={d.inRing ? 0.95 : 0.42}>
                {(isHighlighted || isWinner) && (
                  <circle cx={x} cy={y} r={r * 2.2} fill={col} opacity={0.18} />
                )}
                <circle cx={x} cy={y} r={r} fill={col} />
                <circle cx={x} cy={y} r={r * 0.45} fill={SD_PALETTE.hero} />
              </g>
            );
          })}

          {/* Center Rider Pin */}
          <g transform={`translate(${hexCenterX}, ${hexCenterY})`}>
            <circle r={24 + 5 * Math.sin(sec * 3.5)} fill={SD_PALETTE.cyan} opacity={0.16} />
            <circle r={12} fill="#0A0C10" stroke={SD_PALETTE.cyan} strokeWidth={3} />
            <circle r={5} fill={SD_PALETTE.hero} />
            <text
              y={34}
              textAnchor="middle"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={800}
            >
              RIDER · h3(0)
            </text>
          </g>

          {/* Open Hairline In-Memory RAM Index Telemetry Bar (ZERO chunky boxes!) */}
          <g transform="translate(540, 1300)">
            <line
              x1={-410}
              y1={-48}
              x2={410}
              y2={-48}
              stroke="rgba(148, 163, 184, 0.24)"
              strokeWidth={1.2}
            />
            <text
              x={-400}
              y={-12}
              textAnchor="start"
              fill={SD_PALETTE.mint}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={18}
              fontWeight={700}
              letterSpacing="0.08em"
            >
              IN-MEMORY H3 INDEX
            </text>
            <text
              x={-400}
              y={24}
              textAnchor="start"
              fill={SD_PALETTE.hero}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={24}
              fontWeight={700}
            >
              {`hex_8928308280fffff → {#42, #17, #09}`}
            </text>
            {/* Compact radial TTL arc on right side */}
            <g transform="translate(345, 4)">
              <circle r={32} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth={4} />
              <circle
                r={32}
                fill="none"
                stroke={SD_PALETTE.mint}
                strokeWidth={4.2}
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 32}
                strokeDashoffset={2 * Math.PI * 32 * (1 - ttlCycle)}
                transform="rotate(-90)"
              />
              <text
                y={-2}
                textAnchor="middle"
                fill={SD_PALETTE.hero}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={15}
                fontWeight={800}
              >
                {`${ttlRemainingSec}s`}
              </text>
              <text
                y={14}
                textAnchor="middle"
                fill={SD_PALETTE.muted}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={11}
                fontWeight={700}
              >
                TTL
              </text>
            </g>
            <line
              x1={-410}
              y1={56}
              x2={410}
              y2={56}
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth={1}
            />
          </g>

          {/* Orthogonal Hairline Callouts */}
          <LeaderCallout
            targetX={hexCenterX - 145}
            targetY={hexCenterY - 95}
            labelX={290}
            labelY={475}
            badge="k-RING · 7"
            caption="Center + 6 neighbors"
            color={SD_PALETTE.mint}
            align="left"
            opacity={kRingLight}
          />
          <LeaderCallout
            targetX={hexCenterX + 145}
            targetY={hexCenterY - 95}
            labelX={780}
            labelY={475}
            badge="RAM · 2ms"
            caption="Zero disk writes"
            color={SD_PALETTE.cyan}
            align="right"
            opacity={smooth(bH3.start + 1.2, bH3.start + 2.4, sec)}
          />
          <LeaderCallout
            targetX={hexCenterX + 64}
            targetY={hexCenterY - 22}
            labelX={780}
            labelY={1145}
            badge="ETA · 2.1m"
            caption="Top rank: Driver #42"
            color={SD_PALETTE.amber}
            align="right"
            opacity={etaRank}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 3: ATOMIC DISPATCH — TWO RIDERS RACE -> NX LOCK · 15s GATE
         =================================================================== */}
      {dispatchFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: dispatchFade }}
        >
          {/* Sub-phase 3a: Colliding Rider A & Rider B arcs racing directly to Driver #42 */}
          {raceActive > 0.02 && (
            <g opacity={raceActive}>
              <PhotonConduit
                p0={[riderAX + 14, riderAY + 64]}
                p1={[riderAX + 20, 810]}
                p2={[driverNodeX - 165, 985]}
                p3={[driverNodeX - 58, driverNodeY - 88]}
                color={SD_PALETTE.coral}
                count={9}
                speed={1.08}
                sec={sec}
              />
              <PhotonConduit
                p0={[riderBX - 14, riderBY + 64]}
                p1={[riderBX - 20, 810]}
                p2={[driverNodeX + 165, 985]}
                p3={[driverNodeX + 58, driverNodeY - 88]}
                color={SD_PALETTE.coral}
                count={9}
                speed={1.08}
                sec={sec}
              />
              {/* Crimson collision shockwave on Driver #42 */}
              <circle
                cx={driverNodeX}
                cy={driverNodeY}
                r={108 + ((sec * 85) % 62)}
                fill="none"
                stroke={SD_PALETTE.coral}
                strokeWidth={2}
                opacity={Math.max(0, 0.72 - (((sec * 85) % 62) / 62) * 0.72)}
              />
            </g>
          )}

          {/* Sub-phase 3b: Optical NX LOCK · 15s Gate resolves collision */}
          {lockGateEnter > 0.02 && (
            <g opacity={lockGateEnter}>
              {/* Rider A -> Lock Gate (winning sage arc) */}
              <PhotonConduit
                p0={[riderAX + 24, riderAY + 60]}
                p1={[riderAX + 80, 685]}
                p2={[gateX - 140, 745]}
                p3={[gateX - 64, gateY - 24]}
                color={SD_PALETTE.mint}
                count={6}
                speed={0.86}
                sec={sec}
              />
              {/* Lock Gate -> Driver #42 (authorized WebSocket offer stream) */}
              <PhotonConduit
                p0={[gateX, gateY + 68]}
                p1={[gateX, 990]}
                p2={[driverNodeX, 1045]}
                p3={[driverNodeX, driverNodeY - 108]}
                color={SD_PALETTE.mint}
                count={5}
                speed={0.92}
                sec={sec}
                opacity={0.35 + offerSent * 0.65}
                strokeWidth={3}
                particleRadius={7.5}
              />
              {/* Rider B -> Lock Gate (blocked NX=0, gently deflected right to fallback driver) */}
              <PhotonConduit
                p0={[riderBX - 24, riderBY + 60]}
                p1={[riderBX - 80, 685]}
                p2={[gateX + 140, 745]}
                p3={[gateX + 66, gateY - 22]}
                color={SD_PALETTE.amber}
                count={4}
                speed={0.72}
                sec={sec}
                dashed
              />
              {/* Deflected fallback arc for Rider B -> Next ETA Candidate #17 */}
              <PhotonConduit
                p0={[gateX + 74, gateY + 12]}
                p1={[gateX + 195, gateY + 38]}
                p2={[885, 965]}
                p3={[910, 1065]}
                color={SD_PALETTE.cyan}
                count={3}
                speed={0.62}
                sec={sec}
                dashed
                opacity={0.85}
              />
              {/* Compact next-candidate target dot for Rider B */}
              <g transform="translate(910, 1088)">
                <circle r={24} fill="rgba(14,20,34,0.9)" stroke={SD_PALETTE.cyan} strokeWidth={1.8} />
                <text
                  y={5}
                  textAnchor="middle"
                  fill={SD_PALETTE.cyan}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={14}
                  fontWeight={800}
                >
                  #17
                </text>
              </g>

              {/* Bare monospace Redis command strip floating cleanly above gate */}
              <g transform={`translate(${gateX}, 688)`}>
                <text
                  y={0}
                  textAnchor="middle"
                  fill={SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={22}
                  fontWeight={700}
                  letterSpacing="0.03em"
                >
                  SET driver:42 LOCKED NX EX 15
                </text>
                <line
                  x1={-225}
                  y1={14}
                  x2={225}
                  y2={14}
                  stroke={SD_PALETTE.amber}
                  strokeOpacity={0.35}
                  strokeWidth={1.2}
                />
              </g>

              {/* Champagne-Gold Optical Gate: NX LOCK · 15s */}
              <g transform={`translate(${gateX}, ${gateY})`}>
                <circle r={88 + 6 * Math.sin(sec * 3)} fill={SD_PALETTE.amber} opacity={0.09} />
                <circle
                  r={72}
                  fill="rgba(10, 12, 16, 0.94)"
                  stroke={SD_PALETTE.amber}
                  strokeWidth={2.8}
                />
                <circle
                  r={58}
                  fill="none"
                  stroke={SD_PALETTE.amber}
                  strokeOpacity={0.5}
                  strokeWidth={1.4}
                  strokeDasharray="6 6"
                  transform={`rotate(${sec * 38})`}
                />
                {/* Precision hexagonal optical aperture inside gate */}
                <polygon
                  points={hexPoints(0, 0, 46)}
                  fill="rgba(230, 199, 122, 0.06)"
                  stroke={SD_PALETTE.amber}
                  strokeOpacity={0.38}
                  strokeWidth={1.2}
                />
                <text
                  y={-4}
                  textAnchor="middle"
                  fill={SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={18}
                  fontWeight={800}
                >
                  NX LOCK
                </text>
                <text
                  y={20}
                  textAnchor="middle"
                  fill={SD_PALETTE.hero}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={16}
                  fontWeight={700}
                >
                  EX · 15s
                </text>
              </g>
            </g>
          )}

          {/* Rider A Node (top-left) */}
          <g transform={`translate(${riderAX}, ${riderAY})`}>
            <circle
              r={72}
              fill={lockGateEnter > 0.25 ? SD_PALETTE.mint : SD_PALETTE.cyan}
              opacity={0.08}
            />
            <circle
              r={58}
              fill="rgba(14, 20, 34, 0.90)"
              stroke={lockGateEnter > 0.25 ? SD_PALETTE.mint : SD_PALETTE.cyan}
              strokeWidth={2.2}
            />
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={22} fontWeight={800}>
              RIDER A
            </text>
            <text
              y={22}
              textAnchor="middle"
              fill={lockGateEnter > 0.25 ? SD_PALETTE.mint : SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={15}
              fontWeight={700}
            >
              {lockGateEnter > 0.25 ? "LOCK WON" : "t = 0.000ms"}
            </text>
          </g>

          {/* Rider B Node (top-right) */}
          <g transform={`translate(${riderBX}, ${riderBY})`}>
            <circle
              r={72}
              fill={lockGateEnter > 0.25 ? SD_PALETTE.amber : SD_PALETTE.cyan}
              opacity={0.08}
            />
            <circle
              r={58}
              fill="rgba(14, 20, 34, 0.90)"
              stroke={lockGateEnter > 0.25 ? SD_PALETTE.amber : SD_PALETTE.cyan}
              strokeWidth={2.2}
              strokeDasharray={lockGateEnter > 0.25 ? "6 5" : undefined}
            />
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={22} fontWeight={800}>
              RIDER B
            </text>
            <text
              y={22}
              textAnchor="middle"
              fill={lockGateEnter > 0.25 ? SD_PALETTE.amber : SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={15}
              fontWeight={700}
            >
              {lockGateEnter > 0.25 ? "RETRY #17" : "t = 0.000ms"}
            </text>
          </g>

          {/* Driver #42 Concentric Target Node (bottom-center) */}
          <ConcentricRingNode
            cx={driverNodeX}
            cy={driverNodeY}
            radius={104}
            label="DRIVER #42"
            sublabel={
              offerSent > 0.4
                ? "WS OFFER · RIDER A"
                : lockGateEnter > 0.25
                ? "LOCKED · ATOMIC"
                : "CONFLICT · 2 OFFERS"
            }
            ringColor={
              offerSent > 0.4
                ? SD_PALETTE.mint
                : lockGateEnter > 0.25
                ? SD_PALETTE.amber
                : SD_PALETTE.coral
            }
            progress={lockGateEnter > 0.25 ? lockTtlProgress : 1}
            progressLabel={
              lockGateEnter > 0.25
                ? `LOCK TTL ${Math.round(lockTtlProgress * 15)}s`
                : "DOUBLE-BOOK RISK"
            }
            pulse={raceActive > 0.2 ? 0.5 + 0.5 * Math.sin(sec * 10) : offerSent * 0.4}
          />

          {/* Orthogonal Hairline Callouts for Beat 3 */}
          <LeaderCallout
            targetX={driverNodeX - 104}
            targetY={driverNodeY - 10}
            labelX={290}
            labelY={1080}
            badge="RACE · 0ms"
            caption="Two offers collide"
            color={SD_PALETTE.coral}
            align="left"
            opacity={raceActive}
          />
          <LeaderCallout
            targetX={gateX - 74}
            targetY={gateY}
            labelX={290}
            labelY={845}
            badge="NX = 1 · WIN"
            caption="WebSocket offer sent"
            color={SD_PALETTE.mint}
            align="left"
            opacity={lockGateEnter}
          />
          <LeaderCallout
            targetX={gateX + 74}
            targetY={gateY}
            labelX={780}
            labelY={845}
            badge="NX = 0 · SKIP"
            caption="Re-route to Driver #17"
            color={SD_PALETTE.amber}
            align="right"
            opacity={lockGateEnter}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN HAIRLINE TRADEOFF SUMMARY (ZERO CHUNKY CARDS!)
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
          {/* Tradeoff 1: Ephemeral In-Memory Location vs. Durable Trip State */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.45)",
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
                Storage Separation
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 700,
                  color: SD_PALETTE.bg,
                  backgroundColor: SD_PALETTE.mint,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                RAM TTL · ACID DB
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>In-Memory Ephemeral Location (15s TTL)</strong>{" "}
              absorbs 1.25M GPS writes/s ·{" "}
              <strong style={{ color: SD_PALETTE.cyan }}>Durable ACID DB</strong> stores trip ledger &amp; billing
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(110, 211, 166, 0.88)",
                paddingLeft: 30,
              }}
            >
              Never write ephemeral GPS pings to transactional disk
            </div>
          </div>

          {/* Tradeoff 2: Batch Matching (2s Window) vs. Greedy First-Come */}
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
                  width: 14,
                  height: 14,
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
                Batch Matching (2s Window)
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 700,
                  color: SD_PALETTE.bg,
                  backgroundColor: SD_PALETTE.amber,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                GLOBAL ETA OPT
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Beats greedy first-come</strong> by solving
              bipartite rider-driver pairs ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Adds 2s buffer</strong> to slash city-wide ETA
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(230, 199, 122, 0.88)",
                paddingLeft: 30,
              }}
            >
              Pair H3 k-ring lookup + road ETA + NX dispatch lock
            </div>
          </div>

          {/* Open Editorial Synthesis Line */}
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
            Scale lookup in <span style={{ color: SD_PALETTE.mint }}>H3 RAM</span>, serialize dispatch
            with <span style={{ color: SD_PALETTE.amber }}>NX EX 15</span>.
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

export default DesignRideMatcherScene;
