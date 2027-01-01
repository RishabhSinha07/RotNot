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

const CachingAndInvalidationScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 14);
  const bCache = beatRange(beats, "cache_aside", 14, 21);
  const bStampede = beatRange(beats, "stampede", 35, 22);
  const bTrade = beatRange(beats, "tradeoffs", 57, 15);

  const credit =
    manifest?.credits?.[0]?.display_text || "Kleppmann (DDIA) · Meta Memcache Scaling Paper";

  // Determine active stage & smooth visual transitions
  const inTradeoffs = sec >= bTrade.start;
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.8, sec);
  const stageFade = 1 - smooth(bTrade.start - 0.1, bTrade.start + 0.6, sec);

  // Beat 2: Redis enters smoothly right when cache_aside starts
  const redisEnter = smooth(bCache.start + 0.4, bCache.start + 1.6, sec);
  const hitMode = smooth(bCache.start + 5.8, bCache.start + 7.4, sec);

  // Beat 3: Stampede sub-phases (TTL drains -> spike -> Singleflight gate activates -> recovery!)
  const stElapsed = sec - bStampede.start;
  const stFrac = clamp01(stElapsed / Math.max(1, bStampede.dur));
  const ttlDrain = sec >= bStampede.start ? clamp01(1 - stFrac / 0.24) : 1;
  const isExpired = sec >= bStampede.start + bStampede.dur * 0.22 && sec < bStampede.start + bStampede.dur * 0.78;
  const stampedeWave =
    sec >= bStampede.start + bStampede.dur * 0.22
      ? smooth(bStampede.start + bStampede.dur * 0.22, bStampede.start + bStampede.dur * 0.30, sec) *
        (1 - smooth(bStampede.start + bStampede.dur * 0.56, bStampede.start + bStampede.dur * 0.66, sec))
      : 0;
  const sfEnter =
    sec >= bStampede.start + bStampede.dur * 0.54
      ? smooth(bStampede.start + bStampede.dur * 0.54, bStampede.start + bStampede.dur * 0.64, sec)
      : 0;
  const sfRecovered =
    sec >= bStampede.start + bStampede.dur * 0.78
      ? smooth(bStampede.start + bStampede.dur * 0.78, bStampede.start + bStampede.dur * 0.88, sec)
      : 0;

  // Dynamic live telemetry numbers (smoothly animated!)
  let dbCpu = 18 + 82 * smooth(bPrompt.start + 2.2, bPrompt.start + 6.5, sec);
  if (sec >= bCache.start) {
    dbCpu = interpolate(hitMode, [0, 1], [96, 3]);
  }
  if (sec >= bStampede.start) {
    dbCpu = 3 + 95 * stampedeWave + 9 * sfEnter * (1 - sfRecovered);
  }
  dbCpu = Math.max(2, Math.min(100, dbCpu));

  const dbStatus =
    dbCpu >= 75 ? "4,200 ms · SATURATED" : dbCpu <= 15 ? "0.5 ms · PROTECTED" : "18 ms · 1 LEADER QUERY";

  // Redis ring telemetry
  const redisProgress =
    sec < bStampede.start
      ? smooth(bCache.start + 4.0, bCache.start + 6.2, sec) * 0.984
      : sfRecovered > 0.05
      ? sfRecovered * 0.984
      : ttlDrain;

  const redisColor = isExpired
    ? SD_PALETTE.coral
    : sfEnter > 0.2 && sfRecovered < 0.5
    ? SD_PALETTE.amber
    : SD_PALETTE.mint;

  const redisSub = isExpired
    ? "KEY EXPIRED"
    : sfEnter > 0.2 && sfRecovered < 0.5
    ? "REFILLING · 1 KEY"
    : hitMode > 0.5
    ? "0.5 ms · 98.4% HIT"
    : "RAM · COLD MISS";

  const redisProgressLbl = isExpired
    ? "TTL 0.0s"
    : sec >= bStampede.start && sfRecovered < 0.5
    ? `TTL ${(ttlDrain * 60).toFixed(0)}s`
    : "TTL 60s";

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · READ SCALING";
  let headerTitle = "Caching & Invalidation";
  let headerSub = "100,000 RPS on a viral profile — why databases collapse";
  let headerAccent = SD_PALETTE.coral;

  if (sec >= bCache.start && sec < bStampede.start) {
    headerEyebrow = "PATTERN · CACHE-ASIDE";
    headerTitle = "Serve Hot Reads From RAM";
    headerSub = "Miss fetches Postgres once (42 ms) → 98.4% of reads hit Redis (0.5 ms)";
    headerAccent = SD_PALETTE.mint;
  } else if (sec >= bStampede.start && sec < bTrade.start) {
    if (sfEnter < 0.2) {
      headerEyebrow = "FAILURE MODE · CACHE STAMPEDE";
      headerTitle = "When a Hot Key Expires";
      headerSub = "50,000 concurrent misses hammer Postgres at the exact same millisecond";
      headerAccent = SD_PALETTE.coral;
    } else {
      headerEyebrow = "MITIGATION · SINGLEFLIGHT";
      headerTitle = "Coalesce 50K Misses Into 1";
      headerSub = "Lock first miss · hold duplicates in flight · fan out one fresh read";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (inTradeoffs) {
    headerEyebrow = "INTERVIEW TRADEOFF · WRITE PATH";
    headerTitle = "Cache-Aside vs. Write-Through";
    headerSub = "Name your staleness vs. write-latency tradeoff explicitly";
    headerAccent = SD_PALETTE.amber;
  }

  // Node geometry (spacious, centered, open vertical flow with ZERO overlapping boxes!)
  const clientX = 540;
  const clientY = 430;
  const redisX = 540;
  const redisY = 820;
  const sfX = 540;
  const sfY = 1045;
  const dbX = 540;
  const dbY = 1285;

  // Ambient background glow tracks active system health
  const bgAccent =
    stampedeWave > 0.3 || (sec < bCache.start && sec > 3)
      ? SD_PALETTE.coral
      : sfEnter > 0.3 && sfRecovered < 0.5
      ? SD_PALETTE.amber
      : inTradeoffs
      ? SD_PALETTE.cyan
      : SD_PALETTE.mint;

  // Caption highlight color for key technical keywords
  const captionAccent = /stampede|crash|hundred|four|expired/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /singleflight|coalescing|write-through|tradeoff|lock/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /redis|cache-aside|millisecond|ninety-eight|fresh/i.test(activeCaption)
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
          LIVE FLUID ARCHITECTURE STAGE (Acts 1–3) — ZERO CHUNKY BOXES!
         =================================================================== */}
      {stageFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: stageFade }}
        >
          {/* --- A. DIRECT CLIENT -> POSTGRES CONDUITS (Act 1 Bottleneck) --- */}
          {redisEnter < 0.95 && (
            <g opacity={1 - redisEnter}>
              <PhotonConduit
                p0={[clientX - 110, clientY + 46]}
                p1={[clientX - 240, 740]}
                p2={[dbX - 210, 1020]}
                p3={[dbX - 58, dbY - 56]}
                color={SD_PALETTE.coral}
                count={10}
                speed={0.78}
                sec={sec}
              />
              <PhotonConduit
                p0={[clientX, clientY + 56]}
                p1={[clientX, 760]}
                p2={[dbX, 1020]}
                p3={[dbX, dbY - 56]}
                color={SD_PALETTE.coral}
                count={12}
                speed={0.92}
                sec={sec}
              />
              <PhotonConduit
                p0={[clientX + 110, clientY + 46]}
                p1={[clientX + 240, 740]}
                p2={[dbX + 210, 1020]}
                p3={[dbX + 58, dbY - 56]}
                color={SD_PALETTE.coral}
                count={10}
                speed={0.82}
                sec={sec}
              />
            </g>
          )}

          {/* --- B. CLIENT <-> REDIS OPTICAL HIGHWAY (Act 2 & 3) --- */}
          {redisEnter > 0.02 && (
            <g opacity={redisEnter}>
              {/* Incoming read stream (Clients -> Redis) */}
              <PhotonConduit
                p0={[clientX - 80, clientY + 48]}
                p1={[clientX - 165, 595]}
                p2={[redisX - 145, 675]}
                p3={[redisX - 56, redisY - 102]}
                color={isExpired ? SD_PALETTE.coral : SD_PALETTE.cyan}
                count={9}
                speed={0.88}
                sec={sec}
              />
              {/* Fast RAM Cache-Hit return loop (Redis -> Clients, glowing emerald!) */}
              <PhotonConduit
                p0={[redisX + 56, redisY - 102]}
                p1={[redisX + 185, 675]}
                p2={[clientX + 185, 585]}
                p3={[clientX + 80, clientY + 48]}
                color={SD_PALETTE.mint}
                count={11}
                speed={1.18}
                sec={sec}
                opacity={isExpired ? 0.06 : Math.max(hitMode, sfRecovered)}
              />
            </g>
          )}

          {/* --- C. REDIS <-> POSTGRES COLD MISS / STAMPEDE / SINGLEFLIGHT CONDUITS --- */}
          {redisEnter > 0.05 && (
            <g opacity={redisEnter}>
              {/* Cold Miss fetch (Beat 2 early) */}
              <PhotonConduit
                p0={[redisX - 38, redisY + 114]}
                p1={[redisX - 110, 1030]}
                p2={[dbX - 110, 1130]}
                p3={[dbX - 38, dbY - 58]}
                color={SD_PALETTE.cyan}
                count={2}
                speed={0.55}
                sec={sec}
                opacity={1 - hitMode * 0.82}
                dashed
              />
              <PhotonConduit
                p0={[dbX + 38, dbY - 58]}
                p1={[dbX + 110, 1130]}
                p2={[redisX + 110, 1030]}
                p3={[redisX + 38, redisY + 114]}
                color={SD_PALETTE.mint}
                count={2}
                speed={0.55}
                sec={sec}
                opacity={1 - hitMode * 0.82}
                dashed
              />

              {/* STAMPEDE SURGE (Beat 3 — red flood hitting Postgres when TTL hits 0!) */}
              {stampedeWave > 0.02 && (
                <g opacity={stampedeWave}>
                  <PhotonConduit
                    p0={[redisX - 64, redisY + 106]}
                    p1={[redisX - 210, 1020]}
                    p2={[dbX - 190, 1140]}
                    p3={[dbX - 52, dbY - 56]}
                    color={SD_PALETTE.coral}
                    count={12}
                    speed={1.25}
                    sec={sec}
                  />
                  <PhotonConduit
                    p0={[redisX, redisY + 116]}
                    p1={[redisX, 1040]}
                    p2={[dbX, 1140]}
                    p3={[dbX, dbY - 56]}
                    color={SD_PALETTE.coral}
                    count={14}
                    speed={1.35}
                    sec={sec}
                  />
                  <PhotonConduit
                    p0={[redisX + 64, redisY + 106]}
                    p1={[redisX + 210, 1020]}
                    p2={[dbX + 190, 1140]}
                    p3={[dbX + 52, dbY - 56]}
                    color={SD_PALETTE.coral}
                    count={12}
                    speed={1.22}
                    sec={sec}
                  />
                </g>
              )}

              {/* SINGLEFLIGHT COALESCING GATE (Beat 3 fix — 1 single amber leader photon!) */}
              {sfEnter > 0.02 && (
                <g opacity={sfEnter * (1 - sfRecovered * 0.65)}>
                  {/* 1 lone golden leader photon traveling smoothly to Postgres */}
                  <PhotonConduit
                    p0={[sfX, sfY + 34]}
                    p1={[sfX, 1135]}
                    p2={[dbX, 1185]}
                    p3={[dbX, dbY - 58]}
                    color={SD_PALETTE.amber}
                    count={1}
                    speed={0.62}
                    sec={sec}
                    particleRadius={9}
                    strokeWidth={3.2}
                  />
                  {/* Optical Iris Ring + orbiting held requests */}
                  <g transform={`translate(${sfX}, ${sfY})`}>
                    <circle r={52} fill="rgba(9,13,22,0.92)" stroke={SD_PALETTE.amber} strokeWidth={2.8} />
                    <circle
                      r={38}
                      fill="none"
                      stroke={SD_PALETTE.amber}
                      strokeOpacity={0.5}
                      strokeWidth={1.5}
                      strokeDasharray="6 6"
                      transform={`rotate(${sec * 65})`}
                    />
                    {/* 16 waiting requests smoothly orbiting in flight instead of hammering DB! */}
                    {Array.from({ length: 16 }, (_, k) => {
                      const ang = (k / 16) * Math.PI * 2 + sec * 2.4;
                      const rr = 64 + 6 * Math.sin(sec * 5 + k);
                      return (
                        <circle
                          key={k}
                          cx={Math.cos(ang) * rr}
                          cy={Math.sin(ang) * rr}
                          r={4.2}
                          fill={sfRecovered > 0.3 ? SD_PALETTE.mint : SD_PALETTE.amber}
                          opacity={0.85}
                        />
                      );
                    })}
                    <text
                      y={6}
                      textAnchor="middle"
                      fill={SD_PALETTE.amber}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={16}
                      fontWeight={800}
                    >
                      LOCK · 1
                    </text>
                  </g>
                </g>
              )}
            </g>
          )}

          {/* --- D. ICONIC OPEN NODES (Zero Rectangular Flowchart Blocks!) --- */}

          {/* 1. Client Swarm Constellation Ring (top) */}
          <g transform={`translate(${clientX}, ${clientY})`}>
            <circle r={74} fill={SD_PALETTE.cyan} opacity={0.07} />
            <circle
              r={58}
              fill="rgba(14, 20, 34, 0.88)"
              stroke="rgba(148,163,184,0.38)"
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
                  r={4.5}
                  fill={SD_PALETTE.hero}
                  opacity={0.85}
                />
              );
            })}
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={23} fontWeight={800}>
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
              100K RPS
            </text>
          </g>

          {/* 2. Redis In-Memory Concentric Ring Node (middle) */}
          <ConcentricRingNode
            cx={redisX}
            cy={redisY}
            radius={112}
            label="REDIS"
            sublabel={redisSub}
            ringColor={redisColor}
            progress={redisProgress}
            progressLabel={redisProgressLbl}
            pulse={hitMode > 0.5 && !isExpired ? 0.5 + 0.5 * Math.sin(sec * 4) : stampedeWave}
            opacity={redisEnter}
            scale={0.86 + 0.14 * redisEnter}
          />

          {/* 3. Postgres Open Cylindrical Disc Node (bottom) */}
          <DatabaseDiscNode
            cx={dbX}
            cy={dbY}
            label="POSTGRES · DISK"
            cpuPct={dbCpu}
            statusText={dbStatus}
            sec={sec}
          />

          {/* --- E. ORTHOGONAL HAIRLINE LEADER-LINE CALLOUTS (Scientific Instrument Style!) --- */}

          {/* Act 1 Callout: DB Overload */}
          <LeaderCallout
            targetX={dbX + 76}
            targetY={dbY - 12}
            labelX={810}
            labelY={1180}
            badge="p99 4,200ms"
            caption="Disk I/O saturated"
            color={SD_PALETTE.coral}
            align="right"
            opacity={smooth(bPrompt.start + 3.5, bPrompt.start + 4.8, sec) * (1 - redisEnter)}
          />

          {/* Act 2 Callouts: RAM Hit vs Disk Miss */}
          <LeaderCallout
            targetX={redisX + 116}
            targetY={redisY - 24}
            labelX={795}
            labelY={700}
            badge="HIT · 0.5ms"
            caption="98.4% served in RAM"
            color={SD_PALETTE.mint}
            align="right"
            opacity={hitMode * (1 - (sec >= bStampede.start ? 1 : 0))}
          />
          <LeaderCallout
            targetX={redisX - 116}
            targetY={redisY + 24}
            labelX={285}
            labelY={965}
            badge="MISS · 42ms"
            caption="Fetch once + set TTL"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={redisEnter * (1 - (sec >= bStampede.start ? 1 : 0))}
          />

          {/* Act 3 Callouts: Stampede vs Singleflight */}
          <LeaderCallout
            targetX={redisX - 112}
            targetY={redisY}
            labelX={280}
            labelY={770}
            badge="50K MISSES"
            caption="Simultaneous TTL expiry"
            color={SD_PALETTE.coral}
            align="left"
            opacity={stampedeWave}
          />
          <LeaderCallout
            targetX={sfX + 64}
            targetY={sfY}
            labelX={780}
            labelY={1020}
            badge="1 DB QUERY"
            caption="49,999 coalesced"
            color={SD_PALETTE.amber}
            align="right"
            opacity={sfEnter}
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
          {/* Option 1: Cache-Aside */}
          <div
            style={{
              borderTop: `1.5px solid rgba(52, 211, 153, 0.45)`,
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
                  boxShadow: `0 0 18px ${SD_PALETTE.mint}`,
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
                Cache-Aside
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 20,
                  fontWeight: 700,
                  color: "#090D16",
                  backgroundColor: SD_PALETTE.mint,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                DEL key on write
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Fast writes</strong> (single DB commit) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Brief staleness</strong> window until next read
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 21,
                color: "rgba(52, 211, 153, 0.85)",
                paddingLeft: 32,
              }}
            >
              Best for: profiles, feeds, catalogs (read-heavy 95:5)
            </div>
          </div>

          {/* Option 2: Write-Through */}
          <div
            style={{
              borderTop: `1.5px solid rgba(251, 191, 36, 0.45)`,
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
                Write-Through
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 20,
                  fontWeight: 700,
                  color: "#090D16",
                  backgroundColor: SD_PALETTE.amber,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                SET cache + DB
              </span>
            </div>
            <div style={{ fontSize: 28, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Always fresh</strong> reads ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Higher write latency</strong> (two synchronous hops)
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 21,
                color: "rgba(251, 191, 36, 0.85)",
                paddingLeft: 32,
              }}
            >
              Best for: config flags, balances, session state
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
            Always pair <span style={{ color: SD_PALETTE.mint }}>TTL + Invalidation</span> with{" "}
            <span style={{ color: SD_PALETTE.amber }}>Singleflight</span> on hot keys.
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

export default CachingAndInvalidationScene;
