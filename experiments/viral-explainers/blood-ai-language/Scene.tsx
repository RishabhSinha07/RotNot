import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import {
  buildUpperCaptions,
  KineticVoid,
  KV_PALETTE,
  UpperKineticCaption,
  WordTiming,
} from "../../../tools/web-renderer/KineticPrimitives";
import {
  Shot01_PythonAscii3D,
  Shot02_SixAsciiLogos,
  Shot03_TerminalCascade3D,
  Shot04_CodeFloorCargo,
  Shot05_BloodMonolith3D,
  Shot06_BloodDepWeb,
  Shot07_MacFolderRise,
} from "./shots/ShotsPart1";
import {
  Shot08_RejectSlam,
  Shot09_ShrinkingDeck,
  Shot10_PagesBugSquiggle,
  Shot11_RetroRacer60FPS,
  Shot12_DoomWasmWall,
  Shot13_StarBurstQuestion,
} from "./shots/ShotsPart2";

interface BeatTiming {
  id: string;
  start_sec: number;
  duration_sec: number;
  text: string;
}

interface SceneProps {
  timings: {
    total_duration_sec: number;
    beats: BeatTiming[];
    words?: WordTiming[];
  };
  manifest?: {
    credits?: { source?: string };
  };
}

// High-impact words wrapped in the crisp selection bounding box with corner handles
const BOX_WORDS = new Set([
  "humans",
  "designed",
  "ergonomics",
  "hundred",
  "edit",
  "seven",
  "coffee",
  "wall",
  "blood",
  "engineered",
  "milliseconds",
  "definition",
  "effects",
  "file",
  "rejects",
  "instantly",
  "shrinking",
  "automatically",
  "zero",
  "integer",
  "fast",
  "sixty-fps",
  "doom",
  "webassembly",
  "fifty-four",
  "pre-alpha",
  "ai-native",
]);

const SHOT_GLOWS = [
  "#3776AB", // 01 Python ASCII
  "#3B82F6", // 02 Six ASCII logos
  "#F59E0B", // 03 Terminal cascade
  "#F59E0B", // 04 3D code floor + cargo check
  "#EF4444", // 05 Blood monolith
  "#22C55E", // 06 .blood dep web
  "#3B82F6", // 07 macOS Documents folder
  "#EF4444", // 08 × rejected slam
  "#EF4444", // 09 Shrinking card deck
  "#EF4444", // 10 pages.blood bug
  "#F97316", // 11 Retro 60 FPS racer
  "#3B82F6", // 12 doom.wasm wall
  "#F59E0B", // 13 GitHub Star cursor burst
];

export const BloodKineticReel: React.FC<SceneProps> = ({ timings }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  let activeIdx = 0;
  for (let i = 0; i < beats.length; i++) {
    if (sec >= beats[i].start_sec) activeIdx = i;
  }
  const activeBeat = beats[activeIdx] || { id: "s01_python_ascii", start_sec: 0, duration_sec: 4, text: "" };
  const localSec = Math.max(0, sec - activeBeat.start_sec);
  const beatDur = Math.max(1.0, activeBeat.duration_sec || 4.0);

  // Subtle physical camera shake right when the `× rejected` stamp slams on Shot 8 (index 7)
  let shake = 0;
  if (activeIdx === 7) {
    const impactStart = beatDur * 0.28;
    const dt = localSec - impactStart;
    if (dt >= 0 && dt < 0.26) {
      shake = (1 - dt / 0.26) * 18;
    }
  }

  const captionLines = React.useMemo(() => buildUpperCaptions(timings?.words), [timings?.words]);
  const glowColor = SHOT_GLOWS[Math.min(activeIdx, SHOT_GLOWS.length - 1)] || KV_PALETTE.selectBlue;

  return (
    <KineticVoid glowColor={glowColor} glowOpacity={0.09} shakeIntensity={shake}>
      {/* Upper-Third Whisper-Clean Kinetic Captions ONLY — ZERO slide headers, ZERO progress bars, ZERO cards */}
      <UpperKineticCaption
        lines={captionLines}
        sec={sec}
        boxWords={BOX_WORDS}
        boxColor={KV_PALETTE.selectBlue}
      />

      {/* 13 Modular Rapid-Fire Tactile Motion-Graphics Shots */}
      <AbsoluteFill>
        {activeIdx === 0 && <Shot01_PythonAscii3D localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 1 && <Shot02_SixAsciiLogos localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 2 && <Shot03_TerminalCascade3D localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 3 && <Shot04_CodeFloorCargo localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 4 && <Shot05_BloodMonolith3D localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 5 && <Shot06_BloodDepWeb localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 6 && <Shot07_MacFolderRise localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 7 && <Shot08_RejectSlam localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 8 && <Shot09_ShrinkingDeck localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 9 && <Shot10_PagesBugSquiggle localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 10 && <Shot11_RetroRacer60FPS localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 11 && <Shot12_DoomWasmWall localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx >= 12 && <Shot13_StarBurstQuestion localSec={localSec} dur={beatDur} fps={fps} />}
      </AbsoluteFill>
    </KineticVoid>
  );
};

export default BloodKineticReel;
