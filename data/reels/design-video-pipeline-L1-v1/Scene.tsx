import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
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

const DesignVideoPipelineScene: React.FC<SceneProps> = ({ timings, manifest }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const captions = React.useMemo(() => buildKineticCaptions(timings?.words), [timings?.words]);
  const activeCaption = getActiveCaption(captions, sec);

  const bPrompt = beatRange(beats, "prompt", 0, 14);
  const bDag = beatRange(beats, "dag_transcode", 14, 19);
  const bAbr = beatRange(beats, "abr_cdn", 33, 20);
  const bTrade = beatRange(beats, "tradeoffs", 53, 17);

  const credit =
    manifest?.credits?.[0]?.display_text ||
    "Netflix & YouTube Adaptive Streaming (HLS/DASH) · Alex Xu";

  // Smooth stage crossfades (Act 1 -> Act 2 -> Act 3 -> Act 4)
  const promptFade = 1 - smooth(bDag.start - 0.15, bDag.start + 0.55, sec);
  const dagFade =
    smooth(bDag.start - 0.05, bDag.start + 0.65, sec) *
    (1 - smooth(bAbr.start - 0.15, bAbr.start + 0.55, sec));
  const abrFade =
    smooth(bAbr.start - 0.05, bAbr.start + 0.65, sec) *
    (1 - smooth(bTrade.start - 0.15, bTrade.start + 0.55, sec));
  const tradeFade = smooth(bTrade.start, bTrade.start + 0.75, sec);

  // Beat 1 sub-timings (Origin failure)
  const originCpu = Math.min(100, 22 + 78 * smooth(bPrompt.start + 1.8, bPrompt.start + 6.8, sec));
  const stallActive = smooth(bPrompt.start + 4.0, bPrompt.start + 5.6, sec);

  // Beat 2 sub-timings (5MB chunks -> S3 -> GOP split -> Parallel DAG -> Bitrate Rings)
  const dagFrac = clamp01((sec - bDag.start) / Math.max(1, bDag.dur));
  const s3UploadProgress = smooth(bDag.start + 0.4, bDag.start + bDag.dur * 0.45, sec);
  const dagFanOut = smooth(bDag.start + bDag.dur * 0.34, bDag.start + bDag.dur * 0.48, sec);
  const encodeProgress = smooth(bDag.start + bDag.dur * 0.44, bDag.start + bDag.dur * 0.88, sec);

  // Beat 3 sub-timings (Edge CDN PoP -> HLS/DASH Manifest -> Live ABR Bandwidth Dip)
  const abrFrac = clamp01((sec - bAbr.start) / Math.max(1, bAbr.dur));
  const manifestEnter = smooth(bAbr.start + 0.5, bAbr.start + 2.0, sec);
  const dipEnter = smooth(bAbr.start + bAbr.dur * 0.40, bAbr.start + bAbr.dur * 0.54, sec);
  const dipRecover = smooth(bAbr.start + bAbr.dur * 0.74, bAbr.start + bAbr.dur * 0.88, sec);
  const inDip = dipEnter * (1 - dipRecover); // 0 = 1080p HD, 1 = 480p tunnel dip

  // Compute live Mbps & active bitrate label
  const liveMbps = 14.5 - 12.1 * inDip + Math.sin(sec * 3.8) * 0.45;
  const activeQuality = inDip > 0.55 ? "480p" : inDip > 0.2 ? "720p" : "1080p";
  const activeBitrate = inDip > 0.55 ? "1.2 Mbps" : inDip > 0.2 ? "2.8 Mbps" : "5.4 Mbps";
  const activeQualityColor =
    inDip > 0.55 ? SD_PALETTE.amber : inDip > 0.2 ? SD_PALETTE.cyan : SD_PALETTE.mint;

  // Dynamic Header Copy synced to active beat
  let headerEyebrow = "SYSTEM DESIGN · VIDEO STREAMING";
  let headerTitle = "Design YouTube";
  let headerSub = "10 GB raw 4K uploads vs. millions watching on shaky subway Wi-Fi";
  let headerAccent = SD_PALETTE.coral;

  if (sec >= bDag.start && sec < bAbr.start) {
    if (dagFrac < 0.36) {
      headerEyebrow = "UPLOAD PATH · RESUMABLE INGEST";
      headerTitle = "5 MB Chunked Uploads";
      headerSub = "Stream chunks straight to Object Storage via pre-signed URLs";
      headerAccent = SD_PALETTE.cyan;
    } else {
      headerEyebrow = "ASYNC PIPELINE · TRANSCODING DAG";
      headerTitle = "Parallel GOP Encoding";
      headerSub = "Split into GOP segments → encode 360p, 720p, 1080p & 4K in minutes";
      headerAccent = SD_PALETTE.amber;
    }
  } else if (sec >= bAbr.start && sec < bTrade.start) {
    if (abrFrac < 0.42) {
      headerEyebrow = "DELIVERY PATH · EDGE CDN";
      headerTitle = "HLS & DASH 4s Segments";
      headerSub = "Tiny manifest points viewers to 4-second chunks at nearby Edge PoPs";
      headerAccent = SD_PALETTE.mint;
    } else {
      headerEyebrow = "PLAYBACK · ADAPTIVE BITRATE";
      headerTitle = "Zero-Stall ABR Switching";
      headerSub = "Player steps 1080p → 480p silently when subway signal dips";
      headerAccent = inDip > 0.35 ? SD_PALETTE.amber : SD_PALETTE.mint;
    }
  } else if (sec >= bTrade.start) {
    headerEyebrow = "ARCHITECTURE · KEY TRADEOFFS";
    headerTitle = "Decouple Ingest & Delivery";
    headerSub = "Chunked DAG ingest · Edge ABR delivery · 80/20 viral cache economics";
    headerAccent = SD_PALETTE.amber;
  }

  // Ambient background glow tracks active architectural state
  const bgAccent =
    sec < bDag.start
      ? SD_PALETTE.coral
      : sec < bAbr.start
      ? dagFrac < 0.36
        ? SD_PALETTE.cyan
        : SD_PALETTE.amber
      : sec < bTrade.start
      ? inDip > 0.4
        ? SD_PALETTE.amber
        : SD_PALETTE.mint
      : SD_PALETTE.cyan;

  // Kinetic caption keyword colorization (strictly matte editorial palette)
  const captionAccent = /fails|saturating|stalling|giant|shaky|dips/i.test(activeCaption)
    ? SD_PALETTE.coral
    : /dag|gop|adaptive|bitrate|480p|eighty-twenty|viral|decouple/i.test(activeCaption)
    ? SD_PALETTE.amber
    : /edge|cdn|pops|smooth|zero|hls|dash|1080p|4k|ninety-nine/i.test(activeCaption)
    ? SD_PALETTE.mint
    : /chunks|pre-signed|storage|s3|resumable|manifest|segments/i.test(activeCaption)
    ? SD_PALETTE.cyan
    : SD_PALETTE.hero;

  // Parallel Transcoder worker definitions (Act 2)
  const dagWorkers = [
    { x: 175, y: 1055, res: "360p", br: "0.8M", color: SD_PALETTE.cyan, ringR: 48, delay: 0.0 },
    { x: 418, y: 1022, res: "720p", br: "2.5M", color: SD_PALETTE.cyan, ringR: 72, delay: 0.08 },
    { x: 662, y: 1022, res: "1080p", br: "5.4M", color: SD_PALETTE.amber, ringR: 96, delay: 0.16 },
    { x: 905, y: 1055, res: "4K", br: "15M", color: SD_PALETTE.mint, ringR: 120, delay: 0.24 },
  ];

  // ABR 4-second segment timeline strip (Act 3)
  const abrSegments = [
    { label: "1080p", color: SD_PALETTE.mint },
    { label: "1080p", color: SD_PALETTE.mint },
    { label: "720p", color: SD_PALETTE.cyan },
    { label: "480p", color: SD_PALETTE.amber },
    { label: "480p", color: SD_PALETTE.amber },
    { label: "720p", color: SD_PALETTE.cyan },
    { label: "1080p", color: SD_PALETTE.mint },
  ];

  // Build smooth oscilloscope bandwidth waveform SVG path for Act 3
  const waveX0 = 165;
  const waveW = 750;
  const waveBaseY = 1042;
  const wavePts: string[] = [];
  const waveSamples = 64;
  for (let i = 0; i <= waveSamples; i++) {
    const u = i / waveSamples;
    const x = waveX0 + u * waveW;
    // Dip centered at u = 0.56
    const dipBell = Math.exp(-Math.pow((u - 0.56) / 0.17, 2));
    const ripple = Math.sin(u * 26 + sec * 2.5) * 4.5 * (1 - 0.5 * dipBell);
    const y = waveBaseY - (78 * (1 - 0.82 * dipBell)) + ripple;
    wavePts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const wavePath = wavePts.join(" ");
  const playheadU = clamp01(0.06 + abrFrac * 0.88);
  const playheadX = waveX0 + playheadU * waveW;
  const playheadDip = Math.exp(-Math.pow((playheadU - 0.56) / 0.17, 2));
  const playheadY = waveBaseY - 78 * (1 - 0.82 * playheadDip);

  return (
    <FluidCanvas accentColor={bgAccent} accentIntensity={0.10}>
      <BareHeader
        eyebrow={headerEyebrow}
        title={headerTitle}
        subtitle={headerSub}
        accent={headerAccent}
      />

      {/* ===================================================================
          ACT 1: ORIGIN BOTTLENECK (10GB Raw 4K MP4 -> Origin -> Stalled Viewer)
         =================================================================== */}
      {promptFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: promptFade }}
        >
          {/* Heavy monolithic conduits: Creator -> Origin */}
          <PhotonConduit
            p0={[540 - 44, 520]}
            p1={[540 - 115, 625]}
            p2={[540 - 105, 705]}
            p3={[540 - 46, 790]}
            color={SD_PALETTE.coral}
            count={6}
            speed={0.58}
            sec={sec}
            particleRadius={9.5}
            strokeWidth={3.0}
          />
          <PhotonConduit
            p0={[540, 526]}
            p1={[540, 640]}
            p2={[540, 710]}
            p3={[540, 790]}
            color={SD_PALETTE.coral}
            count={8}
            speed={0.68}
            sec={sec}
            particleRadius={10}
            strokeWidth={3.4}
          />
          <PhotonConduit
            p0={[540 + 44, 520]}
            p1={[540 + 115, 625]}
            p2={[540 + 105, 705]}
            p3={[540 + 46, 790]}
            color={SD_PALETTE.coral}
            count={6}
            speed={0.54}
            sec={sec}
            particleRadius={9.5}
            strokeWidth={3.0}
          />

          {/* Choked/stalling stream: Origin -> Subway Viewer */}
          <PhotonConduit
            p0={[540 - 46, 975]}
            p1={[540 - 130, 1065]}
            p2={[540 - 110, 1140]}
            p3={[540 - 40, 1205]}
            color={SD_PALETTE.coral}
            count={4}
            speed={0.28}
            sec={sec}
            particleRadius={7.5}
            dashed
            opacity={0.72}
          />
          <PhotonConduit
            p0={[540 + 46, 975]}
            p1={[540 + 130, 1065]}
            p2={[540 + 110, 1140]}
            p3={[540 + 40, 1205]}
            color={SD_PALETTE.coral}
            count={4}
            speed={0.24}
            sec={sec}
            particleRadius={7.5}
            dashed
            opacity={0.72}
          />

          {/* Creator Raw 4K Monolith Node (top) */}
          <g transform="translate(540, 455)">
            <circle r={88 + 6 * Math.sin(sec * 3)} fill={SD_PALETTE.coral} opacity={0.07} />
            <circle
              r={68}
              fill="rgba(14, 20, 34, 0.90)"
              stroke={SD_PALETTE.coral}
              strokeOpacity={0.75}
              strokeWidth={2.2}
            />
            <circle
              r={79}
              fill="none"
              stroke={SD_PALETTE.coral}
              strokeOpacity={0.28}
              strokeWidth={1.3}
              strokeDasharray="6 9"
              transform={`rotate(${sec * 18})`}
            />
            {/* Minimalist play/aperture vector */}
            <polygon points="-10,-32 18,-18 -10,-4" fill="none" stroke={SD_PALETTE.hero} strokeWidth={2.2} />
            <text y={18} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={23} fontWeight={800}>
              10 GB RAW
            </text>
            <text
              y={42}
              textAnchor="middle"
              fill={SD_PALETTE.coral}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={700}
            >
              4K · .MP4
            </text>
          </g>

          {/* Origin Server Disc Node (middle) */}
          <DatabaseDiscNode
            cx={540}
            cy={845}
            label="ORIGIN SERVER"
            cpuPct={originCpu}
            statusText={originCpu >= 75 ? "BANDWIDTH SATURATED" : "RAW EGRESS"}
            sec={sec}
          />

          {/* Subway Mobile Viewer Node (bottom) */}
          <g transform="translate(540, 1295)">
            <circle r={98} fill={SD_PALETTE.coral} opacity={0.06 + 0.05 * stallActive} />
            <circle
              r={76}
              fill="rgba(14, 20, 34, 0.90)"
              stroke={SD_PALETTE.coral}
              strokeOpacity={0.55}
              strokeWidth={2}
            />
            {/* Spinning crimson buffer spinner arc */}
            <circle
              r={76}
              fill="none"
              stroke={SD_PALETTE.coral}
              strokeWidth={5}
              strokeLinecap="round"
              strokeDasharray="92 390"
              transform={`rotate(${sec * 195})`}
            />
            {/* Shaky 4-bar Wi-Fi/Cellular signal icon (only 1 crimson bar lit) */}
            {[-24, -8, 8, 24].map((bx, i) => {
              const h = 10 + i * 7;
              const lit = i === 0 || (i === 1 && Math.sin(sec * 11) > 0.55);
              return (
                <rect
                  key={i}
                  x={bx - 4}
                  y={-18 - h}
                  width={8}
                  height={h}
                  rx={2}
                  fill={lit ? SD_PALETTE.coral : "rgba(148, 163, 184, 0.22)"}
                />
              );
            })}
            <text y={14} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={22} fontWeight={800}>
              VIEWERS
            </text>
            <text
              y={40}
              textAnchor="middle"
              fill={SD_PALETTE.coral}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={700}
            >
              BUFFERING...
            </text>
            <text
              y={112}
              textAnchor="middle"
              fill={SD_PALETTE.muted}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={18}
              fontWeight={600}
            >
              SUBWAY WI-FI · 0.6 Mbps · STALLED
            </text>
          </g>

          {/* Scientific Leader Callouts */}
          <LeaderCallout
            targetX={614}
            targetY={830}
            labelX={790}
            labelY={720}
            badge="10 GB MP4"
            caption="Chokes origin egress"
            color={SD_PALETTE.coral}
            align="right"
            opacity={smooth(bPrompt.start + 2.2, bPrompt.start + 3.5, sec)}
          />
          <LeaderCallout
            targetX={462}
            targetY={1295}
            labelX={290}
            labelY={1205}
            badge="STALL · 0 FPS"
            caption="Single stream drops"
            color={SD_PALETTE.coral}
            align="left"
            opacity={stallActive}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 2: RESUMABLE 5MB CHUNKS -> S3 -> PARALLEL TRANSCODING DAG -> BITRATE RINGS
         =================================================================== */}
      {dagFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: dagFade }}
        >
          {/* Conduit: Creator -> Object Storage S3 (Resumable 5MB Chunks) */}
          <PhotonConduit
            p0={[540 - 26, 482]}
            p1={[540 - 65, 528]}
            p2={[540 - 65, 558]}
            p3={[540 - 26, 588]}
            color={SD_PALETTE.cyan}
            count={5}
            speed={0.95}
            sec={sec}
            particleRadius={6.5}
          />
          <PhotonConduit
            p0={[540 + 26, 482]}
            p1={[540 + 65, 528]}
            p2={[540 + 65, 558]}
            p3={[540 + 26, 588]}
            color={SD_PALETTE.cyan}
            count={5}
            speed={0.85}
            sec={sec}
            particleRadius={6.5}
          />

          {/* Conduit: S3 -> GOP Splitter Prism */}
          <PhotonConduit
            p0={[540, 744]}
            p1={[540, 775]}
            p2={[540, 795]}
            p3={[540, 818]}
            color={SD_PALETTE.amber}
            count={4}
            speed={0.9}
            sec={sec}
            opacity={dagFanOut}
            particleRadius={6}
          />

          {/* Parallel Fan-Out Conduits: GOP Splitter -> 4 Worker Pools -> Concentric Bitrate Ladder */}
          {dagFanOut > 0.02 && (
            <g opacity={dagFanOut}>
              {dagWorkers.map((w, idx) => (
                <React.Fragment key={w.res}>
                  {/* Splitter -> Worker */}
                  <PhotonConduit
                    p0={[540, 892]}
                    p1={[540 + (w.x - 540) * 0.45, 922]}
                    p2={[w.x, 945]}
                    p3={[w.x, w.y - 48]}
                    color={SD_PALETTE.amber}
                    count={4}
                    speed={0.82 + idx * 0.06}
                    sec={sec}
                    particleRadius={5.2}
                    strokeWidth={2}
                  />
                  {/* Worker -> Concentric Bitrate Ladder */}
                  <PhotonConduit
                    p0={[w.x, w.y + 48]}
                    p1={[w.x, 1145]}
                    p2={[540 + (w.x - 540) * 0.42, 1185]}
                    p3={[540 + (w.x - 540) * 0.24, 1320 - w.ringR + 12]}
                    color={w.color}
                    count={4}
                    speed={0.88 + idx * 0.05}
                    sec={sec}
                    particleRadius={5.2}
                    strokeWidth={2}
                    opacity={smooth(0.05 + w.delay, 0.35 + w.delay, encodeProgress)}
                  />
                </React.Fragment>
              ))}
            </g>
          )}

          {/* 1. Creator Uploader Node (top) */}
          <g transform="translate(540, 424)">
            <circle r={58} fill="rgba(14, 20, 34, 0.90)" stroke={SD_PALETTE.cyan} strokeWidth={2} />
            <circle
              r={68}
              fill="none"
              stroke={SD_PALETTE.cyan}
              strokeOpacity={0.28}
              strokeWidth={1.2}
              strokeDasharray="5 7"
            />
            <text y={-4} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={21} fontWeight={800}>
              10 GB RAW
            </text>
            <text
              y={21}
              textAnchor="middle"
              fill={SD_PALETTE.cyan}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={15}
              fontWeight={700}
            >
              5 MB CHUNKS
            </text>
          </g>

          {/* 2. Object Storage S3 Concentric Ring Node */}
          <ConcentricRingNode
            cx={540}
            cy={665}
            radius={78}
            label="S3 STORE"
            sublabel="PRE-SIGNED"
            ringColor={SD_PALETTE.cyan}
            progress={0.12 + 0.88 * s3UploadProgress}
            progressLabel={`${Math.round(12 + 88 * s3UploadProgress)}% SYNCED`}
            pulse={0.3 + 0.3 * Math.sin(sec * 4)}
          />

          {/* 3. Optical GOP Splitter Prism (center) */}
          <g transform="translate(540, 855)" opacity={0.35 + 0.65 * dagFanOut}>
            <polygon
              points="0,-38 92,0 0,38 -92,0"
              fill="rgba(14, 20, 34, 0.94)"
              stroke={SD_PALETTE.amber}
              strokeWidth={2.2}
            />
            <polygon
              points="0,-28 74,0 0,28 -74,0"
              fill="none"
              stroke={SD_PALETTE.amber}
              strokeOpacity={0.3}
              strokeWidth={1}
            />
            <text
              y={6}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={16}
              fontWeight={800}
              letterSpacing="0.06em"
            >
              GOP SPLIT
            </text>
          </g>

          {/* 4. Four Parallel Transcoding Worker Pool Rings */}
          {dagWorkers.map((w) => {
            const p = clamp01((encodeProgress - w.delay * 0.5) / 0.72);
            const r = 46;
            const circ = 2 * Math.PI * r;
            return (
              <g
                key={w.res}
                transform={`translate(${w.x}, ${w.y})`}
                opacity={0.25 + 0.75 * dagFanOut}
              >
                <circle r={r + 12} fill={w.color} opacity={0.06 + 0.06 * p} />
                <circle r={r - 4} fill="rgba(14, 20, 34, 0.92)" stroke="rgba(148,163,184,0.22)" strokeWidth={1.2} />
                <circle r={r} fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth={4.5} />
                <circle
                  r={r}
                  fill="none"
                  stroke={w.color}
                  strokeWidth={4.8}
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={circ * (1 - p)}
                  transform="rotate(-90)"
                />
                <text y={-2} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={20} fontWeight={800}>
                  {w.res}
                </text>
                <text
                  y={20}
                  textAnchor="middle"
                  fill={w.color}
                  fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                  fontSize={13.5}
                  fontWeight={700}
                >
                  {w.br}
                </text>
              </g>
            );
          })}

          {/* 5. Concentric Bitrate Ladder Rings (bottom center) */}
          <g transform="translate(540, 1320)" opacity={0.3 + 0.7 * dagFanOut}>
            <circle r={138} fill={SD_PALETTE.mint} opacity={0.04 + 0.05 * encodeProgress} />
            {dagWorkers.map((w) => {
              const p = clamp01((encodeProgress - w.delay * 0.5) / 0.65);
              const circ = 2 * Math.PI * w.ringR;
              return (
                <React.Fragment key={w.res}>
                  <circle
                    r={w.ringR}
                    fill="none"
                    stroke="rgba(148,163,184,0.14)"
                    strokeWidth={3.5}
                  />
                  <circle
                    r={w.ringR}
                    fill="none"
                    stroke={w.color}
                    strokeWidth={4.2}
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={circ * (1 - p)}
                    transform="rotate(-90)"
                  />
                  {/* Subtle resolution tag along left axis */}
                  <text
                    x={-w.ringR - 8}
                    y={4}
                    textAnchor="end"
                    fill={w.color}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={13}
                    fontWeight={700}
                    opacity={0.4 + 0.6 * p}
                  >
                    {w.res}
                  </text>
                </React.Fragment>
              );
            })}
            <circle r={36} fill="rgba(14, 20, 34, 0.94)" stroke="rgba(226,232,240,0.28)" strokeWidth={1.2} />
            <text y={-2} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={15} fontWeight={800}>
              HLS
            </text>
            <text
              y={15}
              textAnchor="middle"
              fill={SD_PALETTE.mint}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={11.5}
              fontWeight={700}
            >
              4 LADDER
            </text>
          </g>

          {/* Leader Callouts */}
          <LeaderCallout
            targetX={460}
            targetY={665}
            labelX={290}
            labelY={580}
            badge="RESUMABLE"
            caption="Pre-signed S3 URLs"
            color={SD_PALETTE.cyan}
            align="left"
            opacity={smooth(bDag.start + 0.9, bDag.start + 2.0, sec)}
          />
          <LeaderCallout
            targetX={660}
            targetY={1320}
            labelX={795}
            labelY={1265}
            badge="MINUTES"
            caption="Parallel worker DAG"
            color={SD_PALETTE.amber}
            align="right"
            opacity={smooth(0.2, 0.5, encodeProgress)}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 3: EDGE CDN PoP HALO -> HLS/DASH 4s SEGMENTS -> LIVE ABR BANDWIDTH DIP
         =================================================================== */}
      {abrFade > 0.01 && (
        <svg
          width={1080}
          height={1920}
          style={{ position: "absolute", inset: 0, opacity: abrFade }}
        >
          {/* Faint Origin -> Edge CDN Cache Fill Conduit (1% cache miss) */}
          <PhotonConduit
            p0={[540, 488]}
            p1={[540, 535]}
            p2={[540, 565]}
            p3={[540, 608]}
            color={SD_PALETTE.cyan}
            count={2}
            speed={0.42}
            sec={sec}
            dashed
            opacity={0.55}
            particleRadius={5}
          />

          {/* Edge CDN -> Mobile Viewer ABR Segment Stream */}
          <PhotonConduit
            p0={[540 - 44, 795]}
            p1={[540 - 115, 868]}
            p2={[540 - 110, 912]}
            p3={[540 - 46, 948]}
            color={activeQualityColor}
            count={6}
            speed={0.95}
            sec={sec}
            particleRadius={6.5}
          />
          <PhotonConduit
            p0={[540 + 44, 795]}
            p1={[540 + 115, 868]}
            p2={[540 + 110, 912]}
            p3={[540 + 46, 948]}
            color={SD_PALETTE.mint}
            count={3}
            speed={0.75}
            sec={sec}
            dashed
            opacity={0.6 * manifestEnter}
            particleRadius={5}
          />

          {/* Waveform / Segment Strip -> Mobile Player Conduit */}
          <PhotonConduit
            p0={[540, 1138]}
            p1={[540, 1178]}
            p2={[540, 1202]}
            p3={[540, 1236]}
            color={activeQualityColor}
            count={5}
            speed={1.08}
            sec={sec}
            particleRadius={6.5}
          />

          {/* 1. Calm Origin S3 Node (top, compact hairline disc) */}
          <g transform="translate(540, 434)" opacity={0.78}>
            <path
              d="M -52 -16 L -52 20 A 52 14 0 0 0 52 20 L 52 -16"
              fill="rgba(14, 20, 34, 0.90)"
              stroke={SD_PALETTE.cyan}
              strokeOpacity={0.65}
              strokeWidth={1.8}
            />
            <ellipse
              cx={0}
              cy={-16}
              rx={52}
              ry={14}
              fill="rgba(20, 30, 48, 0.95)"
              stroke={SD_PALETTE.cyan}
              strokeOpacity={0.65}
              strokeWidth={1.8}
            />
            <text y={6} textAnchor="middle" fill={SD_PALETTE.hero} fontSize={16} fontWeight={700}>
              ORIGIN S3
            </text>
            <text
              y={52}
              textAnchor="middle"
              fill={SD_PALETTE.muted}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={14}
              fontWeight={600}
            >
              LONG-TAIL · 1% EGRESS
            </text>
          </g>

          {/* 2. Edge CDN PoP Halo Constellation (upper-mid) */}
          <g transform="translate(540, 705)">
            {/* Outer global PoP orbit ring */}
            <circle
              r={130}
              fill="none"
              stroke={SD_PALETTE.mint}
              strokeOpacity={0.22}
              strokeWidth={1.3}
              strokeDasharray="5 9"
            />
            {Array.from({ length: 6 }, (_, i) => {
              const ang = (i / 6) * Math.PI * 2 + sec * 0.25;
              const px = Math.cos(ang) * 130;
              const py = Math.sin(ang) * 130;
              return (
                <g key={i}>
                  <circle cx={px} cy={py} r={11} fill={SD_PALETTE.mint} opacity={0.12} />
                  <circle cx={px} cy={py} r={4.5} fill={SD_PALETTE.mint} opacity={0.85} />
                </g>
              );
            })}
          </g>
          <ConcentricRingNode
            cx={540}
            cy={705}
            radius={92}
            label="EDGE CDN"
            sublabel="PoP · 12 ms"
            ringColor={SD_PALETTE.mint}
            progress={0.99}
            progressLabel="99% CACHE HIT"
            pulse={0.35 + 0.35 * Math.sin(sec * 3.5)}
          />

          {/* 3. Live ABR Bandwidth Oscilloscope & 4s Segment Strip (mid-lower, ZERO boxes!) */}
          <g>
            {/* Subtle horizontal reference hairlines */}
            <line
              x1={waveX0}
              y1={waveBaseY - 78}
              x2={waveX0 + waveW}
              y2={waveBaseY - 78}
              stroke="rgba(110, 211, 166, 0.20)"
              strokeWidth={1}
              strokeDasharray="4 8"
            />
            <line
              x1={waveX0}
              y1={waveBaseY - 12}
              x2={waveX0 + waveW}
              y2={waveBaseY - 12}
              stroke="rgba(230, 199, 122, 0.22)"
              strokeWidth={1}
              strokeDasharray="4 8"
            />
            <text
              x={waveX0 - 12}
              y={waveBaseY - 73}
              textAnchor="end"
              fill={SD_PALETTE.mint}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={13}
              fontWeight={700}
            >
              15M
            </text>
            <text
              x={waveX0 - 12}
              y={waveBaseY - 7}
              textAnchor="end"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={13}
              fontWeight={700}
            >
              2M
            </text>

            {/* Bandwidth waveform trace */}
            <path
              d={wavePath}
              fill="none"
              stroke={activeQualityColor}
              strokeWidth={2.6}
              strokeLinecap="round"
              opacity={0.9}
            />

            {/* Vertical hairline playhead cursor + active dot */}
            <line
              x1={playheadX}
              y1={waveBaseY - 90}
              x2={playheadX}
              y2={1126}
              stroke={SD_PALETTE.hero}
              strokeOpacity={0.35}
              strokeWidth={1.4}
            />
            <circle cx={playheadX} cy={playheadY} r={12} fill={activeQualityColor} opacity={0.18} />
            <circle cx={playheadX} cy={playheadY} r={5.5} fill={SD_PALETTE.hero} />

            {/* Dip region annotation */}
            <text
              x={waveX0 + waveW * 0.56}
              y={waveBaseY - 92}
              textAnchor="middle"
              fill={SD_PALETTE.amber}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={14}
              fontWeight={700}
              opacity={0.55 + 0.45 * inDip}
            >
              SUBWAY BANDWIDTH DIP
            </text>

            {/* 4-Second HLS/DASH Segment Hairline Timeline Strip */}
            {abrSegments.map((seg, idx) => {
              const segGap = 10;
              const segW = (waveW - segGap * (abrSegments.length - 1)) / abrSegments.length;
              const sx = waveX0 + idx * (segW + segGap);
              const segCenterU = (idx + 0.5) / abrSegments.length;
              const isPast = playheadU >= segCenterU - 0.06;
              const isCurrent = Math.abs(playheadU - segCenterU) < 0.085;
              return (
                <g key={idx} transform={`translate(${sx}, 1072)`}>
                  <rect
                    width={segW}
                    height={36}
                    rx={4}
                    fill={isCurrent ? seg.color : "rgba(14, 20, 34, 0.85)"}
                    fillOpacity={isCurrent ? 0.24 : 0.7}
                    stroke={seg.color}
                    strokeOpacity={isCurrent ? 1 : isPast ? 0.55 : 0.26}
                    strokeWidth={isCurrent ? 2.2 : 1.2}
                  />
                  <text
                    x={segW / 2}
                    y={23}
                    textAnchor="middle"
                    fill={isCurrent ? SD_PALETTE.hero : seg.color}
                    fontFamily="Menlo, Monaco, 'SF Mono', monospace"
                    fontSize={15}
                    fontWeight={800}
                    opacity={isPast || isCurrent ? 1 : 0.5}
                  >
                    {seg.label}
                  </text>
                </g>
              );
            })}
            <text
              x={540}
              y={1132}
              textAnchor="middle"
              fill={SD_PALETTE.muted}
              fontFamily="Menlo, Monaco, 'SF Mono', monospace"
              fontSize={14}
              fontWeight={600}
            >
              4s HLS / DASH SEGMENTS · LIVE THROUGHPUT {liveMbps.toFixed(1)} Mbps
            </text>
          </g>

          {/* 4. Mobile Player Concentric Ring (bottom) — Smooth playback, ZERO stalls! */}
          <ConcentricRingNode
            cx={540}
            cy={1330}
            radius={86}
            label={activeQuality}
            sublabel={activeBitrate}
            ringColor={activeQualityColor}
            progress={((sec * 0.14) % 1 + 1) % 1}
            progressLabel="0 STALLS · SMOOTH"
            pulse={0.3 + 0.25 * Math.sin(sec * 4.2)}
          />

          {/* Leader Callouts */}
          <LeaderCallout
            targetX={446}
            targetY={700}
            labelX={282}
            labelY={615}
            badge=".M3U8 / .MPD"
            caption="4s cached at Edge"
            color={SD_PALETTE.mint}
            align="left"
            opacity={manifestEnter}
          />
          <LeaderCallout
            targetX={628}
            targetY={1330}
            labelX={790}
            labelY={1255}
            badge={inDip > 0.35 ? "ABR → 480p" : "1080p HD"}
            caption={inDip > 0.35 ? "Zero stall on dip" : "Continuous 60 fps"}
            color={activeQualityColor}
            align="right"
            opacity={smooth(bAbr.start + 2.0, bAbr.start + 3.2, sec)}
          />
        </svg>
      )}

      {/* ===================================================================
          ACT 4: OPEN HAIRLINE ARCHITECTURAL SUMMARY (Zero bulky cards, zero neon!)
         =================================================================== */}
      {tradeFade > 0.01 && (
        <div
          style={{
            position: "absolute",
            top: 398,
            left: 78,
            right: 78,
            opacity: tradeFade,
            display: "flex",
            flexDirection: "column",
            gap: 44,
          }}
        >
          {/* Pillar 1: Upload Path */}
          <div
            style={{
              borderTop: "1.5px solid rgba(147, 197, 232, 0.42)",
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
                Upload Path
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
                CHUNKED S3 + DAG
              </span>
            </div>
            <div style={{ fontSize: 26, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>5 MB resumable chunks</strong> via pre-signed
              URLs · <strong style={{ color: SD_PALETTE.hero }}>Parallel GOP workers</strong> encode
              360p–4K in minutes
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 19,
                color: "rgba(147, 197, 232, 0.82)",
                paddingLeft: 30,
              }}
            >
              Async pipeline: ingest scales independently of transcoding
            </div>
          </div>

          {/* Pillar 2: Delivery Path */}
          <div
            style={{
              borderTop: "1.5px solid rgba(110, 211, 166, 0.42)",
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
                Delivery Path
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
                EDGE CDN + ABR
              </span>
            </div>
            <div style={{ fontSize: 26, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>HLS / DASH manifests</strong> + 4s segments
              at Edge PoPs · <strong style={{ color: SD_PALETTE.hero }}>Adaptive Bitrate</strong>{" "}
              steps down cleanly on dips
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 19,
                color: "rgba(110, 211, 166, 0.82)",
                paddingLeft: 30,
              }}
            >
              Zero buffering stalls across flaky cellular & subway networks
            </div>
          </div>

          {/* Pillar 3: 80/20 Cache Rule */}
          <div
            style={{
              borderTop: "1.5px solid rgba(230, 199, 122, 0.42)",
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
                  fontSize: 36,
                  fontWeight: 800,
                  color: SD_PALETTE.hero,
                  letterSpacing: "-0.01em",
                }}
              >
                80 / 20 Cache Rule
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
                99% EDGE HIT
              </span>
            </div>
            <div style={{ fontSize: 26, color: SD_PALETTE.muted, lineHeight: 1.42, paddingLeft: 30 }}>
              <strong style={{ color: SD_PALETTE.hero }}>Top 5% viral videos</strong> serve 99% from
              Edge PoPs · <strong style={{ color: SD_PALETTE.hero }}>Long-tail catalog</strong> pulls
              on demand from Origin
            </div>
            <div
              style={{
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                fontSize: 19,
                color: "rgba(230, 199, 122, 0.82)",
                paddingLeft: 30,
              }}
            >
              Slashes origin egress cost & keeps global startup latency low
            </div>
          </div>

          {/* Closing Interview Takeaway Hairline */}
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
            Decouple <span style={{ color: SD_PALETTE.cyan }}>Chunked DAG Ingest</span> from{" "}
            <span style={{ color: SD_PALETTE.mint }}>Edge ABR Delivery</span>, backed by{" "}
            <span style={{ color: SD_PALETTE.amber }}>80/20 Caching</span>.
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

export default DesignVideoPipelineScene;
