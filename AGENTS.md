# RotNot — Agent Instructions

RotNot is a local-first micro-learning platform that replaces doom-scrolling with 30–60s animated, voiceover-synced reels driven by a prerequisite knowledge graph and a 6-engine multi-renderer router (`manim`, `remotion`, `html-gsap`, `threejs`, `puppet-2d`, `blender-3d`).

## Repository Rules
- **Git tracks scripts & structured metadata only** (`data/`, `src/`, `tools/`, `.agents/skills/`).
- **Never commit** rendered videos/audio (`.cache/`, `exports/`, `experiments/*/out/`), `node_modules/`, or private user progress (`local/`).
- **Route before authoring:** Run `uv run rotnot route <concept-id>` first so every reel uses the right renderer (`manim` for AI/math, `remotion` for SWE/system design/2-phase LeetCode, `html-gsap` for finance/data stories, `threejs` for lightweight WebGL 3D, `puppet-2d` for character storytelling/psychology/narratives, `blender-3d` for cinematic 3D robotics & big-tech engineering interviews with the 6-layer semantic palette and 4-frame Visual Palette QA loop).
- **Global Footer Watermark:** `data/config.json` applies a subtle footer-only `@_RishabhSinha` YouTube handle overlay globally across all renderers during `ffmpeg` muxing.
- **Every reel must credit its source** in `manifest.json` (`credits`) and render the credit banner in the scene.
- **No LaTeX assumed:** Use Manim `Text` / `MarkupText` + Unicode symbols in `scene.py` unless `pdflatex` is installed.
- **Default YouTube Playlist:** Always target playlist `PLDIwsiFZv4ro` (*Research Papers Decoded*, stored in `data/config.json`) when exporting Shorts and run `uv run rotnot sync-youtube` after uploads to populate `youtube_id` in `manifest.json`.
- Always run `uv run rotnot validate` after editing anything under `data/`.

## Portable Skills (Antigravity, Claude CLI, or any agent)
Skills live in `.agents/skills/` (symlinked at `.claude/skills/`):
- `rotnot-ingest-paper` — Fetch an arXiv paper and expand `data/sources/` + `data/concepts/` DAG.
- `rotnot-author-reel` — Route to the optimal renderer (`manim`/`remotion`/`html-gsap`/`threejs`/`puppet-2d`/`blender-3d`), author a voiceover-synced reel, test-render, and visually inspect `contact_sheet.png` (plus the 4-frame palette QA loop for `blender-3d`).
- `rotnot-improve-reel` — Upgrade `need_more`-flagged reels to `v2`.
