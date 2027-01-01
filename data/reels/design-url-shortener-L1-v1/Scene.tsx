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

const SAMPLE_TOKENS = ["3kM8pL1", "9xR2vN4", "5tW6qH8", "2bF4zC9", "7aB9xQ2"];

const DesignUrlShortenerScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 14);
  const bWrite = beatRange(beats, "write_kgs", 14, 21);
  const bRead = beatRange(beats, "read_cache", 35, 18);
  const bTrade = beatRange(beats, "tradeoffs", 53, 17);

  const credit =
    manifest?.credits?.[0]?.display_text ||
    "Alex Xu (System Design Interview) · Kleppmann (DDIA)";

  // Smooth crossfades between the 4 acts
  const promptOp =
    smooth(bPrompt.start, bPrompt.start + 0.5, sec) *
    (1 - smooth(bWrite.start - 0.15, bWrite.start + 0.65, sec));
  const writeOp =
    smooth(bWrite.start - 0.05, bWrite.start + 0.75, sec) *
    (1 - smooth(bRead.start - 0.15, bRead.start + 0.65, sec));
  const readOp =
    smooth(bRead.start - 0.05, bRead.start + 0.75, sec) *
    (1 - smooth(bTrade.start - 0.15, bTrade.start + 0.65, sec));
  const tradeOp = smooth(bTrade.start - 0.05, bTrade.start + 0.8, sec);

  // Beat 1: Funnel expansion & 100:1 gauge progression
  const funnelBuild = smooth(bPrompt.start + 0.6, bPrompt.start + 3.2, sec);
  const ratioReveal = smooth(bPrompt.start + 3.0, bPrompt.start + 5.8, sec);

  // Beat 2: KGS Wheel spin, collision rejection -> collision-free token minting
  const kgsElapsed = Math.max(0, sec - bWrite.start);
  const kgsFrac = clamp01(kgsElapsed / Math.max(1, bWrite.dur));
  const kgsLockIn = smooth(bWrite.start + bWrite.dur * 0.34, bWrite.start + bWrite.dur * 0.52, sec);
  const hashCollisionFade =
    smooth(bWrite.start + bWrite.dur * 0.14, bWrite.start + bWrite.dur * 0.24, sec) *
    (1 - smooth(bWrite.start + bWrite.dur * 0.44, bWrite.start + bWrite.dur * 0.56, sec));
  const tokenIdx =
    kgsFrac < 0.42
      ? Math.min(SAMPLE_TOKENS.length - 1, Math.floor(kgsElapsed * 1.15) % (SAMPLE_TOKENS.length - 1))
      : SAMPLE_TOKENS.length - 1;
  const activeToken = SAMPLE_TOKENS[tokenIdx];
  const tokenLocked = kgsFrac >= 0.42;
  const wheelAngle = sec * 18;
  const writeDbCpu = interpolate(kgsLockIn, [0, 1], [68, 12]);

  // Beat 3: Redis Cache-Aside deflection & 98% hit ramp
  const redisHitRamp = smooth(bRead.start + 1.4, bRead.start + 4.8, sec);
  const readHitRate = interpolate(redisHitRamp, [0, 1], [0.22, 0.98]);
  const readDbCpu = interpolate(redisHitRamp, [0, 1], [34, 4]);

  // Beat 4: Staggered 301 vs 302 hairline entrance
  const row301Op = smooth(bTrade.start + 0.4, bTrade.start + 1.4, sec);
  const row302Op = smooth(bTrade.start + bTrade.dur * 0.38, bTrade.start + bTrade.dur * 0.48, sec);
  const ruleOp = smooth(bTrade.start + bTrade.dur * 0.72, bTrade.start + bTrade.dur * 0.84, sec);

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · URL SHORTENER";
  let headerTitle = "100M Links · 100:1 Reads";
  let headerSub = "100M new links/day · ~115,000 peak redirects/sec";
  let headerAccent = SD_PALETTE.cyan;

  if (sec >= bWrite.start && sec < bRead.start) {
    headerEyebrow = "WRITE PATH · KEY GENERATION SERVICE";
    headerTitle = "Pre-Allocated Base62 KGS";
    headerSub = "62⁷ = 3.52 trillion codes · grabbed from RAM in 1 ms · zero locks";
    headerAccent = SD_PALETTE.amber;
  } else if (sec >= bRead.start && sec < bTrade.start) {
    headerEyebrow = "READ PATH · REDIS CACHE-ASIDE";
    headerTitle = "98% Redirects From RAM";
    headerSub = "GET /7aB9xQ2 resolves in 0.5 ms · sharded NoSQL barely touched";
    headerAccent = SD_PALETTE.mint;
  } else if (sec >= bTrade.start) {
    headerEyebrow = "SENIOR FOLLOW-UP · REDIRECT SEMANTICS";
    headerTitle = "HTTP 301 vs. HTTP 302";
    headerSub = "Browser caching efficiency vs. server-side click analytics";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient background tint (subtle matte obsidian radial glow)
  const bgAccent =
    sec < bWrite.start
      ? SD_PALETTE.cyan
      : sec < bRead.start
      ? hashCollisionFade > 0.35
        ? SD_PALETTE.coral
        : SD_PALETTE.amber
      : sec < bTrade.start
      ? SD_PALETTE.mint
      : SD_PALETTE.amber;

  // Kinetic caption keyword color accents
  const captionAccent = /collision|collisions|blinding|zero click|load/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /base62|trillion|kgs|generation|302|temporary|locks|1|one millisecond/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /redis|cache-aside|ninety-eight|ram|half|301|permanent|unique/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /hundred|fifteen|thousand|redirects|100-to-1/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  // Shared vertical geometry for Acts 2 & 3
  const cx = 540;
  const topY = 425;
  const midY = 825;
  const dbY = 1285;

  // KGS Wheel radial arc math
  const wheelR = 148;
  const wheelCirc = 2 * Math.PI * wheelR;
  const innerRingR = 114;

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.095}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACT 1: 100:1 ASYMMETRIC READ / WRITE OPTICAL FUNNEL
         =================================================================== */}
      {promptOp > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: promptOp }}
        >
          {/* Optical Funnel Throat Contour (hairline geometric cone, zero boxes) */}
          <path
            d="M 270 435 C 330 570, 440 615, 488 690 L 592 690 C 640 615, 750 570, 810 435"
            fill="none"
            stroke="rgba(148, 163, 184, 0.24)"
            strokeWidth={1.6}
            strokeDasharray="6 8"
          />
          {/* Top Ingress Constellation */}
          <g transform={`translate(${cx}, 435)`}>
            <circle r={72} fill={SD_PALETTE.cyan} opacity={0.06} />
            <circle
              r={56}
              fill="rgba(10, 12, 16, 0.90)"
              stroke="rgba(147, 197, 232, 0.42)"
              strokeWidth={1.8}
              strokeDasharray="5 7"
            />
            {Array.from({ length: 10 }, (_, k) => {
              const ang = (k / 10) * Math.PI * 2 + sec * 0.55;
              return (
                <circle
                  key={k}
                  cx={Math.cos(ang) * 56}
                  cy={Math.sin(ang) * 56}
                  r={3.8}
                  fill={SD_PALETTE.hero}
                  opacity={0.82}
                />
              );
            })}
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={22} fontWeight={800}>
              GLOBAL EDGE
            </text>
            <text
              y={22}
              textAnchor="middle"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={700}
            >
              100 : 1 RATIO
            </text>
          </g>

          {/* Funnel Divider Iris (splits 1% Writes left, 99% Reads right) */}
          <g transform={`translate(${cx}, 690)`}>
            <circle r={42} fill="rgba(10, 12, 16, 0.92)" stroke="rgba(226, 232, 240, 0.32)" strokeWidth={1.8} />
            <circle
              r={28}
              fill="none"
              stroke={SD_PALETTE.cyan}
              strokeOpacity={0.55}
              strokeWidth={1.5}
              strokeDasharray="4 6"
              transform={`rotate(${sec * 35})`}
            />
            <text
              y={6}
              textAnchor="middle"
              fill={SD_PALETTE.hero}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={15}
              fontWeight={800}
            >
              API GW
            </text>
          </g>

          {/* Top ingress stream into API Gateway */}
          <PhotonConduit
            p0={[cx - 32, 492]}
            p1={[cx - 32, 560]}
            p2={[cx - 14, 605]}
            p3={[cx - 14, 648]}
            color={SD_PALETTE.amber}
            count={2}
            speed={0.52}
            sec={sec}
            strokeWidth={2}
            particleRadius={5.2}
          />
          <PhotonConduit
            p0={[cx + 26, 492]}
            p1={[cx + 26, 560]}
            p2={[cx + 16, 605]}
            p3={[cx + 16, 648]}
            color={SD_PALETTE.cyan}
            count={8}
            speed={1.08}
            sec={sec}
            strokeWidth={2.6}
          />

          {/* LEFT BRANCH: 1% WRITES (thin champagne gold filament) */}
          <PhotonConduit
            p0={[cx - 38, 712]}
            p1={[390, 775]}
            p2={[305, 835]}
            p3={[290, 912]}
            color={SD_PALETTE.amber}
            count={2}
            speed={0.44}
            sec={sec}
            opacity={funnelBuild}
            strokeWidth={2}
            particleRadius={5.5}
          />

          {/* RIGHT BRANCH: 99% READS (3-strand high-velocity ice-steel torrent) */}
          <g opacity={funnelBuild}>
            <PhotonConduit
              p0={[cx + 38, 706]}
              p1={[680, 745]}
              p2={[745, 815]}
              p3={[745, 902]}
              color={SD_PALETTE.cyan}
              count={9}
              speed={1.12}
              sec={sec}
              strokeWidth={2.4}
            />
            <PhotonConduit
              p0={[cx + 42, 716]}
              p1={[715, 765]}
              p2={[785, 825]}
              p3={[782, 910]}
              color={SD_PALETTE.cyan}
              count={11}
              speed={1.26}
              sec={sec}
              strokeWidth={2.8}
            />
            <PhotonConduit
              p0={[cx + 34, 724]}
              p1={[650, 785]}
              p2={[705, 845]}
              p3={[710, 910]}
              color={SD_PALETTE.mint}
              count={7}
              speed={1.02}
              sec={sec}
              strokeWidth={2.0}
              particleRadius={5.5}
            />
          </g>

          {/* Left Write Aperture Ring */}
          <ConcentricRingNode
            cx={290}
            cy={1015}
            radius={88}
            label="WRITE"
            sublabel="POST /shorten"
            ringColor={SD_PALETTE.amber}
            progress={0.14 * funnelBuild}
            progressLabel="100M / DAY"
            pulse={0.15}
            opacity={funnelBuild}
            scale={0.9 + 0.1 * funnelBuild}
          />

          {/* Right Read Aperture Ring */}
          <ConcentricRingNode
            cx={748}
            cy={1015}
            radius={116}
            label="READ"
            sublabel="GET /{code}"
            ringColor={SD_PALETTE.cyan}
            progress={0.99 * funnelBuild}
            progressLabel="115K RPS PEAK"
            pulse={0.45 + 0.35 * Math.sin(sec * 5)}
            opacity={funnelBuild}
            scale={0.9 + 0.1 * funnelBuild}
          />

          {/* Bottom Open Hairline Ratio Gauge (1% Write vs 99% Read) */}
          <g transform="translate(130, 1280)" opacity={ratioReveal}>
            <text
              x={0}
              y={-18}
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={18}
              fontWeight={700}
            >
              1% WRITE · 1,150 RPS
            </text>
            <text
              x={820}
              y={-18}
              textAnchor="end"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={18}
              fontWeight={700}
            >
              99% REDIRECTS · 115,000 RPS PEAK
            </text>
            {/* Baseline hairline */}
            <line x1={0} y1={4} x2={820} y2={4} stroke="rgba(148, 163, 184, 0.22)" strokeWidth={3} />
            {/* 1% Gold filament */}
            <line x1={0} y1={4} x2={22} y2={4} stroke={SD_PALETTE.amber} strokeWidth={5} strokeLinecap="round" />
            {/* 99% Ice-steel filament */}
            <line
              x1={32}
              y1={4}
              x2={32 + 788 * ratioReveal}
              y2={4}
              stroke={SD_PALETTE.cyan}
              strokeWidth={5}
              strokeLinecap="round"
            />
            <text
              x={410}
              y={46}
              textAnchor="middle"
              fill={SD_PALETTE.muted}
              fontSize={22}
              fontWeight={600}
            >
              Optimize writes for zero collisions · Optimize reads for sub-ms RAM hits
            </text>
          </g>

          {/* Scientific Leader Callouts */}
          <LeaderCallout
            targetX={220}
            targetY={945}
            labelX={245}
            labelY={810}
            badge="100M / DAY"
            caption="New short links"
            color={SD_PALETTE.amber}
            align="left"
            opacity={funnelBuild}
          />
          <LeaderCallout
            targetX={845}
            targetY={940}
            labelX={810}
            labelY={800}
            badge="115K RPS"
            caption="100:1 read peak"
            color={SD_PALETTE.cyan}
            align="right"
            opacity={funnelBuild}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 2: BASE62 KGS OPTICAL KEY-RANGE WHEEL -> `7aB9xQ2`
         =================================================================== */}
      {writeOp > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: writeOp }}
        >
          {/* Top Ingress: POST /shorten */}
          <g transform={`translate(${cx}, ${topY})`}>
            <circle r={68} fill={SD_PALETTE.amber} opacity={0.07} />
            <circle
              r={54}
              fill="rgba(10, 12, 16, 0.90)"
              stroke="rgba(230, 199, 122, 0.45)"
              strokeWidth={1.8}
              strokeDasharray="5 7"
            />
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={21} fontWeight={800}>
              POST /shorten
            </text>
            <text
              y={22}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={700}
            >
              LONG URL IN
            </text>
          </g>

          {/* Conduit: App Request -> KGS Wheel */}
          <PhotonConduit
            p0={[cx - 26, topY + 54]}
            p1={[cx - 64, 575]}
            p2={[cx - 64, 620]}
            p3={[cx - 26, midY - wheelR - 14]}
            color={SD_PALETTE.cyan}
            count={4}
            speed={0.78}
            sec={sec}
          />
          {/* Conduit: KGS -> Instant Code Return */}
          <PhotonConduit
            p0={[cx + 26, midY - wheelR - 14]}
            p1={[cx + 76, 620]}
            p2={[cx + 76, 575]}
            p3={[cx + 26, topY + 54]}
            color={SD_PALETTE.mint}
            count={4}
            speed={0.95}
            sec={sec}
            opacity={0.35 + 0.65 * kgsLockIn}
          />

          {/* Conduit: KGS Minted Pair -> Sharded NoSQL */}
          <PhotonConduit
            p0={[cx, midY + wheelR + 12]}
            p1={[cx, 1055]}
            p2={[cx, 1140]}
            p3={[cx, dbY - 58]}
            color={SD_PALETTE.amber}
            count={4}
            speed={0.68}
            sec={sec}
            strokeWidth={2.8}
          />

          {/* OPTICAL BASE62 KGS KEY-RANGE WHEEL (Centerpiece) */}
          <g transform={`translate(${cx}, ${midY})`}>
            {/* Subtle ambient obsidian-gold aura */}
            <circle r={wheelR + 36} fill={SD_PALETTE.amber} opacity={0.06 + 0.03 * Math.sin(sec * 3)} />

            {/* Outer Pre-Generated Key-Range Ring Segments */}
            {/* Base track */}
            <circle r={wheelR} fill="none" stroke="rgba(148, 163, 184, 0.14)" strokeWidth={10} />
            {/* Used Range Arc (dim slate) */}
            <circle
              r={wheelR}
              fill="none"
              stroke="rgba(148, 163, 184, 0.36)"
              strokeWidth={10}
              strokeDasharray={`${wheelCirc * 0.28} ${wheelCirc}`}
              strokeDashoffset={0}
              transform="rotate(-90)"
            />
            {/* Active In-Memory RAM Block (Champagne Gold) */}
            <circle
              r={wheelR}
              fill="none"
              stroke={SD_PALETTE.amber}
              strokeWidth={10}
              strokeLinecap="round"
              strokeDasharray={`${wheelCirc * 0.34} ${wheelCirc}`}
              strokeDashoffset={-wheelCirc * 0.31}
              transform="rotate(-90)"
            />
            {/* Pre-Generated Standby Pool (Muted Sage) */}
            <circle
              r={wheelR}
              fill="none"
              stroke={SD_PALETTE.mint}
              strokeWidth={8}
              strokeLinecap="round"
              strokeDasharray={`${wheelCirc * 0.26} ${wheelCirc}`}
              strokeDashoffset={-wheelCirc * 0.68}
              transform="rotate(-90)"
            />

            {/* Rotating 62-Tick Optical Encoder Dial */}
            <g transform={`rotate(${wheelAngle})`}>
              {Array.from({ length: 31 }, (_, i) => {
                const a = (i / 31) * Math.PI * 2;
                const r1 = innerRingR + 10;
                const r2 = i % 5 === 0 ? innerRingR + 24 : innerRingR + 17;
                return (
                  <line
                    key={i}
                    x1={Math.cos(a) * r1}
                    y1={Math.sin(a) * r1}
                    x2={Math.cos(a) * r2}
                    y2={Math.sin(a) * r2}
                    stroke={i % 5 === 0 ? SD_PALETTE.amber : "rgba(148, 163, 184, 0.32)"}
                    strokeWidth={i % 5 === 0 ? 2 : 1.2}
                  />
                );
              })}
            </g>

            {/* Inner Matte Obsidian Optical Disc */}
            <circle
              r={innerRingR}
              fill="rgba(10, 12, 16, 0.94)"
              stroke={tokenLocked ? SD_PALETTE.amber : "rgba(148, 163, 184, 0.3)"}
              strokeWidth={2}
            />

            {/* KGS Label */}
            <text
              y={-56}
              textAnchor="middle"
              fill={SD_PALETTE.muted}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={15}
              fontWeight={700}
              letterSpacing="0.14em"
            >
              KEY GEN SERVICE
            </text>

            {/* 7-Character Base62 Minted Token Display (hairline underlines, ZERO boxy cells) */}
            <g transform="translate(0, 6)">
              {activeToken.split("").map((ch, idx) => {
                const charX = (idx - 3) * 26;
                return (
                  <g key={idx} transform={`translate(${charX}, 0)`}>
                    <text
                      y={0}
                      textAnchor="middle"
                      fill={tokenLocked ? SD_PALETTE.hero : SD_PALETTE.amber}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={34}
                      fontWeight={800}
                    >
                      {ch}
                    </text>
                    <line
                      x1={-9}
                      y1={10}
                      x2={9}
                      y2={10}
                      stroke={tokenLocked ? SD_PALETTE.mint : SD_PALETTE.amber}
                      strokeWidth={2}
                      strokeOpacity={0.75}
                    />
                  </g>
                );
              })}
            </g>

            {/* Base62 Math Sublabel */}
            <text
              y={46}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={17}
              fontWeight={700}
            >
              62⁷ = 3.52T CODES
            </text>
            <text
              y={74}
              textAnchor="middle"
              fill={SD_PALETTE.mint}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={15}
              fontWeight={700}
            >
              {tokenLocked ? "1 ms · ZERO LOCKS" : "RAM RANGE POOL"}
            </text>
          </g>

          {/* Bottom Sharded NoSQL Database */}
          <DatabaseDiscNode
            cx={cx}
            cy={dbY}
            label="NOSQL · SHARDED"
            cpuPct={writeDbCpu}
            statusText={tokenLocked ? "1 ms · ZERO COLLISIONS" : "WRITE MAPPING"}
            sec={sec}
          />

          {/* Transient Rejected Alternative Callout: Hash Collisions (Editorial Crimson) */}
          <LeaderCallout
            targetX={cx - 148}
            targetY={midY - 36}
            labelX={270}
            labelY={690}
            badge="NO MD5 RETRY"
            caption="Zero DB collision checks"
            color={SD_PALETTE.coral}
            align="left"
            opacity={hashCollisionFade}
          />

          {/* Permanent KGS Callouts */}
          <LeaderCallout
            targetX={cx - 148}
            targetY={midY + 26}
            labelX={270}
            labelY={970}
            badge="BASE62 · 7CH"
            caption="0–9 · a–z · A–Z"
            color={SD_PALETTE.amber}
            align="left"
            opacity={kgsLockIn}
          />
          <LeaderCallout
            targetX={cx + 148}
            targetY={midY - 12}
            labelX={810}
            labelY={735}
            badge="1ms · 0 LOCKS"
            caption="Pre-loaded RAM range"
            color={SD_PALETTE.mint}
            align="right"
            opacity={kgsLockIn}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 3: REDIS CACHE-ASIDE RING DEFLECTING 98% CLICKS IN 0.5 MS
         =================================================================== */}
      {readOp > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: readOp }}
        >
          {/* Incoming Click Stream: Clients -> Redis (115K RPS ice-steel highway) */}
          <PhotonConduit
            p0={[cx - 82, topY + 46]}
            p1={[cx - 185, 585]}
            p2={[cx - 165, 675]}
            p3={[cx - 64, midY - 102]}
            color={SD_PALETTE.cyan}
            count={10}
            speed={1.06}
            sec={sec}
          />
          <PhotonConduit
            p0={[cx - 38, topY + 56]}
            p1={[cx - 110, 595]}
            p2={[cx - 100, 680]}
            p3={[cx - 28, midY - 112]}
            color={SD_PALETTE.cyan}
            count={8}
            speed={0.94}
            sec={sec}
            strokeWidth={2}
            particleRadius={5.4}
          />

          {/* 98% Deflected RAM Redirect Return Loop: Redis -> Clients (Muted Sage) */}
          <PhotonConduit
            p0={[cx + 60, midY - 104]}
            p1={[cx + 205, 675]}
            p2={[cx + 205, 575]}
            p3={[cx + 82, topY + 46]}
            color={SD_PALETTE.mint}
            count={12}
            speed={1.24}
            sec={sec}
            opacity={0.3 + 0.7 * redisHitRamp}
            strokeWidth={2.8}
          />
          <PhotonConduit
            p0={[cx + 26, midY - 112]}
            p1={[cx + 125, 680]}
            p2={[cx + 125, 595]}
            p3={[cx + 38, topY + 56]}
            color={SD_PALETTE.mint}
            count={9}
            speed={1.12}
            sec={sec}
            opacity={0.25 + 0.75 * redisHitRamp}
            strokeWidth={2.0}
            particleRadius={5.4}
          />

          {/* 2% Cold Cache-Miss Trickle: Redis <-> Sharded NoSQL (whisper-thin dashed conduit) */}
          <PhotonConduit
            p0={[cx - 36, midY + 118]}
            p1={[cx - 105, 1030]}
            p2={[cx - 105, 1135]}
            p3={[cx - 36, dbY - 58]}
            color={SD_PALETTE.cyan}
            count={2}
            speed={0.44}
            sec={sec}
            opacity={0.48}
            strokeWidth={1.8}
            particleRadius={4.6}
            dashed
          />
          <PhotonConduit
            p0={[cx + 36, dbY - 58]}
            p1={[cx + 105, 1135]}
            p2={[cx + 105, 1030]}
            p3={[cx + 36, midY + 118]}
            color={SD_PALETTE.mint}
            count={2}
            speed={0.44}
            sec={sec}
            opacity={0.48}
            strokeWidth={1.8}
            particleRadius={4.6}
            dashed
          />

          {/* Subtle Optical Deflection Arc above Redis showing 98% bounce-back */}
          <path
            d={`M ${cx - 134} ${midY - 55} A 145 145 0 0 1 ${cx + 134} ${midY - 55}`}
            fill="none"
            stroke={SD_PALETTE.mint}
            strokeOpacity={0.35 * redisHitRamp}
            strokeWidth={2.2}
            strokeDasharray="8 8"
          />

          {/* Top Client Click Constellation */}
          <g transform={`translate(${cx}, ${topY})`}>
            <circle r={74} fill={SD_PALETTE.cyan} opacity={0.07} />
            <circle
              r={58}
              fill="rgba(10, 12, 16, 0.90)"
              stroke="rgba(147, 197, 232, 0.42)"
              strokeWidth={1.8}
              strokeDasharray="5 7"
            />
            {Array.from({ length: 8 }, (_, k) => {
              const a = (k / 8) * Math.PI * 2 + sec * 0.5;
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
              CLICKS
            </text>
            <text
              y={22}
              textAnchor="middle"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16.5}
              fontWeight={700}
            >
              115K RPS
            </text>
          </g>

          {/* Middle Redis Cache-Aside Ring */}
          <ConcentricRingNode
            cx={cx}
            cy={midY}
            radius={116}
            label="REDIS"
            sublabel={`0.5 ms · ${Math.round(readHitRate * 100)}% HIT`}
            ringColor={SD_PALETTE.mint}
            progress={readHitRate}
            progressLabel="7aB9xQ2 → URL"
            pulse={0.35 + 0.35 * Math.sin(sec * 4)}
          />

          {/* Bottom Sharded NoSQL Database (Calm & Protected) */}
          <DatabaseDiscNode
            cx={cx}
            cy={dbY}
            label="NOSQL · SHARDED"
            cpuPct={readDbCpu}
            statusText="2% MISS · PROTECTED"
            sec={sec}
          />

          {/* Leader Callouts */}
          <LeaderCallout
            targetX={cx + 120}
            targetY={midY - 22}
            labelX={805}
            labelY={705}
            badge="98% · 0.5ms"
            caption="Redirect straight from RAM"
            color={SD_PALETTE.mint}
            align="right"
            opacity={redisHitRamp}
          />
          <LeaderCallout
            targetX={cx - 120}
            targetY={midY + 34}
            labelX={275}
            labelY={1010}
            badge="2% MISS"
            caption="Cold fetch → NoSQL shard"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={redisHitRamp}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN HAIRLINE HTTP 301 VS. HTTP 302 TRADEOFF VIEW
         =================================================================== */}
      {tradeOp > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 392,
            left: 78,
            right: 78,
            opacity: tradeOp,
            display: "flex",
            flexDirection: "column",
            gap: 50,
          }}
        >
          {/* Option 1: HTTP 301 Permanent */}
          <div
            style={{
              opacity: row301Op,
              transform: `translateY(${(1 - row301Op) * 18}px)`,
              borderTop: "1.5px solid rgba(110, 211, 166, 0.42)",
              paddingTop: 28,
              display: "flex",
              flexDirection: "column",
              gap: 16,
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
                  letterSpacing: "-0.015em",
                }}
              >
                HTTP 301 Permanent
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 800,
                  color: SD_PALETTE.bg,
                  backgroundColor: SD_PALETTE.mint,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                BROWSER CACHED
              </span>
            </div>

            {/* Minimal hairline path diagram (zero boxes) */}
            <svg width={924} height={58} style={{ overflow: "visible" }}>
              <circle cx={42} cy={29} r={7} fill={SD_PALETTE.hero} />
              <text
                x={62}
                y={35}
                fill={SD_PALETTE.hero}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={19}
                fontWeight={700}
              >
                BROWSER
              </text>
              <line
                x1={164}
                y1={29}
                x2={398}
                y2={29}
                stroke={SD_PALETTE.mint}
                strokeWidth={2}
                strokeDasharray="6 6"
              />
              <text
                x={281}
                y={18}
                textAnchor="middle"
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={16}
                fontWeight={700}
              >
                1st click only → cached locally
              </text>
              <circle cx={412} cy={29} r={7} fill={SD_PALETTE.mint} />
              <text
                x={430}
                y={35}
                fill={SD_PALETTE.muted}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={19}
                fontWeight={700}
              >
                ORIGIN SKIPPED
              </text>
              <line
                x1={614}
                y1={29}
                x2={722}
                y2={29}
                stroke={SD_PALETTE.coral}
                strokeOpacity={0.55}
                strokeWidth={1.8}
                strokeDasharray="4 6"
              />
              <text
                x={736}
                y={35}
                fill={SD_PALETTE.coral}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={18}
                fontWeight={700}
              >
                0 ANALYTICS
              </text>
            </svg>

            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.44, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Cheaper servers</strong> (repeat clicks never hit origin) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Zero click analytics</strong>
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(110, 211, 166, 0.86)",
                paddingLeft: 30,
              }}
            >
              Best for: static brand links, maximum infra savings
            </div>
          </div>

          {/* Option 2: HTTP 302 Temporary */}
          <div
            style={{
              opacity: row302Op,
              transform: `translateY(${(1 - row302Op) * 18}px)`,
              borderTop: "1.5px solid rgba(230, 199, 122, 0.44)",
              paddingTop: 28,
              display: "flex",
              flexDirection: "column",
              gap: 16,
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
                  letterSpacing: "-0.015em",
                }}
              >
                HTTP 302 Temporary
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 800,
                  color: SD_PALETTE.bg,
                  backgroundColor: SD_PALETTE.amber,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                ORIGIN EVERY CLICK
              </span>
            </div>

            {/* Minimal hairline path diagram */}
            <svg width={924} height={58} style={{ overflow: "visible" }}>
              <circle cx={42} cy={29} r={7} fill={SD_PALETTE.hero} />
              <text
                x={62}
                y={35}
                fill={SD_PALETTE.hero}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={19}
                fontWeight={700}
              >
                BROWSER
              </text>
              <line x1={164} y1={29} x2={380} y2={29} stroke={SD_PALETTE.amber} strokeWidth={2.2} />
              <text
                x={272}
                y={18}
                textAnchor="middle"
                fill={SD_PALETTE.amber}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={16}
                fontWeight={700}
              >
                every click → Redis 0.5ms
              </text>
              <circle cx={394} cy={29} r={7} fill={SD_PALETTE.amber} />
              <text
                x={412}
                y={35}
                fill={SD_PALETTE.hero}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={19}
                fontWeight={700}
              >
                SHORTENER
              </text>
              <line x1={540} y1={29} x2={682} y2={29} stroke={SD_PALETTE.mint} strokeWidth={2.2} />
              <circle cx={696} cy={29} r={7} fill={SD_PALETTE.mint} />
              <text
                x={714}
                y={35}
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={18}
                fontWeight={700}
              >
                FULL ANALYTICS
              </text>
            </svg>

            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.44, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Full click analytics</strong> (geo, referrer, conversions) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Higher origin load</strong> (absorbed by Redis)
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(230, 199, 122, 0.88)",
                paddingLeft: 30,
              }}
            >
              Best for: Bitly, ad campaigns, A/B funnels
            </div>
          </div>

          {/* Interview Rule Summary Line */}
          <div
            style={{
              opacity: ruleOp,
              borderTop: "1px solid rgba(148, 163, 184, 0.22)",
              paddingTop: 28,
              textAlign: "center",
              fontSize: 27,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.42,
            }}
          >
            Pair <span style={{ color: SD_PALETTE.amber }}>Base62 KGS</span> +{" "}
            <span style={{ color: SD_PALETTE.mint }}>Redis Cache-Aside</span> — then choose{" "}
            <span style={{ color: SD_PALETTE.amber }}>302</span> for analytics or{" "}
            <span style={{ color: SD_PALETTE.mint }}>301</span> for cost.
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

export default DesignUrlShortenerScene;
