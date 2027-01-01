# RotNot — Knowledge-Graph Micro-Learning Engine

> **Replace infinite doom-scrolling with 30–60s animated, voiceover-synced micro-learning reels sequenced along a prerequisite knowledge graph.**

[![Live Web App](https://img.shields.io/badge/Live_App-rotnot--web.vercel.app-0B0B0D?style=for-the-badge&logo=vercel)](https://rotnot-web.vercel.app)
[![YouTube Shorts Playlist](https://img.shields.io/badge/YouTube-Research_Papers_Decoded-FF0000?style=for-the-badge&logo=youtube)](https://www.youtube.com/playlist?list=PLDIwsiFZv4ro)
[![Standalone Frontend Repo](https://img.shields.io/badge/Frontend_Repo-rotnot--web-181717?style=for-the-badge&logo=github)](https://github.com/RishabhSinha07/rotnot-web)

RotNot is split into two cleanly decoupled parts:
1. **Part 1 — Local Data & 6-Engine Multi-Renderer Pipeline (this repository):** Discovers research papers and structured curricula (like DSA Interviews), decomposes topics backward into a prerequisite knowledge graph (DAG), routes each concept to the optimal programmatic video engine (**Manim**, **Remotion**, **HTML+SVG+GSAP**, **Three.js WebGL 3D**, **Puppet 2D**, or **Headless Blender 3D**), renders beat- or word-synced 1080×1920 HD videos with ElevenLabs narration and a global `@_RishabhSinha` footer handle locally, and tracks `understood` / `need_more` mastery feedback.
2. **Part 2 — Public Zero-Credential Web Viewer ([`rotnot-web`](https://github.com/RishabhSinha07/rotnot-web) → [`rotnot-web.vercel.app`](https://rotnot-web.vercel.app)):** A static, mobile-first vertical reel feed compiled from Git-tracked metadata (`uv run rotnot build-site`) that streams Shorts directly from YouTube (`PLDIwsiFZv4ro`) with zero backend servers, zero login, and zero exposed API keys.

---

## Architecture

```mermaid
flowchart LR
    subgraph Local["Local Engine (Laptop — Private Keys & Renders)"]
        D["arXiv / HF Discovery<br/>rotnot discover / fetch"] --> DAG["Git-Tracked Knowledge DAG<br/>data/sources, concepts, reels"]
        DAG --> R["Deterministic Router<br/>rotnot route"]
        R --> M["Manim<br/>AI & Math"]
        R --> RM["Remotion<br/>SWE & 2-Phase LeetCode"]
        R --> G["HTML + GSAP<br/>Finance & Quant"]
        R --> T["Three.js WebGL 3D<br/>Robotics, Biotech & Hybrid LLMs"]
        R --> P["Puppet 2D (@napi-rs/canvas)<br/>Storytelling & Character Rigs"]
        R --> B["Headless Blender 3D (EEVEE GPU)<br/>Cinematic 3D & Engineering Interviews"]
        M & RM & G & T & P & B --> TTS["ElevenLabs TTS + Global Watermark + ffmpeg<br/>.cache/renders/ (gitignored)"]
        TTS --> EXP["YouTube Export Pack<br/>exports/ (gitignored)"]
    end

    subgraph Public["Public Hosting (Zero Credentials)"]
        EXP --> YT["YouTube Shorts Playlist<br/>PLDIwsiFZv4ro"]
        YT -->|"rotnot sync-youtube"| DAG
        DAG -->|"rotnot build-site"| SITE["Static Bundle<br/>github.com/RishabhSinha07/rotnot-web"]
        SITE --> VERCEL["Vercel Edge CDN<br/>rotnot-web.vercel.app"]
    end
```

### Core Design Principles
- **Git tracks scripts & structured metadata only:** Only `data/`, `src/`, `tools/`, `docs/`, and `.agents/skills/` live in Git. Rendered videos/audio (`.cache/`, `exports/`), API keys (`.env`), and private progress (`local/`) stay strictly local and gitignored.
- **100% Deterministic Rendering:** Once a reel script is authored, re-rendering or playing back uses **zero LLM tokens** and guarantees frame-identical output.
- **Prerequisite Ramp (`L1 → L2 → L3`):** Complex papers are never summarized superficially—missing prerequisites are decomposed backward into a validated DAG so learners build intuition (`L1`) and mechanics (`L2`) before diving into research-grade math (`L3`).
- **Source Attribution & Paper-Bridge Arc:** Every reel credits its primary paper in `manifest.json` and renders an on-screen credit banner, ending with a synthesis beat tying the concept back to the target paper.
- **Portable Agent Skills:** Standardized skills in [`.agents/skills/`](.agents/skills/) (symlinked at `.claude/skills/`) let **Antigravity**, **Claude CLI**, or any coding agent ingest papers, route & author reels across all 6 engines, and upgrade `need_more`-flagged reels to `v2`.
- **Global Footer Watermark:** Configured once in `data/config.json` (`@_RishabhSinha`, footer-only subtle pill) and automatically composited via `ffmpeg` across all 6 renderers without bloating per-scene scripts.

---

## Multi-Renderer Router & Visual Showcase

Instead of forcing every subject into a single graphics tool, `uv run rotnot route <concept-or-topic>` deterministically selects the optimal video engine and hands the authoring agent its dedicated playbook under `.agents/skills/rotnot-author-reel/renderers/`:

| Engine | Entry File | Best Sectors | Est. One-Time Authoring Cost (30s Reel) |
| :--- | :--- | :--- | :--- |
| **Manim Community** | `scene.py` | AI/ML papers, linear algebra, proofs, equations, attention math | ~$0.07–$0.14 (LLM + ElevenLabs) |
| **Remotion (React + TS · `kinetic-visual` & 2-Phase LeetCode)** | `Scene.tsx` | Viral tech/hardware explainers (**12–16 rapid-fire modular Canvas/3D kinetic shots + synced 48 kHz Foley SFX, zero slide decks**), Two-Phase LeetCode, and System Design | ~$0.12–$0.22 (LLM + ElevenLabs) |
| **HTML + SVG + GSAP** | `scene.html` | Finance, quant/yield curves, economics, editorial data charts & KPIs | ~$0.06–$0.11 (LLM + ElevenLabs) |
| **Three.js WebGL 3D** | `scene.html` | 3D physical simulations (autonomous cars/LiDAR, drones, biotech DNA, hybrid LLM state pipelines) | ~$0.09–$0.17 (LLM + ElevenLabs) |
| **Puppet 2D (`@napi-rs/canvas`)** | `scene.mjs` | Non-mathematical storytelling, psychology, cognitive biases, character dialogues (2-bone IK + locked cutout rigs + safe-area QA) | ~$0.06–$0.12 (LLM + ElevenLabs) |
| **Headless Blender 3D (EEVEE GPU)** | `scene_blender.py` | Cinematic 3D engineering interviews (Tesla/Waymo/robotics, GNSS multipath, SLAM, pose-graph, point clouds) with Subsurf meshes, Motion Blur & word-synced kinetic captions | ~$0.12–$0.24 (LLM + ElevenLabs) |

> Full 7-library benchmark, 3D physics engine evaluation, non-robotics simulation sectors, and detailed token-cost math live in [`experiments/renderer-bakeoff/REPORT.md`](experiments/renderer-bakeoff/REPORT.md).

### Universal 6-Layer Semantic 3D Color System & 4-Frame Visual Palette QA

For 3D technical reels (`blender-3d`), RotNot standardizes lighting, materials, and signal legibility in [`tools/blender-engine/palette.py`](tools/blender-engine/palette.py) so hero subjects never blend into dark streets or cluttered wireframes:

- **L0 Void & Ground (`#090D16` / `#1A2233`):** Deep slate navy void and matte-satin road with subtle reflections (never pure `#000`).
- **L1 Recessed Environment (`#3B5278`, emission ≤ 0.80):** Muted steel-blue wireframe architecture for spatial depth without visual noise.
- **L2 Hero Subject (`#F1F5F9` Ceramic White + `#38BDF8` trim):** Lofted Subsurf clearcoat meshes achieving **10:1 contrast** against the floor from every camera angle.
- **L3 Primary Signal (`#34D399` Mint Emerald):** Baseline / Day 1 scan / ground truth.
- **L4 Conflict / Error (`#F43F5E` Signal Coral):** Drift / Day 2 scan / anomaly (color-blind safe against L3).
- **L5 Active Energy (`#FBBF24` Amber Gold & `#38BDF8` Sky Cyan):** Moving photon pulses, multipath bounce sparks, and quiz reveal highlights.

Before running a full HD Blender render, every `blender-3d` scene executes a **4-Frame Visual Palette QA Loop** (`--preview-frames`, ~6s on Apple Silicon Metal) to inspect hero contrast, Subsurf smoothness, hairline NURBS splines, and safe typography headroom, followed by a single continuous conversational ElevenLabs `/with-timestamps` voiceover (`tools/blender-engine/synth_word_audio.py`) and kinetic caption + bare-math + A–D quiz compositing (`tools/blender-engine/composite_hud.mjs`).

![RotNot Universal 6-Layer Semantic 3D Color System](docs/images/11_rotnot_3d_palette_spec.png)

### Verified 1080×1920 Portrait Contact Sheets

Every reel render automatically generates a beat-aligned `contact_sheet.png` for visual QA (verifying zero overlapping labels and clean safe zones before export).

#### 1. Remotion `kinetic-visual` (Multi-Shot Motion Graphics + 48 kHz Foley SFX) — *Capacitive Touchscreens* & *Blood AI-Agent Language*
Zero slide headers, zero dashboard cards, and zero progress bars: pure `#08080A` void, upper-third word-highlighted captions with `#3B82F6` corner-handle bounding boxes, 12–13 rapid-fire modular HTML5 `<canvas>` + CSS 3D shots (`tools/web-renderer/KineticPrimitives.tsx`), `1.25x` pitch-preserved single-take ElevenLabs narration, and frame-synced procedural `48 kHz` Foley SFX (`tools/web-renderer/synth_motion_sfx.py`). Static slide-deck authoring is disabled via `data/config.json` (`workflows.static_slide_decks_enabled: false`).

![Kinetic-Visual Capacitive Touchscreen Physics 12-Shot Contact Sheet](docs/images/13_kinetic_visual_touchscreen.png)

![Kinetic-Visual Blood AI-Agent Programming Language 12-Shot Contact Sheet](docs/images/12_kinetic_visual_blood.png)

#### 2. Headless Blender 3D (EEVEE Metal GPU) — *Urban Canyon GNSS Multipath & Pose-Graph SLAM*
Smooth Subdivision-Surface clearcoat sedan on wet asphalt with EEVEE Motion Blur, 6 dynamic camera cuts, hairline cyan multipath bounce splines, octahedral Mint vs. Coral LiDAR point clouds, single-take conversational ElevenLabs narration with 1–2 word kinetic captions, bare floating math (`Δd = c · Δt`, `e(x) ≠ const`), and an A–D big-tech engineering interview quiz.

![Headless Blender 3D Engineering Interview Contact Sheet](docs/images/10_blender_3d_interview.png)

#### 2. Three.js WebGL 3D — *ReSink: Hybrid Attention Sinks* (`arXiv:2612.32186`)
3D state-transition visualization of hybrid Mamba-2/Attention KV-cache eviction collapse (`0.719 → 0.021`) and ReSink's zero-state boundary fork (`S₀ = 0` → `0.766` restored sink, `0` extra KV slots).

![ReSink Three.js 3D Contact Sheet](docs/images/08_threejs_resink.png)

#### 3. Manim Community — *FlashAttention* (`arXiv:2205.14135`) & *Softmax Temperature*
Exact IO-aware SRAM tiling and backpropagation recomputation rendered in crisp portrait Manim vectors.

![FlashAttention Manim Contact Sheet](docs/images/07_paper_flash_attention.png)

![Softmax Temperature Manim Bake-Off](docs/images/01_manim_softmax.png)

#### 4. Remotion — Two-Phase LeetCode (*LC #42 Trapping Rain Water*) & *Raft Consensus*
Phase 1 builds zero-code visual intuition with animated elevation bars and trapped water; Phase 2 transitions into a live pointer-synced Python code walkthrough with real-time variable badges.

![Remotion Two-Phase LeetCode Contact Sheet](docs/images/05_remotion_leetcode.png)

![Remotion Raft Consensus Contact Sheet](docs/images/02_remotion_raft.png)

#### 5. Three.js 3D Physics & Biotech — *Autonomous Car LiDAR/MPC* & *DNA Double Helix*
Real-time 3D highway simulation with live LiDAR ray-casting, bounding-box obstacle detection, and MPC overtake trajectory planning, alongside 3D molecular visualization.

![Three.js 3D Autonomous Car LiDAR & MPC](docs/images/06_threejs_autonomous_car.png)

![Three.js 3D DNA Double Helix](docs/images/04_threejs_dna.png)

#### 6. HTML + SVG + GSAP — *US Treasury Yield Curve Inversion*
Smooth editorial SVG curve morphing and synchronized macro KPI tickers for finance and quant explainers.

![HTML + GSAP Yield Curve Contact Sheet](docs/images/03_html_gsap_finance.png)

#### 7. Puppet 2D (`@napi-rs/canvas`) — *The Spotlight Effect* (Editorial Character Storytelling)
Deterministic 2D articulated character rigs with 2-bone analytic Inverse Kinematics (`outsideElbow`), grounded floor planes (`supportedY`), non-overlapping beat-synced gesture tracks, SHA-256 cutout kit support, and hard safe-area typography QA gates—rendering 480 full 1080×1920 HD frames natively in ~6 seconds (kinematic & cutout primitives adapted under MIT from `doorlessai/stickman-video-director`).

![Puppet 2D Storytelling Contact Sheet](docs/images/09_puppet_2d_story.png)

---

## Published Knowledge Graph & Research Papers

| Paper | arXiv ID | Concept Arc | Engine | Status |
| :--- | :--- | :--- | :--- | :--- |
| *Attention Is All You Need* (Vaswani et al., 2017) | `1706.03762` | `dot-product` (L1) → `self-attention` (L1) | Manim | Live on YouTube & Vercel |
| *Looking Is Not Using: OVHead* (2026) | `2612.34997` | `qk-vs-ov-circuits` (L1) → `hidden-state-answer-direction` (L2) → `ovhead-reranking` (L3) | Manim | Live on YouTube & Vercel |
| *FlashAttention* (Dao et al., 2022) | `2205.14135` | `gpu-memory-hierarchy` (L1) → `online-softmax-tiling` (L2) → `flash-attention` (L3) | Manim | Live on YouTube & Vercel |
| *ReSink: Why Retaining Recurrent State Breaks Attention Sinks in Hybrid LLMs* (Lu et al., 2026) | `2612.32186` | `resink-hybrid-attention-sinks` (L3) | Three.js 3D | Live on YouTube & Vercel |
| *DSA Interviews — Weeks 1–3* (Hashing, Two Pointers, Sliding Window, Monotonic Stack, Binary Search & Linked Lists) | `dsa-phase1-week01..03` | 27 LeetCode intuition → pointer-synced Python code walkthroughs | Remotion (2-Phase) | Live on YouTube & Vercel |
| *DSA Interviews — Week 4* (Trees & BSTs) | `dsa-phase1-week04` | 7 LeetCode tree & BST walkthroughs | Remotion (2-Phase) | Exported (ready for YouTube sync) |

---

## Quickstart & CLI Reference

### Prerequisites
- Python 3.12+ with [`uv`](https://docs.astral.sh/uv/)
- `ffmpeg` & `manim` (Manim Community v0.20+)
- Node.js 20+ & Google Chrome / Chromium (for `remotion`, `html-gsap`, `threejs`, and `puppet-2d` reels)
- Optional: Blender 5.0+ (`brew install --cask blender`) for headless `blender-3d` EEVEE GPU rendering
- Optional: `ELEVENLABS_API_KEY` in `.env` (rotates across curated narrator voices + single-take `/with-timestamps` conversational Chris; falls back cleanly to `edge-tts` or `silent` for local previews)

### Installation
```bash
# Install Python engine & dev tools
uv sync --extra dev

# Install unified web-renderer & 2D puppet runners
cd tools/web-renderer && npm install && cd ../..
cd tools/puppet-engine && npm install && cd ../..

# Validate all schemas and DAG acyclicity
uv run rotnot validate

# Run unit tests
uv run pytest -v
```

### Core CLI Commands
```bash
# Inspect knowledge graph & mastery state
uv run rotnot graph

# Discover trending & preference-matched papers from HuggingFace + arXiv
uv run rotnot discover --mode trending --limit 5

# Fetch a paper's metadata & extract its PDF text into .cache/papers/
uv run rotnot fetch 2612.32186

# Route any concept or topic to the optimal video engine
uv run rotnot route "LeetCode trapping rain water two-pointers"
uv run rotnot route "Waymo Tesla urban canyon GNSS multipath pose-graph engineering interview"
uv run rotnot route resink-hybrid-attention-sinks

# Render any reel on the fly (dispatches automatically across all 6 engines)
uv run rotnot render self-attention-L1-v1 --quality hd --tts elevenlabs
uv run rotnot render resink-hybrid-attention-sinks-L3-v1 --quality hd --tts elevenlabs

# Export an entire paper series with upload metadata for YouTube Shorts
uv run rotnot export-paper arxiv-2205.14135 --tts elevenlabs

# Sync uploaded YouTube Shorts IDs from playlist PLDIwsiFZv4ro back into data/reels/*/manifest.json
uv run rotnot sync-youtube

# Compile the secret-free static web bundle (for rotnot-web / Vercel)
uv run rotnot build-site

# Record learning feedback & list reels needing v2 upgrades
uv run rotnot feedback self-attention-L1-v1 understood
uv run rotnot improve-report

# Start the local FastAPI engine + preview UI on http://127.0.0.1:8000
uv run rotnot serve
```

---

## Repository Structure

```text
RotNot/
├── .agents/skills/                 # Portable agent skills (symlinked at .claude/skills/)
│   ├── rotnot-ingest-paper/        # Paper ingestion & backward prerequisite decomposition
│   ├── rotnot-author-reel/         # Multi-renderer router + 6 playbooks (manim, remotion, html-gsap, threejs, puppet-2d, blender-3d)
│   └── rotnot-improve-reel/        # Upgrade need_more-flagged reels to v2
├── data/                           # Git-tracked pure-text knowledge graph & reel scripts
│   ├── config.json                 # Default YouTube playlist (PLDIwsiFZv4ro) & global watermark config
│   ├── domains/                    # Domain definitions (AI/LLMs, DSA Interviews, etc.)
│   ├── sources/                    # Verified paper & curriculum citations
│   ├── concepts/                   # Prerequisite DAG nodes & complexity tiers
│   └── reels/<reel-id>/            # manifest.json + narration.json + (scene.py | Scene.tsx | scene.html | scene.mjs | scene_blender.py)
├── src/rotnot/                     # Python Data Engine, 6-engine router, renderer, TTS, exporter, site compiler, FastAPI
├── tools/
│   ├── web-renderer/               # Unified Node runners (render_html.mjs, render_remotion.mjs)
│   ├── puppet-engine/              # Native @napi-rs/canvas 2D puppet rig, 2-bone IK, cutout, global watermark & QA runner
│   └── blender-engine/             # Universal 6-layer 3D semantic palette, single-take word TTS & kinetic HUD compositor
├── experiments/
│   ├── renderer-bakeoff/           # 7-library R&D report & 6 verified demo templates (out/ gitignored)
│   └── blender-poc/                # Headless Blender 5.3.1 urban-canyon interview reference script (out/ gitignored)
├── docs/images/                    # Tracked 1080×1920 contact sheets & palette specs for documentation
└── tests/                          # Unit & FastAPI integration tests
```

> **Security & Privacy:** `.env`, `local/`, `.cache/`, `exports/`, `site/`, and `node_modules/` are explicitly excluded via [`.gitignore`](.gitignore) and never committed.
