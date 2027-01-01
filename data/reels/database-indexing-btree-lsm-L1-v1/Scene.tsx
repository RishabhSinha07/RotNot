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

/** Smooth circular page node for B-Tree visualization — zero chunky boxes */
const TreeCircleNode: React.FC<{
  cx: number;
  cy: number;
  r: number;
  label: string;
  sublabel: string;
  accent: string;
  active: number; // 0..1 glow intensity
  pulse?: number;
  splitOffset?: number; // >0 animates an in-place page split into two sibling circles
}> = ({ cx, cy, r, label, sublabel, accent, active, pulse = 0, splitOffset = 0 }) => {
  const ringStroke = active > 0.15 ? accent : "rgba(148, 163, 184, 0.34)";
  const textFill = active > 0.15 ? SD_PALETTE.hero : "rgba(243, 245, 248, 0.78)";
  const subFill = active > 0.15 ? accent : SD_PALETTE.muted;

  if (splitOffset > 0.02) {
    const dx = splitOffset * 34;
    const halfR = r * (1 - splitOffset * 0.14);
    return (
      <g transform={`translate(${cx}, ${cy})`}>
        {/* Split shockwave halo */}
        <circle
          r={r + 16 + splitOffset * 38}
          fill="none"
          stroke={SD_PALETTE.coral}
          strokeWidth={2}
          opacity={Math.max(0, (1 - splitOffset * 0.45) * 0.7)}
        />
        <circle r={r + 28} fill={SD_PALETTE.coral} opacity={0.14 * splitOffset} />
        {/* Left split sibling */}
        <g transform={`translate(${-dx}, 0)`}>
          <circle
            r={halfR}
            fill="rgba(14, 20, 34, 0.94)"
            stroke={SD_PALETTE.coral}
            strokeWidth={2.4}
          />
          <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={15} fontWeight={800}>
            8.1M
          </text>
          <text
            y={15}
            textAnchor="middle"
            fill={SD_PALETTE.coral}
            fontFamily="Menlo, Monaco, 'SF Mono', monospace"
            fontSize={12}
            fontWeight={700}
          >
            L-HALF
          </text>
        </g>
        {/* Right split sibling */}
        <g transform={`translate(${dx}, 0)`}>
          <circle
            r={halfR}
            fill="rgba(14, 20, 34, 0.94)"
            stroke={SD_PALETTE.coral}
            strokeWidth={2.4}
          />
          <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={15} fontWeight={800}>
            8.9M
          </text>
          <text
            y={15}
            textAnchor="middle"
            fill={SD_PALETTE.coral}
            fontFamily="Menlo, Monaco, 'SF Mono', monospace"
            fontSize={12}
            fontWeight={700}
          >
            R-HALF
          </text>
        </g>
      </g>
    );
  }

  return (
    <g transform={`translate(${cx}, ${cy})`}>
      {active > 0.05 && (
        <>
          <circle r={r + 22 + pulse * 10} fill={accent} opacity={0.1 * active + pulse * 0.05} />
          <circle
            r={r + 9}
            fill="none"
            stroke={accent}
            strokeOpacity={0.35 * active}
            strokeWidth={1.3}
            strokeDasharray="4 6"
          />
        </>
      )}
      <circle
        r={r}
        fill="rgba(14, 20, 34, 0.92)"
        stroke={ringStroke}
        strokeWidth={active > 0.15 ? 2.8 : 1.6}
      />
      <text
        y={-4}
        textAnchor="middle"
        fill={textFill}
        fontSize={r >= 52 ? 20 : 17}
        fontWeight={800}
        letterSpacing="0.02em"
      >
        {label}
      </text>
      <text
        y={18}
        textAnchor="middle"
        fill={subFill}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={r >= 52 ? 14.5 : 13}
        fontWeight={700}
      >
        {sublabel}
      </text>
    </g>
  );
};

/** Layered Immutable SSTable Circular Ring (L0 / L1 / L2) */
const SSTableRingNode: React.FC<{
  cx: number;
  cy: number;
  r: number;
  level: string;
  sizeLabel: string;
  accent: string;
  active: number;
  skipped?: number; // 0..1 when Bloom filter rejects this SSTable
  sec: number;
}> = ({ cx, cy, r, level, sizeLabel, accent, active, skipped = 0, sec }) => {
  const effectiveAccent = skipped > 0.5 ? SD_PALETTE.muted : accent;
  const ringOpacity = skipped > 0.5 ? 0.32 : 0.9;

  return (
    <g transform={`translate(${cx}, ${cy})`}>
      {active > 0.1 && skipped < 0.5 && (
        <circle r={r + 20} fill={accent} opacity={0.12 * active} />
      )}
      {/* Outer immutable concentric track */}
      <circle
        r={r}
        fill="rgba(14, 20, 34, 0.90)"
        stroke={effectiveAccent}
        strokeOpacity={ringOpacity}
        strokeWidth={active > 0.3 && skipped < 0.5 ? 2.8 : 1.8}
      />
      {/* Inner sorted-run concentric hairlines */}
      <circle
        r={r - 11}
        fill="none"
        stroke={effectiveAccent}
        strokeOpacity={skipped > 0.5 ? 0.14 : 0.38}
        strokeWidth={1.3}
        strokeDasharray="10 6"
        transform={`rotate(${sec * (skipped > 0.5 ? 0 : 12)})`}
      />
      <circle
        r={r - 20}
        fill="none"
        stroke={effectiveAccent}
        strokeOpacity={skipped > 0.5 ? 0.1 : 0.24}
        strokeWidth={1.1}
      />
      <text
        y={-5}
        textAnchor="middle"
        fill={skipped > 0.5 ? SD_PALETTE.muted : SD_PALETTE.hero}
        fontSize={21}
        fontWeight={800}
        letterSpacing="0.03em"
      >
        {level}
      </text>
      <text
        y={18}
        textAnchor="middle"
        fill={skipped > 0.5 ? SD_PALETTE.coral : effectiveAccent}
        fontFamily="Menlo, Monaco, 'SF Mono', monospace"
        fontSize={13.5}
        fontWeight={700}
      >
        {skipped > 0.5 ? "SKIP · 0 I/O" : sizeLabel}
      </text>
    </g>
  );
};

const DatabaseIndexingBTreeLsmScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 12);
  const bBtree = beatRange(beats, "btree", 12, 22);
  const bLsm = beatRange(beats, "lsm", 34, 21);
  const bTrade = beatRange(beats, "tradeoffs", 55, 15);

  const credit =
    manifest?.credits?.[0]?.display_text ||
    "Kleppmann (DDIA Ch. 3) · O'Neil et al. (LSM-Tree)";

  // Smooth stage crossfades between the 4 visual acts
  const promptFade = 1 - smooth(bBtree.start - 0.15, bBtree.start + 0.55, sec);
  const btreeFade =
    smooth(bBtree.start - 0.1, bBtree.start + 0.6, sec) *
    (1 - smooth(bLsm.start - 0.15, bLsm.start + 0.55, sec));
  const lsmFade =
    smooth(bLsm.start - 0.1, bLsm.start + 0.6, sec) *
    (1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec));
  const tradeFade = smooth(bTrade.start - 0.1, bTrade.start + 0.7, sec);

  // Beat 1 progress (Full Table Scan crawl)
  const promptFrac = clamp01((sec - bPrompt.start) / Math.max(1, bPrompt.dur));
  const scanProgress = clamp01((promptFrac - 0.08) / 0.78);
  const scannedRowsM = scanProgress * 8.49;
  const scanLatencyMs = Math.round(scanProgress * 3840);
  const targetFound = smooth(0.84, 0.92, promptFrac);

  // Beat 2 progress (B-Tree 3-hop descent -> random writes & page split)
  const btFrac = clamp01((sec - bBtree.start) / Math.max(1, bBtree.dur));
  const hop1 = smooth(0.08, 0.22, btFrac);
  const hop2 = smooth(0.22, 0.36, btFrac);
  const rangeScan = smooth(0.38, 0.54, btFrac) * (1 - smooth(0.60, 0.68, btFrac));
  const writeSplitPhase = smooth(0.62, 0.72, btFrac);
  const pageSplitAmount = smooth(0.74, 0.88, btFrac);

  // Beat 3 progress (LSM-Tree: WAL + MemTable -> SSTable flush -> Compaction -> Bloom Filter)
  const lsmFrac = clamp01((sec - bLsm.start) / Math.max(1, bLsm.dur));
  const memFlushPhase = smooth(0.28, 0.40, lsmFrac);
  const compactPhase = smooth(0.46, 0.60, lsmFrac);
  const bloomPhase = smooth(0.62, 0.74, lsmFrac);
  const memFillCycle = ((sec - bLsm.start) * 0.28) % 1;
  const memProgress = clamp01(0.18 + memFillCycle * 0.82);

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "STORAGE ENGINE · FULL TABLE SCAN";
  let headerTitle = "Why Indexes Exist";
  let headerSub = "Scanning 10M rows without an index burns O(N) disk I/O (~3.8 s)";
  let headerAccent = SD_PALETTE.coral;

  if (sec >= bBtree.start && sec < bLsm.start) {
    if (writeSplitPhase < 0.35) {
      headerEyebrow = "POSTGRES · MYSQL · B-TREE";
      headerTitle = "3 Hops to Any Row";
      headerSub = "Balanced sorted pages cut 10M rows to O(log N) · 4 ms reads";
      headerAccent = SD_PALETTE.mint;
    } else {
      headerEyebrow = "B-TREE COST · RANDOM WRITES";
      headerTitle = "In-Place Seeks & Splits";
      headerSub = "Heavy random writes trigger disk seeks and costly page splits";
      headerAccent = SD_PALETTE.coral;
    }
  } else if (sec >= bLsm.start && sec < bTrade.start) {
    if (bloomPhase < 0.35) {
      headerEyebrow = "CASSANDRA · ROCKSDB · LSM-TREE";
      headerTitle = "Append-Only Write Path";
      headerSub = "Sequential WAL + RAM MemTable (0.2 ms) → immutable SSTables";
      headerAccent = SD_PALETTE.amber;
    } else {
      headerEyebrow = "COMPACTION & BLOOM FILTERS";
      headerTitle = "Merge & Skip On Reads";
      headerSub = "Background compaction merges files · Bloom Filter skips misses";
      headerAccent = SD_PALETTE.cyan;
    }
  } else if (sec >= bTrade.start) {
    headerEyebrow = "STORAGE ENGINE · WORKLOAD TRADEOFF";
    headerTitle = "B-Tree vs. LSM-Tree";
    headerSub = "Pick predictable fast reads or massive sequential write ingest";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient center glow color
  const bgAccent =
    sec < bBtree.start
      ? SD_PALETTE.coral
      : sec < bLsm.start
      ? writeSplitPhase > 0.35
        ? SD_PALETTE.coral
        : SD_PALETTE.mint
      : sec < bTrade.start
      ? bloomPhase > 0.35
        ? SD_PALETTE.cyan
        : SD_PALETTE.amber
      : SD_PALETTE.amber;

  // Kinetic caption keyword color accent
  const captionAccent =
    /scan|four seconds|random|splits|seeks|amplification|without/i.test(activeCaption)
      ? SD_PALETTE.coral
      : /lsm|memtable|wal|write-ahead|sstable|sequential|zero point|throughput|ingest/i.test(
          activeCaption
        )
      ? SD_PALETTE.amber
      : /b-tree|three levels|log|four milliseconds|bloom|skip|fast|range/i.test(activeCaption)
      ? SD_PALETTE.mint
      : /compaction|cassandra|rocksdb|postgres|mysql/i.test(activeCaption)
      ? SD_PALETTE.cyan
      : SD_PALETTE.hero;

  // Precompute 3 concentric rings of circular disk pages for Beat 1 (54 total page dots)
  const diskPages = React.useMemo(() => {
    const rings = [
      { r: 245, count: 24 },
      { r: 184, count: 18 },
      { r: 124, count: 12 },
    ];
    const pts: Array<{ x: number; y: number; idx: number }> = [];
    let idx = 0;
    rings.forEach(({ r, count }) => {
      for (let k = 0; k < count; k++) {
        const ang = -Math.PI / 2 + (k / count) * Math.PI * 2;
        pts.push({
          x: 540 + Math.cos(ang) * r,
          y: 965 + Math.sin(ang) * r,
          idx: idx++,
        });
      }
    });
    return pts;
  }, []);

  const totalPages = diskPages.length;
  const activePageIdx = Math.min(totalPages - 1, Math.floor(scanProgress * (totalPages - 5)));
  const targetPageIdx = totalPages - 6;

  // B-Tree geometry (Beat 2)
  const rootPos: [number, number] = [540, 465];
  const internalNodes: Array<{ pos: [number, number]; label: string; sub: string; active: boolean }> = [
    { pos: [225, 775], label: "1M–3M", sub: "PAGE 12", active: false },
    { pos: [540, 775], label: "4M–6M", sub: "PAGE 48", active: false },
    { pos: [855, 775], label: "7M–10M", sub: "PAGE 91", active: true },
  ];
  const leafNodes: Array<{
    pos: [number, number];
    parent: [number, number];
    label: string;
    sub: string;
    isTarget: boolean;
    isRangeNext: boolean;
  }> = [
    { pos: [160, 1095], parent: [225, 775], label: "1.2M", sub: "LEAF A", isTarget: false, isRangeNext: false },
    { pos: [350, 1095], parent: [225, 775], label: "3.4M", sub: "LEAF B", isTarget: false, isRangeNext: false },
    { pos: [540, 1095], parent: [540, 775], label: "5.8M", sub: "LEAF C", isTarget: false, isRangeNext: false },
    { pos: [730, 1095], parent: [855, 775], label: "8.49M", sub: "LEAF D", isTarget: true, isRangeNext: false },
    { pos: [920, 1095], parent: [855, 775], label: "9.7M", sub: "LEAF E", isTarget: false, isRangeNext: true },
  ];

  // LSM-Tree geometry (Beat 3)
  const writeEmitX = 540;
  const writeEmitY = 410;
  const walCx = 235;
  const walCy = 665;
  const memCx = 615;
  const memCy = 665;
  const sstL0: [number, number] = [225, 1005];
  const sstL1: [number, number] = [540, 1040];
  const sstL2: [number, number] = [850, 1005];
  const bloomPos: [number, number] = [540, 1315];

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.1}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACT 1: FULL TABLE SCAN — O(N) LINEAR DISK SWEEP (ZERO BOXES!)
         =================================================================== */}
      {promptFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: promptFade }}
        >
          {/* Curved query beam from Query Ring -> Disk Platter */}
          <PhotonConduit
            p0={[540, 488]}
            p1={[540, 580]}
            p2={[540, 640]}
            p3={[540, 710]}
            color={SD_PALETTE.coral}
            count={6}
            speed={0.85}
            sec={sec}
          />

          {/* Top Circular Query Emitter */}
          <g transform="translate(540, 430)">
            <circle r={68} fill={SD_PALETTE.cyan} opacity={0.07} />
            <circle
              r={54}
              fill="rgba(14, 20, 34, 0.92)"
              stroke={SD_PALETTE.cyan}
              strokeOpacity={0.6}
              strokeWidth={2}
            />
            <circle
              r={62}
              fill="none"
              stroke={SD_PALETTE.cyan}
              strokeOpacity={0.28}
              strokeWidth={1.2}
              strokeDasharray="5 7"
              transform={`rotate(${sec * 18})`}
            />
            <text y={-5} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={20} fontWeight={800}>
              QUERY
            </text>
            <text
              y={19}
              textAnchor="middle"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={14.5}
              fontWeight={700}
            >
              id = 8.49M
            </text>
          </g>

          {/* Concentric Disk Platter Tracks */}
          <g transform="translate(540, 965)">
            <circle r={274} fill={SD_PALETTE.coral} opacity={0.04 + 0.03 * Math.sin(sec * 5)} />
            <circle
              r={245}
              fill="none"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth={1.4}
              strokeDasharray="4 8"
            />
            <circle
              r={184}
              fill="none"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth={1.4}
              strokeDasharray="4 8"
            />
            <circle
              r={124}
              fill="none"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth={1.4}
              strokeDasharray="4 8"
            />
            {/* Expanding crimson disk-seek shockwave */}
            <circle
              r={96 + ((sec * 95) % 180)}
              fill="none"
              stroke={SD_PALETTE.coral}
              strokeWidth={1.6}
              opacity={Math.max(0, 0.48 - (((sec * 95) % 180) / 180) * 0.48)}
            />
          </g>

          {/* 54 Circular Disk Page Nodes Swept Sequentially */}
          {diskPages.map((p) => {
            const isVisited = p.idx <= activePageIdx;
            const isHead = p.idx === activePageIdx;
            const isTarget = p.idx === targetPageIdx;
            const fill =
              isTarget && targetFound > 0.2
                ? SD_PALETTE.mint
                : isHead
                ? "#FFFFFF"
                : isVisited
                ? SD_PALETTE.coral
                : "rgba(148, 163, 184, 0.26)";
            const radius = isTarget && targetFound > 0.2 ? 12 : isHead ? 10 : isVisited ? 7.5 : 5.5;
            return (
              <g key={p.idx}>
                {isHead && (
                  <circle cx={p.x} cy={p.y} r={22} fill={SD_PALETTE.coral} opacity={0.28} />
                )}
                {isTarget && targetFound > 0.2 && (
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={24 + 6 * Math.sin(sec * 8)}
                    fill={SD_PALETTE.mint}
                    opacity={0.25 * targetFound}
                  />
                )}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={radius}
                  fill={fill}
                  opacity={isVisited || isTarget ? 0.92 : 0.48}
                />
              </g>
            );
          })}

          {/* Platter Core Live Latency & Row Counter */}
          <g transform="translate(540, 965)">
            <circle
              r={82}
              fill="rgba(10, 12, 16, 0.95)"
              stroke={targetFound > 0.5 ? SD_PALETTE.mint : SD_PALETTE.coral}
              strokeWidth={2.4}
            />
            <text
              y={-14}
              textAnchor="middle"
              fill={SD_PALETTE.muted}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={14}
              fontWeight={700}
              letterSpacing="0.08em"
            >
              DISK READS
            </text>
            <text
              y={16}
              textAnchor="middle"
              fill={SD_PALETTE.hero}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={28}
              fontWeight={800}
            >
              {`${scanLatencyMs.toLocaleString()} ms`}
            </text>
            <text
              y={42}
              textAnchor="middle"
              fill={SD_PALETTE.coral}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={15}
              fontWeight={700}
            >
              {`${scannedRowsM.toFixed(2)}M / 10M`}
            </text>
          </g>

          {/* Hairline Callouts */}
          <LeaderCallout
            targetX={695}
            targetY={770}
            labelX={770}
            labelY={640}
            badge="O(N) SCAN"
            caption="Reads every disk page"
            color={SD_PALETTE.coral}
            align="right"
            opacity={smooth(0.14, 0.28, promptFrac)}
          />
          <LeaderCallout
            targetX={395}
            targetY={1145}
            labelX={310}
            labelY={1295}
            badge="3,840 ms"
            caption="10M rows · zero skips"
            color={SD_PALETTE.coral}
            align="left"
            opacity={smooth(0.32, 0.48, promptFrac)}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 2: BALANCED B-TREE — 3-HOP PHOTON DESCENT + WRITE PAGE SPLIT
         =================================================================== */}
      {btreeFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: btreeFade }}
        >
          {/* Subtle level depth guide hairlines */}
          {[
            { y: 465, lbl: "LVL 0" },
            { y: 775, lbl: "LVL 1" },
            { y: 1095, lbl: "LVL 2" },
          ].map(({ y, lbl }) => (
            <g key={lbl} opacity={0.45}>
              <line
                x1={66}
                y1={y}
                x2={1014}
                y2={y}
                stroke="rgba(148, 163, 184, 0.14)"
                strokeWidth={1}
                strokeDasharray="3 9"
              />
              <text
                x={74}
                y={y - 10}
                fill={SD_PALETTE.faint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={13}
                fontWeight={700}
              >
                {lbl}
              </text>
            </g>
          ))}

          {/* Base curved Bezier branches: Root -> Internal */}
          {internalNodes.map((n, i) => {
            const d = `M ${rootPos[0]} ${rootPos[1] + 58} C ${rootPos[0]} ${615}, ${n.pos[0]} ${625}, ${n.pos[0]} ${n.pos[1] - 50}`;
            return (
              <path
                key={i}
                d={d}
                fill="none"
                stroke={n.active && hop1 > 0.2 ? SD_PALETTE.mint : "rgba(148, 163, 184, 0.22)"}
                strokeOpacity={n.active && hop1 > 0.2 ? 0.55 : 0.24}
                strokeWidth={n.active && hop1 > 0.2 ? 2.4 : 1.5}
              />
            );
          })}

          {/* Base curved Bezier branches: Internal -> Leaves */}
          {leafNodes.map((lf, i) => {
            const isActiveEdge = lf.isTarget && hop2 > 0.2;
            const d = `M ${lf.parent[0]} ${lf.parent[1] + 50} C ${lf.parent[0]} ${935}, ${lf.pos[0]} ${945}, ${lf.pos[0]} ${lf.pos[1] - 42}`;
            return (
              <path
                key={i}
                d={d}
                fill="none"
                stroke={
                  lf.isTarget && writeSplitPhase > 0.3
                    ? SD_PALETTE.coral
                    : isActiveEdge
                    ? SD_PALETTE.mint
                    : "rgba(148, 163, 184, 0.20)"
                }
                strokeOpacity={isActiveEdge ? 0.6 : 0.22}
                strokeWidth={isActiveEdge ? 2.4 : 1.4}
              />
            );
          })}

          {/* Sorted Leaf-to-Leaf Horizontal Linked Arcs (Range Scan Highway) */}
          {leafNodes.slice(0, -1).map((lf, i) => {
            const next = leafNodes[i + 1];
            const isRangeEdge = lf.isTarget && rangeScan > 0.1;
            const d = `M ${lf.pos[0] + 42} ${lf.pos[1]} Q ${(lf.pos[0] + next.pos[0]) / 2} ${lf.pos[1] + 28}, ${next.pos[0] - 42} ${next.pos[1]}`;
            return (
              <path
                key={`link-${i}`}
                d={d}
                fill="none"
                stroke={isRangeEdge ? SD_PALETTE.cyan : "rgba(148, 163, 184, 0.22)"}
                strokeOpacity={isRangeEdge ? 0.85 : 0.28}
                strokeWidth={isRangeEdge ? 2.4 : 1.3}
                strokeDasharray={isRangeEdge ? undefined : "4 6"}
              />
            );
          })}

          {/* Active 3-Hop Photon Descent Streams (Read Phase) */}
          {hop1 > 0.05 && writeSplitPhase < 0.7 && (
            <g opacity={hop1 * (1 - writeSplitPhase * 0.85)}>
              <PhotonConduit
                p0={[rootPos[0], rootPos[1] + 58]}
                p1={[rootPos[0], 615]}
                p2={[855, 625]}
                p3={[855, 725]}
                color={SD_PALETTE.amber}
                count={3}
                speed={0.95}
                sec={sec}
                particleRadius={7.5}
              />
            </g>
          )}
          {hop2 > 0.05 && writeSplitPhase < 0.7 && (
            <g opacity={hop2 * (1 - writeSplitPhase * 0.85)}>
              <PhotonConduit
                p0={[855, 825]}
                p1={[855, 935]}
                p2={[730, 945]}
                p3={[730, 1053]}
                color={SD_PALETTE.mint}
                count={3}
                speed={1.05}
                sec={sec}
                particleRadius={7.5}
              />
            </g>
          )}
          {rangeScan > 0.05 && (
            <g opacity={rangeScan}>
              <PhotonConduit
                p0={[772, 1095]}
                p1={[805, 1120]}
                p2={[845, 1120]}
                p3={[878, 1095]}
                color={SD_PALETTE.cyan}
                count={2}
                speed={1.15}
                sec={sec}
                particleRadius={6.5}
              />
            </g>
          )}

          {/* Heavy Random Writes & In-Place Disk Seeks (Split Phase) */}
          {writeSplitPhase > 0.05 && (
            <g opacity={writeSplitPhase}>
              <PhotonConduit
                p0={[rootPos[0] - 42, rootPos[1] + 46]}
                p1={[260, 640]}
                p2={[180, 900]}
                p3={[160, 1053]}
                color={SD_PALETTE.coral}
                count={4}
                speed={1.25}
                sec={sec}
                dashed
              />
              <PhotonConduit
                p0={[rootPos[0], rootPos[1] + 58]}
                p1={[540, 660]}
                p2={[540, 910]}
                p3={[540, 1053]}
                color={SD_PALETTE.coral}
                count={4}
                speed={1.12}
                sec={sec}
                dashed
              />
              <PhotonConduit
                p0={[rootPos[0] + 42, rootPos[1] + 46]}
                p1={[820, 640]}
                p2={[760, 900]}
                p3={[730, 1053]}
                color={SD_PALETTE.coral}
                count={6}
                speed={1.4}
                sec={sec}
                particleRadius={7}
              />
            </g>
          )}

          {/* Root Circular Node */}
          <TreeCircleNode
            cx={rootPos[0]}
            cy={rootPos[1]}
            r={58}
            label="ROOT"
            sublabel="1M · 10M"
            accent={writeSplitPhase > 0.35 ? SD_PALETTE.coral : SD_PALETTE.amber}
            active={1}
            pulse={0.4 + 0.4 * Math.sin(sec * 3.5)}
          />

          {/* Level 1 Internal Nodes */}
          {internalNodes.map((n, i) => (
            <TreeCircleNode
              key={i}
              cx={n.pos[0]}
              cy={n.pos[1]}
              r={50}
              label={n.label}
              sublabel={n.sub}
              accent={
                writeSplitPhase > 0.35
                  ? SD_PALETTE.coral
                  : n.active
                  ? SD_PALETTE.amber
                  : SD_PALETTE.muted
              }
              active={n.active ? hop1 : writeSplitPhase * 0.45}
              pulse={n.active ? 0.5 + 0.5 * Math.sin(sec * 4) : 0}
            />
          ))}

          {/* Level 2 Leaf Nodes */}
          {leafNodes.map((lf, i) => (
            <TreeCircleNode
              key={i}
              cx={lf.pos[0]}
              cy={lf.pos[1]}
              r={42}
              label={lf.label}
              sublabel={lf.sub}
              accent={
                lf.isTarget && writeSplitPhase > 0.35
                  ? SD_PALETTE.coral
                  : lf.isRangeNext && rangeScan > 0.2
                  ? SD_PALETTE.cyan
                  : SD_PALETTE.mint
              }
              active={
                lf.isTarget
                  ? Math.max(hop2, writeSplitPhase)
                  : lf.isRangeNext
                  ? rangeScan
                  : writeSplitPhase * 0.35
              }
              pulse={lf.isTarget ? 0.5 + 0.5 * Math.sin(sec * 5) : 0}
              splitOffset={lf.isTarget ? pageSplitAmount : 0}
            />
          ))}

          {/* Hairline Orthogonal Callouts */}
          <LeaderCallout
            targetX={482}
            targetY={465}
            labelX={290}
            labelY={445}
            badge="3 LEVELS"
            caption="O(log N) balanced"
            color={SD_PALETTE.amber}
            align="left"
            opacity={hop1 * (1 - writeSplitPhase)}
          />
          <LeaderCallout
            targetX={700}
            targetY={1135}
            labelX={355}
            labelY={1320}
            badge="HIT · 4 ms"
            caption="Fast lookup + range"
            color={SD_PALETTE.mint}
            align="left"
            opacity={hop2 * (1 - writeSplitPhase)}
          />
          <LeaderCallout
            targetX={756}
            targetY={1138}
            labelX={775}
            labelY={1320}
            badge="PAGE SPLIT"
            caption="Random disk seeks"
            color={SD_PALETTE.coral}
            align="right"
            opacity={writeSplitPhase}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 3: LSM-TREE — WAL RIBBON + MEMTABLE RING + SSTABLES + BLOOM IRIS
         =================================================================== */}
      {lsmFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: lsmFade }}
        >
          {/* 1. Incoming Write Stream Conduits (Writes -> WAL & MemTable) */}
          <PhotonConduit
            p0={[writeEmitX - 42, writeEmitY + 46]}
            p1={[360, 505]}
            p2={[270, 540]}
            p3={[walCx, walCy - 42]}
            color={SD_PALETTE.amber}
            count={6}
            speed={1.08}
            sec={sec}
          />
          <PhotonConduit
            p0={[writeEmitX + 32, writeEmitY + 46]}
            p1={[590, 515]}
            p2={[615, 535]}
            p3={[memCx, memCy - 96]}
            color={SD_PALETTE.amber}
            count={8}
            speed={1.18}
            sec={sec}
          />

          {/* 2. MemTable -> L0 SSTable Immutable Flush Conduit */}
          <PhotonConduit
            p0={[memCx - 48, memCy + 84]}
            p1={[450, 825]}
            p2={[285, 865]}
            p3={[sstL0[0] + 18, sstL0[1] - 58]}
            color={SD_PALETTE.mint}
            count={5}
            speed={0.86}
            sec={sec}
            opacity={0.25 + 0.75 * memFlushPhase}
          />

          {/* 3. Background Compaction Merge Conduits (L0 -> L1 -> L2) */}
          <PhotonConduit
            p0={[sstL0[0] + 58, sstL0[1] + 12]}
            p1={[360, 1055]}
            p2={[425, 1060]}
            p3={[sstL1[0] - 70, sstL1[1] + 4]}
            color={SD_PALETTE.cyan}
            count={4}
            speed={0.78}
            sec={sec}
            opacity={0.22 + 0.78 * compactPhase}
            dashed
          />
          <PhotonConduit
            p0={[sstL1[0] + 70, sstL1[1] + 4]}
            p1={[660, 1060]}
            p2={[720, 1050]}
            p3={[sstL2[0] - 80, sstL2[1] + 12]}
            color={SD_PALETTE.cyan}
            count={5}
            speed={0.82}
            sec={sec}
            opacity={0.22 + 0.78 * compactPhase}
            dashed
          />

          {/* 4. Bloom Filter Read Probe Paths (Skips L0 & L1, hits L2!) */}
          {bloomPhase > 0.05 && (
            <g opacity={bloomPhase}>
              {/* Deflected probe to L0 */}
              <path
                d={`M ${bloomPos[0] - 56} ${bloomPos[1] - 32} C ${390} ${1245}, ${290} ${1165}, ${sstL0[0] + 18} ${sstL0[1] + 62}`}
                fill="none"
                stroke={SD_PALETTE.coral}
                strokeOpacity={0.35}
                strokeWidth={1.6}
                strokeDasharray="5 8"
              />
              {/* Deflected probe to L1 */}
              <path
                d={`M ${bloomPos[0]} ${bloomPos[1] - 66} L ${sstL1[0]} ${sstL1[1] + 72}`}
                fill="none"
                stroke={SD_PALETTE.coral}
                strokeOpacity={0.35}
                strokeWidth={1.6}
                strokeDasharray="5 8"
              />
              {/* Glowing Hit probe straight into L2 */}
              <PhotonConduit
                p0={[bloomPos[0] + 56, bloomPos[1] - 32]}
                p1={[690, 1245]}
                p2={[795, 1170]}
                p3={[sstL2[0] - 12, sstL2[1] + 80]}
                color={SD_PALETTE.mint}
                count={4}
                speed={1.08}
                sec={sec}
                particleRadius={7}
              />
            </g>
          )}

          {/* Top Write Stream Constellation Node */}
          <g transform={`translate(${writeEmitX}, ${writeEmitY})`}>
            <circle r={64} fill={SD_PALETTE.amber} opacity={0.08} />
            <circle
              r={48}
              fill="rgba(14, 20, 34, 0.92)"
              stroke={SD_PALETTE.amber}
              strokeOpacity={0.65}
              strokeWidth={2}
            />
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={19} fontWeight={800}>
              WRITES
            </text>
            <text
              y={19}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={14.5}
              fontWeight={700}
            >
              0.2 ms SEQ
            </text>
          </g>

          {/* Append-Only WAL Open Curved Ribbon (Zero Rectangular Box!) */}
          <g transform={`translate(${walCx}, ${walCy})`}>
            <circle r={76} fill={SD_PALETTE.amber} opacity={0.05} />
            {/* Sleek dual-arc ribbon track */}
            <path
              d="M -112 -18 Q 0 -46, 112 -18"
              fill="none"
              stroke={SD_PALETTE.amber}
              strokeOpacity={0.55}
              strokeWidth={2}
            />
            <path
              d="M -112 22 Q 0 -6, 112 22"
              fill="none"
              stroke={SD_PALETTE.amber}
              strokeOpacity={0.55}
              strokeWidth={2}
            />
            {/* Streaming sequential log entries gliding along ribbon */}
            {Array.from({ length: 9 }, (_, k) => {
              const t = ((k / 9 + sec * 0.42) % 1 + 1) % 1;
              const x = interpolate(t, [0, 1], [-96, 96]);
              const arch = -16 * Math.sin(t * Math.PI);
              const edgeAlpha = Math.min(1, t * 5, (1 - t) * 5);
              return (
                <circle
                  key={k}
                  cx={x}
                  cy={2 + arch}
                  r={4.8}
                  fill={SD_PALETTE.amber}
                  opacity={0.85 * edgeAlpha}
                />
              );
            })}
            <text
              y={54}
              textAnchor="middle"
              fill={SD_PALETTE.hero}
              fontSize={21}
              fontWeight={800}
              letterSpacing="0.04em"
            >
              WAL LOG
            </text>
            <text
              y={78}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={14}
              fontWeight={700}
            >
              APPEND-ONLY
            </text>
          </g>

          {/* In-Memory MemTable Concentric Ring */}
          <ConcentricRingNode
            cx={memCx}
            cy={memCy}
            radius={90}
            label="MEMTABLE"
            sublabel="RAM · 0.2 ms"
            ringColor={SD_PALETTE.amber}
            progress={memProgress}
            progressLabel={memProgress > 0.84 ? "FLUSH → L0" : "SORTED RAM"}
            pulse={0.4 + 0.4 * Math.sin(sec * 4.5)}
          />

          {/* Layered Immutable SSTable Circular Rings */}
          <SSTableRingNode
            cx={sstL0[0]}
            cy={sstL0[1]}
            r={56}
            level="L0 SST"
            sizeLabel="IMMUTABLE"
            accent={SD_PALETTE.mint}
            active={memFlushPhase}
            skipped={bloomPhase}
            sec={sec}
          />
          <SSTableRingNode
            cx={sstL1[0]}
            cy={sstL1[1]}
            r={68}
            level="L1 SST"
            sizeLabel="SORTED RUN"
            accent={SD_PALETTE.cyan}
            active={compactPhase}
            skipped={bloomPhase}
            sec={sec}
          />
          <SSTableRingNode
            cx={sstL2[0]}
            cy={sstL2[1]}
            r={78}
            level="L2 SST"
            sizeLabel={bloomPhase > 0.5 ? "KEY FOUND" : "COMPACTED"}
            accent={bloomPhase > 0.5 ? SD_PALETTE.mint : SD_PALETTE.cyan}
            active={Math.max(compactPhase, bloomPhase)}
            skipped={0}
            sec={sec}
          />

          {/* Optical Bloom Filter Iris Ring (Read-Path Filter) */}
          {bloomPhase > 0.02 && (
            <g
              transform={`translate(${bloomPos[0]}, ${bloomPos[1]}) scale(${0.86 + 0.14 * bloomPhase})`}
              opacity={bloomPhase}
            >
              <circle r={88} fill={SD_PALETTE.cyan} opacity={0.08} />
              <circle
                r={64}
                fill="rgba(14, 20, 34, 0.94)"
                stroke={SD_PALETTE.cyan}
                strokeWidth={2.4}
              />
              {/* 24 radial hashed bitset ticks around the iris */}
              {Array.from({ length: 24 }, (_, b) => {
                const ang = (b / 24) * Math.PI * 2;
                const isSetBit = (b * 7 + 3) % 5 === 0 || (b * 11) % 7 === 0;
                const r1 = 48;
                const r2 = isSetBit ? 59 : 54;
                return (
                  <line
                    key={b}
                    x1={Math.cos(ang) * r1}
                    y1={Math.sin(ang) * r1}
                    x2={Math.cos(ang) * r2}
                    y2={Math.sin(ang) * r2}
                    stroke={isSetBit ? SD_PALETTE.mint : "rgba(148, 163, 184, 0.25)"}
                    strokeWidth={isSetBit ? 3 : 1.4}
                    strokeLinecap="round"
                  />
                );
              })}
              <circle
                r={40}
                fill="none"
                stroke={SD_PALETTE.cyan}
                strokeOpacity={0.45}
                strokeWidth={1.3}
                strokeDasharray="6 6"
                transform={`rotate(${-sec * 35})`}
              />
              <text y={-3} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={18} fontWeight={800}>
                BLOOM
              </text>
              <text
                y={17}
                textAnchor="middle"
                fill={SD_PALETTE.mint}
                fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                fontSize={12.5}
                fontWeight={700}
              >
                FILTER
              </text>
            </g>
          )}

          {/* Hairline Orthogonal Callouts */}
          <LeaderCallout
            targetX={705}
            targetY={640}
            labelX={775}
            labelY={530}
            badge="0.2 ms WRITE"
            caption="Seq WAL + MemTable"
            color={SD_PALETTE.amber}
            align="right"
            opacity={smooth(0.08, 0.20, lsmFrac) * (1 - bloomPhase)}
          />
          <LeaderCallout
            targetX={235}
            targetY={1064}
            labelX={300}
            labelY={1225}
            badge="IMMUTABLE"
            caption="Sorted SSTable flush"
            color={SD_PALETTE.mint}
            align="left"
            opacity={memFlushPhase * (1 - bloomPhase)}
          />
          <LeaderCallout
            targetX={850}
            targetY={925}
            labelX={785}
            labelY={825}
            badge="COMPACTION"
            caption="Merge sorted levels"
            color={SD_PALETTE.cyan}
            align="right"
            opacity={compactPhase}
          />
          <LeaderCallout
            targetX={472}
            targetY={1315}
            labelX={315}
            labelY={1365}
            badge="BLOOM SKIP"
            caption="Skip missing SSTables"
            color={SD_PALETTE.mint}
            align="left"
            opacity={bloomPhase}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN EDITORIAL TRADEOFF VIEW (Hairline rules, ZERO boxes!)
         =================================================================== */}
      {tradeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 385,
            left: 78,
            right: 78,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 48,
          }}
        >
          {/* Option 1: B-Tree */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.48)",
              paddingTop: 26,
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
                B-Tree
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 700,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.mint,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                Postgres · MySQL
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Predictable fast reads</strong> &amp; range scans (4 ms) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Random write seeks</strong> &amp; page splits
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(110, 211, 166, 0.88)",
                paddingLeft: 32,
              }}
            >
              Best for: OLTP transactions, point lookups, sorted ranges
            </div>
          </div>

          {/* Option 2: LSM-Tree */}
          <div
            style={{
              borderTop: "1.5px solid rgba(230, 199, 122, 0.48)",
              paddingTop: 26,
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
                LSM-Tree
              </span>
              <span
                style={{
                  marginLeft: "auto",
                  fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                  fontSize: 19,
                  fontWeight: 700,
                  color: "#0A0C10",
                  backgroundColor: SD_PALETTE.amber,
                  padding: "4px 12px",
                  borderRadius: 4,
                }}
              >
                Cassandra · RocksDB
              </span>
            </div>
            <div style={{ fontSize: 27, color: SD_PALETTE.muted, lineHeight: 1.45, paddingLeft: 32 }}>
              <strong style={{ color: SD_PALETTE.hero }}>+ Massive write throughput</strong> (0.2 ms append) ·{" "}
              <strong style={{ color: SD_PALETTE.coral }}>− Compaction</strong> &amp; read amplification
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 20,
                color: "rgba(230, 199, 122, 0.88)",
                paddingLeft: 32,
              }}
            >
              Best for: event logs, telemetry, write-heavy ingest streams
            </div>
          </div>

          {/* Minimal Hairline Telemetry Spectrum (Zero Cards!) */}
          <div
            style={{
              borderTop: "1px solid rgba(148, 163, 184, 0.22)",
              paddingTop: 28,
              display: "flex",
              flexDirection: "column",
              gap: 20,
            }}
          >
            {[
              { metric: "READ PREDICTABILITY", btree: 92, lsm: 64 },
              { metric: "WRITE THROUGHPUT", btree: 44, lsm: 96 },
            ].map((row) => (
              <div key={row.metric} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                    fontSize: 17,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: SD_PALETTE.muted,
                  }}
                >
                  <span>{row.metric}</span>
                  <span>
                    <span style={{ color: SD_PALETTE.mint }}>B-TREE</span>
                    {"  ·  "}
                    <span style={{ color: SD_PALETTE.amber }}>LSM-TREE</span>
                  </span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ height: 4, backgroundColor: "rgba(148,163,184,0.16)", borderRadius: 2 }}>
                    <div
                      style={{
                        width: `${row.btree * tradeFade}%`,
                        height: "100%",
                        backgroundColor: SD_PALETTE.mint,
                        borderRadius: 2,
                      }}
                    />
                  </div>
                  <div style={{ height: 4, backgroundColor: "rgba(148,163,184,0.16)", borderRadius: 2 }}>
                    <div
                      style={{
                        width: `${row.lsm * tradeFade}%`,
                        height: "100%",
                        backgroundColor: SD_PALETTE.amber,
                        borderRadius: 2,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Crisp Rule-of-Thumb Takeaway */}
          <div
            style={{
              borderTop: "1px solid rgba(148, 163, 184, 0.22)",
              paddingTop: 26,
              textAlign: "center",
              fontSize: 26,
              fontWeight: 600,
              color: SD_PALETTE.hero,
              lineHeight: 1.4,
            }}
          >
            Read-heavy &amp; ranges → <span style={{ color: SD_PALETTE.mint }}>B-Tree</span> · Write-heavy ingest →{" "}
            <span style={{ color: SD_PALETTE.amber }}>LSM-Tree</span>.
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

export default DatabaseIndexingBTreeLsmScene;
