# Renderer Playbook: Remotion (`renderer: "remotion"`, `Scene.tsx`)

> **Workflow Policy (`data/config.json`):** Static slide-deck templates (`workflows.static_slide_decks_enabled: false`) are **disabled** for new explainer reels (existing reels stay intact on disk). For all new tech/hardware/engineering explainers, follow the active **`kinetic-visual`** playbook: [kinetic-visual.md](kinetic-visual.md).

**Best for:** Kinetic multi-shot tech explainers (`kinetic-visual`), software engineering, system design, and Two-Phase LeetCode explainers.

## Contract with `rotnot render`
- Set `"renderer": "remotion"` in `manifest.json`; entry file is `Scene.tsx`.
- Export your React component as **`export default function Scene({ timings, manifest }: Props)`**.
- `rotnot render` automatically computes `durationInFrames = Math.ceil(timings.total_duration_sec * fps)` and passes `timings` (array of `{ id, start_sec, duration_sec, text }`) and `manifest` (with `credits`) as component props!
- Sync animations cleanly to voiceover beats using `const { fps } = useVideoConfig();` and converting beat start/end seconds to frames (`Math.round(beat.start_sec * fps)`).
- Always render the bottom source credit pill using `manifest.credits[0].display_text` at `bottom: 58px` (1080×1920 canvas).

## Mandatory Two-Phase LeetCode Template (`template: "two-phase-leetcode"`)
- **Zero curriculum/phase jargon in video:** Never mention "Phase 1", "Phase 2", or "Week N" in narration or on-screen badges—keep curriculum organization strictly on the web app. Use clean viewer-facing badges (`PROBLEM STATEMENT`, `INTUITION`, `LIVE PYTHON TRACE`, `COMPLEXITY & TRIGGER`).
1. **Problem Statement & Visual Intuition (first ~40–45% of runtime, ZERO code):**
   - **Display the readable Problem Statement text card on screen** (2–3 concise lines) right above the visual example so viewers can read the exact prompt while listening or watching muted.
   - Visually demonstrate the input, constraints, and expected output (arrays, bars, trees, grids).
   - Reveal the core mental-model formula or invariant before showing any syntax.
2. **Live Synced Code Walkthrough (remaining ~55–60% of runtime):**
   - Precompute a deterministic step-by-step execution trace in TypeScript (`TRACE[]`).
   - Top half: Live visual data structure + moving pointer highlights + live variable pills.
   - Bottom half: Clean syntax-highlighted code with a glowing active-line bar synced to the exact trace step, closing on a crisp `Time | Space | Trigger` complexity badge.

## Reference Examples
- `experiments/renderer-bakeoff/02_remotion_swe/src/RaftConsensusDemo.tsx`
- `experiments/renderer-bakeoff/02_remotion_swe/src/LeetCodeTwoPhaseDemo.tsx`
