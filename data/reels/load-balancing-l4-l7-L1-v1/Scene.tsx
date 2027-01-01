import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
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

/** Open circular stateless server ring with live radial CPU arc, crash reticle, and heartbeat echo */
const ServerRingNode: React.FC<{
  cx: number;
  cy: number;
  radius: number;
  label: string;
  cpuPct: number;
  statusText: string;
  ringColor: string;
  sec: number;
  overloaded?: boolean;
  crashed?: boolean;
  heartbeatEcho?: number;
  roleTag?: string;
  roleColor?: string;
  roleOpacity?: number;
  opacity?: number;
  scale?: number;
}> = ({
  cx,
  cy,
  radius,
  label,
  cpuPct,
  statusText,
  ringColor,
  sec,
  overloaded = false,
  crashed = false,
  heartbeatEcho = 0,
  roleTag,
  roleColor = SD_PALETTE.cyan,
  roleOpacity = 0,
  opacity = 1,
  scale = 1,
}) => {
  if (opacity <= 0.01) return null;
  const circ = 2 * Math.PI * radius;
  const clampedCpu = Math.max(0, Math.min(100, cpuPct));
  const dashOffset = circ * (1 - clampedCpu / 100);
  const pulse =
    overloaded || crashed
      ? 0.5 + 0.5 * Math.sin(sec * 12)
      : 0.25 + 0.25 * Math.sin(sec * 3.5);
  const jitterX = overloaded && !crashed ? Math.sin(sec * 42) * 1.8 : 0;
  const jitterY = overloaded && !crashed ? Math.cos(sec * 37) * 1.4 : 0;
  const shockPhase = (sec * 82) % 62;
  const echoPhase = (sec * 64) % 52;

  return (
    <g
      transform={`translate(${cx + jitterX}, ${cy + jitterY}) scale(${scale})`}
      opacity={opacity}
    >
      {/* Ambient atmospheric aura */}
      <circle
        r={radius + 24 + pulse * 12}
        fill={ringColor}
        opacity={overloaded || crashed ? 0.13 + pulse * 0.08 : 0.06 + pulse * 0.04}
      />

      {/* Expanding overload / crash shockwave */}
      {(overloaded || crashed) && (
        <circle
          r={radius + 6 + shockPhase}
          fill="none"
          stroke={SD_PALETTE.coral}
          strokeWidth={1.8}
          opacity={Math.max(0, 0.7 - (shockPhase / 62) * 0.7)}
        />
      )}

      {/* Expanding healthy heartbeat echo ring */}
      {heartbeatEcho > 0.05 && !crashed && (
        <circle
          r={radius + 8 + echoPhase}
          fill="none"
          stroke={SD_PALETTE.mint}
          strokeWidth={1.8}
          opacity={heartbeatEcho * Math.max(0, 0.65 - (echoPhase / 52) * 0.65)}
        />
      )}

      {/* Fine dashed orbital calibration ring */}
      <circle
        r={radius + 11}
        fill="none"
        stroke={ringColor}
        strokeOpacity={0.22}
        strokeWidth={1.2}
        strokeDasharray="4 7"
      />

      {/* Matte obsidian inner disc */}
      <circle
        r={radius - 6}
        fill="rgba(12, 16, 24, 0.90)"
        stroke={crashed ? "rgba(224, 108, 117, 0.45)" : "rgba(148, 163, 184, 0.22)"}
        strokeWidth={1.4}
      />

      {/* Subtle internal server core arcs */}
      <circle
        r={radius - 18}
        fill="none"
        stroke={ringColor}
        strokeOpacity={0.14}
        strokeWidth={1}
        strokeDasharray="10 8"
      />

      {/* Background track ring */}
      <circle
        r={radius}
        fill="none"
        stroke="rgba(148, 163, 184, 0.16)"
        strokeWidth={5.5}
      />

      {/* Active radial CPU arc */}
      {!crashed && (
        <circle
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          transform="rotate(-90)"
        />
      )}

      {/* Dashed crimson offline ring when crashed */}
      {crashed && (
        <circle
          r={radius}
          fill="none"
          stroke={SD_PALETTE.coral}
          strokeWidth={4.5}
          strokeDasharray="10 10"
          opacity={0.78}
        />
      )}

      {/* Subtle crossed reticle watermark when crashed */}
      {crashed && (
        <g opacity={0.24}>
          <line
            x1={-radius * 0.42}
            y1={-radius * 0.42}
            x2={radius * 0.42}
            y2={radius * 0.42}
            stroke={SD_PALETTE.coral}
            strokeWidth={3}
            strokeLinecap="round"
          />
          <line
            x1={radius * 0.42}
            y1={-radius * 0.42}
            x2={-radius * 0.42}
            y2={radius * 0.42}
            stroke={SD_PALETTE.coral}
            strokeWidth={3}
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Crisp centered telemetry typography */}
      <text
        y={-18}
        textAnchor="middle"
        fill={SD_PALETTE.hero}
        fontSize={radius >= 90 ? 22 : 19}
        fontWeight={800}
        letterSpacing="0.04em"
      >
        {label}
      </text>
      <text
        y={10}
        textAnchor="middle"
        fill={ringColor}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={radius >= 90 ? 21 : 18}
        fontWeight={800}
      >
        {crashed ? "CRASHED" : `CPU ${Math.round(clampedCpu)}%`}
      </text>
      <text
        y={34}
        textAnchor="middle"
        fill={crashed ? SD_PALETTE.coral : SD_PALETTE.muted}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={radius >= 90 ? 15 : 13.5}
        fontWeight={600}
      >
        {statusText}
      </text>

      {/* Optional L7 route pill directly beneath ring */}
      {roleTag && roleOpacity > 0.02 && (
        <g transform={`translate(0, ${radius + 32})`} opacity={roleOpacity}>
          <rect
            x={-54}
            y={-14}
            width={108}
            height={26}
            rx={4}
            fill={roleColor}
          />
          <text
            y={4}
            textAnchor="middle"
            fill="#0A0C10"
            fontFamily="Menlo, Monaco, 'SF Mono', monospace"
            fontSize={15}
            fontWeight={800}
          >
            {roleTag}
          </text>
        </g>
      )}
    </g>
  );
};

/** Optical Central Load Balancer Prism Ring (hairline geometric facets, zero chunky box!) */
const OpticalPrismLBNode: React.FC<{
  cx: number;
  cy: number;
  radius: number;
  modeEyebrow: string;
  sublabel: string;
  footerLabel: string;
  ringColor: string;
  prismIntensity: number; // 0 in L4, 1 in L7 optical refraction
  sonarActive: number;    // 0..1 in health_failover beat
  sec: number;
  opacity: number;
  scale: number;
}> = ({
  cx,
  cy,
  radius,
  modeEyebrow,
  sublabel,
  footerLabel,
  ringColor,
  prismIntensity,
  sonarActive,
  sec,
  opacity,
  scale,
}) => {
  if (opacity <= 0.01) return null;
  const pulse = 0.35 + 0.35 * Math.sin(sec * 3.8);
  const sonar1 = (sec * 78) % 92;
  const sonar2 = ((sec * 78) + 46) % 92;

  // Optical prism vertices (inscribed upright & inverted triangles forming a delicate aperture star)
  const pr = radius - 14;
  const triUp = [0, 1, 2]
    .map((i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
      return `${(Math.cos(a) * pr).toFixed(1)},${(Math.sin(a) * pr).toFixed(1)}`;
    })
    .join(" ");
  const hexPts = Array.from({ length: 6 }, (_, i) => {
    const a = -Math.PI / 6 + (i * Math.PI) / 3;
    return `${(Math.cos(a) * (pr - 6)).toFixed(1)},${(Math.sin(a) * (pr - 6)).toFixed(1)}`;
  }).join(" ");

  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`} opacity={opacity}>
      {/* Ambient center halo */}
      <circle r={radius + 32 + pulse * 14} fill={ringColor} opacity={0.08 + pulse * 0.05} />

      {/* Active Health-Check Sonar Ripples (Beat 3) */}
      {sonarActive > 0.05 && (
        <g opacity={sonarActive}>
          <circle
            r={radius + 6 + sonar1}
            fill="none"
            stroke={SD_PALETTE.mint}
            strokeWidth={1.6}
            strokeDasharray="6 6"
            opacity={Math.max(0, 0.65 - (sonar1 / 92) * 0.65)}
          />
          <circle
            r={radius + 6 + sonar2}
            fill="none"
            stroke={SD_PALETTE.mint}
            strokeWidth={1.4}
            opacity={Math.max(0, 0.55 - (sonar2 / 92) * 0.55)}
          />
        </g>
      )}

      {/* Rotating Vernier calibration ring */}
      <circle
        r={radius + 14}
        fill="none"
        stroke={ringColor}
        strokeOpacity={0.26}
        strokeWidth={1.3}
        strokeDasharray="4 9"
        transform={`rotate(${sec * 12})`}
      />

      {/* Matte obsidian optical glass disc */}
      <circle
        r={radius - 4}
        fill="rgba(12, 16, 24, 0.92)"
        stroke="rgba(148, 163, 184, 0.24)"
        strokeWidth={1.4}
      />

      {/* Hairline optical prism facets (brighten in L7 HTTP inspection mode) */}
      <polygon
        points={hexPts}
        fill="none"
        stroke={ringColor}
        strokeOpacity={0.18 + prismIntensity * 0.26}
        strokeWidth={1.3}
        transform={`rotate(${sec * 6})`}
      />
      <polygon
        points={triUp}
        fill={SD_PALETTE.amber}
        fillOpacity={prismIntensity * 0.07}
        stroke={SD_PALETTE.amber}
        strokeOpacity={0.12 + prismIntensity * 0.44}
        strokeWidth={1.5}
      />

      {/* Primary outer luminous ring */}
      <circle
        r={radius}
        fill="none"
        stroke={ringColor}
        strokeWidth={5.5}
        strokeOpacity={0.92}
      />

      {/* 4 crisp cardinal optical ticks */}
      {[0, 90, 180, 270].map((deg) => (
        <line
          key={deg}
          x1={0}
          y1={-(radius + 6)}
          x2={0}
          y2={-(radius - 6)}
          stroke={ringColor}
          strokeWidth={2}
          transform={`rotate(${deg})`}
        />
      ))}

      {/* Centered telemetry copy */}
      <text
        y={-34}
        textAnchor="middle"
        fill={ringColor}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={15}
        fontWeight={800}
        letterSpacing="0.08em"
      >
        {modeEyebrow}
      </text>
      <text
        y={2}
        textAnchor="middle"
        fill={SD_PALETTE.hero}
        fontSize={22}
        fontWeight={800}
        letterSpacing="0.04em"
      >
        LOAD BALANCER
      </text>
      <text
        y={29}
        textAnchor="middle"
        fill={ringColor}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={14.5}
        fontWeight={700}
      >
        {sublabel}
      </text>
      <text
        y={52}
        textAnchor="middle"
        fill={SD_PALETTE.muted}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={13.5}
        fontWeight={600}
      >
        {footerLabel}
      </text>
    </g>
  );
};

const LoadBalancingL4L7Scene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 14);
  const bL4L7 = beatRange(beats, "l4_l7", 14, 21);
  const bHealth = beatRange(beats, "health_failover", 35, 17);
  const bTrade = beatRange(beats, "tradeoffs", 52, 18);

  const credit =
    manifest?.credits?.[0]?.display_text || "Kleppmann (DDIA) · NGINX / Envoy Architecture";

  // Top-level transitions
  const inTradeoffs = sec >= bTrade.start;
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.85, sec);
  const stageFade = 1 - smooth(bTrade.start - 0.1, bTrade.start + 0.65, sec);

  // Beat 2 sub-phases: LB prism enters -> L4 wire-speed fan-out -> L7 HTTP+TLS prism routing
  const lbEnter = smooth(bL4L7.start + 0.35, bL4L7.start + 1.55, sec);
  const fanOut = smooth(bL4L7.start + 0.55, bL4L7.start + 1.85, sec);
  const l7Start = bL4L7.start + bL4L7.dur * 0.50;
  const l7Mode =
    sec >= l7Start && sec < bHealth.start
      ? smooth(l7Start, l7Start + 1.0, sec)
      : sec >= bHealth.start
      ? 1 - smooth(bHealth.start, bHealth.start + 0.8, sec)
      : 0;
  const inL4 = sec >= bL4L7.start && sec < l7Start;
  const inL7 = sec >= l7Start && sec < bHealth.start;

  // Beat 3 sub-phases: Server #2 crashes -> Active health-check probes -> Sever conduit & reroute
  const hCrash = smooth(bHealth.start + 0.8, bHealth.start + 1.6, sec);
  const hProbeStart = bHealth.start + bHealth.dur * 0.24;
  const hProbe = smooth(hProbeStart, hProbeStart + 0.9, sec);
  const hSeverStart = bHealth.start + bHealth.dur * 0.44;
  const hSever = smooth(hSeverStart, hSeverStart + 0.95, sec);
  const hRerouteStart = bHealth.start + bHealth.dur * 0.52;
  const hReroute = smooth(hRerouteStart, hRerouteStart + 1.1, sec);

  // Live CPU telemetry across the 3 server rings
  const singleCpu = 24 + 76 * smooth(bPrompt.start + 1.8, bPrompt.start + 5.6, sec);
  const balancedCpu = interpolate(fanOut, [0, 1], [singleCpu, 33]);

  const srv1Cpu =
    sec < bL4L7.start
      ? singleCpu
      : sec < bHealth.start
      ? balancedCpu
      : interpolate(hReroute, [0, 1], [33, 50]);

  const srv2Cpu =
    sec < bL4L7.start
      ? singleCpu
      : sec < bHealth.start
      ? balancedCpu
      : interpolate(hCrash, [0, 1], [33, 0]);

  const srv3Cpu =
    sec < bL4L7.start
      ? singleCpu
      : sec < bHealth.start
      ? balancedCpu
      : interpolate(hReroute, [0, 1], [33, 50]);

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · HORIZONTAL SCALING";
  let headerTitle = "Load Balancing";
  let headerSub = "50,000 RPS hits one server — CPU pegs at 100% with zero redundancy";
  let headerAccent = SD_PALETTE.coral;

  if (inL4) {
    headerEyebrow = "LAYER 4 · TRANSPORT ROUTING";
    headerTitle = "Wire-Speed TCP Fan-Out";
    headerSub = "Forwards raw packets blindly by IP & port across stateless server rings";
    headerAccent = SD_PALETTE.cyan;
  } else if (inL7) {
    headerEyebrow = "LAYER 7 · APPLICATION ROUTING";
    headerTitle = "Content-Aware HTTP Prism";
    headerSub = "Terminates TLS · routes /video to Media ring and /api to Auth rings";
    headerAccent = SD_PALETTE.amber;
  } else if (sec >= bHealth.start && sec < bTrade.start) {
    if (hSever < 0.35) {
      headerEyebrow = "FAILURE MODE · NODE CRASH";
      headerTitle = "Active Health-Check Probes";
      headerSub = "Server #2 drops mid-traffic — millisecond heartbeats detect the fault";
      headerAccent = SD_PALETTE.coral;
    } else {
      headerEyebrow = "RESILIENCE · AUTO FAILOVER";
      headerTitle = "Zero-Drop Traffic Reroute";
      headerSub = "Dead conduit severed · live 50K RPS shifts cleanly to Servers #1 & #3";
      headerAccent = SD_PALETTE.mint;
    }
  } else if (inTradeoffs) {
    headerEyebrow = "INTERVIEW TRADEOFF · L4 VS. L7";
    headerTitle = "Choosing Your Balancer";
    headerSub = "Match latency, routing intelligence, and queuing algorithm to workload";
    headerAccent = SD_PALETTE.amber;
  }

  // Geometry coordinates (spacious, open vertical flow, ZERO overlapping boxes!)
  const clientX = 540;
  const clientY = 425;
  const lbX = 540;
  const lbY = 815;

  // Server #2 starts as the lone centered server in Beat 1 (540, 1235), then smoothly slides
  // to the center arc position (540, 1340) as Servers #1 and #3 fan out symmetrically!
  const s1X = interpolate(fanOut, [0, 1], [540, 205]);
  const s1Y = interpolate(fanOut, [0, 1], [1235, 1280]);

  const s2X = 540;
  const s2Y = interpolate(fanOut, [0, 1], [1235, 1340]);
  const s2Radius = interpolate(fanOut, [0, 1], [96, 82]);

  const s3X = interpolate(fanOut, [0, 1], [540, 875]);
  const s3Y = interpolate(fanOut, [0, 1], [1235, 1280]);

  // LB Prism styling per mode
  const lbColor =
    sec >= bHealth.start
      ? hSever > 0.35
        ? SD_PALETTE.mint
        : SD_PALETTE.amber
      : l7Mode > 0.45
      ? SD_PALETTE.amber
      : SD_PALETTE.cyan;

  const lbEyebrow =
    sec >= bHealth.start
      ? "HEALTH PROBE"
      : l7Mode > 0.45
      ? "L7 · HTTP/TLS"
      : "L4 · TCP/IP";

  const lbSub =
    sec >= bHealth.start
      ? hSever > 0.35
        ? "FAILOVER ACTIVE"
        : "DETECTING FAULT"
      : l7Mode > 0.45
      ? "TLS TERMINATED"
      : "WIRE-SPEED NAT";

  const lbFooter =
    sec >= bHealth.start
      ? hSever > 0.35
        ? "2/3 NODES · 0 LOSS"
        : "PINGING 3 NODES"
      : l7Mode > 0.45
      ? "/video · /api SPLIT"
      : "50K RPS · 0.1 ms";

  // Server ring visual states
  const s1Color = l7Mode > 0.45 ? SD_PALETTE.amber : SD_PALETTE.mint;
  const s2Crashed = hCrash > 0.35;
  const s2Color =
    sec < bL4L7.start
      ? singleCpu >= 75
        ? SD_PALETTE.coral
        : singleCpu >= 50
        ? SD_PALETTE.amber
        : SD_PALETTE.cyan
      : s2Crashed
      ? SD_PALETTE.coral
      : l7Mode > 0.45
      ? SD_PALETTE.cyan
      : SD_PALETTE.mint;
  const s3Color = l7Mode > 0.45 ? SD_PALETTE.cyan : SD_PALETTE.mint;

  const s1Label = l7Mode > 0.45 ? "MEDIA · #1" : "SERVER #1";
  const s2Label = sec < bL4L7.start ? "APP SERVER" : l7Mode > 0.45 ? "AUTH · #2" : "SERVER #2";
  const s3Label = l7Mode > 0.45 ? "AUTH · #3" : "SERVER #3";

  const s2Status =
    sec < bL4L7.start
      ? singleCpu >= 80
        ? "SPOF · OVERLOAD"
        : "SINGLE NODE"
      : hSever > 0.5
      ? "DRAINED · 0 RPS"
      : s2Crashed
      ? "503 · TIMEOUT"
      : "HEALTHY";

  // Ambient background glow follows system health
  const bgAccent =
    (sec < bL4L7.start && sec > 2.5) || (s2Crashed && hSever < 0.45)
      ? SD_PALETTE.coral
      : l7Mode > 0.45 || inTradeoffs
      ? SD_PALETTE.amber
      : sec >= bHealth.start && hSever >= 0.45
      ? SD_PALETTE.mint
      : SD_PALETTE.cyan;

  // Caption highlight color for key engineering terms
  const captionAccent = /hundred|single|failure|crashes|dead|sever|pileups/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /layer seven|tls|\/video|http|tradeoff|content-aware/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /layer four|tcp|\/api|wire|packets/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : /health-check|heartbeats|reroute|zero|least-connections|stateless/i.test(activeCaption)
    ? SD_PALETTE.mint
    : SD_PALETTE.hero;

  // Heartbeat probe pulse traveling from LB -> each server in Beat 3
  const showProbes = hProbe > 0.05 && sec >= bHealth.start;

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.11}>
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
          {/* --- A. DIRECT CLIENT -> SINGLE SERVER CONDUITS (Beat 1 Overload) --- */}
          {lbEnter < 0.96 && (
            <g opacity={1 - lbEnter}>
              <PhotonConduit
                p0={[clientX - 96, clientY + 42]}
                p1={[clientX - 220, 745]}
                p2={[s2X - 205, 985]}
                p3={[s2X - 54, s2Y - 88]}
                color={SD_PALETTE.coral}
                count={9}
                speed={0.82}
                sec={sec}
              />
              <PhotonConduit
                p0={[clientX, clientY + 58]}
                p1={[clientX, 760]}
                p2={[s2X, 980]}
                p3={[s2X, s2Y - 96]}
                color={SD_PALETTE.coral}
                count={12}
                speed={0.94}
                sec={sec}
              />
              <PhotonConduit
                p0={[clientX + 96, clientY + 42]}
                p1={[clientX + 220, 745]}
                p2={[s2X + 205, 985]}
                p3={[s2X + 54, s2Y - 88]}
                color={SD_PALETTE.coral}
                count={9}
                speed={0.85}
                sec={sec}
              />
            </g>
          )}

          {/* --- B. CLIENT -> OPTICAL LOAD BALANCER INGRESS (Beats 2 & 3) --- */}
          {lbEnter > 0.02 && (
            <g opacity={lbEnter}>
              {/* Left ingress lane: turns champagne gold (/video) in L7 mode! */}
              <PhotonConduit
                p0={[clientX - 56, clientY + 52]}
                p1={[clientX - 115, 575]}
                p2={[lbX - 110, 645]}
                p3={[lbX - 42, lbY - 110]}
                color={l7Mode > 0.4 ? SD_PALETTE.amber : SD_PALETTE.cyan}
                count={8}
                speed={0.92}
                sec={sec}
              />
              {/* Right ingress lane: stays ice-steel (/api) */}
              <PhotonConduit
                p0={[clientX + 56, clientY + 52]}
                p1={[clientX + 115, 575]}
                p2={[lbX + 110, 645]}
                p3={[lbX + 42, lbY - 110]}
                color={SD_PALETTE.cyan}
                count={8}
                speed={0.96}
                sec={sec}
              />
            </g>
          )}

          {/* --- C. LOAD BALANCER -> 3 STATELESS SERVER RINGS (Beats 2 & 3) --- */}
          {fanOut > 0.05 && (
            <g opacity={fanOut}>
              {/* Left curved conduit: LB -> Server #1 (champagne gold /video in L7; boosted sage on failover!) */}
              <PhotonConduit
                p0={[lbX - 68, lbY + 90]}
                p1={[lbX - 215, 1005]}
                p2={[s1X + 35, 1075]}
                p3={[s1X + 10, s1Y - 82]}
                color={
                  l7Mode > 0.4
                    ? SD_PALETTE.amber
                    : hReroute > 0.35
                    ? SD_PALETTE.mint
                    : SD_PALETTE.cyan
                }
                count={hReroute > 0.35 ? 11 : 7}
                speed={hReroute > 0.35 ? 1.06 : 0.86}
                sec={sec}
                strokeWidth={hReroute > 0.35 ? 3.0 : 2.4}
              />

              {/* Center conduit: LB -> Server #2 (severs cleanly on crash in Beat 3!) */}
              {hSever < 0.92 && (
                <PhotonConduit
                  p0={[lbX, lbY + 112]}
                  p1={[lbX, 1045]}
                  p2={[s2X, 1130]}
                  p3={[s2X, s2Y - 82]}
                  color={s2Crashed ? SD_PALETTE.coral : SD_PALETTE.cyan}
                  count={s2Crashed ? 4 : 6}
                  speed={s2Crashed ? 0.55 : 0.86}
                  sec={sec}
                  opacity={1 - hSever}
                />
              )}

              {/* Severed Center Stub + Optical Break Reticle (Beat 3 after sever) */}
              {hSever > 0.05 && (
                <g opacity={hSever}>
                  <line
                    x1={lbX}
                    y1={lbY + 112}
                    x2={lbX}
                    y2={1046}
                    stroke={SD_PALETTE.coral}
                    strokeOpacity={0.35}
                    strokeWidth={2}
                    strokeDasharray="6 8"
                  />
                  <line
                    x1={s2X}
                    y1={1138}
                    x2={s2X}
                    y2={s2Y - 86}
                    stroke={SD_PALETTE.coral}
                    strokeOpacity={0.22}
                    strokeWidth={2}
                    strokeDasharray="6 8"
                  />
                  {/* Crisp optical sever pill right in the open center gap */}
                  <g transform={`translate(${lbX}, 1092)`}>
                    <line
                      x1={-16}
                      y1={-46}
                      x2={16}
                      y2={-46}
                      stroke={SD_PALETTE.coral}
                      strokeWidth={2}
                      strokeOpacity={0.7}
                    />
                    <line
                      x1={-16}
                      y1={46}
                      x2={16}
                      y2={46}
                      stroke={SD_PALETTE.coral}
                      strokeWidth={2}
                      strokeOpacity={0.45}
                    />
                    <rect
                      x={-84}
                      y={-15}
                      width={168}
                      height={30}
                      rx={4}
                      fill={SD_PALETTE.coral}
                    />
                    <text
                      y={5}
                      textAnchor="middle"
                      fill="#0A0C10"
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={16}
                      fontWeight={800}
                    >
                      CONDUIT SEVERED
                    </text>
                  </g>
                </g>
              )}

              {/* Right curved conduit: LB -> Server #3 (ice-steel /api in L7; boosted sage on failover!) */}
              <PhotonConduit
                p0={[lbX + 68, lbY + 90]}
                p1={[lbX + 215, 1005]}
                p2={[s3X - 35, 1075]}
                p3={[s3X - 10, s3Y - 82]}
                color={hReroute > 0.35 ? SD_PALETTE.mint : SD_PALETTE.cyan}
                count={hReroute > 0.35 ? 11 : 7}
                speed={hReroute > 0.35 ? 1.06 : 0.88}
                sec={sec}
                strokeWidth={hReroute > 0.35 ? 3.0 : 2.4}
              />

              {/* Active Health-Check Heartbeat Probe Return Pulses (Beat 3) */}
              {showProbes && (
                <g opacity={hProbe}>
                  {/* Healthy 200 OK return ping from Server #1 -> LB */}
                  <PhotonConduit
                    p0={[s1X + 44, s1Y - 70]}
                    p1={[s1X + 125, 1110]}
                    p2={[lbX - 165, 1020]}
                    p3={[lbX - 88, lbY + 74]}
                    color={SD_PALETTE.mint}
                    count={2}
                    speed={0.72}
                    sec={sec}
                    strokeWidth={1.4}
                    particleRadius={4.5}
                    dashed
                  />
                  {/* Healthy 200 OK return ping from Server #3 -> LB */}
                  <PhotonConduit
                    p0={[s3X - 44, s3Y - 70]}
                    p1={[s3X - 125, 1110]}
                    p2={[lbX + 165, 1020]}
                    p3={[lbX + 88, lbY + 74]}
                    color={SD_PALETTE.mint}
                    count={2}
                    speed={0.72}
                    sec={sec}
                    strokeWidth={1.4}
                    particleRadius={4.5}
                    dashed
                  />
                </g>
              )}
            </g>
          )}

          {/* --- D. ICONIC OPEN NODES (Zero Rectangular Flowchart Blocks!) --- */}

          {/* 1. Client Constellation Ring (top) */}
          <g transform={`translate(${clientX}, ${clientY})`}>
            <circle r={74} fill={SD_PALETTE.cyan} opacity={0.07} />
            <circle
              r={58}
              fill="rgba(12, 16, 24, 0.90)"
              stroke="rgba(148, 163, 184, 0.38)"
              strokeWidth={1.8}
              strokeDasharray="5 7"
            />
            {Array.from({ length: 8 }, (_, k) => {
              const a = (k / 8) * Math.PI * 2 + sec * 0.45;
              return (
                <circle
                  key={k}
                  cx={Math.cos(a) * 58}
                  cy={Math.sin(a) * 58}
                  r={4.2}
                  fill={SD_PALETTE.hero}
                  opacity={0.85}
                />
              );
            })}
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={22} fontWeight={800}>
              CLIENTS
            </text>
            <text
              y={22}
              textAnchor="middle"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={17}
              fontWeight={700}
            >
              50K RPS
            </text>
          </g>

          {/* 2. Optical Central Load Balancer Prism Ring (middle) */}
          <OpticalPrismLBNode
            cx={lbX}
            cy={lbY}
            radius={112}
            modeEyebrow={lbEyebrow}
            sublabel={lbSub}
            footerLabel={lbFooter}
            ringColor={lbColor}
            prismIntensity={l7Mode}
            sonarActive={hProbe}
            sec={sec}
            opacity={lbEnter}
            scale={0.86 + 0.14 * lbEnter}
          />

          {/* 3. Open Circular Server Rings (bottom) */}
          {/* Server #1 (Left — Media Ring in L7) */}
          <ServerRingNode
            cx={s1X}
            cy={s1Y}
            radius={82}
            label={s1Label}
            cpuPct={srv1Cpu}
            statusText={hReroute > 0.35 ? "25K RPS · OK" : "HEALTHY"}
            ringColor={s1Color}
            sec={sec}
            heartbeatEcho={hProbe}
            roleTag="/video"
            roleColor={SD_PALETTE.amber}
            roleOpacity={l7Mode}
            opacity={fanOut}
            scale={0.78 + 0.22 * fanOut}
          />

          {/* Server #3 (Right — Auth Ring in L7) */}
          <ServerRingNode
            cx={s3X}
            cy={s3Y}
            radius={82}
            label={s3Label}
            cpuPct={srv3Cpu}
            statusText={hReroute > 0.35 ? "25K RPS · OK" : "HEALTHY"}
            ringColor={s3Color}
            sec={sec}
            heartbeatEcho={hProbe}
            roleTag="/api"
            roleColor={SD_PALETTE.cyan}
            roleOpacity={l7Mode}
            opacity={fanOut}
            scale={0.78 + 0.22 * fanOut}
          />

          {/* Server #2 (Center — starts as lone overloaded server in Beat 1, crashes in Beat 3) */}
          <ServerRingNode
            cx={s2X}
            cy={s2Y}
            radius={s2Radius}
            label={s2Label}
            cpuPct={srv2Cpu}
            statusText={s2Status}
            ringColor={s2Color}
            sec={sec}
            overloaded={sec < bL4L7.start && singleCpu >= 85}
            crashed={s2Crashed}
            roleTag="/api"
            roleColor={SD_PALETTE.cyan}
            roleOpacity={l7Mode}
            opacity={hSever > 0.4 ? interpolate(hSever, [0.4, 1], [1, 0.42]) : 1}
          />

          {/* --- E. ORTHOGONAL HAIRLINE LEADER-LINE CALLOUTS (Scientific Instrument Style!) --- */}

          {/* Beat 1 Callouts: Bottleneck & SPOF */}
          <LeaderCallout
            targetX={s2X + 94}
            targetY={s2Y - 22}
            labelX={805}
            labelY={1105}
            badge="CPU 100%"
            caption="Single bottleneck"
            color={SD_PALETTE.coral}
            align="right"
            opacity={smooth(bPrompt.start + 3.0, bPrompt.start + 4.3, sec) * (1 - lbEnter)}
          />
          <LeaderCallout
            targetX={s2X - 94}
            targetY={s2Y + 26}
            labelX={275}
            labelY={1355}
            badge="SPOF RISK"
            caption="1 fault = full outage"
            color={SD_PALETTE.coral}
            align="left"
            opacity={smooth(bPrompt.start + 5.8, bPrompt.start + 7.1, sec) * (1 - lbEnter)}
          />

          {/* Beat 2A Callouts: L4 TCP/IP Wire-Speed Fan-Out */}
          <LeaderCallout
            targetX={lbX - 114}
            targetY={lbY - 22}
            labelX={270}
            labelY={735}
            badge="L4 · TCP/IP"
            caption="Blind IP + port fan"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={lbEnter * (1 - l7Mode) * (sec < bHealth.start ? 1 : 0)}
          />
          <LeaderCallout
            targetX={lbX + 114}
            targetY={lbY - 22}
            labelX={810}
            labelY={735}
            badge="33% CPU × 3"
            caption="Wire-speed balance"
            color={SD_PALETTE.mint}
            align="right"
            opacity={fanOut * (1 - l7Mode) * (sec < bHealth.start ? 1 : 0)}
          />

          {/* Beat 2B Callouts: L7 HTTP + TLS Content-Aware Prism */}
          <LeaderCallout
            targetX={lbX - 114}
            targetY={lbY - 22}
            labelX={280}
            labelY={725}
            badge="L7 · TLS + HTTP"
            caption="Inspects path & header"
            color={SD_PALETTE.amber}
            align="left"
            opacity={l7Mode}
          />
          <LeaderCallout
            targetX={335}
            targetY={1060}
            labelX={268}
            labelY={1025}
            badge="/video → MEDIA"
            caption="Media ring route"
            color={SD_PALETTE.amber}
            align="left"
            opacity={l7Mode}
          />
          <LeaderCallout
            targetX={745}
            targetY={1060}
            labelX={812}
            labelY={1025}
            badge="/api → AUTH"
            caption="Auth ring route"
            color={SD_PALETTE.cyan}
            align="right"
            opacity={l7Mode}
          />

          {/* Beat 3 Callouts: Active Health-Check Probes & Zero-Drop Reroute */}
          <LeaderCallout
            targetX={lbX - 114}
            targetY={lbY - 20}
            labelX={272}
            labelY={725}
            badge="PING · 50ms"
            caption="Active health probe"
            color={SD_PALETTE.mint}
            align="left"
            opacity={hProbe}
          />
          <LeaderCallout
            targetX={lbX + 114}
            targetY={lbY - 20}
            labelX={808}
            labelY={725}
            badge="0 DROPPED"
            caption="Shifted to #1 & #3"
            color={SD_PALETTE.mint}
            align="right"
            opacity={hReroute}
          />
        </svg>
      )}

      {/* ===================================================================
          BEAT 4: OPEN EDITORIAL TRADEOFF VIEW (Hairline rules, ZERO heavy boxes!)
         =================================================================== */}
      {tradeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 365,
            left: 76,
            right: 76,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 44,
          }}
        >
          {/* Option 1: Layer 4 (TCP/IP) */}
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
                  width: 15,
                  height: 15,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.cyan,
                  boxShadow: `0 0 16px ${SD_PALETTE.cyan}`,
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
                Layer 4 (L4)
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 800,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.cyan,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                TCP · IP + PORT
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 31 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Lowest latency</strong> (millions of raw TCP conns) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Blind</strong> to URL paths & headers
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(147, 197, 232, 0.88)",
                paddingLeft: 31,
              }}
            >
              Best for: edge ingress, gaming, ultra-high throughput
            </div>
          </div>

          {/* Option 2: Layer 7 (HTTP + TLS) */}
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
                  width: 15,
                  height: 15,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.amber,
                  boxShadow: `0 0 16px ${SD_PALETTE.amber}`,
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
                Layer 7 (L7)
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 800,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.amber,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                HTTP · TLS + PATH
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 31 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Smart path/header routing</strong> & TLS termination ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Slight CPU cost</strong> to parse HTTP
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(230, 199, 122, 0.88)",
                paddingLeft: 31,
              }}
            >
              Best for: microservices, API gateways, canary splits
            </div>
          </div>

          {/* Option 3: Algorithm Tip — Least-Connections vs Round-Robin */}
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
                  width: 15,
                  height: 15,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.mint,
                  boxShadow: `0 0 16px ${SD_PALETTE.mint}`,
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
                Routing Algorithm
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 800,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.mint,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                LEAST-CONNS
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 31 }}>
              Pick <strong style={{ color: SD_PALETTE.hero }}>Least-Connections</strong> over{" "}
              <strong style={{ color: SD_PALETTE.hero }}>Round-Robin</strong> when request latencies vary — stops slow-node pileups.
            </div>
          </div>

          {/* Interview Rule Summary Line */}
          <div
            style={{
              borderTop: "1px solid rgba(148, 163, 184, 0.22)",
              paddingTop: 24,
              textAlign: "center",
              fontSize: 26,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.4,
            }}
          >
            Pair <span style={{ color: SD_PALETTE.cyan }}>Edge L4</span> with{" "}
            <span style={{ color: SD_PALETTE.amber }}>Internal L7</span> +{" "}
            <span style={{ color: SD_PALETTE.mint }}>Active Health Checks</span>.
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

export default LoadBalancingL4L7Scene;
