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

const TOP_5_RESULTS = [
  { rank: "01", query: "system design", score: "98.4K", bar: 1.0 },
  { rank: "02", query: "system design interview", score: "74.2K", bar: 0.76 },
  { rank: "03", query: "system architecture", score: "51.8K", bar: 0.54 },
  { rank: "04", query: "system calls linux", score: "33.1K", bar: 0.36 },
  { rank: "05", query: "system monitor", score: "24.6K", bar: 0.27 },
];

const SearchAutocompleteScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 14);
  const bTrie = beatRange(beats, "topk_trie", 14, 21);
  const bPipe = beatRange(beats, "offline_pipeline", 35, 22);
  const bTrade = beatRange(beats, "tradeoffs", 57, 13);

  const credit =
    manifest?.credits?.[0]?.display_text || "Alex Xu (Search Autocomplete) · Trie Prefix Caching";

  // Smooth stage envelopes
  const promptVis = 1 - smooth(bTrie.start - 0.15, bTrie.start + 0.55, sec);
  const trieVis =
    smooth(bTrie.start - 0.1, bTrie.start + 0.65, sec) *
    (1 - smooth(bPipe.start - 0.15, bPipe.start + 0.55, sec));
  const pipeVis =
    smooth(bPipe.start - 0.1, bPipe.start + 0.65, sec) *
    (1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec));
  const tradeVis = smooth(bTrade.start, bTrade.start + 0.75, sec);

  // --- ACT 1: Prompt keystroke storm & 50ms latency SLA ---
  const pFrac = clamp01((sec - bPrompt.start) / Math.max(1, bPrompt.dur));
  const promptText = "system design";
  const typedCount = Math.min(promptText.length, Math.max(1, Math.floor(pFrac * 18)));
  const typedSlice = promptText.slice(0, typedCount);
  const naiveLatencyMs = Math.round(interpolate(smooth(0.18, 0.78, pFrac), [0, 1], [18, 240]));
  const slaBreached = naiveLatencyMs > 50;
  const cursorOn = Math.floor(sec * 2.6) % 2 === 0;

  // --- ACT 2: Precomputed Top-K Trie ('s' -> 'y' -> 's') ---
  const tElapsed = sec - bTrie.start;
  const tFrac = clamp01(tElapsed / Math.max(1, bTrie.dur));
  const hop1 = smooth(0.14, 0.24, tFrac); // root -> s
  const hop2 = smooth(0.28, 0.38, tFrac); // s -> y
  const hop3 = smooth(0.42, 0.52, tFrac); // y -> s ('sys')
  const top5Reveal = smooth(0.50, 0.66, tFrac);
  const returnHit = smooth(0.64, 0.76, tFrac);
  const trieTyped =
    hop3 > 0.3 ? "sys" : hop2 > 0.3 ? "sy" : hop1 > 0.3 ? "s" : "";

  // --- ACT 3: Offline Pipeline & Immutable Snapshot Swap ---
  const oElapsed = sec - bPipe.start;
  const oFrac = clamp01(oElapsed / Math.max(1, bPipe.dur));
  const lockWarn =
    smooth(0.02, 0.10, oFrac) * (1 - smooth(0.24, 0.34, oFrac));
  const asyncFlow = smooth(0.26, 0.40, oFrac);
  const aggProgress = clamp01((oFrac - 0.36) / 0.28);
  const swapWave = smooth(0.62, 0.76, oFrac);
  const swapped = smooth(0.74, 0.84, oFrac);
  const debounceActive = smooth(0.72, 0.86, oFrac);

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · CASE STUDY";
  let headerTitle = "Search Autocomplete";
  let headerSub = "Every keystroke fires a query — ranked results must appear in < 50 ms";
  let headerAccent = slaBreached ? SD_PALETTE.coral : SD_PALETTE.cyan;

  if (sec >= bTrie.start && sec < bPipe.start) {
    headerEyebrow = "DATA STRUCTURE · PRECOMPUTED TRIE";
    headerTitle = "Cache Top-5 On Every Node";
    headerSub = "Walk 3 pointers ('s' → 'y' → 's') · zero subtree scan · O(prefix) in 4 ms";
    headerAccent = returnHit > 0.3 ? SD_PALETTE.mint : SD_PALETTE.amber;
  } else if (sec >= bPipe.start && sec < bTrade.start) {
    if (lockWarn > 0.25) {
      headerEyebrow = "CONCURRENCY TRAP · WRITE LOCKS";
      headerTitle = "Never Mutate The Live Trie";
      headerSub = "Live writes lock prefix nodes and stall tens of thousands of readers";
      headerAccent = SD_PALETTE.coral;
    } else {
      headerEyebrow = "WRITE PATH · OFFLINE SNAPSHOT SWAP";
      headerTitle = "Build Offline, Swap Cleanly";
      headerSub = "Async query logs → hourly aggregator → atomic RAM swap + 150 ms debounce";
      headerAccent = swapped > 0.4 ? SD_PALETTE.mint : SD_PALETTE.amber;
    }
  } else if (sec >= bTrade.start) {
    headerEyebrow = "INTERVIEW SUMMARY · ARCHITECTURE";
    headerTitle = "Autocomplete Tradeoffs";
    headerSub = "Three architectural pillars that hold sub-50 ms at global scale";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient background glow tracks system state
  const bgAccent =
    (promptVis > 0.3 && slaBreached) || lockWarn > 0.3
      ? SD_PALETTE.coral
      : trieVis > 0.3
      ? returnHit > 0.4
        ? SD_PALETTE.mint
        : SD_PALETTE.amber
      : pipeVis > 0.3
      ? swapped > 0.4
        ? SD_PALETTE.mint
        : SD_PALETTE.cyan
      : SD_PALETTE.amber;

  // Keyword accent color for kinetic captions
  const captionAccent = /laggy|stall|locks|never|mutate/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /top|five|precompute|snapshot|swap|tradeoffs|trie/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /milliseconds|constant|instantly|cleanly|ram|seventy|percent/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /keystroke|prefix|async|pipeline|debouncing|edge/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  // --- Geometry constants for Act 2 Trie ---
  const nRoot: [number, number] = [445, 550];
  const nS: [number, number] = [385, 700];
  const nY: [number, number] = [465, 855];
  const nSys: [number, number] = [365, 1025];

  // Dimmed unvisited sibling/subtree nodes
  const dimNodes: Array<{
    from: [number, number];
    to: [number, number];
    ch: string;
    r?: number;
  }> = [
    { from: nRoot, to: [220, 685], ch: "a", r: 22 },
    { from: nRoot, to: [645, 680], ch: "c", r: 22 },
    { from: nS, to: [215, 840], ch: "e", r: 20 },
    { from: nS, to: [625, 835], ch: "u", r: 20 },
    { from: nY, to: [610, 995], ch: "n", r: 19 },
    // Deep subtree beneath 'sys' (intentionally dimmed — NEVER traversed at query time!)
    { from: nSys, to: [225, 1185], ch: "t", r: 17 },
    { from: nSys, to: [365, 1205], ch: "c", r: 17 },
    { from: nSys, to: [500, 1185], ch: "o", r: 17 },
    { from: [225, 1185], to: [175, 1315], ch: "e", r: 13 },
    { from: [225, 1185], to: [275, 1315], ch: "a", r: 13 },
    { from: [365, 1205], to: [365, 1330], ch: "f", r: 13 },
  ];

  // --- Geometry constants for Act 3 Pipeline ---
  const pClient: [number, number] = [275, 480];
  const pEdge: [number, number] = [535, 480];
  const pLiveTrie: [number, number] = [805, 595];
  const pLogs: [number, number] = [285, 965];
  const pAgg: [number, number] = [715, 1110];

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.11}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACT 1: FAST KEYSTROKE FLOOD & 50ms LATENCY BUDGET
         =================================================================== */}
      {promptVis > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: promptVis }}
        >
          {/* Minimalist Hairline Search Bar (ZERO heavy card box!) */}
          <g transform="translate(0, 445)">
            {/* Subtle magnifying reticle */}
            <circle
              cx={198}
              cy={-16}
              r={16}
              fill="none"
              stroke={SD_PALETTE.cyan}
              strokeWidth={2.4}
            />
            <line
              x1={210}
              y1={-4}
              x2={222}
              y2={8}
              stroke={SD_PALETTE.cyan}
              strokeWidth={2.4}
              strokeLinecap="round"
            />

            {/* Live typed prefix string */}
            <text
              x={248}
              y={-4}
              fill={SD_PALETTE.hero}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={42}
              fontWeight={700}
              letterSpacing="0.02em"
            >
              {typedSlice}
              <tspan fill={SD_PALETTE.amber} opacity={cursorOn ? 1 : 0}>
                |
              </tspan>
            </text>

            {/* Hairline baseline with active progress glow */}
            <line
              x1={165}
              y1={24}
              x2={915}
              y2={24}
              stroke="rgba(148,163,184,0.28)"
              strokeWidth={1.8}
            />
            <line
              x1={165}
              y1={24}
              x2={165 + (750 * typedCount) / promptText.length}
              y2={24}
              stroke={slaBreached ? SD_PALETTE.coral : SD_PALETTE.cyan}
              strokeWidth={2.8}
            />

            {/* Individual keystroke pulse ticks below baseline */}
            {Array.from({ length: Math.min(typedCount, 10) }, (_, i) => {
              const kx = 256 + i * 26;
              const age = Math.max(0, pFrac * 18 - i);
              const pulseR = 6 + ((age * 16) % 24);
              const pulseOp = Math.max(0, 0.72 - ((age * 16) % 24) / 34);
              return (
                <g key={i}>
                  <circle cx={kx} cy={24} r={3.5} fill={SD_PALETTE.cyan} />
                  <circle
                    cx={kx}
                    cy={24}
                    r={pulseR}
                    fill="none"
                    stroke={SD_PALETTE.cyan}
                    strokeWidth={1.4}
                    opacity={pulseOp}
                  />
                </g>
              );
            })}

            {/* Right-aligned live QPS telemetry */}
            <text
              x={915}
              y={-6}
              textAnchor="end"
              fill={slaBreached ? SD_PALETTE.coral : SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={22}
              fontWeight={700}
            >
              {`${Math.round(12 + 38 * smooth(0.05, 0.65, pFrac))}K QPS`}
            </text>
          </g>

          {/* Rapid Keystroke Prefix Conduits cascading downward */}
          <PhotonConduit
            p0={[295, 480]}
            p1={[265, 650]}
            p2={[385, 760]}
            p3={[460, 860]}
            color={slaBreached ? SD_PALETTE.coral : SD_PALETTE.cyan}
            count={9}
            speed={1.08}
            sec={sec}
          />
          <PhotonConduit
            p0={[440, 480]}
            p1={[440, 660]}
            p2={[510, 760]}
            p3={[520, 840]}
            color={slaBreached ? SD_PALETTE.coral : SD_PALETTE.cyan}
            count={11}
            speed={1.24}
            sec={sec}
          />
          <PhotonConduit
            p0={[595, 480]}
            p1={[625, 650]}
            p2={[595, 760]}
            p3={[575, 845]}
            color={slaBreached ? SD_PALETTE.coral : SD_PALETTE.amber}
            count={9}
            speed={1.14}
            sec={sec}
          />
          <PhotonConduit
            p0={[765, 480]}
            p1={[815, 665]}
            p2={[695, 775]}
            p3={[625, 875]}
            color={slaBreached ? SD_PALETTE.coral : SD_PALETTE.cyan}
            count={8}
            speed={0.98}
            sec={sec}
          />

          {/* Floating keystroke prefix badges drifting along conduits */}
          {["'s'", "'sy'", "'sys'", "'syst'", "'syste'"].map((tok, idx) => {
            const prog = ((sec * 0.55 + idx * 0.2) % 1 + 1) % 1;
            const tx = 260 + idx * 130 + Math.sin(prog * Math.PI) * (idx < 2 ? 40 : -40);
            const ty = 515 + prog * 280;
            const op = Math.min(1, prog * 5, (1 - prog) * 4) * 0.85;
            return (
              <text
                key={tok}
                x={tx}
                y={ty}
                textAnchor="middle"
                fill={SD_PALETTE.hero}
                opacity={op}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={19}
                fontWeight={700}
              >
                {tok}
              </text>
            );
          })}

          {/* Open Radial Latency Budget Ring (center-lower stage) */}
          <ConcentricRingNode
            cx={540}
            cy={1020}
            radius={148}
            label={`${naiveLatencyMs} ms`}
            sublabel={slaBreached ? "NAIVE SCAN · LAGGY" : "BUDGET < 50 ms"}
            ringColor={slaBreached ? SD_PALETTE.coral : SD_PALETTE.mint}
            progress={clamp01(naiveLatencyMs / 250)}
            progressLabel={slaBreached ? "EXCEEDS 50ms SLA" : "INSTANT FEEL"}
            pulse={slaBreached ? 0.5 + 0.5 * Math.sin(sec * 10) : 0.2}
          />

          {/* 50ms SLA threshold notch on the radial ring */}
          <g transform="translate(540, 1020)">
            {/* 50/250 = 20% around from -90 deg => -18 deg */}
            <line
              x1={Math.cos((-18 * Math.PI) / 180) * 132}
              y1={Math.sin((-18 * Math.PI) / 180) * 132}
              x2={Math.cos((-18 * Math.PI) / 180) * 168}
              y2={Math.sin((-18 * Math.PI) / 180) * 168}
              stroke={SD_PALETTE.amber}
              strokeWidth={3}
            />
            {slaBreached && (
              <circle
                r={154 + ((sec * 85) % 64)}
                fill="none"
                stroke={SD_PALETTE.coral}
                strokeWidth={1.8}
                opacity={Math.max(0, 0.65 - (((sec * 85) % 64) / 64) * 0.65)}
              />
            )}
          </g>

          {/* Hairline Leader Callouts */}
          <LeaderCallout
            targetX={540 + Math.cos((-18 * Math.PI) / 180) * 166}
            targetY={1020 + Math.sin((-18 * Math.PI) / 180) * 166}
            labelX={810}
            labelY={890}
            badge="< 50ms SLA"
            caption="Typing feels instant"
            color={SD_PALETTE.amber}
            align="right"
            opacity={smooth(0.10, 0.24, pFrac)}
          />
          <LeaderCallout
            targetX={390}
            targetY={1055}
            labelX={270}
            labelY={1225}
            badge="EVERY KEY"
            caption="50K+ prefix req/sec"
            color={slaBreached ? SD_PALETTE.coral : SD_PALETTE.cyan}
            align="left"
            opacity={smooth(0.28, 0.44, pFrac)}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 2: SLEEK GLOWING RADIAL TRIE ('s' -> 'y' -> 's') + TOP-5 GOLD RING
         =================================================================== */}
      {trieVis > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: trieVis }}
        >
          {/* Minimalist Search Prefix Hairline at top */}
          <g transform="translate(0, 415)">
            <text
              x={165}
              y={-12}
              fill={SD_PALETTE.muted}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={18}
              fontWeight={600}
              letterSpacing="0.14em"
            >
              QUERY PREFIX
            </text>
            <text
              x={345}
              y={-8}
              fill={SD_PALETTE.hero}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={44}
              fontWeight={800}
              letterSpacing="0.1em"
            >
              {trieTyped || " "}
              <tspan fill={SD_PALETTE.amber} opacity={cursorOn ? 1 : 0}>
                _
              </tspan>
            </text>
            <text
              x={915}
              y={-10}
              textAnchor="end"
              fill={returnHit > 0.3 ? SD_PALETTE.mint : SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={23}
              fontWeight={700}
            >
              {returnHit > 0.3 ? "4 ms · O(1) HIT" : "3 POINTER HOPS"}
            </text>
            <line
              x1={165}
              y1={14}
              x2={915}
              y2={14}
              stroke="rgba(148,163,184,0.24)"
              strokeWidth={1.5}
            />
            <line
              x1={165}
              y1={14}
              x2={165 + 750 * Math.max(0.15, hop3)}
              y2={14}
              stroke={returnHit > 0.3 ? SD_PALETTE.mint : SD_PALETTE.amber}
              strokeWidth={2.5}
            />
          </g>

          {/* Unvisited Sibling & Subtree Branches (Faint hairline context — zero scan!) */}
          <g opacity={0.34}>
            {dimNodes.map((n, idx) => {
              const midY = (n.from[1] + n.to[1]) / 2;
              return (
                <g key={idx}>
                  <path
                    d={`M ${n.from[0]} ${n.from[1]} C ${n.from[0]} ${midY}, ${n.to[0]} ${midY}, ${n.to[0]} ${n.to[1]}`}
                    fill="none"
                    stroke={SD_PALETTE.muted}
                    strokeWidth={1.5}
                    strokeDasharray={n.to[1] > 1100 ? "4 7" : undefined}
                  />
                  <circle
                    cx={n.to[0]}
                    cy={n.to[1]}
                    r={n.r || 18}
                    fill="#0E1420"
                    stroke="rgba(148,163,184,0.35)"
                    strokeWidth={1.4}
                  />
                  <text
                    x={n.to[0]}
                    y={n.to[1] + 6}
                    textAnchor="middle"
                    fill={SD_PALETTE.muted}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={18}
                    fontWeight={600}
                  >
                    {n.ch}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Faint dashed divider showing unvisited deep subtree */}
          <g opacity={smooth(0.12, 0.30, tFrac) * 0.72}>
            <line
              x1={140}
              y1={1135}
              x2={560}
              y2={1135}
              stroke={SD_PALETTE.coral}
              strokeOpacity={0.36}
              strokeWidth={1.4}
              strokeDasharray="6 8"
            />
            <text
              x={350}
              y={1376}
              textAnchor="middle"
              fill="rgba(224, 108, 117, 0.78)"
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={18}
              fontWeight={700}
              letterSpacing="0.08em"
            >
              SUBTREE SKIPPED · ZERO DFS
            </text>
          </g>

          {/* Active Trie Traversal Conduits: Search -> ROOT -> 's' -> 'y' -> 's' */}
          <PhotonConduit
            p0={[445, 434]}
            p1={[445, 478]}
            p2={[445, 502]}
            p3={[nRoot[0], nRoot[1] - 34]}
            color={SD_PALETTE.cyan}
            count={3}
            speed={1.0}
            sec={sec}
            opacity={0.9}
          />
          <PhotonConduit
            p0={[nRoot[0] - 12, nRoot[1] + 32]}
            p1={[nRoot[0] - 34, 622]}
            p2={[nS[0] + 10, 636]}
            p3={[nS[0] + 4, nS[1] - 36]}
            color={SD_PALETTE.cyan}
            count={4}
            speed={1.1}
            sec={sec}
            opacity={hop1}
          />
          <PhotonConduit
            p0={[nS[0] + 14, nS[1] + 34]}
            p1={[nS[0] + 38, 774]}
            p2={[nY[0] - 20, 790]}
            p3={[nY[0] - 8, nY[1] - 36]}
            color={SD_PALETTE.cyan}
            count={4}
            speed={1.15}
            sec={sec}
            opacity={hop2}
          />
          <PhotonConduit
            p0={[nY[0] - 18, nY[1] + 34]}
            p1={[nY[0] - 48, 930]}
            p2={[nSys[0] + 36, 945]}
            p3={[nSys[0] + 16, nSys[1] - 58]}
            color={SD_PALETTE.amber}
            count={5}
            speed={1.25}
            sec={sec}
            opacity={hop3}
          />

          {/* Fast Return Hit Loop: 'sys' -> Search Line (4ms glowing sage-emerald!) */}
          <PhotonConduit
            p0={[nSys[0] - 60, nSys[1] - 24]}
            p1={[110, 880]}
            p2={[115, 560]}
            p3={[215, 434]}
            color={SD_PALETTE.mint}
            count={7}
            speed={1.35}
            sec={sec}
            opacity={returnHit}
          />

          {/* Active Trie Nodes: ROOT, 's', 'y' */}
          {[
            { pos: nRoot, label: "ROOT", sub: "Ø", act: 1, col: SD_PALETTE.cyan, r: 34 },
            { pos: nS, label: "s", sub: "1", act: hop1, col: SD_PALETTE.cyan, r: 36 },
            { pos: nY, label: "y", sub: "2", act: hop2, col: SD_PALETTE.cyan, r: 36 },
          ].map((node, idx) => (
            <g key={idx} transform={`translate(${node.pos[0]}, ${node.pos[1]})`}>
              <circle
                r={node.r + 16}
                fill={node.col}
                opacity={0.04 + node.act * 0.1}
              />
              <circle
                r={node.r}
                fill="#0D121D"
                stroke={node.act > 0.2 ? node.col : "rgba(148,163,184,0.34)"}
                strokeWidth={node.act > 0.2 ? 2.8 : 1.6}
              />
              <text
                y={node.label === "ROOT" ? 6 : 8}
                textAnchor="middle"
                fill={SD_PALETTE.hero}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={node.label === "ROOT" ? 16 : 28}
                fontWeight={800}
              >
                {node.label}
              </text>
              {node.label !== "ROOT" && node.act > 0.2 && (
                <text
                  x={-node.r - 16}
                  y={6}
                  textAnchor="end"
                  fill={SD_PALETTE.cyan}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={16}
                  fontWeight={700}
                  opacity={node.act}
                >
                  {`HOP ${node.sub}`}
                </text>
              )}
            </g>
          ))}

          {/* HERO NODE: 'sys' with Cached TOP 5 Champagne-Gold Concentric Ring */}
          <g transform={`translate(${nSys[0]}, ${nSys[1]})`}>
            {/* Soft champagne-gold ambient aura */}
            <circle
              r={74 + hop3 * 18 + Math.sin(sec * 5) * 4}
              fill={SD_PALETTE.amber}
              opacity={0.05 + hop3 * 0.11}
            />
            {/* Rotating dashed champagne-gold Top-5 cache ring */}
            <circle
              r={64}
              fill="none"
              stroke={SD_PALETTE.amber}
              strokeOpacity={0.35 + hop3 * 0.55}
              strokeWidth={2}
              strokeDasharray="8 8"
              transform={`rotate(${sec * 36})`}
            />
            {/* Solid champagne-gold radial ring */}
            <circle
              r={52}
              fill="#0E131E"
              stroke={hop3 > 0.2 ? SD_PALETTE.amber : "rgba(148,163,184,0.35)"}
              strokeWidth={3.5}
            />
            {/* Active sweeping champagne-gold arc */}
            <circle
              r={58}
              fill="none"
              stroke={returnHit > 0.4 ? SD_PALETTE.mint : SD_PALETTE.amber}
              strokeWidth={4.5}
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 58}
              strokeDashoffset={2 * Math.PI * 58 * (1 - hop3)}
              transform="rotate(-90)"
            />
            <text
              y={-2}
              textAnchor="middle"
              fill={SD_PALETTE.hero}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={30}
              fontWeight={800}
            >
              s
            </text>
            <text
              y={22}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={14}
              fontWeight={800}
              letterSpacing="0.08em"
            >
              TOP 5
            </text>
            {/* Compact prefix tag underneath */}
            <text
              y={88}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={19}
              fontWeight={800}
              opacity={hop3}
            >
              prefix: "sys"
            </text>
          </g>

          {/* OPEN HAIRLINE TOP-5 RANKED SUGGESTIONS FAN-OUT (Zero card chrome!) */}
          {top5Reveal > 0.02 && (
            <g opacity={top5Reveal}>
              {/* Orthogonal champagne-gold hairline wire from 'sys' node to Top-5 list */}
              <polyline
                points={`${nSys[0] + 66},${nSys[1]} ${515},${nSys[1]} ${565},${965} ${590},${965}`}
                fill="none"
                stroke={SD_PALETTE.amber}
                strokeOpacity={0.75}
                strokeWidth={1.8}
              />
              <circle cx={nSys[0] + 66} cy={nSys[1]} r={4.5} fill={SD_PALETTE.amber} />

              {/* Inverted monospace header pill (zero box panel!) */}
              <rect x={592} y={900} width={166} height={28} rx={4} fill={SD_PALETTE.amber} />
              <text
                x={675}
                y={920}
                textAnchor="middle"
                fill="#0A0C10"
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={17}
                fontWeight={800}
              >
                CACHED TOP 5
              </text>
              <text
                x={774}
                y={920}
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={17}
                fontWeight={700}
              >
                IN NODE RAM
              </text>

              {/* Hairline ranked rows */}
              {TOP_5_RESULTS.map((item, idx) => {
                const rowY = 964 + idx * 54;
                const rowEnter = smooth(idx * 0.14, idx * 0.14 + 0.35, top5Reveal);
                const barW = 340 * item.bar * rowEnter;
                const isTop = idx === 0;
                return (
                  <g
                    key={item.rank}
                    transform={`translate(592, ${rowY})`}
                    opacity={rowEnter}
                  >
                    <text
                      x={0}
                      y={0}
                      fill={isTop ? SD_PALETTE.amber : SD_PALETTE.muted}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={18}
                      fontWeight={700}
                    >
                      {item.rank}
                    </text>
                    <text
                      x={38}
                      y={0}
                      fill={isTop ? SD_PALETTE.hero : "#D3DCE8"}
                      fontSize={23}
                      fontWeight={isTop ? 800 : 600}
                    >
                      {item.query}
                    </text>
                    <text
                      x={396}
                      y={0}
                      textAnchor="end"
                      fill={isTop ? SD_PALETTE.amber : SD_PALETTE.muted}
                      fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                      fontSize={17}
                      fontWeight={700}
                    >
                      {item.score}
                    </text>
                    {/* Hairline frequency bar */}
                    <line
                      x1={38}
                      y1={14}
                      x2={396}
                      y2={14}
                      stroke="rgba(148,163,184,0.16)"
                      strokeWidth={1.5}
                    />
                    <line
                      x1={38}
                      y1={14}
                      x2={38 + barW}
                      y2={14}
                      stroke={isTop ? SD_PALETTE.amber : SD_PALETTE.mint}
                      strokeOpacity={isTop ? 0.9 : 0.55}
                      strokeWidth={2.4}
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* Hairline Leader Callouts */}
          <LeaderCallout
            targetX={142}
            targetY={690}
            labelX={245}
            labelY={545}
            badge="4 ms · O(1)"
            caption="Instant RAM return"
            color={SD_PALETTE.mint}
            align="left"
            opacity={returnHit}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 3: DECOUPLED READ/WRITE — ASYNC LOGS -> OFFLINE SNAPSHOT SWAP
         =================================================================== */}
      {pipeVis > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: pipeVis }}
        >
          {/* Subtle Horizontal Hairline Plane Divider: LIVE READ PATH vs OFFLINE BUILD PATH */}
          <line
            x1={76}
            y1={795}
            x2={1004}
            y2={795}
            stroke="rgba(148,163,184,0.22)"
            strokeWidth={1.4}
            strokeDasharray="6 10"
          />
          <text
            x={82}
            y={780}
            fill={SD_PALETTE.mint}
            fontFamily="Menlo, Monaco, 'SF Mono', monospace"
            fontSize={17}
            fontWeight={700}
            letterSpacing="0.14em"
            opacity={0.8}
          >
            LIVE READ PATH · ZERO WRITE LOCKS
          </text>
          <text
            x={82}
            y={824}
            fill={SD_PALETTE.amber}
            fontFamily="Menlo, Monaco, 'SF Mono', monospace"
            fontSize={17}
            fontWeight={700}
            letterSpacing="0.14em"
            opacity={0.8}
          >
            OFFLINE DATA PIPELINE · HOURLY BUILD
          </text>

          {/* --- A. LIVE READ CONDUITS (Client -> Edge Cache -> Live RAM Trie) --- */}
          <PhotonConduit
            p0={[pClient[0] + 66, pClient[1] - 12]}
            p1={[385, 456]}
            p2={[435, 456]}
            p3={[pEdge[0] - 62, pEdge[1] - 12]}
            color={debounceActive > 0.3 ? SD_PALETTE.cyan : SD_PALETTE.hero}
            count={debounceActive > 0.3 ? 3 : 8}
            speed={debounceActive > 0.3 ? 0.65 : 1.15}
            sec={sec}
          />
          {/* Edge Cache -> Live RAM Trie (only cache misses reach origin!) */}
          <PhotonConduit
            p0={[pEdge[0] + 62, pEdge[1] + 10]}
            p1={[645, 505]}
            p2={[675, 540]}
            p3={[pLiveTrie[0] - 106, pLiveTrie[1] - 28]}
            color={lockWarn > 0.3 ? SD_PALETTE.coral : SD_PALETTE.cyan}
            count={debounceActive > 0.3 ? 4 : 7}
            speed={lockWarn > 0.3 ? 0.25 : 0.95}
            sec={sec}
          />
          {/* Fast Read Return (Live RAM Trie -> Edge -> Client) */}
          <PhotonConduit
            p0={[pLiveTrie[0] - 104, pLiveTrie[1] + 22]}
            p1={[640, 625]}
            p2={[430, 565]}
            p3={[pClient[0] + 64, pClient[1] + 24]}
            color={SD_PALETTE.mint}
            count={lockWarn > 0.3 ? 1 : 8}
            speed={lockWarn > 0.3 ? 0.2 : 1.18}
            sec={sec}
            opacity={lockWarn > 0.3 ? 0.25 : 0.95}
          />

          {/* --- B. ASYNC LOG STREAM (Client/Edge -> Query Logs Disc) --- */}
          <PhotonConduit
            p0={[pClient[0], pClient[1] + 74]}
            p1={[pClient[0] - 24, 680]}
            p2={[pLogs[0] - 16, 790]}
            p3={[pLogs[0], pLogs[1] - 64]}
            color={SD_PALETTE.cyan}
            count={7}
            speed={0.78}
            sec={sec}
            opacity={asyncFlow}
            dashed
          />

          {/* --- C. LOGS -> OFFLINE AGGREGATOR CONDUIT --- */}
          <PhotonConduit
            p0={[pLogs[0] + 78, pLogs[1] + 24]}
            p1={[455, 1025]}
            p2={[515, 1090]}
            p3={[pAgg[0] - 102, pAgg[1] + 4]}
            color={SD_PALETTE.amber}
            count={6}
            speed={0.68}
            sec={sec}
            opacity={asyncFlow}
          />

          {/* --- D. IMMUTABLE SNAPSHOT ATOMIC SWAP ARC (Aggregator -> Live RAM Trie) --- */}
          <PhotonConduit
            p0={[pAgg[0] + 74, pAgg[1] - 68]}
            p1={[890, 965]}
            p2={[910, 775]}
            p3={[pLiveTrie[0] + 68, pLiveTrie[1] + 84]}
            color={SD_PALETTE.amber}
            count={4}
            speed={0.85}
            sec={sec}
            opacity={swapWave}
            particleRadius={8.5}
            strokeWidth={3.2}
          />

          {/* --- NODE 1: Client + 150ms Debounce Ring (Top-Left) --- */}
          <g transform={`translate(${pClient[0]}, ${pClient[1]})`}>
            <circle
              r={76}
              fill={SD_PALETTE.cyan}
              opacity={0.07 + debounceActive * 0.04}
            />
            <circle
              r={62}
              fill="#0D121D"
              stroke={debounceActive > 0.3 ? SD_PALETTE.cyan : "rgba(148,163,184,0.4)"}
              strokeWidth={2.4}
            />
            {/* 150ms Debounce sweeping arc */}
            <circle
              r={68}
              fill="none"
              stroke={SD_PALETTE.amber}
              strokeWidth={3.2}
              strokeDasharray={`${Math.PI * 136 * 0.38} ${Math.PI * 136}`}
              transform={`rotate(${sec * 120})`}
              opacity={debounceActive}
            />
            <text y={-6} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={22} fontWeight={800}>
              CLIENT
            </text>
            <text
              y={20}
              textAnchor="middle"
              fill={debounceActive > 0.3 ? SD_PALETTE.amber : SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={700}
            >
              {debounceActive > 0.3 ? "150ms WAIT" : "TYPING"}
            </text>
            {debounceActive > 0.3 && (
              <text
                y={96}
                textAnchor="middle"
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={17}
                fontWeight={700}
                opacity={debounceActive}
              >
                −70% QPS
              </text>
            )}
          </g>

          {/* --- NODE 2: Browser + CDN Edge Cache Ring (Top-Center) --- */}
          <g transform={`translate(${pEdge[0]}, ${pEdge[1]})`}>
            <circle r={64} fill={SD_PALETTE.mint} opacity={0.05 + debounceActive * 0.07} />
            <circle
              r={54}
              fill="#0D121D"
              stroke={debounceActive > 0.3 ? SD_PALETTE.mint : "rgba(148,163,184,0.34)"}
              strokeWidth={2.2}
              strokeDasharray="6 6"
            />
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={19} fontWeight={800}>
              EDGE
            </text>
            <text
              y={18}
              textAnchor="middle"
              fill={SD_PALETTE.mint}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={15}
              fontWeight={700}
            >
              CDN CACHE
            </text>
          </g>

          {/* --- NODE 3: Live Immutable Trie in RAM (Top-Right) --- */}
          <ConcentricRingNode
            cx={pLiveTrie[0]}
            cy={pLiveTrie[1]}
            radius={104}
            label={swapped > 0.5 ? "TRIE v43" : "TRIE v42"}
            sublabel={
              lockWarn > 0.3
                ? "WRITE LOCK STALL"
                : swapped > 0.5
                ? "SWAPPED · 0 LOCK"
                : "READ-ONLY RAM"
            }
            ringColor={
              lockWarn > 0.3
                ? SD_PALETTE.coral
                : swapped > 0.3 && swapped < 0.85
                ? SD_PALETTE.amber
                : SD_PALETTE.mint
            }
            progress={lockWarn > 0.3 ? 0.32 : 1}
            progressLabel={lockWarn > 0.3 ? "READERS BLOCKED" : "4 ms · IMMUTABLE"}
            pulse={
              lockWarn > 0.3
                ? 0.5 + 0.5 * Math.sin(sec * 12)
                : swapped > 0.45 && swapped < 0.9
                ? 0.8
                : 0.25
            }
          />

          {/* Crimson lock-warning ring flash early in Act 3 */}
          {lockWarn > 0.15 && (
            <g transform={`translate(${pLiveTrie[0]}, ${pLiveTrie[1]})`} opacity={lockWarn}>
              <circle
                r={116 + ((sec * 75) % 45)}
                fill="none"
                stroke={SD_PALETTE.coral}
                strokeWidth={2}
                opacity={Math.max(0, 0.7 - (((sec * 75) % 45) / 45) * 0.7)}
              />
            </g>
          )}

          {/* --- NODE 4: Async Query Log Stream (Bottom-Left) --- */}
          <DatabaseDiscNode
            cx={pLogs[0]}
            cy={pLogs[1]}
            label="QUERY LOGS"
            cpuPct={14}
            statusText="ASYNC STREAM"
            sec={sec}
            opacity={0.35 + asyncFlow * 0.65}
          />

          {/* --- NODE 5: Hourly Offline Aggregator & Builder (Bottom-Right) --- */}
          <ConcentricRingNode
            cx={pAgg[0]}
            cy={pAgg[1]}
            radius={98}
            label="BUILDER"
            sublabel={aggProgress > 0.85 ? "SNAPSHOT v43" : "AGGREGATE · 1h"}
            ringColor={SD_PALETTE.amber}
            progress={Math.max(0.08, aggProgress)}
            progressLabel={
              aggProgress > 0.85 ? "READY TO SWAP" : `RANKING ${Math.round(aggProgress * 100)}%`
            }
            pulse={swapWave * 0.7}
            opacity={0.3 + asyncFlow * 0.7}
          />

          {/* Hairline Leader Callouts */}
          <LeaderCallout
            targetX={pLiveTrie[0] - 85}
            targetY={pLiveTrie[1] - 70}
            labelX={645}
            labelY={385}
            badge="LOCK STALL"
            caption="Mutating live RAM blocks reads"
            color={SD_PALETTE.coral}
            align="left"
            opacity={lockWarn}
          />
          <LeaderCallout
            targetX={888}
            targetY={868}
            labelX={810}
            labelY={880}
            badge="ATOMIC SWAP"
            caption="Fresh immutable Trie"
            color={SD_PALETTE.amber}
            align="left"
            opacity={swapWave}
          />
          <LeaderCallout
            targetX={pClient[0] - 58}
            targetY={pClient[1] - 32}
            labelX={278}
            labelY={362}
            badge="150ms DEBOUNCE"
            caption="Browser + Edge cache"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={debounceActive}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN EDITORIAL HAIRLINE TRADEOFF SUMMARY (ZERO CHUNKY BOXES!)
         =================================================================== */}
      {tradeVis > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 380,
            left: 78,
            right: 78,
            opacity: tradeVis,
            display: "flex",
            flexDirection: "column",
            gap: 44,
          }}
        >
          {/* Pillar 1: Precomputed Top-K Trie */}
          <div
            style={{
              borderTop: "1.5px solid rgba(230, 199, 122, 0.48)",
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
                Precomputed Top-K Trie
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
                O(prefix) · 5ms
              </span>
            </div>
            <div style={{ fontSize: 26, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 31 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Instant pointer-walk reads</strong> ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Slight extra RAM</strong> to cache Top-5 per node
            </div>
          </div>

          {/* Pillar 2: Offline Snapshot Swap */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.48)",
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
                Offline Snapshot Swap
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
                0 LOCK CONTENTION
              </span>
            </div>
            <div style={{ fontSize: 26, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 31 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Readers never stall on writes</strong> ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Hourly rebuild lag</strong> via async log pipeline
            </div>
          </div>

          {/* Pillar 3: Debounce + Edge Cache */}
          <div
            style={{
              borderTop: "1.5px solid rgba(147, 197, 232, 0.48)",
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
                Debounce + Edge Cache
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
                −70%+ QPS
              </span>
            </div>
            <div style={{ fontSize: 26, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 31 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ 150 ms client debounce + CDN</strong> ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Tiny initial wait</strong> absorbs burst typing
            </div>
          </div>

          {/* Bottom Editorial Takeaway Line */}
          <div
            style={{
              borderTop: "1px solid rgba(148,163,184,0.22)",
              paddingTop: 26,
              textAlign: "center",
              fontSize: 26,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.42,
            }}
          >
            Decouple <span style={{ color: SD_PALETTE.amber }}>read-only Top-K RAM</span> from{" "}
            <span style={{ color: SD_PALETTE.mint }}>offline immutable builds</span> to hold sub-50 ms.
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

export default SearchAutocompleteScene;
