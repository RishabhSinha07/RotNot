import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BareHeader,
  BeatTiming,
  buildKineticCaptions,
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

const DOC_ROWS = [
  { id: "doc_000014", snippet: "…raft consensus leader election log…", hit: false },
  { id: "doc_000019", snippet: "…distributed cache invalidation ttl…", hit: true },
  { id: "doc_000042", snippet: "…lru cache eviction policy memory…", hit: false },
  { id: "doc_000063", snippet: "…distributed lock fencing token…", hit: false },
  { id: "doc_000087", snippet: "…sharded distributed cache cluster…", hit: true },
  { id: "doc_000108", snippet: "…write-through cache latency p99…", hit: false },
  { id: "doc_500M", snippet: "…sequential full-table disk sweep…", hit: false },
];

const POSTING_TERMS = [
  {
    term: "cache",
    color: SD_PALETTE.cyan,
    y: 790,
    docs: [
      { id: 4, x: 400, shared: false },
      { id: 19, x: 525, shared: true },
      { id: 42, x: 645, shared: false },
      { id: 87, x: 765, shared: true },
      { id: 108, x: 895, shared: false },
    ],
  },
  {
    term: "distributed",
    color: SD_PALETTE.amber,
    y: 935,
    docs: [
      { id: 11, x: 400, shared: false },
      { id: 19, x: 525, shared: true },
      { id: 63, x: 645, shared: false },
      { id: 87, x: 765, shared: true },
      { id: 214, x: 895, shared: false },
    ],
  },
  {
    term: "memory",
    color: SD_PALETTE.muted,
    y: 1075,
    docs: [
      { id: 4, x: 400, shared: false },
      { id: 28, x: 560, shared: false },
      { id: 63, x: 715, shared: false },
      { id: 140, x: 870, shared: false },
    ],
  },
];

const SHARDS = [
  { id: "SHARD 0", cx: 168, cy: 1070, docs: "250M", localTop: "#19 · 14.8", ms: "8ms", score: 0.94 },
  { id: "SHARD 1", cx: 416, cy: 1135, docs: "250M", localTop: "#87 · 13.6", ms: "11ms", score: 0.88 },
  { id: "SHARD 2", cx: 664, cy: 1135, docs: "250M", localTop: "#412 · 12.9", ms: "9ms", score: 0.82 },
  { id: "SHARD 3", cx: 912, cy: 1070, docs: "250M", localTop: "#904 · 12.1", ms: "12ms", score: 0.77 },
];

const SearchInvertedIndexesScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 15);
  const bInvert = beatRange(beats, "inverted_index", 15, 19);
  const bScatter = beatRange(beats, "scatter_gather", 34, 19);
  const bTrade = beatRange(beats, "tradeoffs", 53, 17);

  const credit =
    manifest?.credits?.[0]?.display_text || "Lucene / Elasticsearch Internals · Manning et al. (IR)";

  // Smooth cross-fades between the 4 architectural stages
  const act1Fade = 1 - smooth(bInvert.start - 0.15, bInvert.start + 0.55, sec);
  const act2Fade =
    smooth(bInvert.start - 0.05, bInvert.start + 0.65, sec) *
    (1 - smooth(bScatter.start - 0.15, bScatter.start + 0.55, sec));
  const act3Fade =
    smooth(bScatter.start - 0.05, bScatter.start + 0.65, sec) *
    (1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec));
  const tradeFade = smooth(bTrade.start - 0.05, bTrade.start + 0.7, sec);

  // Act 1 animations: slow crimson full-text scan crawling row-by-row across 500M rows
  const pFrac = clamp01((sec - bPrompt.start) / Math.max(1, bPrompt.dur));
  const scanCycle = ((sec - bPrompt.start) * 0.18) % 1;
  const activeScanRow = Math.min(DOC_ROWS.length - 1, Math.floor(scanCycle * DOC_ROWS.length));
  const scannedMillions = Math.min(500, Math.round(12 + pFrac * 488));
  const dbCpu = 24 + 75 * smooth(bPrompt.start + 1.8, bPrompt.start + 7.5, sec);

  // Act 2 animations: tokenize -> posting lists -> two-pointer intersection -> BM25 rank
  const invFrac = clamp01((sec - bInvert.start) / Math.max(1, bInvert.dur));
  const tokenSplit = smooth(bInvert.start + 0.8, bInvert.start + 2.8, sec);
  const postingReveal = smooth(bInvert.start + 3.0, bInvert.start + 5.2, sec);
  const intersectSweep = smooth(bInvert.start + 6.8, bInvert.start + 12.2, sec);
  const hit19 = smooth(bInvert.start + 8.1, bInvert.start + 9.2, sec);
  const hit87 = smooth(bInvert.start + 10.6, bInvert.start + 11.7, sec);
  const bm25Reveal = smooth(bInvert.start + 12.4, bInvert.start + 14.5, sec);

  // Act 3 animations: Coordinator scatter -> 4 shards compute local Top-10 -> gather merge
  const scFrac = clamp01((sec - bScatter.start) / Math.max(1, bScatter.dur));
  const shardEnter = smooth(bScatter.start + 0.5, bScatter.start + 2.2, sec);
  const scatterActive = smooth(bScatter.start + 2.4, bScatter.start + 4.0, sec);
  const shardFill = smooth(bScatter.start + 4.8, bScatter.start + 8.8, sec);
  const gatherActive = smooth(bScatter.start + 9.2, bScatter.start + 11.2, sec);
  const globalMerge = smooth(bScatter.start + 12.2, bScatter.start + 14.2, sec);

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · FULL-TEXT SEARCH";
  let headerTitle = "Why SQL LIKE Collapses";
  let headerSub = "LIKE '%distributed cache%' across 500M rows bypasses B-Trees";
  let headerAccent = SD_PALETTE.coral;

  if (sec >= bInvert.start && sec < bScatter.start) {
    headerEyebrow = "DATA STRUCTURE · INVERTED INDEX";
    headerTitle = "Tokenize, Invert & Intersect";
    headerSub = "Map stemmed terms → sorted Doc ID posting lists · rank via BM25";
    headerAccent = intersectSweep > 0.2 ? SD_PALETTE.mint : SD_PALETTE.amber;
  } else if (sec >= bScatter.start && sec < bTrade.start) {
    if (gatherActive < 0.35) {
      headerEyebrow = "DISTRIBUTED SEARCH · SCATTER";
      headerTitle = "Fan Out Across Shards";
      headerSub = "1B documents partitioned across nodes · parallel local BM25";
      headerAccent = SD_PALETTE.cyan;
    } else {
      headerEyebrow = "DISTRIBUTED SEARCH · GATHER";
      headerTitle = "Merge Into Global Top-10";
      headerSub = "Each shard returns local Top-10 · coordinator runs K-way merge";
      headerAccent = SD_PALETTE.mint;
    }
  } else if (sec >= bTrade.start) {
    headerEyebrow = "ARCHITECTURE BOUNDARY · TRADEOFF";
    headerTitle = "Search Engine vs. Primary DB";
    headerSub = "Separate millisecond retrieval from ACID transactional truth";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient radial canvas glow follows the narrative state
  const bgAccent =
    sec < bInvert.start
      ? SD_PALETTE.coral
      : sec < bScatter.start
      ? intersectSweep > 0.25
        ? SD_PALETTE.mint
        : SD_PALETTE.amber
      : sec < bTrade.start
      ? gatherActive > 0.35
        ? SD_PALETTE.mint
        : SD_PALETTE.cyan
      : SD_PALETTE.amber;

  // Kinetic caption keyword color accents (matte semantic palette only!)
  const captionAccent = /like|full-text|scan|stalls|breaks|lag|never/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /inverted|bm25|millisecond|intersects|global|top/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /scatter-gather|coordinator|outbox|cdc|tokenized|posting|shard/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /sql|acid|b-trees|lucene|elasticsearch/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  const coordX = 540;
  const coordY = 695;
  const pointerX = interpolate(intersectSweep, [0, 1], [375, 910]);

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.1}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACT 1: CRIMSON FULL-TEXT SCAN CRAWL (SQL LIKE '%distributed cache%')
         =================================================================== */}
      {act1Fade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act1Fade }}
        >
          {/* Floating monospace SQL query line (open hairline rule, zero box!) */}
          <g transform="translate(540, 395)">
            <text
              y={0}
              textAnchor="middle"
              fill={SD_PALETTE.muted}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={22}
              fontWeight={600}
            >
              SELECT id FROM docs WHERE body{" "}
              <tspan fill={SD_PALETTE.coral} fontWeight={800}>
                LIKE &apos;%distributed cache%&apos;
              </tspan>
            </text>
            <line
              x1={-420}
              y1={24}
              x2={420}
              y2={24}
              stroke={SD_PALETTE.coral}
              strokeOpacity={0.35}
              strokeWidth={1.2}
            />
          </g>

          {/* Bypassed B-Tree optical symbol on top-left */}
          <g transform="translate(185, 515)" opacity={0.82}>
            <circle r={46} fill="none" stroke="rgba(148,163,184,0.28)" strokeWidth={1.5} strokeDasharray="4 6" />
            <circle cx={0} cy={-16} r={5} fill={SD_PALETTE.muted} />
            <circle cx={-18} cy={14} r={5} fill={SD_PALETTE.muted} />
            <circle cx={18} cy={14} r={5} fill={SD_PALETTE.muted} />
            <line x1={0} y1={-11} x2={-18} y2={9} stroke={SD_PALETTE.muted} strokeWidth={1.5} />
            <line x1={0} y1={-11} x2={18} y2={9} stroke={SD_PALETTE.muted} strokeWidth={1.5} />
            {/* Crimson diagonal bypass slash */}
            <line x1={-34} y1={34} x2={34} y2={-34} stroke={SD_PALETTE.coral} strokeWidth={2.8} />
            <text
              y={74}
              textAnchor="middle"
              fill={SD_PALETTE.coral}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={700}
            >
              B-TREE BYPASSED
            </text>
          </g>

          {/* Open 500M Document Full-Scan Ribbon (7 hairline tracks, zero card chrome!) */}
          <g transform="translate(0, 480)">
            {/* Live row-counter header above tracks */}
            <text
              x={315}
              y={-6}
              fill={SD_PALETTE.coral}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={19}
              fontWeight={700}
              letterSpacing="0.06em"
            >
              {`SEQ SCAN · ${scannedMillions}M / 500M ROWS`}
            </text>

            {/* Moving vertical laser sweep bar */}
            <line
              x1={315}
              y1={16 + activeScanRow * 66}
              x2={985}
              y2={16 + activeScanRow * 66}
              stroke={SD_PALETTE.coral}
              strokeWidth={3}
              opacity={0.9}
            />
            <line
              x1={315}
              y1={16 + activeScanRow * 66}
              x2={985}
              y2={16 + activeScanRow * 66}
              stroke={SD_PALETTE.coral}
              strokeWidth={18}
              opacity={0.12}
            />

            {DOC_ROWS.map((row, idx) => {
              const ry = 32 + idx * 66;
              const isCurrent = idx === activeScanRow;
              const wasScanned = idx < activeScanRow;
              const lineColor = isCurrent
                ? SD_PALETTE.coral
                : wasScanned
                ? "rgba(224, 108, 117, 0.36)"
                : "rgba(148, 163, 184, 0.18)";
              return (
                <g key={row.id} transform={`translate(315, ${ry})`}>
                  <line x1={0} y1={24} x2={670} y2={24} stroke={lineColor} strokeWidth={1.2} />
                  <circle
                    cx={8}
                    cy={2}
                    r={isCurrent ? 5.5 : 3.5}
                    fill={isCurrent ? SD_PALETTE.coral : wasScanned ? "rgba(224,108,117,0.55)" : SD_PALETTE.faint}
                  />
                  <text
                    x={26}
                    y={8}
                    fill={isCurrent ? SD_PALETTE.hero : SD_PALETTE.muted}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={19}
                    fontWeight={isCurrent ? 800 : 600}
                  >
                    {row.id}
                  </text>
                  <text
                    x={178}
                    y={8}
                    fill={isCurrent ? SD_PALETTE.coral : "rgba(148, 163, 184, 0.62)"}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={19}
                    fontWeight={isCurrent ? 700 : 500}
                  >
                    {row.snippet}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Clogged crimson scan conduits plunging into Postgres Disk */}
          <PhotonConduit
            p0={[470, 965]}
            p1={[470, 1060]}
            p2={[510, 1120]}
            p3={[515, 1188]}
            color={SD_PALETTE.coral}
            count={8}
            speed={0.48}
            sec={sec}
          />
          <PhotonConduit
            p0={[610, 965]}
            p1={[610, 1060]}
            p2={[570, 1120]}
            p3={[565, 1188]}
            color={SD_PALETTE.coral}
            count={8}
            speed={0.42}
            sec={sec}
          />

          {/* Bottom Cylindrical Database Node saturating under full-table scan */}
          <DatabaseDiscNode
            cx={540}
            cy={1255}
            label="PRIMARY SQL · DISK"
            cpuPct={dbCpu}
            statusText={dbCpu >= 75 ? "24,800 ms · FULL SCAN" : "SCANNING DISK PAGES"}
            sec={sec}
          />

          <LeaderCallout
            targetX={618}
            targetY={1235}
            labelX={748}
            labelY={1145}
            badge="O(N) CRAWL"
            caption="Wildcard kills index"
            color={SD_PALETTE.coral}
            align="right"
            opacity={smooth(bPrompt.start + 3.2, bPrompt.start + 4.8, sec)}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 2: OPTICAL TOKENIZER -> POSTING-LIST INTERSECTION ARCS + BM25
         =================================================================== */}
      {act2Fade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act2Fade }}
        >
          {/* --- A. OPTICAL TOKENIZER PRISM (Top, y=420..625) --- */}
          <g transform="translate(540, 495)">
            {/* Incoming raw document phrase on left */}
            <text
              x={-455}
              y={-18}
              fill={SD_PALETTE.muted}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={600}
              letterSpacing="0.08em"
            >
              RAW DOC #19
            </text>
            <text
              x={-455}
              y={14}
              fill={SD_PALETTE.hero}
              fontSize={24}
              fontWeight={700}
            >
              &ldquo;Distributed Cache&rdquo;
            </text>
            <line
              x1={-225}
              y1={4}
              x2={-78}
              y2={4}
              stroke={SD_PALETTE.cyan}
              strokeOpacity={0.55}
              strokeWidth={2}
              strokeDasharray="6 6"
            />

            {/* Optical Diamond Prism (Tokenizer + Stemmer) */}
            <circle r={72} fill={SD_PALETTE.amber} opacity={0.07} />
            <polygon
              points="0,-64 68,0 0,64 -68,0"
              fill="rgba(14, 20, 34, 0.90)"
              stroke={SD_PALETTE.amber}
              strokeWidth={2.2}
            />
            <polygon
              points="0,-44 46,0 0,44 -46,0"
              fill="none"
              stroke={SD_PALETTE.amber}
              strokeOpacity={0.42}
              strokeWidth={1.3}
              transform={`rotate(${sec * 18})`}
            />
            <text
              y={-5}
              textAnchor="middle"
              fill={SD_PALETTE.hero}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={15}
              fontWeight={800}
              letterSpacing="0.06em"
            >
              TOKENIZE
            </text>
            <text
              y={17}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={13.5}
              fontWeight={700}
            >
              + STEM
            </text>

            {/* Split tokens radiating right */}
            <g opacity={tokenSplit}>
              <text
                x={125}
                y={-28}
                fill={SD_PALETTE.cyan}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={22}
                fontWeight={700}
              >
                &quot;cache&quot; → [19]
              </text>
              <text
                x={125}
                y={8}
                fill={SD_PALETTE.amber}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={22}
                fontWeight={700}
              >
                &quot;distributed&quot; → [19]
              </text>
              <text
                x={125}
                y={44}
                fill={SD_PALETTE.muted}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={19}
                fontWeight={600}
              >
                lowercased · stop-words stripped
              </text>
            </g>
          </g>

          {/* Optical conduits from Tokenizer Prism down to Term Dictionary */}
          <PhotonConduit
            p0={[515, 560]}
            p1={[360, 645]}
            p2={[210, 690]}
            p3={[210, 765]}
            color={SD_PALETTE.cyan}
            count={4}
            speed={0.62}
            sec={sec}
            opacity={tokenSplit}
          />
          <PhotonConduit
            p0={[540, 560]}
            p1={[420, 680]}
            p2={[210, 780]}
            p3={[210, 910]}
            color={SD_PALETTE.amber}
            count={4}
            speed={0.56}
            sec={sec}
            opacity={tokenSplit}
          />

          {/* --- B. INVERTED INDEX POSTING LISTS (Middle, y=735..1125) --- */}
          <g opacity={postingReveal}>
            {/* Section hairline labels */}
            <text
              x={110}
              y={728}
              fill={SD_PALETTE.muted}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={17}
              fontWeight={700}
              letterSpacing="0.12em"
            >
              TERM DICTIONARY
            </text>
            <text
              x={380}
              y={728}
              fill={SD_PALETTE.muted}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={17}
              fontWeight={700}
              letterSpacing="0.12em"
            >
              SORTED POSTING LISTS (DOC IDs)
            </text>
            <line
              x1={105}
              y1={744}
              x2={965}
              y2={744}
              stroke="rgba(148, 163, 184, 0.22)"
              strokeWidth={1.2}
            />

            {/* Vertical two-pointer intersection scanner beam */}
            {intersectSweep > 0.02 && intersectSweep < 0.99 && (
              <g opacity={0.85}>
                <line
                  x1={pointerX}
                  y1={752}
                  x2={pointerX}
                  y2={985}
                  stroke={SD_PALETTE.mint}
                  strokeWidth={2}
                  strokeDasharray="6 6"
                />
                <circle cx={pointerX} cy={790} r={6} fill={SD_PALETTE.mint} />
                <circle cx={pointerX} cy={935} r={6} fill={SD_PALETTE.mint} />
              </g>
            )}

            {/* Luminous Intersection Resonance Arcs locking Doc #19 and Doc #87 */}
            {hit19 > 0.02 && (
              <g opacity={hit19}>
                <path
                  d="M 525 790 C 482 838, 482 887, 525 935"
                  fill="none"
                  stroke={SD_PALETTE.mint}
                  strokeWidth={3.2}
                />
                <path
                  d="M 525 790 C 568 838, 568 887, 525 935"
                  fill="none"
                  stroke={SD_PALETTE.mint}
                  strokeWidth={3.2}
                />
                <circle cx={525} cy={862} r={18} fill="rgba(10, 12, 16, 0.92)" stroke={SD_PALETTE.mint} strokeWidth={1.8} />
                <text
                  x={525}
                  y={868}
                  textAnchor="middle"
                  fill={SD_PALETTE.mint}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={16}
                  fontWeight={800}
                >
                  ∩
                </text>
              </g>
            )}

            {hit87 > 0.02 && (
              <g opacity={hit87}>
                <path
                  d="M 765 790 C 722 838, 722 887, 765 935"
                  fill="none"
                  stroke={SD_PALETTE.mint}
                  strokeWidth={3.2}
                />
                <path
                  d="M 765 790 C 808 838, 808 887, 765 935"
                  fill="none"
                  stroke={SD_PALETTE.mint}
                  strokeWidth={3.2}
                />
                <circle cx={765} cy={862} r={18} fill="rgba(10, 12, 16, 0.92)" stroke={SD_PALETTE.mint} strokeWidth={1.8} />
                <text
                  x={765}
                  y={868}
                  textAnchor="middle"
                  fill={SD_PALETTE.mint}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={16}
                  fontWeight={800}
                >
                  ∩
                </text>
              </g>
            )}

            {/* Term rows & circular sorted Doc ID nodes */}
            {POSTING_TERMS.map((entry, rowIdx) => {
              const dimmed = rowIdx === 2 && intersectSweep > 0.1;
              return (
                <g key={entry.term} opacity={dimmed ? 0.34 : 1}>
                  {/* Horizontal posting rail */}
                  <line
                    x1={315}
                    y1={entry.y}
                    x2={935}
                    y2={entry.y}
                    stroke={entry.color}
                    strokeOpacity={0.28}
                    strokeWidth={1.8}
                  />
                  {/* Term label on left */}
                  <text
                    x={292}
                    y={entry.y + 7}
                    textAnchor="end"
                    fill={entry.color}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={25}
                    fontWeight={800}
                  >
                    {entry.term}
                  </text>
                  {/* Sorted circular Doc ID beads */}
                  {entry.docs.map((doc) => {
                    const isHit =
                      doc.shared &&
                      ((doc.id === 19 && hit19 > 0.2) || (doc.id === 87 && hit87 > 0.2));
                    const nodeColor = isHit ? SD_PALETTE.mint : entry.color;
                    return (
                      <g key={doc.id} transform={`translate(${doc.x}, ${entry.y})`}>
                        {isHit && (
                          <circle
                            r={35 + 4 * Math.sin(sec * 5)}
                            fill={SD_PALETTE.mint}
                            opacity={0.14}
                          />
                        )}
                        <circle
                          r={isHit ? 27 : 22}
                          fill="rgba(10, 12, 16, 0.94)"
                          stroke={nodeColor}
                          strokeWidth={isHit ? 2.8 : 1.7}
                        />
                        <text
                          y={6}
                          textAnchor="middle"
                          fill={isHit ? SD_PALETTE.hero : nodeColor}
                          fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                          fontSize={isHit ? 19 : 17}
                          fontWeight={800}
                        >
                          {doc.id}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </g>

          {/* --- C. BM25 RELEVANCE RANKING OUTPUT (Bottom, y=1185..1435) --- */}
          {bm25Reveal > 0.02 && (
            <g opacity={bm25Reveal}>
              {/* Photon conduits carrying intersected Doc #19 and #87 into BM25 Ranker */}
              <PhotonConduit
                p0={[525, 962]}
                p1={[525, 1085]}
                p2={[390, 1130]}
                p3={[390, 1200]}
                color={SD_PALETTE.mint}
                count={4}
                speed={0.85}
                sec={sec}
              />
              <PhotonConduit
                p0={[765, 962]}
                p1={[765, 1085]}
                p2={[690, 1130]}
                p3={[690, 1200]}
                color={SD_PALETTE.mint}
                count={4}
                speed={0.82}
                sec={sec}
              />

              {/* Open Hairline BM25 Relevance Ranking Strip */}
              <g transform="translate(130, 1220)">
                <text
                  x={0}
                  y={0}
                  fill={SD_PALETTE.mint}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={19}
                  fontWeight={800}
                  letterSpacing="0.12em"
                >
                  BM25 RELEVANCE RANKING · TF × IDF
                </text>
                <line
                  x1={0}
                  y1={16}
                  x2={820}
                  y2={16}
                  stroke={SD_PALETTE.mint}
                  strokeOpacity={0.35}
                  strokeWidth={1.4}
                />

                {/* Rank #1: Doc 19 */}
                <g transform="translate(0, 62)">
                  <text
                    x={0}
                    y={0}
                    fill={SD_PALETTE.hero}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={24}
                    fontWeight={800}
                  >
                    #1 · doc_19
                  </text>
                  <line
                    x1={210}
                    y1={-7}
                    x2={210 + 440 * bm25Reveal}
                    y2={-7}
                    stroke={SD_PALETTE.mint}
                    strokeWidth={7}
                    strokeLinecap="round"
                  />
                  <text
                    x={820}
                    y={0}
                    textAnchor="end"
                    fill={SD_PALETTE.mint}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={23}
                    fontWeight={800}
                  >
                    14.8 · 1.4ms
                  </text>
                </g>

                {/* Rank #2: Doc 87 */}
                <g transform="translate(0, 124)">
                  <text
                    x={0}
                    y={0}
                    fill={SD_PALETTE.muted}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={24}
                    fontWeight={700}
                  >
                    #2 · doc_87
                  </text>
                  <line
                    x1={210}
                    y1={-7}
                    x2={210 + 325 * bm25Reveal}
                    y2={-7}
                    stroke={SD_PALETTE.amber}
                    strokeWidth={7}
                    strokeLinecap="round"
                  />
                  <text
                    x={820}
                    y={0}
                    textAnchor="end"
                    fill={SD_PALETTE.amber}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={23}
                    fontWeight={700}
                  >
                    11.2 · 1.4ms
                  </text>
                </g>
              </g>
            </g>
          )}

          {/* Hairline leader callout */}
          <LeaderCallout
            targetX={765}
            targetY={762}
            labelX={730}
            labelY={655}
            badge="INTERSECT · 1.4ms"
            caption="Skip 499.9M docs"
            color={SD_PALETTE.mint}
            align="right"
            opacity={hit87 * (1 - invFrac * 0.15)}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 3: COORDINATOR PRISM SCATTER-GATHER ACROSS 4 CIRCULAR SHARDS
         =================================================================== */}
      {act3Fade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: act3Fade }}
        >
          {/* 1. Query Origin Constellation (Top, y=425) */}
          <g transform="translate(540, 425)">
            <circle r={66} fill={SD_PALETTE.cyan} opacity={0.07} />
            <circle
              r={52}
              fill="rgba(14, 20, 34, 0.88)"
              stroke="rgba(147, 197, 232, 0.45)"
              strokeWidth={1.6}
              strokeDasharray="5 7"
            />
            <text y={-5} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={21} fontWeight={800}>
              QUERY
            </text>
            <text
              y={20}
              textAnchor="middle"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={700}
            >
              1B DOCS
            </text>
          </g>

          {/* Query -> Coordinator inbound stream */}
          <PhotonConduit
            p0={[540, 480]}
            p1={[540, 535]}
            p2={[540, 565]}
            p3={[coordX, coordY - 88]}
            color={SD_PALETTE.cyan}
            count={5}
            speed={0.95}
            sec={sec}
          />

          {/* 2. SCATTER FAN-OUT CONDUITS (Coordinator -> 4 Search Shards in parallel) */}
          {SHARDS.map((s, idx) => (
            <PhotonConduit
              key={`scatter-${s.id}`}
              p0={[coordX + (idx - 1.5) * 24, coordY + 72]}
              p1={[coordX + (idx - 1.5) * 95, 865]}
              p2={[s.cx, 930]}
              p3={[s.cx, s.cy - 84]}
              color={SD_PALETTE.cyan}
              count={5}
              speed={0.86 + idx * 0.04}
              sec={sec}
              opacity={scatterActive * (1 - gatherActive * 0.55)}
            />
          ))}

          {/* 3. GATHER RETURN CONDUITS (4 Search Shards -> Coordinator Global Top-10 Merge) */}
          {gatherActive > 0.02 &&
            SHARDS.map((s, idx) => (
              <PhotonConduit
                key={`gather-${s.id}`}
                p0={[s.cx + (idx < 2 ? 22 : -22), s.cy - 82]}
                p1={[s.cx + (idx < 2 ? 48 : -48), 915]}
                p2={[coordX + (idx - 1.5) * 65, 845]}
                p3={[coordX + (idx - 1.5) * 18, coordY + 74]}
                color={idx < 2 ? SD_PALETTE.mint : SD_PALETTE.amber}
                count={4}
                speed={0.92 + idx * 0.03}
                sec={sec}
                opacity={gatherActive}
                strokeWidth={2.8}
              />
            ))}

          {/* 4. COORDINATOR OPTICAL PRISM (Upper-Middle, cx=540, cy=695) */}
          <g transform={`translate(${coordX}, ${coordY})`}>
            <circle
              r={104 + 6 * Math.sin(sec * 3.5)}
              fill={gatherActive > 0.4 ? SD_PALETTE.mint : SD_PALETTE.amber}
              opacity={0.08}
            />
            <circle
              r={88}
              fill="none"
              stroke={SD_PALETTE.amber}
              strokeOpacity={0.28}
              strokeWidth={1.3}
              strokeDasharray="6 8"
              transform={`rotate(${sec * 22})`}
            />
            {/* Hexagonal Prism Shell */}
            <polygon
              points="0,-78 74,-36 74,36 0,78 -74,36 -74,-36"
              fill="rgba(14, 20, 34, 0.94)"
              stroke={gatherActive > 0.4 ? SD_PALETTE.mint : SD_PALETTE.amber}
              strokeWidth={2.5}
            />
            <text
              y={-12}
              textAnchor="middle"
              fill={SD_PALETTE.hero}
              fontSize={20}
              fontWeight={800}
              letterSpacing="0.06em"
            >
              COORDINATOR
            </text>
            <text
              y={16}
              textAnchor="middle"
              fill={gatherActive > 0.4 ? SD_PALETTE.mint : SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={700}
            >
              {gatherActive > 0.4 ? "K-WAY MERGE" : "SCATTER ×4"}
            </text>
            <text
              y={42}
              textAnchor="middle"
              fill={SD_PALETTE.muted}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={14}
              fontWeight={600}
            >
              {globalMerge > 0.4 ? "GLOBAL TOP-10" : "PARALLEL FAN-OUT"}
            </text>
          </g>

          {/* 5. FOUR CIRCULAR SEARCH SHARDS */}
          {SHARDS.map((s, idx) => {
            const r = 74;
            const circ = 2 * Math.PI * r;
            const prog = clamp01(shardFill * (0.85 + idx * 0.05));
            const ringCol = gatherActive > 0.3 ? SD_PALETTE.mint : SD_PALETTE.cyan;
            return (
              <g
                key={s.id}
                transform={`translate(${s.cx}, ${s.cy}) scale(${0.86 + 0.14 * shardEnter})`}
                opacity={shardEnter}
              >
                <circle r={r + 18} fill={ringCol} opacity={0.07} />
                <circle
                  r={r - 5}
                  fill="rgba(14, 20, 34, 0.90)"
                  stroke="rgba(148, 163, 184, 0.24)"
                  strokeWidth={1.4}
                />
                <circle r={r} fill="none" stroke="rgba(148, 163, 184, 0.16)" strokeWidth={5} />
                <circle
                  r={r}
                  fill="none"
                  stroke={ringCol}
                  strokeWidth={5.5}
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={circ * (1 - prog)}
                  transform="rotate(-90)"
                />
                <text
                  y={-18}
                  textAnchor="middle"
                  fill={SD_PALETTE.hero}
                  fontSize={19}
                  fontWeight={800}
                >
                  {s.id}
                </text>
                <text
                  y={6}
                  textAnchor="middle"
                  fill={ringCol}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={15}
                  fontWeight={700}
                >
                  {gatherActive > 0.25 ? "LOCAL TOP-10" : `${s.docs} DOCS`}
                </text>
                <text
                  y={30}
                  textAnchor="middle"
                  fill={SD_PALETTE.amber}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={14.5}
                  fontWeight={700}
                >
                  {gatherActive > 0.25 ? s.localTop : s.ms}
                </text>
              </g>
            );
          })}

          {/* 6. GLOBAL TOP-10 MERGED RESULT BEAM (Bottom, y=1305..1435) */}
          {globalMerge > 0.02 && (
            <g transform="translate(110, 1300)" opacity={globalMerge}>
              <text
                x={0}
                y={0}
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={19}
                fontWeight={800}
                letterSpacing="0.12em"
              >
                GLOBAL TOP-10 · MERGED FROM 40 SHARD CANDIDATES
              </text>
              <line
                x1={0}
                y1={16}
                x2={860}
                y2={16}
                stroke={SD_PALETTE.mint}
                strokeOpacity={0.38}
                strokeWidth={1.5}
              />
              {/* Top 3 merged global winners shown as sleek bare inline telemetry */}
              {[
                { rank: "01", doc: "doc_19", shard: "S0", bm25: "14.8", col: SD_PALETTE.mint },
                { rank: "02", doc: "doc_87", shard: "S1", bm25: "13.6", col: SD_PALETTE.mint },
                { rank: "03", doc: "doc_412", shard: "S2", bm25: "12.9", col: SD_PALETTE.amber },
              ].map((hit, i) => (
                <g key={hit.rank} transform={`translate(${i * 295}, 62)`}>
                  <circle cx={8} cy={-7} r={5.5} fill={hit.col} />
                  <text
                    x={24}
                    y={0}
                    fill={SD_PALETTE.hero}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={22}
                    fontWeight={800}
                  >
                    {`#${hit.rank} ${hit.doc}`}
                  </text>
                  <text
                    x={24}
                    y={28}
                    fill={SD_PALETTE.muted}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={17}
                    fontWeight={600}
                  >
                    {`${hit.shard} · BM25 ${hit.bm25}`}
                  </text>
                </g>
              ))}
            </g>
          )}

          {/* Hairline Leader Callouts */}
          <LeaderCallout
            targetX={coordX - 80}
            targetY={coordY - 12}
            labelX={292}
            labelY={610}
            badge="SCATTER ×4"
            caption="Parallel shard fan-out"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={scatterActive * (1 - gatherActive * 0.7)}
          />
          <LeaderCallout
            targetX={coordX + 80}
            targetY={coordY - 12}
            labelX={765}
            labelY={610}
            badge="GATHER · 18ms"
            caption="Merge 4 × Top-10"
            color={SD_PALETTE.mint}
            align="right"
            opacity={gatherActive * (1 - scFrac * 0.05)}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN HAIRLINE TRADEOFF VIEW (Inverted Index vs. Primary SQL DB)
         =================================================================== */}
      {tradeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 375,
            left: 78,
            right: 78,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 44,
          }}
        >
          {/* Option 1: Inverted Index (Elasticsearch / Lucene) */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.45)",
              paddingTop: 26,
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
                  fontSize: 38,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                Inverted Index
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
                LUCENE / ES
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Millisecond keyword &amp; boolean</strong>{" "}
              filtering ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− ~1s near-real-time</strong> refresh lag
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: SD_PALETTE.mint,
                opacity: 0.88,
                paddingLeft: 30,
              }}
            >
              Derived read index: full-text search, facets, BM25 ranking
            </div>
          </div>

          {/* Option 2: Primary SQL DB */}
          <div
            style={{
              borderTop: "1.5px solid rgba(147, 197, 232, 0.45)",
              paddingTop: 26,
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
                Primary SQL DB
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
                ACID SOURCE OF TRUTH
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Transactional durability</strong> &amp;
              constraints ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− O(N) scan</strong> on mid-string LIKE
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: SD_PALETTE.cyan,
                opacity: 0.88,
                paddingLeft: 30,
              }}
            >
              Authoritative store: writes, updates, source records
            </div>
          </div>

          {/* Open Fiber-Optic CDC Outbox Sync Bridge (SVG, zero heavy boxes!) */}
          <div style={{ borderTop: "1.5px solid rgba(230, 199, 122, 0.42)", paddingTop: 22 }}>
            <svg width={924} height={150} viewBox="0 0 924 150">
              {/* Node 1: SQL Commit */}
              <circle cx={96} cy={68} r={34} fill="rgba(14, 20, 34, 0.9)" stroke={SD_PALETTE.cyan} strokeWidth={2} />
              <text x={96} y={74} textAnchor="middle" fill={SD_PALETTE.cyan} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={18} fontWeight={800}>
                SQL
              </text>
              <text x={96} y={128} textAnchor="middle" fill={SD_PALETTE.muted} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={16} fontWeight={600}>
                ACID WRITE
              </text>

              {/* Node 2: CDC Outbox Prism */}
              <polygon
                points="462,28 506,68 462,108 418,68"
                fill="rgba(14, 20, 34, 0.9)"
                stroke={SD_PALETTE.amber}
                strokeWidth={2.2}
              />
              <text x={462} y={74} textAnchor="middle" fill={SD_PALETTE.amber} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={16} fontWeight={800}>
                CDC
              </text>
              <text x={462} y={128} textAnchor="middle" fill={SD_PALETTE.amber} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={16} fontWeight={700}>
                OUTBOX STREAM
              </text>

              {/* Node 3: Inverted Index */}
              <circle cx={828} cy={68} r={34} fill="rgba(14, 20, 34, 0.9)" stroke={SD_PALETTE.mint} strokeWidth={2} />
              <text x={828} y={74} textAnchor="middle" fill={SD_PALETTE.mint} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={18} fontWeight={800}>
                IDX
              </text>
              <text x={828} y={128} textAnchor="middle" fill={SD_PALETTE.muted} fontFamily="Menlo, Monaco, 'SF Mono', monospace" fontSize={16} fontWeight={600}>
                ~1s REFRESH
              </text>

              {/* Live champagne-gold photon streams linking SQL -> CDC Outbox -> Search Index */}
              <PhotonConduit
                p0={[134, 68]}
                p1={[225, 42]}
                p2={[325, 42]}
                p3={[414, 68]}
                color={SD_PALETTE.amber}
                count={4}
                speed={0.85}
                sec={sec}
              />
              <PhotonConduit
                p0={[510, 68]}
                p1={[600, 42]}
                p2={[700, 42]}
                p3={[790, 68]}
                color={SD_PALETTE.mint}
                count={4}
                speed={0.85}
                sec={sec}
              />
            </svg>
          </div>

          {/* Closing Architectural Rule */}
          <div
            style={{
              borderTop: "1px solid rgba(148,163,184,0.22)",
              paddingTop: 22,
              textAlign: "center",
              fontSize: 27,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.4,
            }}
          >
            Write to <span style={{ color: SD_PALETTE.cyan }}>Primary SQL</span> · sync via{" "}
            <span style={{ color: SD_PALETTE.amber }}>CDC Outbox</span> · query{" "}
            <span style={{ color: SD_PALETTE.mint }}>Inverted Index</span>.
          </div>
        </div>
      )}

      {/* Word-synced 1–2 word kinetic captions (zero box chrome!) */}
      <KineticCaption text={activeCaption} accent={captionAccent} y={1575} />

      {/* Source credit cleanly positioned above global @_RishabhSinha handle */}
      <SourceAttribution text={credit} />
    </FluidCanvas>
  );
};

export default SearchInvertedIndexesScene;
