import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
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

/** Minimal iconic client ring node (Alice / Bob) — zero chunky boxes */
const UserEndpointNode: React.FC<{
  cx: number;
  cy: number;
  name: string;
  sublabel: string;
  accent: string;
  online: boolean;
  sec: number;
  pushPulse?: number;
  opacity?: number;
}> = ({ cx, cy, name, sublabel, accent, online, sec, pushPulse = 0, opacity = 1 }) => {
  if (opacity <= 0.01) return null;
  const r = 54;
  const statusColor = online ? SD_PALETTE.mint : SD_PALETTE.coral;
  const pulse = 0.5 + 0.5 * Math.sin(sec * 3.8);

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={opacity}>
      {/* Ambient soft halo */}
      <circle r={r + 22} fill={accent} opacity={0.07} />
      {/* Expanding push notification ripple when offline wake fires */}
      {pushPulse > 0.05 && (
        <>
          <circle
            r={r + ((sec * 70) % 58)}
            fill="none"
            stroke={SD_PALETTE.amber}
            strokeWidth={1.8}
            opacity={pushPulse * Math.max(0, 0.7 - (((sec * 70) % 58) / 58) * 0.7)}
          />
          <circle
            r={r + (((sec * 70 + 29) % 58))}
            fill="none"
            stroke={SD_PALETTE.amber}
            strokeWidth={1.4}
            opacity={pushPulse * Math.max(0, 0.55 - ((((sec * 70 + 29) % 58) / 58) * 0.55))}
          />
        </>
      )}
      {/* Outer hairline dashed orbit */}
      <circle
        r={r + 9}
        fill="none"
        stroke={accent}
        strokeOpacity={0.28}
        strokeWidth={1.2}
        strokeDasharray="4 7"
      />
      {/* Matte obsidian inner disc */}
      <circle
        r={r}
        fill="rgba(14, 18, 28, 0.92)"
        stroke={accent}
        strokeOpacity={online ? 0.78 : 0.42}
        strokeWidth={2.2}
      />
      {/* Presence indicator dot on top-right rim */}
      <circle cx={r * 0.72} cy={-r * 0.72} r={10} fill={statusColor} opacity={0.18 + pulse * 0.14} />
      <circle
        cx={r * 0.72}
        cy={-r * 0.72}
        r={6.2}
        fill={statusColor}
        stroke={SD_PALETTE.bg}
        strokeWidth={2}
      />
      {/* Minimal label */}
      <text
        y={-4}
        textAnchor="middle"
        fill={SD_PALETTE.hero}
        fontSize={24}
        fontWeight={800}
        letterSpacing="0.04em"
      >
        {name}
      </text>
      <text
        y={21}
        textAnchor="middle"
        fill={online ? accent : SD_PALETTE.coral}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={15}
        fontWeight={700}
      >
        {sublabel}
      </text>
    </g>
  );
};

/** Minimal stateful Chat Gateway concentric hub (zero rectangular blocks) */
const GatewayHubNode: React.FC<{
  cx: number;
  cy: number;
  label: string;
  sublabel: string;
  accent: string;
  sec: number;
  active?: number;
  opacity?: number;
  scale?: number;
}> = ({ cx, cy, label, sublabel, accent, sec, active = 1, opacity = 1, scale = 1 }) => {
  if (opacity <= 0.01) return null;
  const r = 64;

  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`} opacity={opacity}>
      <circle r={r + 22} fill={accent} opacity={0.05 + active * 0.05} />
      {/* Rotating optical socket ticks */}
      <circle
        r={r + 9}
        fill="none"
        stroke={accent}
        strokeOpacity={0.35}
        strokeWidth={1.4}
        strokeDasharray="6 9"
        transform={`rotate(${sec * 18})`}
      />
      {/* Concentric matte ring */}
      <circle
        r={r}
        fill="rgba(12, 16, 26, 0.92)"
        stroke={accent}
        strokeOpacity={0.72}
        strokeWidth={2.4}
      />
      <circle
        r={r - 12}
        fill="none"
        stroke="rgba(148, 163, 184, 0.22)"
        strokeWidth={1.2}
      />
      <text
        y={-5}
        textAnchor="middle"
        fill={SD_PALETTE.hero}
        fontSize={22}
        fontWeight={800}
        letterSpacing="0.03em"
      >
        {label}
      </text>
      <text
        y={20}
        textAnchor="middle"
        fill={accent}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={14.5}
        fontWeight={700}
      >
        {sublabel}
      </text>
    </g>
  );
};

/** Iconic 64-bit Snowflake ID optical bit-ring (41b TS · 10b Worker · 12b Seq) */
const SnowflakeRingNode: React.FC<{
  cx: number;
  cy: number;
  sec: number;
  opacity?: number;
}> = ({ cx, cy, sec, opacity = 1 }) => {
  if (opacity <= 0.01) return null;
  const r = 74;
  const circ = 2 * Math.PI * r;
  const seqTick = Math.floor(sec * 18) % 4096;

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={opacity}>
      <circle r={r + 22} fill={SD_PALETTE.amber} opacity={0.07} />
      <circle r={r - 8} fill="rgba(12, 16, 26, 0.92)" stroke="rgba(148,163,184,0.22)" strokeWidth={1.3} />
      {/* 41-bit Timestamp arc (champagne gold) */}
      <circle
        r={r}
        fill="none"
        stroke={SD_PALETTE.amber}
        strokeWidth={5.5}
        strokeLinecap="round"
        strokeDasharray={`${circ * 0.56} ${circ}`}
        transform="rotate(-90)"
      />
      {/* 10-bit Worker arc (ice-steel) */}
      <circle
        r={r}
        fill="none"
        stroke={SD_PALETTE.cyan}
        strokeWidth={5.5}
        strokeLinecap="round"
        strokeDasharray={`${circ * 0.16} ${circ}`}
        strokeDashoffset={-circ * 0.60}
        transform="rotate(-90)"
      />
      {/* 12-bit Sequence arc (muted sage) */}
      <circle
        r={r}
        fill="none"
        stroke={SD_PALETTE.mint}
        strokeWidth={5.5}
        strokeLinecap="round"
        strokeDasharray={`${circ * 0.19} ${circ}`}
        strokeDashoffset={-circ * 0.79}
        transform="rotate(-90)"
      />
      <text
        y={-12}
        textAnchor="middle"
        fill={SD_PALETTE.hero}
        fontSize={21}
        fontWeight={800}
        letterSpacing="0.04em"
      >
        SNOWFLAKE
      </text>
      <text
        y={12}
        textAnchor="middle"
        fill={SD_PALETTE.amber}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={14}
        fontWeight={700}
      >
        41b TS · 10b ID · 12b
      </text>
      <text
        y={35}
        textAnchor="middle"
        fill={SD_PALETTE.muted}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={14}
        fontWeight={600}
      >
        {`#73920${String(seqTick).padStart(4, "0")}`}
      </text>
    </g>
  );
};

/** Minimal open optical queue rail for Offline Messages + Push Trigger (zero chunky boxes!) */
const OfflineQueueTrack: React.FC<{
  cx: number;
  cy: number;
  sec: number;
  opacity?: number;
}> = ({ cx, cy, sec, opacity = 1 }) => {
  if (opacity <= 0.01) return null;
  const halfW = 155;

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={opacity}>
      <circle r={115} fill={SD_PALETTE.amber} opacity={0.05} />
      {/* Open double hairline rails */}
      <line x1={-halfW} y1={-22} x2={halfW} y2={-22} stroke={SD_PALETTE.amber} strokeOpacity={0.55} strokeWidth={1.6} />
      <line x1={-halfW} y1={22} x2={halfW} y2={22} stroke={SD_PALETTE.amber} strokeOpacity={0.55} strokeWidth={1.6} />
      {/* Open bracket end-caps */}
      <path d={`M ${-halfW} -22 L ${-halfW - 10} 0 L ${-halfW} 22`} fill="none" stroke={SD_PALETTE.amber} strokeOpacity={0.55} strokeWidth={1.6} />
      <path d={`M ${halfW} -22 L ${halfW + 10} 0 L ${halfW} 22`} fill="none" stroke={SD_PALETTE.amber} strokeOpacity={0.55} strokeWidth={1.6} />
      {/* 5 queued message orbs gliding along the rail */}
      {Array.from({ length: 5 }, (_, idx) => {
        const t = ((sec * 0.45 + idx / 5) % 1 + 1) % 1;
        const x = interpolate(t, [0, 1], [-halfW + 24, halfW - 24]);
        const edgeFade = Math.min(1, t * 5, (1 - t) * 5);
        return (
          <g key={idx} opacity={edgeFade}>
            <circle cx={x} cy={0} r={11} fill={SD_PALETTE.amber} opacity={0.18} />
            <circle cx={x} cy={0} r={6} fill={SD_PALETTE.amber} />
            <circle cx={x} cy={0} r={2.6} fill={SD_PALETTE.hero} />
          </g>
        );
      })}
      <text
        y={50}
        textAnchor="middle"
        fill={SD_PALETTE.hero}
        fontSize={22}
        fontWeight={800}
        letterSpacing="0.03em"
      >
        OFFLINE QUEUE · PUSH
      </text>
      <text
        y={75}
        textAnchor="middle"
        fill={SD_PALETTE.amber}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={16}
        fontWeight={700}
      >
        APNs / FCM WAKE · SYNC ON RECONNECT
      </text>
    </g>
  );
};

const DesignChatSystemScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 14);
  const bRouting = beatRange(beats, "ws_routing", 14, 22);
  const bStorage = beatRange(beats, "storage_sync", 36, 18);
  const bTrade = beatRange(beats, "tradeoffs", 54, 16);

  const credit =
    manifest?.credits?.[0]?.display_text || "WhatsApp / Discord Chat Architecture · Alex Xu";

  // High-level stage transitions
  const inRouting = sec >= bRouting.start && sec < bStorage.start;
  const inStorage = sec >= bStorage.start && sec < bTrade.start;
  const inTradeoffs = sec >= bTrade.start;

  const stageFade = 1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec);
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.75, sec);

  // Act 1 -> Act 2 transitions
  const routingEnter = smooth(bRouting.start, bRouting.start + 1.0, sec);
  const storageEnter = smooth(bStorage.start, bStorage.start + 0.9, sec);
  const routingActive = routingEnter * (1 - storageEnter);

  // Act 2 sub-phases: Live Redis lookup + RPC hop -> Offline Queue + Push fallback
  const rpcActive =
    smooth(bRouting.start + bRouting.dur * 0.24, bRouting.start + bRouting.dur * 0.34, sec) *
    (1 - smooth(bRouting.start + bRouting.dur * 0.68, bRouting.start + bRouting.dur * 0.76, sec)) *
    (1 - storageEnter);
  const offlineMode =
    smooth(bRouting.start + bRouting.dur * 0.68, bRouting.start + bRouting.dur * 0.78, sec) *
    (1 - storageEnter);

  // Act 3 sub-phases: Snowflake + LSM write path -> Media S3/CDN bypass arc
  const mediaBypass =
    smooth(bStorage.start + bStorage.dur * 0.44, bStorage.start + bStorage.dur * 0.56, sec) *
    stageFade;

  // Dynamic Header Copy synced to active beat & sub-phase
  let headerEyebrow = "SYSTEM DESIGN · REAL-TIME MESSAGING";
  let headerTitle = "Design a Chat System";
  let headerSub = "100B messages/day across stateful servers — sub-50ms delivery";
  let headerAccent = SD_PALETTE.cyan;

  if (inRouting) {
    if (offlineMode < 0.4) {
      headerEyebrow = "ROUTING · WEBSOCKET GATEWAYS";
      headerTitle = "Redis Session Discovery";
      headerSub = "Pin full-duplex sockets · lookup user → gateway in RAM · hop over RPC";
      headerAccent = SD_PALETTE.mint;
    } else {
      headerEyebrow = "DELIVERY · OFFLINE FALLBACK";
      headerTitle = "Queue & Wake via Push";
      headerSub = "Disconnected recipient? Persist to offline queue + trigger APNs / FCM";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (inStorage) {
    if (mediaBypass < 0.4) {
      headerEyebrow = "DURABILITY · ORDERING & WRITE PATH";
      headerTitle = "Snowflake IDs + LSM-Tree";
      headerSub = "64-bit time-ordered keys append sequentially to Cassandra / ScyllaDB";
      headerAccent = SD_PALETTE.amber;
    } else {
      headerEyebrow = "MEDIA PLANE · ZERO GATEWAY BLOAT";
      headerTitle = "Object Storage + CDN Bypass";
      headerSub = "Upload photos & video via pre-signed URLs · send only lightweight links";
      headerAccent = SD_PALETTE.cyan;
    }
  } else if (inTradeoffs) {
    headerEyebrow = "INTERVIEW TRADEOFF · DELIVERY TOPOLOGY";
    headerTitle = "Match Strategy to Room Size";
    headerSub = "Separate 1-to-1, small groups, mega channels & presence heartbeats";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient background glow shifts calmly with active narrative phase
  const bgAccent =
    offlineMode > 0.35
      ? SD_PALETTE.amber
      : inRouting
      ? SD_PALETTE.mint
      : inStorage
      ? mediaBypass > 0.45
        ? SD_PALETTE.cyan
        : SD_PALETTE.amber
      : inTradeoffs
      ? SD_PALETTE.amber
      : SD_PALETTE.cyan;

  // Semantic keyword tinting for kinetic captions
  const captionAccent = /offline|push|snowflake|ttl|heartbeat|tradeoff|fan-out/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /redis|websocket|rpc|lsm|cassandra|scylladb|fifty|milliseconds/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /cdn|object|pre-signed|cursor|pull-based|gateway/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : /billion|simultaneously/i.test(activeCaption)
    ? SD_PALETTE.coral
    : SD_PALETTE.hero;

  // Node coordinates (spacious 1080x1920 vertical layout, zero collisions)
  const aliceX = 210;
  const aliceY = 435;
  const bobX = 870;
  const bobY = 435;

  const gw1X = 210;
  const gw1Y = 835;
  const gw4X = 870;
  const gw4Y = 835;

  const redisX = 540;
  const redisY = 620;

  const queueX = 540;
  const queueY = 1205;

  const snowX = 540;
  const snowY = 700;
  const lsmX = 540;
  const lsmY = 1155;
  const cdnX = 870;
  const cdnY = 795;

  const bobOnline = offlineMode < 0.45;

  // Live Redis ring progress & telemetry
  const redisProgress =
    offlineMode > 0.4
      ? 0.25
      : smooth(bRouting.start + 1.2, bRouting.start + 3.2, sec) * 0.996;
  const redisRingColor = offlineMode > 0.4 ? SD_PALETTE.coral : SD_PALETTE.amber;
  const redisSublabel = offlineMode > 0.4 ? "bob → OFFLINE" : "bob → gw-4";
  const redisProgressLabel = offlineMode > 0.4 ? "TTL EXPIRED" : "RAM · 0.3 ms";

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.10}>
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
          {/* -----------------------------------------------------------------
              ACT 1: DISCOVERY GAP (GW-1 ... GW-2 ... GW-3 ... GW-4)
             ----------------------------------------------------------------- */}
          {routingEnter < 0.98 && (
            <g opacity={1 - routingEnter}>
              {/* Subtle ghosted intermediate fleet gateways */}
              <g opacity={0.28}>
                <circle cx={430} cy={835} r={40} fill="none" stroke={SD_PALETTE.muted} strokeWidth={1.3} strokeDasharray="4 6" />
                <text x={430} y={840} textAnchor="middle" fill={SD_PALETTE.muted} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={15} fontWeight={700}>
                  GW 2
                </text>
                <circle cx={650} cy={835} r={40} fill="none" stroke={SD_PALETTE.muted} strokeWidth={1.3} strokeDasharray="4 6" />
                <text x={650} y={840} textAnchor="middle" fill={SD_PALETTE.muted} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={15} fontWeight={700}>
                  GW 3
                </text>
              </g>

              {/* Dashed unresolved routing question arc between GW-1 and GW-4 */}
              <path
                d={`M ${gw1X + 68} ${gw1Y - 26} C 380 650, 700 650, ${gw4X - 68} ${gw4Y - 26}`}
                fill="none"
                stroke={SD_PALETTE.coral}
                strokeOpacity={0.55}
                strokeWidth={2.2}
                strokeDasharray="10 10"
              />
              {/* Floating open telemetry in center */}
              <g transform="translate(540, 678)">
                <circle r={54} fill="rgba(10, 12, 16, 0.90)" stroke={SD_PALETTE.coral} strokeOpacity={0.68} strokeWidth={1.8} strokeDasharray="5 6" />
                <text y={-6} textAnchor="middle" fill={SD_PALETTE.coral} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={22} fontWeight={800}>
                  WHERE?
                </text>
                <text y={18} textAnchor="middle" fill={SD_PALETTE.muted} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={15} fontWeight={700}>
                  {"< 50 ms"}
                </text>
              </g>

              {/* Alice -> GW 1 and Bob <-> GW 4 full-duplex WebSocket links */}
              <PhotonConduit
                p0={[aliceX - 18, aliceY + 62]}
                p1={[aliceX - 42, 610]}
                p2={[gw1X - 42, 690]}
                p3={[gw1X - 18, gw1Y - 70]}
                color={SD_PALETTE.cyan}
                count={5}
                speed={0.65}
                sec={sec}
              />
              <PhotonConduit
                p0={[gw1X + 18, gw1Y - 70]}
                p1={[gw1X + 42, 690]}
                p2={[aliceX + 42, 610]}
                p3={[aliceX + 18, aliceY + 62]}
                color={SD_PALETTE.cyan}
                count={3}
                speed={0.52}
                sec={sec}
                opacity={0.6}
              />
              <PhotonConduit
                p0={[bobX - 18, bobY + 62]}
                p1={[bobX - 42, 610]}
                p2={[gw4X - 42, 690]}
                p3={[gw4X - 18, gw4Y - 70]}
                color={SD_PALETTE.cyan}
                count={3}
                speed={0.52}
                sec={sec}
                opacity={0.6}
              />
              <PhotonConduit
                p0={[gw4X + 18, gw4Y - 70]}
                p1={[gw4X + 42, 690]}
                p2={[bobX + 42, 610]}
                p3={[bobX + 18, bobY + 62]}
                color={SD_PALETTE.cyan}
                count={4}
                speed={0.6}
                sec={sec}
              />

              {/* Act 1 Leader Callouts */}
              <LeaderCallout
                targetX={gw1X + 12}
                targetY={gw1Y + 72}
                labelX={315}
                labelY={1080}
                badge="STATEFUL WS"
                caption="Pinned TCP socket"
                color={SD_PALETTE.cyan}
                align="left"
                opacity={smooth(bPrompt.start + 1.8, bPrompt.start + 3.0, sec)}
              />
              <LeaderCallout
                targetX={576}
                targetY={718}
                labelX={745}
                labelY={1080}
                badge="< 50ms SLA"
                caption="100B msgs/day scale"
                color={SD_PALETTE.coral}
                align="right"
                opacity={smooth(bPrompt.start + 4.2, bPrompt.start + 5.5, sec)}
              />
            </g>
          )}

          {/* -----------------------------------------------------------------
              ACT 2: STATEFUL WEBSOCKET + REDIS SESSION MAP + OFFLINE FALLBACK
             ----------------------------------------------------------------- */}
          {routingActive > 0.01 && (
            <g opacity={routingActive}>
              {/* 1. Alice -> Gateway 1 full-duplex WebSocket stream */}
              <PhotonConduit
                p0={[aliceX - 14, aliceY + 62]}
                p1={[aliceX - 36, 615]}
                p2={[gw1X - 36, 695]}
                p3={[gw1X - 14, gw1Y - 70]}
                color={SD_PALETTE.cyan}
                count={6}
                speed={0.82}
                sec={sec}
              />
              <PhotonConduit
                p0={[gw1X + 14, gw1Y - 70]}
                p1={[gw1X + 36, 695]}
                p2={[aliceX + 36, 615]}
                p3={[aliceX + 14, aliceY + 62]}
                color={SD_PALETTE.cyan}
                count={3}
                speed={0.55}
                sec={sec}
                opacity={0.45}
              />

              {/* 2. Gateway 1 -> Redis Session Map RAM lookup arc */}
              <PhotonConduit
                p0={[gw1X + 54, gw1Y - 46]}
                p1={[335, 710]}
                p2={[395, 650]}
                p3={[redisX - 102, redisY + 24]}
                color={SD_PALETTE.amber}
                count={5}
                speed={0.95}
                sec={sec}
                strokeWidth={2.6}
              />

              {/* 3. Live Online Delivery: GW-1 -> GW-4 internal RPC arc + GW-4 -> Bob WS */}
              {rpcActive > 0.01 && (
                <g opacity={rpcActive}>
                  <PhotonConduit
                    p0={[gw1X + 68, gw1Y + 12]}
                    p1={[390, 955]}
                    p2={[690, 955]}
                    p3={[gw4X - 68, gw4Y + 12]}
                    color={SD_PALETTE.mint}
                    count={8}
                    speed={1.08}
                    sec={sec}
                    strokeWidth={3.0}
                    particleRadius={7.5}
                  />
                  {/* Fast WS push up from Gateway 4 to Bob */}
                  <PhotonConduit
                    p0={[gw4X, gw4Y - 70]}
                    p1={[gw4X + 26, 690]}
                    p2={[bobX + 26, 610]}
                    p3={[bobX, bobY + 62]}
                    color={SD_PALETTE.mint}
                    count={7}
                    speed={1.12}
                    sec={sec}
                    strokeWidth={3.0}
                  />
                </g>
              )}

              {/* Subtle dim broken socket line when Bob goes offline */}
              {offlineMode > 0.05 && (
                <line
                  x1={gw4X}
                  y1={gw4Y - 72}
                  x2={bobX}
                  y2={bobY + 66}
                  stroke={SD_PALETTE.coral}
                  strokeOpacity={0.28 * offlineMode}
                  strokeWidth={2}
                  strokeDasharray="6 12"
                />
              )}

              {/* 4. Offline Fallback: GW-1 -> Offline Queue -> Push Notification arc to Bob */}
              {offlineMode > 0.01 && (
                <g opacity={offlineMode}>
                  {/* GW-1 drops message into Offline Queue */}
                  <PhotonConduit
                    p0={[gw1X + 32, gw1Y + 64]}
                    p1={[265, 1085]}
                    p2={[315, 1190]}
                    p3={[queueX - 166, queueY]}
                    color={SD_PALETTE.coral}
                    count={6}
                    speed={0.85}
                    sec={sec}
                    strokeWidth={2.6}
                  />
                  {/* Offline Queue fires Push Notification arc sweeping up to Bob */}
                  <PhotonConduit
                    p0={[queueX + 166, queueY]}
                    p1={[895, 1170]}
                    p2={[995, 815]}
                    p3={[bobX + 54, bobY + 24]}
                    color={SD_PALETTE.amber}
                    count={6}
                    speed={0.82}
                    sec={sec}
                    dashed
                    strokeWidth={2.6}
                  />
                  <OfflineQueueTrack cx={queueX} cy={queueY} sec={sec} opacity={offlineMode} />
                </g>
              )}

              {/* Redis Concentric Ring Node (center) */}
              <ConcentricRingNode
                cx={redisX}
                cy={redisY}
                radius={96}
                label="REDIS MAP"
                sublabel={redisSublabel}
                ringColor={redisRingColor}
                progress={redisProgress}
                progressLabel={redisProgressLabel}
                pulse={offlineMode > 0.4 ? 0.6 : 0.35 + 0.35 * Math.sin(sec * 4)}
                opacity={routingActive}
                scale={0.88 + 0.12 * routingActive}
              />

              {/* Act 2 Leader Callouts */}
              <LeaderCallout
                targetX={redisX - 96}
                targetY={redisY - 12}
                labelX={318}
                labelY={565}
                badge="0.3ms RAM"
                caption="user_id → gateway_id"
                color={SD_PALETTE.amber}
                align="left"
                opacity={smooth(bRouting.start + 1.0, bRouting.start + 2.2, sec) * (1 - offlineMode)}
              />
              <LeaderCallout
                targetX={640}
                targetY={936}
                labelX={745}
                labelY={1085}
                badge="DIRECT RPC"
                caption="GW-1 → GW-4 · 14ms"
                color={SD_PALETTE.mint}
                align="right"
                opacity={rpcActive}
              />
              <LeaderCallout
                targetX={queueX - 150}
                targetY={queueY + 14}
                labelX={335}
                labelY={1355}
                badge="OFFLINE Q"
                caption="Queued + APNs/FCM"
                color={SD_PALETTE.amber}
                align="left"
                opacity={offlineMode}
              />
            </g>
          )}

          {/* -----------------------------------------------------------------
              ACT 3: SNOWFLAKE ID + LSM-TREE STORE + MEDIA S3/CDN BYPASS
             ----------------------------------------------------------------- */}
          {storageEnter > 0.01 && (
            <g opacity={storageEnter}>
              {/* 1. Control/Text Plane: Alice -> GW-1 -> Snowflake ID -> Cassandra LSM-Tree */}
              <PhotonConduit
                p0={[aliceX, aliceY + 62]}
                p1={[aliceX, 610]}
                p2={[gw1X, 695]}
                p3={[gw1X, gw1Y - 70]}
                color={SD_PALETTE.cyan}
                count={5}
                speed={0.75}
                sec={sec}
              />
              <PhotonConduit
                p0={[gw1X + 66, gw1Y - 26]}
                p1={[345, 790]}
                p2={[395, 718]}
                p3={[snowX - 80, snowY + 10]}
                color={SD_PALETTE.amber}
                count={5}
                speed={0.82}
                sec={sec}
                strokeWidth={2.6}
              />
              <PhotonConduit
                p0={[snowX, snowY + 82]}
                p1={[snowX, 910]}
                p2={[lsmX, 1005]}
                p3={[lsmX, lsmY - 62]}
                color={SD_PALETTE.mint}
                count={7}
                speed={0.92}
                sec={sec}
                strokeWidth={3.0}
              />

              {/* Subtle Partition Key label along LSM ingest spine */}
              <g transform="translate(540, 945)" opacity={0.92}>
                <rect x={-114} y={-15} width={228} height={28} rx={4} fill="rgba(10,12,16,0.92)" stroke={SD_PALETTE.mint} strokeOpacity={0.45} strokeWidth={1.2} />
                <text y={4} textAnchor="middle" fill={SD_PALETTE.mint} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={15} fontWeight={700}>
                  PARTITION: chat_id
                </text>
              </g>

              {/* Snowflake 64-bit Optical Ring */}
              <SnowflakeRingNode cx={snowX} cy={snowY} sec={sec} opacity={storageEnter} />

              {/* Write-Heavy LSM-Tree Store (Cassandra / ScyllaDB) */}
              <DatabaseDiscNode
                cx={lsmX}
                cy={lsmY}
                label="CASSANDRA · LSM-TREE"
                cpuPct={14}
                statusText="APPEND · chat_id"
                sec={sec}
                opacity={storageEnter}
              />

              {/* 2. Media Data Plane Bypass (Photos & Videos skip Chat Gateways!) */}
              {mediaBypass > 0.01 && (
                <g opacity={mediaBypass}>
                  {/* Direct Alice -> Object Storage / CDN arc curving cleanly over Snowflake */}
                  <PhotonConduit
                    p0={[aliceX + 60, aliceY - 6]}
                    p1={[455, 345]}
                    p2={[740, 520]}
                    p3={[cdnX - 66, cdnY - 66]}
                    color={SD_PALETTE.cyan}
                    count={7}
                    speed={0.86}
                    sec={sec}
                    strokeWidth={3.0}
                    particleRadius={7.5}
                  />
                  {/* Fast Edge CDN -> Bob media delivery stream */}
                  <PhotonConduit
                    p0={[cdnX + 12, cdnY - 84]}
                    p1={[cdnX + 38, 635]}
                    p2={[bobX + 38, 565]}
                    p3={[bobX + 12, bobY + 62]}
                    color={SD_PALETTE.cyan}
                    count={6}
                    speed={1.05}
                    sec={sec}
                    strokeWidth={3.0}
                  />
                  {/* Tiny dashed URL pointer metadata from CDN to LSM store */}
                  <PhotonConduit
                    p0={[cdnX - 68, cdnY + 46]}
                    p1={[735, 960]}
                    p2={[675, 1080]}
                    p3={[lsmX + 76, lsmY - 12]}
                    color={SD_PALETTE.muted}
                    count={2}
                    speed={0.5}
                    sec={sec}
                    dashed
                    strokeWidth={1.6}
                    particleRadius={4.5}
                    opacity={0.75}
                  />

                  {/* Iconic S3 + Edge CDN Ring Node */}
                  <ConcentricRingNode
                    cx={cdnX}
                    cy={cdnY}
                    radius={78}
                    label="S3 + CDN"
                    sublabel="PRE-SIGNED"
                    ringColor={SD_PALETTE.cyan}
                    progress={0.92}
                    progressLabel="MEDIA BYPASS"
                    pulse={0.3 + 0.3 * Math.sin(sec * 3.5)}
                    opacity={mediaBypass}
                  />
                </g>
              )}

              {/* Act 3 Leader Callouts */}
              <LeaderCallout
                targetX={snowX - 74}
                targetY={snowY - 18}
                labelX={325}
                labelY={585}
                badge="64-BIT ID"
                caption="Causal time order"
                color={SD_PALETTE.amber}
                align="left"
                opacity={smooth(bStorage.start + 0.8, bStorage.start + 1.8, sec)}
              />
              <LeaderCallout
                targetX={lsmX - 72}
                targetY={lsmY + 12}
                labelX={330}
                labelY={1275}
                badge="LSM APPEND"
                caption="Sequential disk writes"
                color={SD_PALETTE.mint}
                align="left"
                opacity={smooth(bStorage.start + 2.2, bStorage.start + 3.4, sec)}
              />
              <LeaderCallout
                targetX={cdnX}
                targetY={cdnY + 84}
                labelX={760}
                labelY={1045}
                badge="MEDIA BYPASS"
                caption="Skip chat servers"
                color={SD_PALETTE.cyan}
                align="right"
                opacity={mediaBypass}
              />
            </g>
          )}

          {/* -----------------------------------------------------------------
              SHARED PERSISTENT ANCHOR NODES (Alice, Bob, Gateway 1, Gateway 4)
             ----------------------------------------------------------------- */}
          <UserEndpointNode
            cx={aliceX}
            cy={aliceY}
            name="ALICE"
            sublabel="ONLINE · WS"
            accent={SD_PALETTE.cyan}
            online={true}
            sec={sec}
          />
          <UserEndpointNode
            cx={bobX}
            cy={bobY}
            name="BOB"
            sublabel={bobOnline ? "ONLINE · WS" : "OFFLINE"}
            accent={bobOnline ? SD_PALETTE.cyan : SD_PALETTE.coral}
            online={bobOnline}
            sec={sec}
            pushPulse={offlineMode}
          />
          <GatewayHubNode
            cx={gw1X}
            cy={gw1Y}
            label="GW · 1"
            sublabel="STATEFUL WS"
            accent={SD_PALETTE.cyan}
            sec={sec}
            active={1}
          />
          <GatewayHubNode
            cx={gw4X}
            cy={gw4Y}
            label="GW · 4"
            sublabel={bobOnline ? "STATEFUL WS" : "IDLE"}
            accent={bobOnline ? SD_PALETTE.mint : SD_PALETTE.muted}
            sec={sec}
            active={bobOnline ? 1 : 0.2}
            opacity={1 - storageEnter}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN HAIRLINE TRADEOFF SUMMARY (ZERO CHUNKY CARDS/BOXES!)
         =================================================================== */}
      {tradeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 368,
            left: 78,
            right: 78,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 44,
          }}
        >
          {/* Row 1: 1-to-1 Chat */}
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
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.mint,
                  boxShadow: "0 0 12px rgba(110, 211, 166, 0.45)",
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
                1-to-1 Chat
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
                DIRECT GW HOP
              </span>
            </div>
            <div style={{ fontSize: 26, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Sub-50ms p99</strong> (Redis lookup + RPC) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Stateful sockets</strong> to drain on deploy
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(110, 211, 166, 0.88)",
                paddingLeft: 30,
              }}
            >
              Best for: private DMs, 2-party encrypted streams
            </div>
          </div>

          {/* Row 2: Small Group */}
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
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.amber,
                  boxShadow: "0 0 12px rgba(230, 199, 122, 0.45)",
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
                Small Group (≤ 500)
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
                INBOX FAN-OUT
              </span>
            </div>
            <div style={{ fontSize: 26, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Instant reads</strong> (per-member inbox copy) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− N× write fan-out</strong> on send
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(230, 199, 122, 0.88)",
                paddingLeft: 30,
              }}
            >
              Best for: WhatsApp groups, team channels
            </div>
          </div>

          {/* Row 3: Mega Channels */}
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
                  width: 14,
                  height: 14,
                  borderRadius: "50%",
                  backgroundColor: SD_PALETTE.cyan,
                  boxShadow: "0 0 12px rgba(147, 197, 232, 0.45)",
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
                Mega Channels (100K+)
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 700,
                  color: SD_PALETTE.bg,
                  backgroundColor: SD_PALETTE.cyan,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                PULL CURSOR SYNC
              </span>
            </div>
            <div style={{ fontSize: 26, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Zero fan-out storm</strong> (read by{" "}
              <code style={{ fontFamily: "Menlo, Monaco, 'SF Mono', monospace", color: SD_PALETTE.cyan }}>
                last_seq_id
              </code>
              ) · <strong style={{ color: SD_PALETTE.coral }}>− Higher read load</strong>
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(147, 197, 232, 0.88)",
                paddingLeft: 30,
              }}
            >
              Best for: Discord guilds, broadcast rooms
            </div>
          </div>

          {/* Presence Heartbeat Summary Line */}
          <div
            style={{
              borderTop: "1px solid rgba(148, 163, 184, 0.24)",
              paddingTop: 26,
              textAlign: "center",
              fontSize: 26,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.42,
            }}
          >
            Track online status with a{" "}
            <span style={{ color: SD_PALETTE.amber }}>30s Presence Heartbeat TTL</span>{" "}
            — avoid flapping on brief drops.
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

export default DesignChatSystemScene;
