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

const DesignNewsFeedScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 14);
  const bFanout = beatRange(beats, "fanout_write", 14, 19);
  const bCeleb = beatRange(beats, "celebrity_hybrid", 33, 23);
  const bTrade = beatRange(beats, "tradeoffs", 56, 14);

  const credit =
    manifest?.credits?.[0]?.display_text ||
    "Twitter / Meta Feed Architecture · Kleppmann (DDIA Ch. 1)";

  // Stage transitions
  const inTradeoffs = sec >= bTrade.start;
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.8, sec);
  const stageFade = 1 - smooth(bTrade.start - 0.1, bTrade.start + 0.6, sec);

  // Beat 1 -> Beat 2: Slow DB Join fades into Kafka Fan-out on Write
  const fanoutEnter = smooth(bFanout.start, bFanout.start + 1.1, sec);
  const promptVis = 1 - fanoutEnter;
  const readHitVis = smooth(bFanout.start + bFanout.dur * 0.52, bFanout.start + bFanout.dur * 0.66, sec);

  // Beat 3 sub-phases: Celebrity 100M storm -> Champagne-gold Hybrid Read-Merge Prism
  const stormEnter = smooth(bCeleb.start, bCeleb.start + 0.9, sec);
  const hybridStart = bCeleb.start + bCeleb.dur * 0.48;
  const hybridEnter = smooth(hybridStart, hybridStart + 1.1, sec);
  const stormActive = stormEnter * (1 - hybridEnter);

  // Beat 2+3A shared fan-out stage fades out when Hybrid split-architecture enters
  const linearFanoutVis = fanoutEnter * (1 - hybridEnter);

  // Live telemetry for Beat 1 DB
  const joinSpike = smooth(bPrompt.start + 2.0, bPrompt.start + 6.5, sec);
  const dbCpu =
    sec < bFanout.start
      ? 24 + 75 * joinSpike
      : interpolate(fanoutEnter, [0, 1], [99, 7]);
  const dbStatus =
    dbCpu >= 75 ? "3,800 ms · JOIN MELTDOWN" : "4 ms · ASYNC PERSIST";

  // Follower Redis ring metrics (Beat 2 healthy sage -> Beat 3A crimson storm)
  const followerFill = smooth(bFanout.start + 2.0, bFanout.start + 5.2, sec);
  const redisRingColor = stormActive > 0.25 ? SD_PALETTE.coral : SD_PALETTE.mint;
  const redisSub = stormActive > 0.25 ? "HOT-KEY STORM" : "5 ms · RAM";
  const redisProgLbl = stormActive > 0.25 ? "LAG 4m 12s" : "PRECOMPUTED";

  // Dynamic editorial header synced to each beat
  let headerEyebrow = "SYSTEM DESIGN · NEWS FEED";
  let headerTitle = "500M-User Home Feed";
  let headerSub = "Joining every follow on each load melts your database under read spikes";
  let headerAccent = SD_PALETTE.coral;

  if (sec >= bFanout.start && sec < bCeleb.start) {
    headerEyebrow = "PATTERN · FAN-OUT ON WRITE";
    headerTitle = "Precompute Every Timeline";
    headerSub = "Async Kafka workers push post IDs straight into each follower's Redis list";
    headerAccent = SD_PALETTE.mint;
  } else if (sec >= bCeleb.start && sec < bTrade.start) {
    if (hybridEnter < 0.35) {
      headerEyebrow = "FAILURE MODE · CELEBRITY TRAP";
      headerTitle = "100M-Follower Write Storm";
      headerSub = "Writing to 100M Redis lists triggers a hot-key storm and minutes of lag";
      headerAccent = SD_PALETTE.coral;
    } else {
      headerEyebrow = "ARCHITECTURE · HYBRID FAN-OUT";
      headerTitle = "Push Normal · Pull Celebrities";
      headerSub = "Skip celebrity fan-out — merge precomputed timeline + latest celebrity posts on read";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (inTradeoffs) {
    headerEyebrow = "INTERVIEW TRADEOFF · FEED ARCHITECTURE";
    headerTitle = "Write Fan-out vs. Read Merge";
    headerSub = "Balance 5ms read speed against write amplification at global scale";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient background glow follows active system state (subtle matte editorial)
  const bgAccent =
    stormActive > 0.25 || (sec < bFanout.start && sec > 2.5)
      ? SD_PALETTE.coral
      : hybridEnter > 0.3 || inTradeoffs
      ? SD_PALETTE.amber
      : SD_PALETTE.mint;

  // Keyword color accents for kinetic captions
  const captionAccent = /melts|seconds|spikes|storm|lag|trap|amplification|slower/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /hybrid|celebrity|celebrities|merge|tradeoff|global/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /redis|five-millisecond|ram|precomputed|fan-out/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /kafka|workers|asynchronous|pull/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  // Stage node geometry (1080 x 1920 vertical canvas, generous spacing)
  const cx = 540;
  const topNodeY = 430;
  const kafkaY = 690;
  const followerCenterY = 1015;
  const followerSideY = 1050;
  const dbY = 1310;

  // Hybrid Split Geometry (Beat 3B)
  const normalX = 270;
  const celebX = 810;
  const hybridTopY = 440;
  const hybridMidY = 690;
  const hybridCacheY = 935;
  const prismX = 540;
  const prismY = 1205;

  const followerNodes = [
    { x: 215, y: followerSideY, r: 78, label: "USER A", speed: 0.92 },
    { x: 540, y: followerCenterY, r: 88, label: "USER B", speed: 1.05 },
    { x: 865, y: followerSideY, r: 78, label: "USER C", speed: 0.96 },
  ];

  // Subtle vibration offset during celebrity storm
  const stormShake = stormActive > 0.2 ? Math.sin(sec * 42) * 3.5 * stormActive : 0;

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.095}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          LIVE FLUID ARCHITECTURE STAGE (Beats 1–3) — ZERO CHUNKY BOXES
         =================================================================== */}
      {stageFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: stageFade }}
        >
          {/* ===============================================================
              BEAT 1: NAIVE READ-TIME JOIN MELTDOWN (500M Users -> DB Join)
             =============================================================== */}
          {promptVis > 0.01 && (
            <g opacity={promptVis}>
              {/* Crimson read-spike conduits slamming directly into the DB */}
              <PhotonConduit
                p0={[cx - 115, topNodeY + 46]}
                p1={[cx - 265, 725]}
                p2={[cx - 220, 1020]}
                p3={[cx - 58, dbY - 58]}
                color={SD_PALETTE.coral}
                count={10}
                speed={0.82}
                sec={sec}
              />
              <PhotonConduit
                p0={[cx, topNodeY + 60]}
                p1={[cx, 745]}
                p2={[cx, 1025]}
                p3={[cx, dbY - 58]}
                color={SD_PALETTE.coral}
                count={12}
                speed={0.95}
                sec={sec}
              />
              <PhotonConduit
                p0={[cx + 115, topNodeY + 46]}
                p1={[cx + 265, 725]}
                p2={[cx + 220, 1020]}
                p3={[cx + 58, dbY - 58]}
                color={SD_PALETTE.coral}
                count={10}
                speed={0.86}
                sec={sec}
              />

              {/* Central Join-Scan Bottleneck Reticle (SELECT * JOIN follows) */}
              <g transform={`translate(${cx}, 870)`}>
                <circle r={118} fill={SD_PALETTE.coral} opacity={0.07 + 0.04 * Math.sin(sec * 7)} />
                <circle
                  r={96}
                  fill="rgba(10, 12, 16, 0.88)"
                  stroke={SD_PALETTE.coral}
                  strokeOpacity={0.62}
                  strokeWidth={2}
                  strokeDasharray="8 8"
                  transform={`rotate(${sec * 24})`}
                />
                <circle
                  r={72}
                  fill="none"
                  stroke={SD_PALETTE.coral}
                  strokeOpacity={0.35}
                  strokeWidth={1.4}
                  strokeDasharray="4 10"
                  transform={`rotate(${-sec * 36})`}
                />
                {/* Cross-table join intersection arcs */}
                <circle cx={-26} cy={-6} r={24} fill="none" stroke={SD_PALETTE.coral} strokeWidth={1.8} strokeOpacity={0.75} />
                <circle cx={26} cy={-6} r={24} fill="none" stroke={SD_PALETTE.cyan} strokeWidth={1.8} strokeOpacity={0.65} />
                <text
                  y={-1}
                  textAnchor="middle"
                  fill={SD_PALETTE.hero}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={16}
                  fontWeight={800}
                >
                  JOIN
                </text>
                <text
                  y={42}
                  textAnchor="middle"
                  fill={SD_PALETTE.coral}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={16}
                  fontWeight={700}
                >
                  POSTS ⋈ FOLLOWS
                </text>
              </g>

              {/* Top Readers Constellation Ring */}
              <g transform={`translate(${cx}, ${topNodeY})`}>
                <circle r={78} fill={SD_PALETTE.cyan} opacity={0.07} />
                <circle
                  r={60}
                  fill="rgba(14, 18, 28, 0.90)"
                  stroke="rgba(147, 197, 232, 0.42)"
                  strokeWidth={1.8}
                  strokeDasharray="5 7"
                />
                {Array.from({ length: 10 }, (_, k) => {
                  const a = (k / 10) * Math.PI * 2 + sec * 0.4;
                  return (
                    <circle
                      key={k}
                      cx={Math.cos(a) * 60}
                      cy={Math.sin(a) * 60}
                      r={4.2}
                      fill={SD_PALETTE.hero}
                      opacity={0.82}
                    />
                  );
                })}
                <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={22} fontWeight={800}>
                  HOME LOADS
                </text>
                <text
                  y={22}
                  textAnchor="middle"
                  fill={SD_PALETTE.cyan}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={17}
                  fontWeight={700}
                >
                  500M USERS
                </text>
              </g>

              {/* Bottom Database Disc under Join Meltdown */}
              <DatabaseDiscNode
                cx={cx}
                cy={dbY}
                label="POSTS · FOLLOWS DB"
                cpuPct={dbCpu}
                statusText={dbStatus}
                sec={sec}
              />

              {/* Leader callouts */}
              <LeaderCallout
                targetX={cx + 96}
                targetY={870}
                labelX={795}
                labelY={800}
                badge="O(K) SCAN"
                caption="Sorted on every load"
                color={SD_PALETTE.coral}
                align="right"
                opacity={smooth(bPrompt.start + 1.8, bPrompt.start + 3.0, sec)}
              />
              <LeaderCallout
                targetX={cx - 74}
                targetY={dbY - 10}
                labelX={285}
                labelY={1205}
                badge="p99 3,800ms"
                caption="DB melts on spikes"
                color={SD_PALETTE.coral}
                align="left"
                opacity={smooth(bPrompt.start + 3.4, bPrompt.start + 4.8, sec)}
              />
            </g>
          )}

          {/* ===============================================================
              BEAT 2 (FAN-OUT ON WRITE) + BEAT 3A (CELEBRITY 100M STORM)
             =============================================================== */}
          {linearFanoutVis > 0.01 && (
            <g opacity={linearFanoutVis}>
              {/* Author / Celebrity -> Kafka conduit */}
              <PhotonConduit
                p0={[cx, topNodeY + 66]}
                p1={[cx, 540]}
                p2={[cx, 575]}
                p3={[cx, kafkaY - 64]}
                color={stormActive > 0.25 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                count={stormActive > 0.25 ? 8 : 3}
                speed={stormActive > 0.25 ? 1.35 : 0.72}
                sec={sec}
                particleRadius={stormActive > 0.25 ? 7.5 : 6.2}
              />

              {/* Subtle dashed DB persistence wire (off to right edge, calm single write) */}
              {stormActive < 0.7 && (
                <PhotonConduit
                  p0={[cx + 66, topNodeY + 12]}
                  p1={[960, 560]}
                  p2={[985, 1185]}
                  p3={[cx + 76, dbY - 18]}
                  color={SD_PALETTE.cyan}
                  count={2}
                  speed={0.35}
                  sec={sec}
                  opacity={0.45 * (1 - stormActive)}
                  strokeWidth={1.6}
                  particleRadius={4.5}
                  dashed
                />
              )}

              {/* Kafka -> 3 Follower Redis Timeline Conduits */}
              {followerNodes.map((fn, idx) => (
                <PhotonConduit
                  key={fn.label}
                  p0={[cx + (idx - 1) * 34, kafkaY + 58]}
                  p1={[cx + (idx - 1) * 145, 815]}
                  p2={[fn.x, 875]}
                  p3={[fn.x, fn.y - fn.r - 12]}
                  color={stormActive > 0.25 ? SD_PALETTE.coral : SD_PALETTE.mint}
                  count={stormActive > 0.25 ? 11 : 5}
                  speed={stormActive > 0.25 ? 1.45 + idx * 0.08 : fn.speed * 0.78}
                  sec={sec}
                  particleRadius={stormActive > 0.25 ? 6.8 : 5.8}
                />
              ))}

              {/* Extra crimson fan-out flood beams during 100M-follower Celebrity Storm */}
              {stormActive > 0.04 && (
                <g opacity={stormActive}>
                  {[-380, -240, -110, 110, 240, 380].map((dx, i) => (
                    <PhotonConduit
                      key={i}
                      p0={[cx + dx * 0.14, kafkaY + 54]}
                      p1={[cx + dx * 0.58, 820]}
                      p2={[cx + dx * 0.92, 920]}
                      p3={[cx + dx, 1135]}
                      color={SD_PALETTE.coral}
                      count={8}
                      speed={1.3 + (i % 3) * 0.18}
                      sec={sec}
                      opacity={0.72}
                      strokeWidth={1.8}
                      particleRadius={5.2}
                    />
                  ))}
                </g>
              )}

              {/* Beat 2 Read-Hit fast lookup loop (open app -> 5ms RAM read!) */}
              {readHitVis > 0.02 && stormActive < 0.8 && (
                <g opacity={readHitVis * (1 - stormActive)}>
                  <PhotonConduit
                    p0={[cx, followerCenterY + 96]}
                    p1={[cx, 1165]}
                    p2={[cx, 1210]}
                    p3={[cx, 1275]}
                    color={SD_PALETTE.mint}
                    count={4}
                    speed={1.15}
                    sec={sec}
                    strokeWidth={2.6}
                  />
                  {/* Open RAM Read Indicator Ring at bottom */}
                  <g transform={`translate(${cx}, 1338)`}>
                    <circle r={66} fill={SD_PALETTE.mint} opacity={0.07} />
                    <circle
                      r={52}
                      fill="rgba(14, 18, 28, 0.90)"
                      stroke={SD_PALETTE.mint}
                      strokeWidth={2}
                    />
                    <text
                      y={-5}
                      textAnchor="middle"
                      fill={SD_PALETTE.hero}
                      fontSize={20}
                      fontWeight={800}
                    >
                      APP LOAD
                    </text>
                    <text
                      y={20}
                      textAnchor="middle"
                      fill={SD_PALETTE.mint}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={17}
                      fontWeight={700}
                    >
                      5 ms · O(1)
                    </text>
                  </g>
                </g>
              )}

              {/* Top Node: Normal Author (Beat 2) morphs into Celebrity 100M (Beat 3A) */}
              <g transform={`translate(${cx + stormShake * 0.5}, ${topNodeY})`}>
                {stormActive > 0.15 && (
                  <>
                    <circle
                      r={72 + ((sec * 85) % 68)}
                      fill="none"
                      stroke={SD_PALETTE.coral}
                      strokeWidth={2}
                      opacity={stormActive * Math.max(0, 0.72 - (((sec * 85) % 68) / 68) * 0.72)}
                    />
                    <circle r={94} fill={SD_PALETTE.coral} opacity={0.12 * stormActive} />
                  </>
                )}
                <circle
                  r={74}
                  fill={stormActive > 0.25 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                  opacity={0.08}
                />
                <circle
                  r={58}
                  fill="rgba(14, 18, 28, 0.92)"
                  stroke={stormActive > 0.25 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                  strokeWidth={2.4}
                />
                <circle
                  r={68}
                  fill="none"
                  stroke={stormActive > 0.25 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                  strokeOpacity={0.32}
                  strokeWidth={1.3}
                  strokeDasharray="4 8"
                  transform={`rotate(${sec * (stormActive > 0.25 ? 45 : 14)})`}
                />
                <text y={-5} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={22} fontWeight={800}>
                  {stormActive > 0.25 ? "CELEBRITY" : "AUTHOR"}
                </text>
                <text
                  y={21}
                  textAnchor="middle"
                  fill={stormActive > 0.25 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={16.5}
                  fontWeight={700}
                >
                  {stormActive > 0.25 ? "100M FOLLOWERS" : "POST · 400 FLW"}
                </text>
              </g>

              {/* Middle Node: Async Kafka Worker Hub */}
              <g transform={`translate(${cx + stormShake * 0.7}, ${kafkaY})`}>
                <circle
                  r={80}
                  fill={stormActive > 0.25 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                  opacity={0.08 + 0.06 * stormActive}
                />
                <circle
                  r={60}
                  fill="rgba(14, 18, 28, 0.92)"
                  stroke={stormActive > 0.25 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                  strokeWidth={2.4}
                />
                <circle
                  r={72}
                  fill="none"
                  stroke={stormActive > 0.25 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                  strokeOpacity={0.48}
                  strokeWidth={1.5}
                  strokeDasharray="8 6"
                  transform={`rotate(${sec * (stormActive > 0.25 ? 110 : 32)})`}
                />
                {/* Orbiting async worker dots */}
                {Array.from({ length: stormActive > 0.25 ? 12 : 4 }, (_, k) => {
                  const total = stormActive > 0.25 ? 12 : 4;
                  const ang = (k / total) * Math.PI * 2 + sec * (stormActive > 0.25 ? 3.2 : 1.1);
                  return (
                    <circle
                      key={k}
                      cx={Math.cos(ang) * 72}
                      cy={Math.sin(ang) * 72}
                      r={4.2}
                      fill={stormActive > 0.25 ? SD_PALETTE.coral : SD_PALETTE.mint}
                      opacity={0.9}
                    />
                  );
                })}
                <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={23} fontWeight={800}>
                  KAFKA
                </text>
                <text
                  y={20}
                  textAnchor="middle"
                  fill={stormActive > 0.25 ? SD_PALETTE.coral : SD_PALETTE.cyan}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={15}
                  fontWeight={700}
                >
                  {stormActive > 0.25 ? "100M BACKLOG" : "ASYNC WORKERS"}
                </text>
              </g>

              {/* 3 Follower Redis Timeline Concentric Ring Nodes */}
              {followerNodes.map((fn, idx) => (
                <ConcentricRingNode
                  key={fn.label}
                  cx={fn.x + stormShake * (idx === 1 ? 1 : 0.6)}
                  cy={fn.y}
                  radius={fn.r}
                  label={fn.label}
                  sublabel={redisSub}
                  ringColor={redisRingColor}
                  progress={stormActive > 0.25 ? 1 : followerFill * (0.86 + idx * 0.05)}
                  progressLabel={redisProgLbl}
                  pulse={stormActive > 0.25 ? 0.6 + 0.4 * Math.sin(sec * 12 + idx) : 0.25 * Math.sin(sec * 3 + idx)}
                  opacity={1}
                />
              ))}

              {/* Beat 3A Storm Warning Telemetry below Redis rings */}
              {stormActive > 0.05 && (
                <g transform={`translate(${cx}, 1315)`} opacity={stormActive}>
                  <line
                    x1={-250}
                    y1={0}
                    x2={250}
                    y2={0}
                    stroke={SD_PALETTE.coral}
                    strokeOpacity={0.4}
                    strokeWidth={1.5}
                  />
                  <text
                    y={38}
                    textAnchor="middle"
                    fill={SD_PALETTE.coral}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={23}
                    fontWeight={800}
                    letterSpacing="0.06em"
                  >
                    100,000,000 REDIS LPUSH OPS · HOT-KEY STORM
                  </text>
                  <text
                    y={72}
                    textAnchor="middle"
                    fill={SD_PALETTE.muted}
                    fontSize={22}
                    fontWeight={600}
                  >
                    Followers see posts minutes late while clusters saturate
                  </text>
                </g>
              )}

              {/* Beat 2 Leader Callouts */}
              <LeaderCallout
                targetX={cx + 76}
                targetY={kafkaY}
                labelX={790}
                labelY={640}
                badge="PUSH POST ID"
                caption="Async fan-out queue"
                color={SD_PALETTE.cyan}
                align="right"
                opacity={smooth(bFanout.start + 1.4, bFanout.start + 2.4, sec) * (1 - stormEnter)}
              />
              <LeaderCallout
                targetX={cx - 88}
                targetY={followerCenterY - 12}
                labelX={265}
                labelY={845}
                badge="5ms LOOKUP"
                caption="Precomputed Redis list"
                color={SD_PALETTE.mint}
                align="left"
                opacity={readHitVis * (1 - stormEnter)}
              />

              {/* Beat 3A Storm Leader Callouts */}
              <LeaderCallout
                targetX={cx - 72}
                targetY={kafkaY}
                labelX={280}
                labelY={625}
                badge="100M WRITES"
                caption="Write amplification"
                color={SD_PALETTE.coral}
                align="left"
                opacity={stormActive * smooth(bCeleb.start + 1.5, bCeleb.start + 2.6, sec)}
              />
              <LeaderCallout
                targetX={cx + 88}
                targetY={followerCenterY - 24}
                labelX={785}
                labelY={845}
                badge="LAG > 4 MIN"
                caption="Redis keys saturated"
                color={SD_PALETTE.coral}
                align="right"
                opacity={stormActive * smooth(bCeleb.start + 2.5, bCeleb.start + 3.6, sec)}
              />
            </g>
          )}

          {/* ===============================================================
              BEAT 3B: HYBRID FAN-OUT + CHAMPAGNE-GOLD READ-MERGE PRISM
             =============================================================== */}
          {hybridEnter > 0.01 && (
            <g opacity={hybridEnter}>
              {/* Subtle vertical center hairline separating Push vs Pull tracks */}
              <line
                x1={cx}
                y1={365}
                x2={cx}
                y2={1060}
                stroke="rgba(148, 163, 184, 0.16)"
                strokeWidth={1.2}
                strokeDasharray="4 8"
              />

              {/* LEFT TRACK (PUSH): Normal Authors -> Kafka -> Redis Timeline (Muted Sage) */}
              <PhotonConduit
                p0={[normalX, hybridTopY + 58]}
                p1={[normalX, 550]}
                p2={[normalX, 590]}
                p3={[normalX, hybridMidY - 52]}
                color={SD_PALETTE.mint}
                count={4}
                speed={0.85}
                sec={sec}
              />
              <PhotonConduit
                p0={[normalX, hybridMidY + 52]}
                p1={[normalX, 780]}
                p2={[normalX, 815]}
                p3={[normalX, hybridCacheY - 88]}
                color={SD_PALETTE.mint}
                count={5}
                speed={0.92}
                sec={sec}
              />

              {/* RIGHT TRACK (PULL): Celebrity -> Skip Kafka -> Single Celeb Cache (Champagne Gold) */}
              <PhotonConduit
                p0={[celebX, hybridTopY + 62]}
                p1={[celebX, 620]}
                p2={[celebX, 710]}
                p3={[celebX, hybridCacheY - 88]}
                color={SD_PALETTE.amber}
                count={2}
                speed={0.62}
                sec={sec}
                particleRadius={7.5}
                dashed
              />
              {/* Subtle "SKIP FAN-OUT" inline marker on right track */}
              <g transform={`translate(${celebX}, ${hybridMidY})`}>
                <rect
                  x={-84}
                  y={-18}
                  width={168}
                  height={34}
                  rx={4}
                  fill="rgba(10, 12, 16, 0.94)"
                  stroke={SD_PALETTE.amber}
                  strokeOpacity={0.55}
                  strokeWidth={1.3}
                />
                <text
                  y={5}
                  textAnchor="middle"
                  fill={SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={15.5}
                  fontWeight={700}
                >
                  SKIP FAN-OUT
                </text>
              </g>

              {/* MERGE CONDUITS INTO THE CHAMPAGNE-GOLD READ-MERGE PRISM */}
              <PhotonConduit
                p0={[normalX, hybridCacheY + 90]}
                p1={[normalX, 1130]}
                p2={[prismX - 160, prismY - 35]}
                p3={[prismX - 66, prismY - 8]}
                color={SD_PALETTE.mint}
                count={6}
                speed={0.98}
                sec={sec}
                strokeWidth={2.8}
              />
              <PhotonConduit
                p0={[celebX, hybridCacheY + 90]}
                p1={[celebX, 1130]}
                p2={[prismX + 160, prismY - 35]}
                p3={[prismX + 66, prismY - 8]}
                color={SD_PALETTE.amber}
                count={4}
                speed={0.86}
                sec={sec}
                strokeWidth={2.8}
              />

              {/* Unified Output Beam below Prism -> Home Feed */}
              <PhotonConduit
                p0={[prismX, prismY + 74]}
                p1={[prismX, 1320]}
                p2={[prismX, 1350]}
                p3={[prismX, 1392]}
                color={SD_PALETTE.amber}
                count={4}
                speed={1.25}
                sec={sec}
                strokeWidth={3.2}
                particleRadius={6.5}
              />

              {/* Left Source Node: Normal Authors */}
              <g transform={`translate(${normalX}, ${hybridTopY})`}>
                <circle r={66} fill={SD_PALETTE.mint} opacity={0.07} />
                <circle
                  r={52}
                  fill="rgba(14, 18, 28, 0.92)"
                  stroke={SD_PALETTE.mint}
                  strokeWidth={2.2}
                />
                <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={19} fontWeight={800}>
                  NORMAL
                </text>
                <text
                  y={20}
                  textAnchor="middle"
                  fill={SD_PALETTE.mint}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={15}
                  fontWeight={700}
                >
                  {"< 100K FLW"}
                </text>
              </g>

              {/* Left Mid Node: Compact Kafka Ring */}
              <g transform={`translate(${normalX}, ${hybridMidY})`}>
                <circle
                  r={46}
                  fill="rgba(14, 18, 28, 0.92)"
                  stroke={SD_PALETTE.cyan}
                  strokeWidth={2}
                />
                <circle
                  r={56}
                  fill="none"
                  stroke={SD_PALETTE.cyan}
                  strokeOpacity={0.38}
                  strokeWidth={1.3}
                  strokeDasharray="6 6"
                  transform={`rotate(${sec * 35})`}
                />
                <text y={-2} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={18} fontWeight={800}>
                  KAFKA
                </text>
                <text
                  y={18}
                  textAnchor="middle"
                  fill={SD_PALETTE.cyan}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={13.5}
                  fontWeight={700}
                >
                  PUSH WRITE
                </text>
              </g>

              {/* Left Cache Node: Precomputed Redis Timeline */}
              <ConcentricRingNode
                cx={normalX}
                cy={hybridCacheY}
                radius={82}
                label="REDIS"
                sublabel="TIMELINE"
                ringColor={SD_PALETTE.mint}
                progress={0.94}
                progressLabel="5 ms · PUSHED"
                pulse={0.2 + 0.2 * Math.sin(sec * 3.5)}
              />

              {/* Right Source Node: Mega-Celebrity */}
              <g transform={`translate(${celebX}, ${hybridTopY})`}>
                <circle r={72} fill={SD_PALETTE.amber} opacity={0.09} />
                <circle
                  r={54}
                  fill="rgba(14, 18, 28, 0.92)"
                  stroke={SD_PALETTE.amber}
                  strokeWidth={2.4}
                />
                <circle
                  r={64}
                  fill="none"
                  stroke={SD_PALETTE.amber}
                  strokeOpacity={0.42}
                  strokeWidth={1.3}
                  strokeDasharray="5 7"
                  transform={`rotate(${-sec * 20})`}
                />
                <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={19} fontWeight={800}>
                  CELEBRITY
                </text>
                <text
                  y={20}
                  textAnchor="middle"
                  fill={SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={15}
                  fontWeight={700}
                >
                  100M FLW
                </text>
              </g>

              {/* Right Cache Node: Single Celebrity Post Cache */}
              <ConcentricRingNode
                cx={celebX}
                cy={hybridCacheY}
                radius={82}
                label="CELEB"
                sublabel="POST CACHE"
                ringColor={SD_PALETTE.amber}
                progress={1}
                progressLabel="1 WRITE · PULLED"
                pulse={0.25 + 0.2 * Math.sin(sec * 3 + 1.5)}
              />

              {/* CHAMPAGNE-GOLD HYBRID READ-MERGE PRISM (Center-Bottom Hero Visual!) */}
              <g transform={`translate(${prismX}, ${prismY})`}>
                {/* Soft golden optical aura */}
                <circle r={104} fill={SD_PALETTE.amber} opacity={0.08 + 0.03 * Math.sin(sec * 4)} />
                <circle
                  r={88}
                  fill="none"
                  stroke={SD_PALETTE.amber}
                  strokeOpacity={0.25}
                  strokeWidth={1.2}
                  strokeDasharray="4 10"
                  transform={`rotate(${sec * 18})`}
                />
                {/* Faceted Diamond / Optical Prism Geometry */}
                <polygon
                  points="0,-74 72,0 0,74 -72,0"
                  fill="rgba(14, 18, 28, 0.94)"
                  stroke={SD_PALETTE.amber}
                  strokeWidth={2.6}
                />
                <polygon
                  points="0,-54 52,0 0,54 -52,0"
                  fill="none"
                  stroke={SD_PALETTE.amber}
                  strokeOpacity={0.35}
                  strokeWidth={1.2}
                />
                {/* Internal optical refraction hairlines */}
                <line x1={-52} y1={0} x2={52} y2={0} stroke={SD_PALETTE.amber} strokeOpacity={0.24} strokeWidth={1} />
                <line x1={0} y1={-54} x2={0} y2={54} stroke={SD_PALETTE.amber} strokeOpacity={0.24} strokeWidth={1} />
                <text
                  y={-5}
                  textAnchor="middle"
                  fill={SD_PALETTE.hero}
                  fontSize={19}
                  fontWeight={800}
                  letterSpacing="0.04em"
                >
                  HYBRID
                </text>
                <text
                  y={18}
                  textAnchor="middle"
                  fill={SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={14.5}
                  fontWeight={800}
                >
                  READ MERGE
                </text>
              </g>

              {/* Unified Home Feed Output Telemetry */}
              <g transform={`translate(${prismX}, 1425)`}>
                <text
                  y={0}
                  textAnchor="middle"
                  fill={SD_PALETTE.hero}
                  fontSize={24}
                  fontWeight={800}
                  letterSpacing="0.04em"
                >
                  UNIFIED HOME FEED
                </text>
                <text
                  y={28}
                  textAnchor="middle"
                  fill={SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={19}
                  fontWeight={700}
                >
                  {"< 25 ms · ZERO WRITE STORM"}
                </text>
              </g>

              {/* Hybrid Leader Callouts */}
              <LeaderCallout
                targetX={prismX - 72}
                targetY={prismY}
                labelX={270}
                labelY={1185}
                badge="PUSH · 5ms"
                caption="Normal timelines"
                color={SD_PALETTE.mint}
                align="left"
                opacity={smooth(hybridStart + 1.2, hybridStart + 2.2, sec)}
              />
              <LeaderCallout
                targetX={prismX + 72}
                targetY={prismY}
                labelX={810}
                labelY={1185}
                badge="PULL · MERGE"
                caption="Latest celeb posts"
                color={SD_PALETTE.amber}
                align="right"
                opacity={smooth(hybridStart + 1.6, hybridStart + 2.6, sec)}
              />
            </g>
          )}
        </svg>
      )}

      {/* ===================================================================
          BEAT 4: OPEN EDITORIAL HAIRLINE TRADEOFF VIEW (ZERO CHUNKY BOXES!)
         =================================================================== */}
      {tradeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 380,
            left: 78,
            right: 78,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 46,
          }}
        >
          {/* Option 1: Fan-out on Write */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.48)",
              paddingTop: 26,
              display: "flex",
              flexDirection: "column",
              gap: 13,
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
                  fontSize: 38,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Fan-out on Write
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
                PUSH · REDIS
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.44, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ 5 ms reads</strong> (precomputed RAM lookup) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Heavy write amplification</strong> on celebrities
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(110, 211, 166, 0.86)",
                paddingLeft: 30,
              }}
            >
              Best for: normal authors (&lt; 100K followers)
            </div>
          </div>

          {/* Option 2: Fan-out on Read */}
          <div
            style={{
              borderTop: "1.5px solid rgba(147, 197, 232, 0.48)",
              paddingTop: 26,
              display: "flex",
              flexDirection: "column",
              gap: 13,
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
                Fan-out on Read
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
                PULL · MERGE
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.44, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Zero write storm</strong> (single post write) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Slower merge</strong> computed on every read
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(147, 197, 232, 0.86)",
                paddingLeft: 30,
              }}
            >
              Best for: mega-celebrities (1M–100M+ followers)
            </div>
          </div>

          {/* Winning Architecture: Hybrid Fan-out */}
          <div
            style={{
              borderTop: "1.5px solid rgba(230, 199, 122, 0.56)",
              paddingTop: 26,
              display: "flex",
              flexDirection: "column",
              gap: 13,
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
                  color: SD_PALETTE.amber,
                  letterSpacing: "-0.01em",
                }}
              >
                Hybrid Fan-out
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
                GLOBAL SCALE
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.hero, lineHeight: 1.44, paddingLeft: 30 }}>
              Push <span style={{ color: SD_PALETTE.mint }}>normal authors on write</span> + pull-merge{" "}
              <span style={{ color: SD_PALETTE.amber }}>celebrities on read</span>.
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(230, 199, 122, 0.86)",
                paddingLeft: 30,
              }}
            >
              Production architecture · X / Instagram / TikTok
            </div>
          </div>
        </div>
      )}

      {/* Word-synced 1–2 word kinetic captions (zero box chrome) */}
      <KineticCaption text={activeCaption} accent={captionAccent} y={1575} />

      {/* Source credit cleanly positioned above global @_RishabhSinha handle */}
      <SourceAttribution text={credit} />
    </FluidCanvas>
  );
};

export default DesignNewsFeedScene;
