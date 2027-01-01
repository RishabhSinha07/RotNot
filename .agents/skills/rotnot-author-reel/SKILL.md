---
name: rotnot-author-reel
description: >-
  Route a RotNot concept or topic to the optimal video renderer (Manim, Remotion,
  HTML+SVG+GSAP, Three.js 3D, Puppet 2D, or Headless Blender 3D), author a 30-60s voiceover-synced
  micro-learning reel (manifest.json, narration.json, and renderer entry script), test-render it,
  visually inspect frames, and self-heal any errors.
---

# RotNot: Multi-Renderer Reel Authoring Workflow

Use this skill to author a reusable 30–45s reel under `data/reels/<concept-id>-<tier>-v<version>/`. Works in **Antigravity**, **Claude CLI**, or any coding agent.

## Complexity Tiers
- **`L1` (Intuition):** Visual analogy, concrete example, zero heavy math.
- **`L2` (Mechanics):** How it works under the hood (data flow, code trace, memory, curves).
- **`L3` (Research / Math):** Key equations, complexity bounds, ablations & paper nuances.

## Procedure

### 1. Route to the Optimal Renderer (Mandatory First Step)
Run the deterministic router against the concept ID (or topic):
```bash
uv run rotnot route <concept-id>
```
The router inspects domain, tags, title, and description and outputs:
- **`renderer`:** `manim` | `remotion` | `html-gsap` | `threejs` | `puppet-2d` | `blender-3d`
- **`entry_file`:** `scene.py` (`manim`), `Scene.tsx` (`remotion`), `scene.html` (`html-gsap` / `threejs`), `scene.mjs` (`puppet-2d`), or `scene_blender.py` (`blender-3d`)
- **`template`:** e.g., `math-vector-proof`, `two-phase-leetcode`, `swe-architecture-code`, `editorial-data-chart`, `3d-world-simulation`, `character-storytelling`, `cinematic-3d-interview`
- **`playbook`:** Read the matched renderer playbook before writing any code:
  - **Manim (AI/ML, Math, Proofs):** [renderers/manim.md](renderers/manim.md)
  - **Remotion Kinetic-Visual (Active Default for Tech/Hardware Explainers — ZERO slide decks):** [renderers/kinetic-visual.md](renderers/kinetic-visual.md)
  - **Remotion (2-Phase LeetCode & Legacy SWE — static slide decks disabled in `data/config.json`):** [renderers/remotion.md](renderers/remotion.md)
  - **HTML + SVG + GSAP (Finance, Quant, Editorial Data):** [renderers/html-gsap.md](renderers/html-gsap.md)
  - **Three.js WebGL 3D (Cars, Drones, Biotech, 3D Physics):** [renderers/threejs.md](renderers/threejs.md)
  - **Puppet 2D (Storytelling, Psychology, Character Explainers):** [renderers/puppet-2d.md](renderers/puppet-2d.md)
  - **Headless Blender 3D (Cinematic 3D Robotics & Big-Tech Engineering Interviews):** [renderers/blender-3d.md](renderers/blender-3d.md)

*(You may override only if the user explicitly requests a specific renderer via `--renderer <type>`.)*

### 2. Read Concept & Source Context
- Read `data/concepts/<concept-id>.json` and its linked `data/sources/*.json` files.
- Read the matched renderer playbook from Step 1.

### 3. Author `data/reels/<reel-id>/` (`<concept-id>-<tier>-v<version>`)
Write 3 files:
1. **`manifest.json`**:
   - `id`: must match folder name (e.g. `raft-consensus-L1-v1`)
   - `concept_id`, `tier`, `version`, `target_duration_sec` (30–45), `aspect_ratio` (`"9:16"` default)
   - `renderer`: `"manim"` | `"remotion"` | `"html-gsap"` | `"threejs"` | `"puppet-2d"` | `"blender-3d"` (from Step 1!)
   - `entry_file`: optional override (defaults to `scene.py`, `Scene.tsx`, `scene.html`, `scene.mjs`, or `scene_blender.py`)
   - `scene_class`: exact class name when `renderer == "manim"`
   - `voice.voice_id`: rotate across the curated ElevenLabs narrator pool per paper/series (`narrator_george`, `narrator_sarah`, `narrator_liam`, `narrator_alice`, `narrator_charlie`, `narrator_matilda`).
   - `credits`: **required** — at least one citation referencing a `source_id` in `data/sources/` with `display_text` and `url`.
2. **`narration.json`**:
   - 3 to 5 beats totaling **75–115 words** (~30–45 seconds at normal narration pace), following the **Concept → Paper/Problem Bridge** structure:
     - **`hook` + `core` beats (~70% of runtime):** Clear the individual concept visually (for LeetCode, Phase 1 = Problem & Visual Intuition, Phase 2 = Live Code Walkthrough).
     - **`paper_bridge` / final beat (~30% of runtime):** Explicitly tie the concept back to the target paper or real-world system, cite authors/source, and hand off smoothly to the next episode.
3. **Renderer Entry Script (`scene.py` | `Scene.tsx` | `scene.html` | `scene.mjs` | `scene_blender.py`)**:
   - Follow the exact beat-sync API, 1080×1920 safe zones, and credit banner rules in the matched playbook from Step 1!
   - For **`blender-3d`**, always run the **4-Frame Visual Palette QA Loop** (`--preview-frames`) and inspect the 4 stills before launching the full HD render.

### 4. Register the Reel on the Concept
Add `<reel-id>` to `data/concepts/<concept-id>.json` under `reels["<tier>"]`.

### 5. Validate, Render, and Visually Inspect Frames (Self-Healing Loop)
```bash
uv run rotnot validate
uv run rotnot render <reel-id> --quality hd
```
- `rotnot render` automatically synthesizes voiceover, dispatches to the right engine (`manim`, `remotion`, `html-gsap`, `threejs`, `puppet-2d`, or `blender-3d`), applies the global footer watermark, muxes audio via `ffmpeg`, and extracts `contact_sheet.png`.
- If rendering fails, read the traceback, fix the script, and re-run until exit code is 0.
- **Visually inspect `contact_sheet.png`** using `read_file` to verify zero overlapping text/arrows, crisp readability, and clean footer separation.
- Verify total duration is **30–55s** (strictly ≤ 60s for YouTube Shorts).
- Never commit `.cache/` renders — Git tracks only `data/reels/<reel-id>/`.
