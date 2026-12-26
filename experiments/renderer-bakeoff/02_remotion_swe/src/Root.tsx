import React from "react";
import { Composition } from "remotion";
import { RaftConsensusDemo } from "./RaftConsensusDemo";
import { LeetCodeTwoPhaseDemo } from "./LeetCodeTwoPhaseDemo";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="RaftConsensusDemo"
        component={RaftConsensusDemo}
        durationInFrames={330}
        fps={30}
        width={1080}
        height={1920}
      />
      <Composition
        id="LeetCodeTwoPhaseDemo"
        component={LeetCodeTwoPhaseDemo}
        durationInFrames={540}
        fps={30}
        width={1080}
        height={1920}
      />
    </>
  );
};
