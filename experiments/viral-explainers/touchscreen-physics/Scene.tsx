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
  Shot01_HookTap,
  Shot02_ExplodedLayers,
  Shot03_ItoGrid,
  Shot04_ElectricField,
  Shot05_PlasticPen,
  Shot06_FingerSteal,
} from "./shots/ShotsPart1";
import {
  Shot07_CapDrop,
  Shot08_240HzScan,
  Shot09_Heatmap,
  Shot10_RainGhosts,
  Shot11_GlovesFix,
  Shot12_CommentHook,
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
}

const BOX_WORDS = new Set([
  "finger",
  "ignores",
  "pen",
  "pressure",
  "invisible",
  "metal",
  "diamonds",
  "charge",
  "electric",
  "capacitors",
  "insulator",
  "untouched",
  "seventy",
  "conductor",
  "steals",
  "plummet",
  "microseconds",
  "forty",
  "scans",
  "heatmap",
  "millimeter",
  "raindrop",
  "phantom",
  "gloves",
  "silver",
  "bending",
  "weirdest",
]);

const SHOT_GLOWS = [
  "#38BDF8", // 01 Phone tap
  "#F59E0B", // 02 Exploded layers
  "#38BDF8", // 03 ITO diamond grid
  "#38BDF8", // 04 Electric field arcs
  "#64748B", // 05 Plastic pen insulator
  "#F59E0B", // 06 Finger stealing field
  "#EF4444", // 07 Capacitance drop oscilloscope
  "#38BDF8", // 08 240 Hz matrix scanner
  "#F59E0B", // 09 Live 2D heatmap
  "#EF4444", // 10 Raindrop ghost taps
  "#22C55E", // 11 Wool vs silver gloves
  "#38BDF8", // 12 Closing ripple + question
];

export const TouchscreenKineticReel: React.FC<SceneProps> = ({ timings }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  let activeIdx = 0;
  for (let i = 0; i < beats.length; i++) {
    if (sec >= beats[i].start_sec) activeIdx = i;
  }
  const activeBeat = beats[activeIdx] || { id: "s01_hook_tap", start_sec: 0, duration_sec: 4, text: "" };
  const localSec = Math.max(0, sec - activeBeat.start_sec);
  const beatDur = Math.max(1.0, activeBeat.duration_sec || 4.0);

  // Subtle impact shake on Shot 10 (raindrop ghost taps)
  let shake = 0;
  if (activeIdx === 9 && localSec > 0.2 && localSec < 2.6) {
    const pulse = (localSec * 2.5) % 1;
    if (pulse < 0.14) shake = (1 - pulse / 0.14) * 7;
  }

  const captionLines = React.useMemo(() => buildUpperCaptions(timings?.words), [timings?.words]);
  const glowColor = SHOT_GLOWS[Math.min(activeIdx, SHOT_GLOWS.length - 1)] || KV_PALETTE.selectBlue;

  return (
    <KineticVoid glowColor={glowColor} glowOpacity={0.09} shakeIntensity={shake}>
      <UpperKineticCaption
        lines={captionLines}
        sec={sec}
        boxWords={BOX_WORDS}
        boxColor={KV_PALETTE.selectBlue}
      />

      <AbsoluteFill>
        {activeIdx === 0 && <Shot01_HookTap localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 1 && <Shot02_ExplodedLayers localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 2 && <Shot03_ItoGrid localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 3 && <Shot04_ElectricField localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 4 && <Shot05_PlasticPen localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 5 && <Shot06_FingerSteal localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 6 && <Shot07_CapDrop localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 7 && <Shot08_240HzScan localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 8 && <Shot09_Heatmap localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 9 && <Shot10_RainGhosts localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx === 10 && <Shot11_GlovesFix localSec={localSec} dur={beatDur} fps={fps} />}
        {activeIdx >= 11 && <Shot12_CommentHook localSec={localSec} dur={beatDur} fps={fps} />}
      </AbsoluteFill>
    </KineticVoid>
  );
};

export default TouchscreenKineticReel;
