# Renderer Playbook: Remotion (`renderer: "remotion"`, `Scene.tsx`)

**Best for:** Software engineering, system design, distributed consensus, databases, cybersecurity flows, UI/architecture diagrams, and **Two-Phase LeetCode explainers**.

## Contract with `rotnot render`
- Set `"renderer": "remotion"` in `manifest.json`; entry file is `Scene.tsx`.
- Export your React component as **`export default function Scene({ timings, manifest }: Props)`**.
- `rotnot render` automatically computes `durationInFrames = Math.ceil(timings.total_duration_sec * fps)` and passes `timings` (array of `{ id, start_sec, duration_sec, text }`) and `manifest` (with `credits`) as component props!
- Sync animations cleanly to voiceover beats using `const { fps } = useVideoConfig();` and converting beat start/end seconds to frames (`Math.round(beat.start_sec * fps)`).
- Always render the bottom source credit pill using `manifest.credits[0].display_text` at `bottom: 58px` (1080×1920 canvas).

## Mandatory Two-Phase LeetCode Template (`template: "two-phase-leetcode"`)
1. **Phase 1 — Problem & Visual Intuition (first ~40–45% of runtime, ZERO code):**
   - Visually demonstrate the input, constraint, and expected output (bars, arrays, trees, grids).
   - Reveal the core mental-model formula or invariant before showing any syntax.
2. **Phase 2 — Live Synced Code Walkthrough (remaining ~55–60% of runtime):**
   - Precompute a deterministic step-by-step execution trace in TypeScript (`TRACE[]`).
   - Top half: Live visual data structure + moving pointer highlights + live variable pills.
   - Bottom half: Clean syntax-highlighted code with a glowing active-line bar synced to the exact trace step, closing on a crisp `Time | Space | Result` complexity badge.

## Reference Examples
- `experiments/renderer-bakeoff/02_remotion_swe/src/RaftConsensusDemo.tsx`
- `experiments/renderer-bakeoff/02_remotion_swe/src/LeetCodeTwoPhaseDemo.tsx`
