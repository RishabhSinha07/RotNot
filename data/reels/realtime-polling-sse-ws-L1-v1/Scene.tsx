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

const SSE_TOKENS = [
  'data: {"tok":"The"}',
  'data: {"tok":" fix"}',
  'data: {"tok":" is"}',
  'data: {"tok":" SSE"}',
];

const RealtimePollingSseWsScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 15);
  const bSse = beatRange(beats, "sse_stream", 15, 18);
  const bWs = beatRange(beats, "websockets", 33, 21);
  const bTrade = beatRange(beats, "tradeoffs", 54, 16);

  const credit =
    manifest?.credits?.[0]?.display_text || "RFC 6455 (WebSockets) · WHATWG SSE · Alex Xu";

  // Smooth stage transition envelopes across the 4 acts
  const inSse = sec >= bSse.start && sec < bWs.start;
  const inWs = sec >= bWs.start && sec < bTrade.start;
  const inTradeoffs = sec >= bTrade.start;

  const pollWeight = 1 - smooth(bSse.start - 0.15, bSse.start + 0.85, sec);
  const sseEnter = smooth(bSse.start, bSse.start + 0.9, sec);
  const sseExit = 1 - smooth(bWs.start - 0.15, bWs.start + 0.85, sec);
  const sseWeight = sseEnter * sseExit;

  const wsEnter = smooth(bWs.start, bWs.start + 0.95, sec);
  const wsExit = 1 - smooth(bTrade.start - 0.15, bTrade.start + 0.65, sec);
  const wsWeight = wsEnter * wsExit;

  const stageFade = 1 - smooth(bTrade.start - 0.1, bTrade.start + 0.6, sec);
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.8, sec);

  // Beat 1: Periodic 1-second Short Polling storm surge
  const pollRamp = smooth(bPrompt.start + 1.8, bPrompt.start + 5.2, sec);
  const pollTick = sec % 1.0;
  const pollShock = Math.exp(-pollTick * 5.2) * pollRamp * pollWeight;

  // Beat 2: SSE reconnect highlight in second half of sse_stream
  const sseReconnectPulse =
    sec >= bSse.start + bSse.dur * 0.56 && sec < bWs.start
      ? smooth(bSse.start + bSse.dur * 0.56, bSse.start + bSse.dur * 0.65, sec)
      : 0;

  // Beat 3: WebSockets stateful fleet + heartbeat sub-phase
  const wsStatefulEnter =
    sec >= bWs.start + bWs.dur * 0.44
      ? smooth(bWs.start + bWs.dur * 0.44, bWs.start + bWs.dur * 0.58, sec) * wsExit
      : 0;
  const hbPhase = (sec * 0.62) % 1; // ~1.6s ping-pong heartbeat cycle
  const hbRing = Math.max(0, 1 - hbPhase);

  // Dynamic server telemetry
  let serverCpu = 24 + 71 * pollRamp;
  if (sec >= bSse.start && sec < bWs.start) {
    serverCpu = interpolate(sseEnter, [0, 1], [95, 11]);
  } else if (sec >= bWs.start) {
    serverCpu = interpolate(wsEnter, [0, 1], [11, 28]) + 14 * wsStatefulEnter;
  }
  serverCpu = Math.max(8, Math.min(98, serverCpu));

  const serverColor =
    pollWeight > 0.45
      ? SD_PALETTE.coral
      : sseWeight > 0.45
      ? SD_PALETTE.mint
      : SD_PALETTE.amber;

  const serverLabel =
    pollWeight > 0.45 ? "API SERVER" : sseWeight > 0.45 ? "SSE ORIGIN" : "WS GATEWAY";

  const serverSub =
    pollWeight > 0.45
      ? "99% EMPTY · 204"
      : sseWeight > 0.45
      ? "1 OPEN HTTP STREAM"
      : wsStatefulEnter > 0.4
      ? "STATEFUL · STICKY"
      : "FULL-DUPLEX TCP";

  const serverProgress =
    pollWeight > 0.45
      ? serverCpu / 100
      : sseWeight > 0.45
      ? 0.94
      : 0.86;

  const serverProgressLabel =
    pollWeight > 0.45
      ? `CPU ${Math.round(serverCpu)}% · STORM`
      : sseWeight > 0.45
      ? `CPU ${Math.round(serverCpu)}% · 1-WAY`
      : `64K SOCKETS · 2B HDR`;

  // Dynamic Editorial Header synced to active beat
  let headerEyebrow = "REAL-TIME TRANSPORT · SHORT POLLING";
  let headerTitle = "The Empty-Poll Ping Storm";
  let headerSub = "Clients ask every 1s — 99% return empty, wasting CPU on HTTP handshakes";
  let headerAccent = SD_PALETTE.coral;

  if (inSse) {
    headerEyebrow = "ONE-WAY PUSH · SERVER-SENT EVENTS";
    headerTitle = "Stream Over One Plain HTTP Pipe";
    headerSub = "Server pushes lightweight text chunks · auto-reconnect · proxy-friendly";
    headerAccent = SD_PALETTE.mint;
  } else if (inWs) {
    if (wsStatefulEnter < 0.35) {
      headerEyebrow = "TWO-WAY REAL-TIME · WEBSOCKETS";
      headerTitle = "Full-Duplex Bidirectional TCP";
      headerSub = "HTTP 101 Upgrade → tiny binary frames flowing both ways simultaneously";
      headerAccent = SD_PALETTE.amber;
    } else {
      headerEyebrow = "PRODUCTION REALITY · STATEFUL FLEET";
      headerTitle = "Sticky Routing + Heartbeats";
      headerSub = "Pinned socket state demands sticky L4/L7 routing and ping-pong liveness";
      headerAccent = SD_PALETTE.cyan;
    }
  } else if (inTradeoffs) {
    headerEyebrow = "ARCHITECTURE TRADEOFF · CHOOSE YOUR PIPE";
    headerTitle = "SSE vs. WebSockets";
    headerSub = "Match transport directionality before paying the stateful-fleet tax";
    headerAccent = SD_PALETTE.amber;
  }

  // Spacious centered vertical geometry (1080 × 1920)
  const clientX = 540;
  const clientY = 440;
  const gateX = 540;
  const gateY = 835;
  const serverX = 540;
  const serverY = 1230;

  // Ambient atmospheric glow
  const bgAccent =
    pollWeight > 0.45 && sec > 2
      ? SD_PALETTE.coral
      : sseWeight > 0.45
      ? SD_PALETTE.mint
      : inWs
      ? SD_PALETTE.amber
      : SD_PALETTE.cyan;

  // Kinetic caption accent highlighting key technical terms
  const captionAccent = /polling|empty|ninety-nine|wasted|handshakes|dead/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /sse|server-sent|token|streaming|http|reconnect|proxy|cdn/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /websockets|full-duplex|bidirectional|stateful|sticky|heartbeats|tradeoff/i.test(activeCaption)
    ? SD_PALETTE.amber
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
          LIVE FLUID ARCHITECTURE STAGE (Beats 1–3) — ZERO CHUNKY BOXES!
         =================================================================== */}
      {stageFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: stageFade }}
        >
          {/* ---------------------------------------------------------------
              BEAT 1: CRIMSON EMPTY-POLL PING STORM (Short Polling)
             --------------------------------------------------------------- */}
          {pollWeight > 0.01 && (
            <g opacity={pollWeight}>
              {/* 3 frantic downward poll request conduits (Clients -> Server) */}
              <PhotonConduit
                p0={[clientX - 108, clientY + 48]}
                p1={[clientX - 245, 720]}
                p2={[serverX - 220, 960]}
                p3={[serverX - 78, serverY - 88]}
                color={SD_PALETTE.coral}
                count={9}
                speed={0.95}
                sec={sec}
                dashed
              />
              <PhotonConduit
                p0={[clientX, clientY + 62]}
                p1={[clientX, 740]}
                p2={[serverX, 960]}
                p3={[serverX, serverY - 112]}
                color={SD_PALETTE.coral}
                count={11}
                speed={1.12}
                sec={sec}
                dashed
              />
              <PhotonConduit
                p0={[clientX + 108, clientY + 48]}
                p1={[clientX + 245, 720]}
                p2={[serverX + 220, 960]}
                p3={[serverX + 78, serverY - 88]}
                color={SD_PALETTE.coral}
                count={9}
                speed={0.98}
                sec={sec}
                dashed
              />

              {/* Hollow bouncing 204 Empty return arcs (wasted round-trips) */}
              <PhotonConduit
                p0={[serverX - 54, serverY - 102]}
                p1={[serverX - 135, 960]}
                p2={[clientX - 135, 720]}
                p3={[clientX - 54, clientY + 56]}
                color={SD_PALETTE.muted}
                count={5}
                speed={0.86}
                sec={sec}
                opacity={0.55}
                particleRadius={4.5}
                strokeWidth={1.6}
                dashed
              />
              <PhotonConduit
                p0={[serverX + 54, serverY - 102]}
                p1={[serverX + 135, 960]}
                p2={[clientX + 135, 720]}
                p3={[clientX + 54, clientY + 56]}
                color={SD_PALETTE.muted}
                count={5}
                speed={0.82}
                sec={sec}
                opacity={0.55}
                particleRadius={4.5}
                strokeWidth={1.6}
                dashed
              />

              {/* Periodic 1s HTTP/TLS handshake churn ripples at center channel */}
              <g transform={`translate(${gateX}, ${gateY})`}>
                {[0, 0.33, 0.66].map((offset, idx) => {
                  const p = (sec * 1.0 + offset) % 1;
                  return (
                    <circle
                      key={idx}
                      r={24 + p * 84}
                      fill="none"
                      stroke={SD_PALETTE.coral}
                      strokeWidth={1.6}
                      strokeDasharray="6 8"
                      opacity={(1 - p) * 0.58 * pollRamp}
                    />
                  );
                })}
                <circle
                  r={46}
                  fill="rgba(10, 12, 16, 0.88)"
                  stroke={SD_PALETTE.coral}
                  strokeOpacity={0.62}
                  strokeWidth={1.8}
                  strokeDasharray="5 6"
                />
                <text
                  y={-5}
                  textAnchor="middle"
                  fill={SD_PALETTE.coral}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={16}
                  fontWeight={800}
                >
                  GET /poll
                </text>
                <text
                  y={18}
                  textAnchor="middle"
                  fill={SD_PALETTE.muted}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={14}
                  fontWeight={600}
                >
                  204 EMPTY
                </text>
              </g>

              {/* Expanding overload shockwave around API Server */}
              {pollRamp > 0.25 && (
                <circle
                  cx={serverX}
                  cy={serverY}
                  r={116 + pollTick * 72}
                  fill="none"
                  stroke={SD_PALETTE.coral}
                  strokeWidth={2}
                  opacity={Math.max(0, (1 - pollTick) * 0.68 * pollRamp)}
                />
              )}
            </g>
          )}

          {/* ---------------------------------------------------------------
              BEAT 2: SERENE ONE-WAY SAGE-EMERALD SSE TOKEN STREAM OVER HTTP
             --------------------------------------------------------------- */}
          {sseWeight > 0.01 && (
            <g opacity={sseWeight}>
              {/* Thin initial one-time GET /events HTTP setup hairline (left) */}
              <PhotonConduit
                p0={[clientX - 42, clientY + 60]}
                p1={[clientX - 96, 650]}
                p2={[serverX - 96, 1005]}
                p3={[serverX - 42, serverY - 108]}
                color={SD_PALETTE.cyan}
                count={1}
                speed={0.38}
                sec={sec}
                opacity={0.52}
                particleRadius={5}
                strokeWidth={1.6}
                dashed
              />

              {/* Single serene luminous one-way Server -> Client SSE stream */}
              <line
                x1={serverX}
                y1={serverY - 112}
                x2={clientX}
                y2={clientY + 62}
                stroke={SD_PALETTE.mint}
                strokeOpacity={0.14}
                strokeWidth={22}
                strokeLinecap="round"
              />
              <PhotonConduit
                p0={[serverX, serverY - 112]}
                p1={[serverX, 1015]}
                p2={[clientX, 665]}
                p3={[clientX, clientY + 62]}
                color={SD_PALETTE.mint}
                count={9}
                speed={0.72}
                sec={sec}
                particleRadius={7.2}
                strokeWidth={3.2}
              />

              {/* Subtle floating LLM token text chunks drifting upward alongside stream */}
              {SSE_TOKENS.map((tok, i) => {
                const t = ((sec * 0.36 + i / SSE_TOKENS.length) % 1 + 1) % 1;
                const yPos = interpolate(t, [0, 1], [serverY - 145, clientY + 95]);
                const fade = Math.min(1, t * 5, (1 - t) * 5) * 0.78;
                const xOff = i % 2 === 0 ? 52 : -222;
                return (
                  <text
                    key={tok}
                    x={serverX + xOff}
                    y={yPos}
                    fill={SD_PALETTE.mint}
                    opacity={fade}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={16}
                    fontWeight={600}
                  >
                    {tok}
                  </text>
                );
              })}

              {/* Delicate Proxy / CDN Optical Aperture Ring at center */}
              <g transform={`translate(${gateX}, ${gateY})`}>
                <circle r={66} fill={SD_PALETTE.mint} opacity={0.06} />
                <circle
                  r={52}
                  fill="rgba(10, 12, 16, 0.90)"
                  stroke={SD_PALETTE.mint}
                  strokeOpacity={0.65}
                  strokeWidth={2.2}
                />
                <circle
                  r={39}
                  fill="none"
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.45}
                  strokeWidth={1.3}
                  strokeDasharray="6 8"
                  transform={`rotate(${sec * 24})`}
                />
                {/* Upward directional chevron emphasizing 1-way push */}
                <polyline
                  points="-11,-14 0,-25 11,-14"
                  fill="none"
                  stroke={SD_PALETTE.mint}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <text
                  y={6}
                  textAnchor="middle"
                  fill={SD_PALETTE.hero}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={15}
                  fontWeight={800}
                >
                  HTTP / CDN
                </text>
                <text
                  y={25}
                  textAnchor="middle"
                  fill={SD_PALETTE.mint}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={13}
                  fontWeight={600}
                >
                  SSE PUSH
                </text>
              </g>

              {/* Auto-reconnect subtle hairline arc indicator (Last-Event-ID) */}
              {sseReconnectPulse > 0.02 && (
                <g opacity={sseReconnectPulse}>
                  <path
                    d={`M ${clientX + 78} ${clientY + 18} A 90 90 0 0 1 ${clientX + 66} ${clientY + 74}`}
                    fill="none"
                    stroke={SD_PALETTE.cyan}
                    strokeWidth={2}
                    strokeDasharray="4 4"
                  />
                  <text
                    x={clientX + 104}
                    y={clientY + 48}
                    fill={SD_PALETTE.cyan}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={15}
                    fontWeight={700}
                  >
                    AUTO-RECONNECT
                  </text>
                </g>
              )}
            </g>
          )}

          {/* ---------------------------------------------------------------
              BEAT 3: BIDIRECTIONAL FULL-DUPLEX WEBSOCKET OPTICAL PIPE + HEARTBEAT
             --------------------------------------------------------------- */}
          {wsWeight > 0.01 && (
            <g opacity={wsWeight}>
              {/* Outer subtle TCP persistent pipe boundary hairlines */}
              <path
                d={`M ${clientX - 72} ${clientY + 56} C ${clientX - 148} 680, ${serverX - 148} 990, ${serverX - 72} ${serverY - 98}`}
                fill="none"
                stroke={SD_PALETTE.cyan}
                strokeOpacity={0.18}
                strokeWidth={1.4}
              />
              <path
                d={`M ${clientX + 72} ${clientY + 56} C ${clientX + 148} 680, ${serverX + 148} 990, ${serverX + 72} ${serverY - 98}`}
                fill="none"
                stroke={SD_PALETTE.amber}
                strokeOpacity={0.18}
                strokeWidth={1.4}
              />

              {/* Upstream channel: Clients -> Server (Ice-Steel binary frames) */}
              <PhotonConduit
                p0={[clientX - 46, clientY + 58]}
                p1={[clientX - 114, 680]}
                p2={[serverX - 114, 990]}
                p3={[serverX - 46, serverY - 106]}
                color={SD_PALETTE.cyan}
                count={10}
                speed={0.96}
                sec={sec}
                particleRadius={6.8}
                strokeWidth={3.0}
              />

              {/* Downstream channel: Server -> Clients (Champagne-Gold binary frames) */}
              <PhotonConduit
                p0={[serverX + 46, serverY - 106]}
                p1={[serverX + 114, 990]}
                p2={[clientX + 114, 680]}
                p3={[clientX + 46, clientY + 58]}
                color={SD_PALETTE.amber}
                count={10}
                speed={1.04}
                sec={sec}
                particleRadius={6.8}
                strokeWidth={3.0}
              />

              {/* Central Full-Duplex Sticky LB Gate + Synchronized Heartbeat Pulse */}
              <g transform={`translate(${gateX}, ${gateY})`}>
                {/* Expanding ping-pong heartbeat sonar rings */}
                <circle
                  r={56 + hbPhase * 62}
                  fill="none"
                  stroke={hbPhase < 0.5 ? SD_PALETTE.amber : SD_PALETTE.cyan}
                  strokeWidth={1.8}
                  opacity={hbRing * 0.65}
                />
                <circle
                  r={56}
                  fill="rgba(10, 12, 16, 0.92)"
                  stroke={SD_PALETTE.amber}
                  strokeWidth={2.4}
                />
                <circle
                  r={44}
                  fill="none"
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.55}
                  strokeWidth={1.4}
                  strokeDasharray="6 6"
                  transform={`rotate(${-sec * 42})`}
                />
                {/* Minimal hairline ECG heartbeat waveform inside the gate */}
                <polyline
                  points="-30,4 -16,4 -10,-12 -3,14 4,-6 10,4 30,4"
                  fill="none"
                  stroke={hbPhase < 0.5 ? SD_PALETTE.amber : SD_PALETTE.cyan}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.75 + 0.25 * hbRing}
                />
                <text
                  y={-22}
                  textAnchor="middle"
                  fill={SD_PALETTE.hero}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={13.5}
                  fontWeight={800}
                >
                  {wsStatefulEnter > 0.35 ? "STICKY LB" : "WS:// 101"}
                </text>
                <text
                  y={30}
                  textAnchor="middle"
                  fill={SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={12.5}
                  fontWeight={700}
                >
                  PING / PONG
                </text>
              </g>

              {/* Stateful Socket Fleet satellite peer nodes (fade in when stateful catch is discussed) */}
              {wsStatefulEnter > 0.02 && (
                <g opacity={wsStatefulEnter}>
                  {/* Sticky affinity hairlines linking LB Gate to peer nodes */}
                  <line
                    x1={gateX - 50}
                    y1={gateY + 26}
                    x2={235}
                    y2={1208}
                    stroke={SD_PALETTE.cyan}
                    strokeOpacity={0.34}
                    strokeWidth={1.4}
                    strokeDasharray="5 7"
                  />
                  <line
                    x1={gateX + 50}
                    y1={gateY + 26}
                    x2={845}
                    y2={1208}
                    stroke={SD_PALETTE.amber}
                    strokeOpacity={0.34}
                    strokeWidth={1.4}
                    strokeDasharray="5 7"
                  />

                  {/* Left Peer Node */}
                  <g transform="translate(235, 1255)">
                    <circle r={54} fill={SD_PALETTE.cyan} opacity={0.05} />
                    <circle
                      r={44}
                      fill="rgba(10, 12, 16, 0.88)"
                      stroke={SD_PALETTE.cyan}
                      strokeOpacity={0.55}
                      strokeWidth={2}
                    />
                    <text
                      y={-3}
                      textAnchor="middle"
                      fill={SD_PALETTE.hero}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={15}
                      fontWeight={800}
                    >
                      NODE B
                    </text>
                    <text
                      y={17}
                      textAnchor="middle"
                      fill={SD_PALETTE.cyan}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={13}
                      fontWeight={600}
                    >
                      PINNED
                    </text>
                  </g>

                  {/* Right Peer Node */}
                  <g transform="translate(845, 1255)">
                    <circle r={54} fill={SD_PALETTE.amber} opacity={0.05} />
                    <circle
                      r={44}
                      fill="rgba(10, 12, 16, 0.88)"
                      stroke={SD_PALETTE.amber}
                      strokeOpacity={0.55}
                      strokeWidth={2}
                    />
                    <text
                      y={-3}
                      textAnchor="middle"
                      fill={SD_PALETTE.hero}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={15}
                      fontWeight={800}
                    >
                      NODE C
                    </text>
                    <text
                      y={17}
                      textAnchor="middle"
                      fill={SD_PALETTE.amber}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={13}
                      fontWeight={600}
                    >
                      PINNED
                    </text>
                  </g>
                </g>
              )}
            </g>
          )}

          {/* ---------------------------------------------------------------
              SHARED ICONIC OPEN NODES (Top Clients + Bottom Origin Server)
             --------------------------------------------------------------- */}

          {/* 1. Client Constellation Ring (top) */}
          <g transform={`translate(${clientX}, ${clientY})`}>
            <circle
              r={76 + pollShock * 12}
              fill={
                pollWeight > 0.45
                  ? SD_PALETTE.coral
                  : sseWeight > 0.45
                  ? SD_PALETTE.mint
                  : SD_PALETTE.cyan
              }
              opacity={0.07 + pollShock * 0.08}
            />
            <circle
              r={60}
              fill="rgba(14, 20, 34, 0.88)"
              stroke={
                pollWeight > 0.45
                  ? "rgba(224, 108, 117, 0.48)"
                  : sseWeight > 0.45
                  ? "rgba(110, 211, 166, 0.48)"
                  : "rgba(147, 197, 232, 0.52)"
              }
              strokeWidth={1.8}
              strokeDasharray="5 7"
            />
            {Array.from({ length: 8 }, (_, k) => {
              const a = (k / 8) * Math.PI * 2 + sec * (pollWeight > 0.45 ? 0.9 : 0.42);
              return (
                <circle
                  key={k}
                  cx={Math.cos(a) * 60}
                  cy={Math.sin(a) * 60}
                  r={4.3}
                  fill={
                    pollWeight > 0.45
                      ? SD_PALETTE.coral
                      : sseWeight > 0.45
                      ? SD_PALETTE.mint
                      : k % 2 === 0
                      ? SD_PALETTE.cyan
                      : SD_PALETTE.amber
                  }
                  opacity={0.9}
                />
              );
            })}
            <text y={-5} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={23} fontWeight={800}>
              CLIENTS
            </text>
            <text
              y={21}
              textAnchor="middle"
              fill={
                pollWeight > 0.45
                  ? SD_PALETTE.coral
                  : sseWeight > 0.45
                  ? SD_PALETTE.mint
                  : SD_PALETTE.cyan
              }
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={700}
            >
              {pollWeight > 0.45
                ? "POLL 1/SEC"
                : sseWeight > 0.45
                ? "EventSource"
                : "WebSocket"}
            </text>
          </g>

          {/* 2. Origin Server Concentric Ring Node (bottom) */}
          <ConcentricRingNode
            cx={serverX}
            cy={serverY}
            radius={110}
            label={serverLabel}
            sublabel={serverSub}
            ringColor={serverColor}
            progress={serverProgress}
            progressLabel={serverProgressLabel}
            pulse={
              pollWeight > 0.45
                ? pollShock
                : sseWeight > 0.45
                ? 0.25 + 0.25 * Math.sin(sec * 3)
                : hbRing * 0.55
            }
          />

          {/* ---------------------------------------------------------------
              ORTHOGONAL HAIRLINE LEADER-LINE CALLOUTS (Scientific Style!)
             --------------------------------------------------------------- */}

          {/* Beat 1 Callouts: Short Polling Waste */}
          <LeaderCallout
            targetX={serverX + 108}
            targetY={serverY - 26}
            labelX={765}
            labelY={1045}
            badge="99% EMPTY"
            caption="Wasted HTTP handshakes"
            color={SD_PALETTE.coral}
            align="right"
            opacity={smooth(bPrompt.start + 3.2, bPrompt.start + 4.4, sec) * pollWeight}
          />
          <LeaderCallout
            targetX={gateX - 48}
            targetY={gateY}
            labelX={315}
            labelY={700}
            badge="1 REQ / SEC"
            caption="Per client · CPU burn"
            color={SD_PALETTE.coral}
            align="left"
            opacity={smooth(bPrompt.start + 2.0, bPrompt.start + 3.2, sec) * pollWeight}
          />

          {/* Beat 2 Callouts: SSE 1-Way Stream */}
          <LeaderCallout
            targetX={gateX + 52}
            targetY={gateY - 12}
            labelX={765}
            labelY={695}
            badge="1-WAY PUSH"
            caption="LLM token streaming"
            color={SD_PALETTE.mint}
            align="right"
            opacity={smooth(bSse.start + 1.2, bSse.start + 2.2, sec) * sseWeight}
          />
          <LeaderCallout
            targetX={serverX - 88}
            targetY={serverY - 58}
            labelX={315}
            labelY={995}
            badge="PLAIN HTTP"
            caption="Proxy + CDN friendly"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={smooth(bSse.start + 3.5, bSse.start + 4.7, sec) * sseWeight}
          />

          {/* Beat 3 Callouts: WebSockets Full-Duplex + Stateful Heartbeat */}
          <LeaderCallout
            targetX={gateX + 68}
            targetY={gateY - 30}
            labelX={765}
            labelY={675}
            badge="FULL-DUPLEX"
            caption="2-way binary frames"
            color={SD_PALETTE.amber}
            align="right"
            opacity={smooth(bWs.start + 1.4, bWs.start + 2.4, sec) * wsWeight}
          />
          <LeaderCallout
            targetX={gateX - 56}
            targetY={gateY + 24}
            labelX={315}
            labelY={975}
            badge="HEARTBEAT"
            caption="Sticky LB + ping/pong"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={wsStatefulEnter}
          />
        </svg>
      )}

      {/* ===================================================================
          BEAT 4: OPEN HAIRLINE TRADEOFF VIEW (ZERO CHUNKY CARDS / BOXES!)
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
          {/* Option 1: Server-Sent Events (SSE) */}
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
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.mint,
                  boxShadow: "0 0 14px rgba(110, 211, 166, 0.55)",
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
                Server-Sent Events
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 20,
                  fontWeight: 700,
                  color: SD_PALETTE.bg,
                  backgroundColor: SD_PALETTE.mint,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                1-WAY · HTTP
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Plain HTTP &amp; CDN-friendly</strong> ·
              auto-reconnect ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Server push only</strong>
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 21,
                color: "rgba(110, 211, 166, 0.88)",
                paddingLeft: 32,
              }}
            >
              Best for: LLM token streaming, live feeds, notifications
            </div>
          </div>

          {/* Option 2: WebSockets */}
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
                  width: 16,
                  height: 16,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.amber,
                  boxShadow: "0 0 14px rgba(230, 199, 122, 0.55)",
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
                WebSockets
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 20,
                  fontWeight: 700,
                  color: SD_PALETTE.bg,
                  backgroundColor: SD_PALETTE.amber,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                2-WAY · FULL-DUPLEX
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Ultra-low 2B frame overhead</strong> ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Stateful fleet</strong> (sticky LB +
              heartbeats)
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 21,
                color: "rgba(230, 199, 122, 0.88)",
                paddingLeft: 32,
              }}
            >
              Best for: WhatsApp chat, multiplayer games, live cursors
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
            Default to <span style={{ color: SD_PALETTE.mint }}>SSE</span> for 1-way push · upgrade
            to <span style={{ color: SD_PALETTE.amber }}>WebSockets</span> only for 2-way real-time.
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

export default RealtimePollingSseWsScene;
