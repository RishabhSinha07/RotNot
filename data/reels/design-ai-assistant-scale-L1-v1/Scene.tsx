import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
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

/** Open geometric arc path helper (zero rectangular blocks) */
function describeArc(cx: number, cy: number, r: number, startAngleDeg: number, endAngleDeg: number) {
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startAngleDeg));
  const y1 = cy + r * Math.sin(rad(startAngleDeg));
  const x2 = cx + r * Math.cos(rad(endAngleDeg));
  const y2 = cy + r * Math.sin(rad(endAngleDeg));
  const largeArc = endAngleDeg - startAngleDeg <= 180 ? 0 : 1;
  return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
}

/** Bespoke Open GPU Cluster HBM Core — Crimson bottleneck -> PagedAttention & Continuous Batching ring */
const GpuHbmClusterNode: React.FC<{
  cx: number;
  cy: number;
  radius: number;
  mode: "bottleneck" | "warming" | "vllm";
  vramPct: number;
  sec: number;
  vllmBlend: number;
  opacity?: number;
}> = ({ cx, cy, radius, mode, vramPct, sec, vllmBlend, opacity = 1 }) => {
  if (opacity <= 0.01) return null;

  const isBottleneck = mode === "bottleneck";
  const accent = isBottleneck
    ? SD_PALETTE.coral
    : mode === "vllm"
    ? SD_PALETTE.mint
    : SD_PALETTE.amber;

  const pulse = isBottleneck ? 0.5 + 0.5 * Math.sin(sec * 10) : 0.25 + 0.25 * Math.sin(sec * 3.5);
  const blockCount = 24;
  const blockColors = [SD_PALETTE.amber, SD_PALETTE.cyan, SD_PALETTE.mint, SD_PALETTE.amber, SD_PALETTE.cyan];

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={opacity}>
      {/* Subtle radial thermal / compute aura */}
      <circle r={radius + 36 + pulse * 14} fill={accent} opacity={isBottleneck ? 0.13 + pulse * 0.08 : 0.07} />

      {/* Crimson shockwave when VRAM is pinned at 1 req/GPU */}
      {isBottleneck && (
        <circle
          r={radius + 8 + ((sec * 82) % 72)}
          fill="none"
          stroke={SD_PALETTE.coral}
          strokeWidth={1.8}
          opacity={Math.max(0, 0.68 - (((sec * 82) % 72) / 72) * 0.68)}
        />
      )}

      {/* Outer precision hairline reticle */}
      <circle
        r={radius + 16}
        fill="none"
        stroke={accent}
        strokeOpacity={0.26}
        strokeWidth={1.3}
        strokeDasharray="4 9"
        transform={`rotate(${sec * (isBottleneck ? -8 : 16)})`}
      />

      {/* Inner translucent obsidian wafer disc */}
      <circle
        r={radius - 18}
        fill="rgba(12, 16, 24, 0.92)"
        stroke="rgba(148, 163, 184, 0.24)"
        strokeWidth={1.5}
      />

      {/* Segmented HBM Memory Ring: fragmented crimson hold vs tightly packed PagedAttention blocks */}
      {Array.from({ length: blockCount }, (_, i) => {
        const span = 360 / blockCount;
        const gap = isBottleneck ? 5.5 : 2.6;
        const a0 = i * span + gap / 2;
        const a1 = (i + 1) * span - gap / 2;
        const filled = i / blockCount < vramPct / 100;
        // In bottleneck mode: monolithic crimson hold with wasted fragmented slots; in vLLM: packed multicolor pages
        const isWastedGap = isBottleneck && i % 4 === 3;
        const segColor = isBottleneck
          ? isWastedGap
            ? "rgba(224, 108, 117, 0.22)"
            : SD_PALETTE.coral
          : vllmBlend > 0.35
          ? blockColors[(i + Math.floor(sec * 1.4)) % blockColors.length]
          : SD_PALETTE.amber;
        const segOpacity = filled ? (isBottleneck && isWastedGap ? 0.35 : 0.9) : 0.14;

        return (
          <path
            key={i}
            d={describeArc(0, 0, radius, a0, a1)}
            fill="none"
            stroke={filled ? segColor : "rgba(148, 163, 184, 0.18)"}
            strokeWidth={isBottleneck ? 9 : 11}
            strokeLinecap="butt"
            opacity={segOpacity}
          />
        );
      })}

      {/* Continuous Batching inner iteration rotor (visible in vLLM mode) */}
      {vllmBlend > 0.05 && (
        <g opacity={vllmBlend}>
          <circle
            r={radius - 30}
            fill="none"
            stroke="rgba(148, 163, 184, 0.18)"
            strokeWidth={1.2}
          />
          {Array.from({ length: 12 }, (_, k) => {
            const ang = (k / 12) * Math.PI * 2 + sec * 1.35;
            const slotR = radius - 30;
            const active = (k + Math.floor(sec * 3)) % 12 !== 0;
            return (
              <circle
                key={k}
                cx={Math.cos(ang) * slotR}
                cy={Math.sin(ang) * slotR}
                r={active ? 4.4 : 2.6}
                fill={k % 3 === 0 ? SD_PALETTE.mint : k % 3 === 1 ? SD_PALETTE.amber : SD_PALETTE.cyan}
                opacity={active ? 0.92 : 0.3}
              />
            );
          })}
        </g>
      )}

      {/* Bottleneck stalled queue halo dots */}
      {isBottleneck && (
        <g>
          {Array.from({ length: 10 }, (_, k) => {
            const ang = -Math.PI * 0.85 + (k / 9) * Math.PI * 0.7;
            const jitter = Math.sin(sec * 6 + k * 1.7) * 4;
            const rr = radius + 30 + jitter;
            return (
              <circle
                key={k}
                cx={Math.cos(ang) * rr}
                cy={Math.sin(ang) * rr}
                r={4.2}
                fill={SD_PALETTE.coral}
                opacity={0.78}
              />
            );
          })}
        </g>
      )}

      {/* Center crisp instrument typography */}
      <text
        y={-18}
        textAnchor="middle"
        fill={SD_PALETTE.hero}
        fontSize={radius > 130 ? 32 : 26}
        fontWeight={800}
        letterSpacing="0.04em"
      >
        {mode === "vllm" ? "vLLM · GPU" : "GPU CLUSTER"}
      </text>
      <text
        y={14}
        textAnchor="middle"
        fill={accent}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={radius > 130 ? 19 : 16.5}
        fontWeight={700}
      >
        {isBottleneck
          ? `HBM ${Math.round(vramPct)}% · 1 REQ/GPU`
          : mode === "vllm"
          ? "PAGED HBM · 94% PACK"
          : "KV WARM · PREFILL −65%"}
      </text>
      <text
        y={44}
        textAnchor="middle"
        fill={SD_PALETTE.muted}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={16}
        fontWeight={600}
      >
        {isBottleneck
          ? "10s HOLD · OOM RISK"
          : mode === "vllm"
          ? "CONT. BATCH · TTFT 240ms"
          : "PREFIX AFFINITY READY"}
      </text>
    </g>
  );
};

/** Bespoke Open Optical Prism for Hybrid Vector RAG (BM25 + HNSW + Reranker) */
const HybridRagPrismNode: React.FC<{
  cx: number;
  cy: number;
  sec: number;
  opacity: number;
}> = ({ cx, cy, sec, opacity }) => {
  if (opacity <= 0.01) return null;
  const shimmer = 0.5 + 0.5 * Math.sin(sec * 3.4);

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={opacity}>
      {/* Soft ice-steel halo */}
      <circle r={92} fill={SD_PALETTE.cyan} opacity={0.05 + shimmer * 0.03} />

      {/* Open optical triangular prism (hairline geometry, zero heavy box) */}
      <polygon
        points="0,-68 68,48 -68,48"
        fill="rgba(12, 16, 24, 0.90)"
        stroke={SD_PALETTE.cyan}
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      {/* Inner refraction chords representing BM25 + HNSW converging into Reranker */}
      <line x1={-34} y1={-8} x2={34} y2={-8} stroke={SD_PALETTE.cyan} strokeOpacity={0.35} strokeWidth={1.3} />
      <line x1={-48} y1={18} x2={48} y2={18} stroke={SD_PALETTE.amber} strokeOpacity={0.42} strokeWidth={1.3} />
      <line x1={0} y1={-68} x2={0} y2={48} stroke={SD_PALETTE.hero} strokeOpacity={0.22} strokeWidth={1.1} strokeDasharray="3 5" />

      {/* 3 crisp vertex nodes */}
      <circle cx={0} cy={-68} r={4} fill={SD_PALETTE.cyan} />
      <circle cx={-68} cy={48} r={4} fill={SD_PALETTE.cyan} />
      <circle cx={68} cy={48} r={4} fill={SD_PALETTE.amber} />

      {/* Center + sub labels */}
      <text y={8} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={21} fontWeight={800} letterSpacing="0.04em">
        HYBRID RAG
      </text>
      <text
        y={34}
        textAnchor="middle"
        fill={SD_PALETTE.cyan}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={13.5}
        fontWeight={700}
      >
        BM25 · HNSW
      </text>
      <text
        y={74}
        textAnchor="middle"
        fill={SD_PALETTE.amber}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={15}
        fontWeight={700}
      >
        + RERANKER
      </text>
    </g>
  );
};

/** Bespoke Open Compass Reticle for Prefix-Aware KV Cache Router */
const KvRouterNode: React.FC<{
  cx: number;
  cy: number;
  sec: number;
  opacity: number;
}> = ({ cx, cy, sec, opacity }) => {
  if (opacity <= 0.01) return null;

  return (
    <g transform={`translate(${cx}, ${cy})`} opacity={opacity}>
      <circle r={88} fill={SD_PALETTE.amber} opacity={0.06} />
      {/* Rotating hairline compass diamond */}
      <g transform={`rotate(${sec * 18})`}>
        <circle
          r={64}
          fill="none"
          stroke={SD_PALETTE.amber}
          strokeOpacity={0.35}
          strokeWidth={1.4}
          strokeDasharray="6 8"
        />
      </g>
      {/* Crisp rotated diamond aperture */}
      <polygon
        points="0,-58 58,0 0,58 -58,0"
        fill="rgba(12, 16, 24, 0.92)"
        stroke={SD_PALETTE.amber}
        strokeWidth={2.2}
      />
      {/* 4 cardinal pins */}
      {[0, 90, 180, 270].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return (
          <circle
            key={deg}
            cx={Math.cos(rad) * 58}
            cy={Math.sin(rad) * 58}
            r={3.8}
            fill={SD_PALETTE.amber}
          />
        );
      })}
      <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={20} fontWeight={800} letterSpacing="0.04em">
        KV ROUTER
      </text>
      <text
        y={19}
        textAnchor="middle"
        fill={SD_PALETTE.amber}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={13.5}
        fontWeight={700}
      >
        PREFIX HASH
      </text>
      <text
        y={82}
        textAnchor="middle"
        fill={SD_PALETTE.muted}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={15}
        fontWeight={600}
      >
        WARM WORKER PIN
      </text>
    </g>
  );
};

const DesignAIAssistantScaleScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 15);
  const bCacheRag = beatRange(beats, "cache_rag", 15, 23);
  const bGpuSse = beatRange(beats, "gpu_batch_sse", 38, 18);
  const bTrade = beatRange(beats, "tradeoffs", 56, 14);

  const credit =
    manifest?.credits?.[0]?.display_text ||
    "Kwon et al. (vLLM PagedAttention) · Production LLM Serving";

  // Smooth stage envelopes
  const inTradeoffs = sec >= bTrade.start;
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.85, sec);
  const stageFade = 1 - smooth(bTrade.start - 0.15, bTrade.start + 0.65, sec);

  // Beat 2 sub-envelopes: Semantic Cache enters first -> Hybrid RAG + KV Router illuminate cleanly
  const cacheEnter = smooth(bCacheRag.start + 0.3, bCacheRag.start + 1.5, sec);
  const ragMid = bCacheRag.start + bCacheRag.dur * 0.42;
  const ragEnter = smooth(ragMid, ragMid + 1.4, sec);
  const kvMid = bCacheRag.start + bCacheRag.dur * 0.66;
  const kvEnter = smooth(kvMid, kvMid + 1.3, sec);

  // Beat 3 envelope: Focus shifts to vLLM Continuous Batching + PagedAttention + SSE stream
  const vllmEnter = smooth(bGpuSse.start + 0.25, bGpuSse.start + 1.5, sec);
  const sseEnter = smooth(bGpuSse.start + bGpuSse.dur * 0.42, bGpuSse.start + bGpuSse.dur * 0.56, sec);

  // Front-end dimming during Beat 3 so vLLM GPU ring & SSE stream take visual center stage cleanly
  const frontendDim = 1 - vllmEnter * 0.82;

  // Dynamic GPU geometry & telemetry
  const gpuY = interpolate(vllmEnter, [0, 1], [1260, 995]);
  const gpuRadius = interpolate(vllmEnter, [0, 1], [108, 152]);
  const vramPct =
    sec < bCacheRag.start
      ? 48 + 48 * smooth(bPrompt.start + 2.0, bPrompt.start + 7.5, sec)
      : sec < bGpuSse.start
      ? interpolate(ragEnter, [0, 1], [94, 62])
      : interpolate(vllmEnter, [0, 1], [62, 94]);

  const gpuMode: "bottleneck" | "warming" | "vllm" =
    sec < bCacheRag.start + 0.8 ? "bottleneck" : sec < bGpuSse.start + 0.4 ? "warming" : "vllm";

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · LLM SERVING";
  let headerTitle = "Design an AI Assistant";
  let headerSub = "Millions of prompts · each holds expensive GPU VRAM for 10s";
  let headerAccent = SD_PALETTE.coral;

  if (sec >= bCacheRag.start && sec < bGpuSse.start) {
    if (ragEnter < 0.35) {
      headerEyebrow = "GATE 1 · SEMANTIC CACHE";
      headerTitle = "Deflect Repeat Prompts";
      headerSub = "Vector cosine > 0.95 returns cached answers in 15 ms";
      headerAccent = SD_PALETTE.mint;
    } else {
      headerEyebrow = "GATE 2 · HYBRID RAG + KV AFFINITY";
      headerTitle = "Enrich & Pin Warm Prefixes";
      headerSub = "BM25 + HNSW + Reranker → route shared system prompts to warm KV";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (sec >= bGpuSse.start && sec < bTrade.start) {
    headerEyebrow = "INFERENCE · vLLM + SSE STREAMING";
    headerTitle = "Batch Tightly, Stream Early";
    headerSub = "Continuous Batching + PagedAttention → TTFT drops under 300 ms";
    headerAccent = SD_PALETTE.mint;
  } else if (inTradeoffs) {
    headerEyebrow = "INTERVIEW METRICS · LLM SERVING";
    headerTitle = "TTFT vs. TPOT Bottlenecks";
    headerSub = "Separate prefill compute from decode memory bandwidth";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient subtle radial glow tracks narrative arc
  const bgAccent =
    sec < bCacheRag.start && sec > 2.2
      ? SD_PALETTE.coral
      : sec >= bCacheRag.start && sec < bGpuSse.start
      ? ragEnter > 0.4
        ? SD_PALETTE.amber
        : SD_PALETTE.mint
      : sec >= bGpuSse.start && sec < bTrade.start
      ? SD_PALETTE.mint
      : SD_PALETTE.cyan;

  // Caption highlight accent for key technical terms
  const captionAccent = /latency|cost|blows|expensive|fragmented|bottlenecks/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /prefix|kv|reranker|pagedattention|sixty|prefill|bandwidth/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /semantic|fifteen|continuous|stream|server-sent|three|hundred|cache/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /rag|bm25|hnsw|vector|token|gpu/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  // Fixed spacious coordinates (1080 x 1920)
  const clientX = 540;
  const clientY = 420;
  const cacheX = 540;
  const cacheY = 670;
  const ragX = 290;
  const ragY = 965;
  const kvX = 775;
  const kvY = 965;
  const gpuX = 540;

  // SSE streaming token curve (GPU right edge -> sweeping up to Clients right edge)
  const sseP0: [number, number] = [gpuX + 128, gpuY - 82];
  const sseP1: [number, number] = [865, 760];
  const sseP2: [number, number] = [820, 520];
  const sseP3: [number, number] = [clientX + 76, clientY + 18];
  const streamTokens = ["def", "serve", "(q):", "yield", "tok"];

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.095}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          LIVE FLUID LLM ARCHITECTURE STAGE (Acts 1–3) — ZERO CHUNKY BOXES!
         =================================================================== */}
      {stageFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: stageFade }}
        >
          {/* --- A. ACT 1: NAIVE DIRECT CLIENT -> GPU CONDUITS (Crimson VRAM Overload) --- */}
          {cacheEnter < 0.98 && (
            <g opacity={1 - cacheEnter}>
              <PhotonConduit
                p0={[clientX - 96, clientY + 48]}
                p1={[clientX - 235, 720]}
                p2={[gpuX - 210, 990]}
                p3={[gpuX - 74, gpuY - 96]}
                color={SD_PALETTE.coral}
                count={9}
                speed={0.62}
                sec={sec}
              />
              <PhotonConduit
                p0={[clientX, clientY + 58]}
                p1={[clientX, 740]}
                p2={[gpuX, 990]}
                p3={[gpuX, gpuY - 110]}
                color={SD_PALETTE.coral}
                count={11}
                speed={0.74}
                sec={sec}
              />
              <PhotonConduit
                p0={[clientX + 96, clientY + 48]}
                p1={[clientX + 235, 720]}
                p2={[gpuX + 210, 990]}
                p3={[gpuX + 74, gpuY - 96]}
                color={SD_PALETTE.coral}
                count={9}
                speed={0.66}
                sec={sec}
              />
            </g>
          )}

          {/* --- B. ACT 2: SEMANTIC CACHE + HYBRID RAG + PREFIX KV ROUTING CONDUITS --- */}
          {cacheEnter > 0.02 && (
            <g opacity={cacheEnter * frontendDim}>
              {/* Incoming prompt stream: Clients -> Semantic Cache */}
              <PhotonConduit
                p0={[clientX - 54, clientY + 50]}
                p1={[clientX - 115, 515]}
                p2={[cacheX - 105, 555]}
                p3={[cacheX - 44, cacheY - 82]}
                color={SD_PALETTE.cyan}
                count={7}
                speed={0.85}
                sec={sec}
              />
              {/* Fast Semantic Cache Hit deflection loop (15ms sage return!) */}
              <PhotonConduit
                p0={[cacheX + 54, cacheY - 76]}
                p1={[cacheX + 210, 565]}
                p2={[clientX + 215, 480]}
                p3={[clientX + 64, clientY + 34]}
                color={SD_PALETTE.mint}
                count={8}
                speed={1.2}
                sec={sec}
                opacity={smooth(bCacheRag.start + 1.4, bCacheRag.start + 2.6, sec)}
              />

              {/* Fresh Miss -> Hybrid Vector RAG Prism */}
              {ragEnter > 0.02 && (
                <g opacity={ragEnter}>
                  <PhotonConduit
                    p0={[cacheX - 72, cacheY + 52]}
                    p1={[405, 765]}
                    p2={[330, 825]}
                    p3={[ragX + 6, ragY - 68]}
                    color={SD_PALETTE.cyan}
                    count={5}
                    speed={0.72}
                    sec={sec}
                  />
                  {/* Enriched context -> Prefix KV Router */}
                  <PhotonConduit
                    p0={[ragX + 68, ragY + 12]}
                    p1={[445, 935]}
                    p2={[615, 935]}
                    p3={[kvX - 58, kvY]}
                    color={SD_PALETTE.amber}
                    count={5}
                    speed={0.78}
                    sec={sec}
                    opacity={kvEnter}
                  />
                </g>
              )}

              {/* Prefix KV Router -> Warm GPU Worker Sector */}
              {kvEnter > 0.02 && (
                <PhotonConduit
                  p0={[kvX - 18, kvY + 56]}
                  p1={[730, 1110]}
                  p2={[665, 1150]}
                  p3={[gpuX + 86, gpuY - 74]}
                  color={SD_PALETTE.amber}
                  count={6}
                  speed={0.85}
                  sec={sec}
                  opacity={kvEnter}
                  strokeWidth={2.8}
                />
              )}
            </g>
          )}

          {/* --- C. ACT 3: CONTINUOUS BATCHING INGRESS + CRISP SAGE SSE TOKEN STREAM --- */}
          {vllmEnter > 0.02 && (
            <g opacity={vllmEnter}>
              {/* Multi-request packed ingress into vLLM GPU cluster (left sweeping curve) */}
              <PhotonConduit
                p0={[clientX - 76, clientY + 24]}
                p1={[235, 520]}
                p2={[215, 760]}
                p3={[gpuX - 128, gpuY - 82]}
                color={SD_PALETTE.cyan}
                count={9}
                speed={0.88}
                sec={sec}
              />
              {/* Crisp Sage-Emerald SSE Token Return Stream */}
              <PhotonConduit
                p0={sseP0}
                p1={sseP1}
                p2={sseP2}
                p3={sseP3}
                color={SD_PALETTE.mint}
                count={12}
                speed={1.25}
                sec={sec}
                opacity={Math.max(0.25, sseEnter)}
                strokeWidth={3.0}
              />
              {/* Bare floating monospace token glyphs riding smoothly along SSE stream */}
              {sseEnter > 0.15 &&
                streamTokens.map((tok, i) => {
                  const t = ((sec * 0.55 + i / streamTokens.length) % 1 + 1) % 1;
                  const [tx, ty] = evalCubicBezier(t, sseP0, sseP1, sseP2, sseP3);
                  const edgeFade = Math.min(1, t * 5, (1 - t) * 5) * sseEnter;
                  return (
                    <text
                      key={tok}
                      x={tx + 28}
                      y={ty}
                      fill={SD_PALETTE.mint}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={18}
                      fontWeight={700}
                      opacity={edgeFade * 0.88}
                    >
                      {tok}
                    </text>
                  );
                })}
            </g>
          )}

          {/* --- D. ICONIC OPEN NODES (Zero Rectangular Flowchart Boxes!) --- */}

          {/* 1. Client Swarm Constellation Ring (top) */}
          <g transform={`translate(${clientX}, ${clientY})`}>
            <circle r={72} fill={SD_PALETTE.cyan} opacity={0.07} />
            <circle
              r={56}
              fill="rgba(12, 16, 24, 0.90)"
              stroke="rgba(148,163,184,0.36)"
              strokeWidth={1.7}
              strokeDasharray="5 7"
            />
            {Array.from({ length: 8 }, (_, k) => {
              const a = (k / 8) * Math.PI * 2 + sec * 0.45;
              return (
                <circle
                  key={k}
                  cx={Math.cos(a) * 56}
                  cy={Math.sin(a) * 56}
                  r={4.2}
                  fill={SD_PALETTE.hero}
                  opacity={0.84}
                />
              );
            })}
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={22} fontWeight={800}>
              CLIENTS
            </text>
            <text
              y={21}
              textAnchor="middle"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={700}
            >
              MILLIONS RPM
            </text>
          </g>

          {/* 2. Semantic Cache Iris Ring (Act 2 — softens during Act 3) */}
          <ConcentricRingNode
            cx={cacheX}
            cy={cacheY}
            radius={86}
            label="SEMANTIC"
            sublabel="COS > 0.95 · 15ms"
            ringColor={SD_PALETTE.mint}
            progress={smooth(bCacheRag.start + 0.8, bCacheRag.start + 2.4, sec) * 0.95}
            progressLabel="CACHE HIT 38%"
            pulse={0.4 + 0.4 * Math.sin(sec * 3.8)}
            opacity={cacheEnter * frontendDim}
            scale={0.88 + 0.12 * cacheEnter}
          />

          {/* 3. Hybrid Vector RAG Prism (Act 2 left) */}
          <HybridRagPrismNode
            cx={ragX}
            cy={ragY}
            sec={sec}
            opacity={ragEnter * frontendDim}
          />

          {/* 4. Prefix-Aware KV Cache Router (Act 2 right) */}
          <KvRouterNode
            cx={kvX}
            cy={kvY}
            sec={sec}
            opacity={kvEnter * frontendDim}
          />

          {/* 5. GPU Cluster HBM Core / vLLM Continuous Batching Concentric Ring */}
          <GpuHbmClusterNode
            cx={gpuX}
            cy={gpuY}
            radius={gpuRadius}
            mode={gpuMode}
            vramPct={vramPct}
            sec={sec}
            vllmBlend={vllmEnter}
          />

          {/* --- E. ORTHOGONAL HAIRLINE LEADER-LINE CALLOUTS --- */}

          {/* Act 1 Callouts: Crimson GPU VRAM Bottleneck */}
          <LeaderCallout
            targetX={gpuX + 114}
            targetY={gpuY - 12}
            labelX={795}
            labelY={1145}
            badge="10s VRAM HOLD"
            caption="1 request pins GPU"
            color={SD_PALETTE.coral}
            align="right"
            opacity={smooth(bPrompt.start + 3.0, bPrompt.start + 4.4, sec) * (1 - cacheEnter)}
          />
          <LeaderCallout
            targetX={gpuX - 114}
            targetY={gpuY - 38}
            labelX={295}
            labelY={965}
            badge="COST SPIKE"
            caption="Idle compute · OOM"
            color={SD_PALETTE.coral}
            align="left"
            opacity={smooth(bPrompt.start + 6.5, bPrompt.start + 8.0, sec) * (1 - cacheEnter)}
          />

          {/* Act 2 Callouts: Semantic Cache Hit + Hybrid RAG + KV Prefix Affinity */}
          <LeaderCallout
            targetX={cacheX + 94}
            targetY={cacheY - 24}
            labelX={790}
            labelY={595}
            badge="HIT · 15ms"
            caption="Skips GPU entirely"
            color={SD_PALETTE.mint}
            align="right"
            opacity={smooth(bCacheRag.start + 1.8, bCacheRag.start + 3.0, sec) * (1 - vllmEnter)}
          />
          <LeaderCallout
            targetX={ragX - 52}
            targetY={ragY + 42}
            labelX={275}
            labelY={1145}
            badge="HYBRID RAG"
            caption="BM25 + HNSW + Rerank"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={ragEnter * (1 - vllmEnter)}
          />
          <LeaderCallout
            targetX={kvX + 54}
            targetY={kvY + 28}
            labelX={800}
            labelY={1145}
            badge="WARM KV"
            caption="Shared system prefix"
            color={SD_PALETTE.amber}
            align="right"
            opacity={kvEnter * (1 - vllmEnter)}
          />

          {/* Act 3 Callouts: PagedAttention + Continuous Batching + SSE Streaming */}
          <LeaderCallout
            targetX={gpuX - 156}
            targetY={gpuY - 46}
            labelX={285}
            labelY={845}
            badge="PAGED HBM"
            caption="Zero block waste"
            color={SD_PALETTE.amber}
            align="left"
            opacity={vllmEnter}
          />
          <LeaderCallout
            targetX={gpuX - 140}
            targetY={gpuY + 72}
            labelX={290}
            labelY={1205}
            badge="CONT. BATCH"
            caption="Pack dozens per GPU"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={smooth(bGpuSse.start + 2.2, bGpuSse.start + 3.5, sec)}
          />
          <LeaderCallout
            targetX={805}
            targetY={660}
            labelX={795}
            labelY={540}
            badge="SSE · <300ms"
            caption="Token-by-token TTFT"
            color={SD_PALETTE.mint}
            align="right"
            opacity={sseEnter}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN HAIRLINE LLM SERVING METRICS SUMMARY (Zero chunky cards!)
         =================================================================== */}
      {tradeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 385,
            left: 76,
            right: 76,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 44,
          }}
        >
          {/* Metric 1: TTFT */}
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
                TTFT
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
                &lt; 300 ms · PREFILL-BOUND
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>Compute-bound</strong> prompt ingestion · cut via{" "}
              <strong style={{ color: SD_PALETTE.amber }}>Prefix KV Cache</strong> &amp; SSE streaming
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(110, 211, 166, 0.85)",
                paddingLeft: 30,
              }}
            >
              Time-to-First-Token · governs perceived responsiveness
            </div>
          </div>

          {/* Metric 2: TPOT */}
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
                TPOT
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
                TOKENS/SEC · HBM-BOUND
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>Memory-bandwidth-bound</strong> decode · scaled via{" "}
              <strong style={{ color: SD_PALETTE.cyan }}>Continuous Batching</strong> &amp; PagedAttention
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(147, 197, 232, 0.85)",
                paddingLeft: 30,
              }}
            >
              Time-Per-Output-Token · governs reading speed &amp; throughput
            </div>
          </div>

          {/* Metric 3: Cost Lever */}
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
                Semantic + Prefix KV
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
                −60%+ GPU SPEND
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              Deflects repeat prompts in <strong style={{ color: SD_PALETTE.mint }}>15 ms</strong> &amp; reuses warm system-prompt KV blocks
            </div>
          </div>

          {/* Interview Rule Summary Line */}
          <div
            style={{
              borderTop: "1px solid rgba(148,163,184,0.22)",
              paddingTop: 24,
              textAlign: "center",
              fontSize: 26,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.42,
            }}
          >
            Filter with <span style={{ color: SD_PALETTE.mint }}>Semantic Cache</span>, pin{" "}
            <span style={{ color: SD_PALETTE.amber }}>Prefix KV</span>, pack with{" "}
            <span style={{ color: SD_PALETTE.cyan }}>vLLM + SSE</span>.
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

export default DesignAIAssistantScaleScene;
