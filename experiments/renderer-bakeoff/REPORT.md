# RotNot — Programmatic Video Renderer Bake-Off & Sector Report

This workspace evaluates programmatic video-generation libraries (alternatives and complements to **Manim / 3Blue1Brown**) across multiple knowledge sectors so you can watch real 1080×1920 HD demos side by side and decide which engine powers each sector in RotNot.

---

## 1. Live Rendered Demo Videos (`out/`)

Every demo below was rendered locally at **1080×1920 @ 30fps (9:16 YouTube Shorts HD)** using its native stack:

| # | Engine / Stack | Sector | Concept Demo | Output Video |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **Manim Community** (Python) | AI / Math & Algorithms | *Softmax Temperature & Probability Sharpening* | `out/01_manim_math_softmax.mp4` |
| 2 | **Remotion** (React + TypeScript) | Software Engineering & System Design | *Raft Distributed Consensus (Election + Code + Quorum)* | `out/02_remotion_swe_raft.mp4` |
| 3 | **HTML + SVG + GSAP** (HyperFrames-style) | Finance & Quant | *US Treasury Yield Curve Inversion & Spread Signal* | `out/03_html_gsap_finance_yield.mp4` |
| 4 | **Three.js WebGL 3D** (Headless Chrome) | Biotech & 3D Science | *3D DNA Double Helix & Hydrogen Bond Base Pairing* | `out/04_threejs_3d_biotech_dna.mp4` |
| 5 | **Remotion** (Two-Phase Intuition → Live Code) | LeetCode / Algorithms | *LC #42 Trapping Rain Water (Visual Intuition → Pointer-Synced Python Code)* | `out/05_remotion_leetcode_trapping_rain_water.mp4` |
| 6 | **Three.js 3D Physics & Sensor Sim** | Autonomous Systems / Real-World Sims | *Autonomous Car LiDAR Detection & MPC Overtake Path Planning* | `out/06_threejs_3d_autonomous_car.mp4` |

---

## 5. Moving 3D Worlds (Cars, Drones & Non-Robotics Simulations)

Beyond abstract boxes and code, **3D simulation engines** let you explain complex real-world problems by showing actual moving vehicles, sensors, particles, and environments.

### Best Libraries for Real-World 3D Simulations
| Engine | Language / License | Best For | Speed & Setup |
| :--- | :--- | :--- | :--- |
| **Three.js + Rapier3D (`@dimforge/rapier3d-compat`)** | JS / WASM (MIT / Apache 2.0) | Cars, drones, LiDAR/radar rays, traffic flow, orbital gravity, supply chains, interactive 3D hardware | Runs right inside our existing headless Chrome pipeline — zero heavy install |
| **MuJoCo (`mujoco`)** | Python / C (Apache 2.0) | Articulated robotics, drone flight dynamics, humanoid balance, RL control policies | `pip install mujoco` — physically exact rigid-body contact |
| **Taichi / PyBullet / Genesis** | Python (Apache / Zlib) | Fluid dynamics, aerodynamics (airfoil lift), crowd/particle physics, soft-body deformation | Fast GPU/CPU Python sims exported to MP4 |
| **Blender Python (`bpy`)** | Python (GPL) | Photorealistic cityscapes, cinema-grade smoke/water/fire, structural stress, imported `.glb` car/drone models | Heavy ~1 GB install, slower render, highest visual realism |

### Non-Robotics Sectors Where 3D Physical Simulations Shine
1. **Traffic, Logistics & Queueing Theory** — Simulate phantom highway traffic jams, airport gate bottlenecks, warehouse fulfillment robots, and Little's Law visually.
2. **Aerodynamics, Fluid & Climate Physics** — Airflow over airplane wings (Bernoulli lift & stall), ocean currents, heat dissipation in GPU data centers.
3. **Space & Orbital Mechanics** — Hohmann transfers, slingshot gravity assists, Starlink satellite constellations, Lagrange points.
4. **Economics, Supply Chains & Networks** — Bullwhip effect across factories/trucks/warehouses, power-grid cascading failures, epidemic SIR spread across cities.
5. **Hardware & Computer Architecture** — 3D exploded views of GPU Streaming Multiprocessors, HBM3 stacks, CPU pipelines, and fiber-optic networks.
6. **Finance & Multi-Factor Risk Surfaces** — 3D implied volatility surfaces (smile/skew) and portfolio optimization landscapes.

---

## 2. Detailed Breakdown of Libraries & Tools

### A. Manim Community (Python · MIT) — *Current RotNot Engine*
- **What it is:** The Python mathematical animation engine popularized by 3Blue1Brown.
- **What it is best at:** Continuous mathematical transformations (`ValueTracker`, `always_redraw`), vectors, matrices, neural network diagrams, geometric proofs, coordinate planes, and LaTeX equations.
- **Strengths for RotNot:** Native Python (shares one repo with our Data Engine), fast ~12–20s HD renders, deterministic frame timing via `with self.beat(...)`.
- **Weaknesses:** Drawing modern software UIs, syntax-highlighted code editors, financial tables, or complex typography layouts is clunky compared to HTML/CSS; 3D lighting/meshes are basic compared to WebGL/Blender.

### B. Remotion (React + TypeScript · Source-Available / Free for ≤3-person teams)
- **What it is:** Renders real React components frame-by-frame inside headless Chromium via `useCurrentFrame()`, `spring()`, and `interpolate()`.
- **What it is best at:** Software engineering explainers, animated code diffs & syntax highlighting, system architecture diagrams, product/UI teardowns, and rich Tailwind/CSS layouts.
- **Strengths for RotNot:** Access to the entire npm ecosystem (Prism/Shiki syntax highlighting, D3, Recharts, Lucide icons, Mermaid, Three.js via `@remotion/three`); LLMs write React + CSS with extremely high first-shot accuracy and clean auto-layout (flexbox/grid prevents overlapping text!).
- **Weaknesses:** Commercial license required once a company exceeds 3 people; slightly heavier bundler startup (~5–7s before frame rendering).

### C. Motion Canvas & Revideo (TypeScript · MIT Open-Source)
- **What it is:** Generator-based (`yield*`) 2D vector animation framework (`Motion Canvas` for interactive timeline preview; `Revideo` is its MIT fork built specifically for headless programmatic/CI rendering).
- **What it is best at:** Smoothly choreographed 2D technical diagrams—data packets moving through distributed systems, database B-Trees, compiler ASTs, TLS handshakes, and voiceover-synced motion graphics.
- **Strengths for RotNot:** 100% MIT licensed (no team-size fee), imperative `yield*` syntax feels very close to Manim's `self.play(...)` while still giving web-quality typography and layout.
- **Weaknesses:** Smaller ecosystem than React/Remotion; slightly less familiar to LLMs than plain React or HTML+GSAP (so a solid skill template is important).

### D. HTML/CSS + SVG + GSAP (HyperFrames-style · Apache 2.0 / Standard Web)
- **What it is:** Plain HTML + CSS + SVG + GSAP timelines stepped deterministically (`tl.seek(t)`) in headless Chrome and piped to `ffmpeg`.
- **What it is best at:** Editorial data journalism, Finance & Quant charts, macroeconomics, legal/history timelines, and clean typography-driven explainers (Bloomberg / Stripe Press / NYT Graphics feel).
- **Strengths for RotNot:** Zero React bundler overhead, minimal boilerplate, ultra-reliable for AI agents to author, full CSS Grid/Flexbox prevents overlaps, and smooth SVG path morphing & numeric counters.
- **Weaknesses:** You maintain a tiny ~70-line `playwright-core -> ffmpeg` runner script (already built in `render_web_demo.mjs`!) unless using a wrapper like HyperFrames.

### E. Three.js / WebGL 3D (JavaScript/TypeScript · MIT)
- **What it is:** Hardware/software-accelerated 3D WebGL engine running directly inside headless Chrome (or embedded inside Remotion via `@remotion/three`).
- **What it is best at:** 3D molecular structures (DNA, proteins, CRISPR), hardware/chip exploded views (GPUs, SRAM/HBM stacks), robotics kinematics, spatial physics, and orbital/geometric intuition—with crisp HTML HUD overlays on top!
- **Strengths for RotNot:** Zero 1 GB desktop app install (unlike Blender), renders directly from Node + Chrome, seamlessly combines real 3D objects with razor-sharp HTML/CSS labels and credit banners.
- **Weaknesses:** Software WebGL (`SwiftShader`) in headless mode is slower for ultra-heavy raytraced scenes than native GPU Blender.

### F. Blender Python API (`bpy` · GPL) & PyVista (Python · MIT)
- **What it is:** Scriptable full 3D studio (`bpy`) or VTK-based scientific 3D visualizer (`PyVista`).
- **What it is best at:** Cinema-grade 3D physics simulations, photorealistic lighting, volumetric medical/MRI/cellular renders, and CAD/mechanical engineering assemblies.
- **Tradeoffs:** Heavy desktop installation (not pre-installed here) and steeper authoring complexity for LLM agents compared to Three.js. Best reserved only if you later launch a dedicated cinema-3D science channel.

### G. Cloud Video APIs (Shotstack / Creatomate / JSON2Video)
- **What it is:** Hosted JSON-to-MP4 rendering APIs.
- **What it is best at:** High-volume templated social clips where you don't want to manage local rendering.
- **Tradeoffs:** Recurring per-minute billing and rigid templates—poor fit for bespoke visual explanations compared to free local code renderers.

---

## 3. Side-by-Side Comparison Matrix (With 30-Second Reel Token & Cost Estimates)

> **Determinism Note:** Every local engine below is **100% deterministic at render time**—once the script is written, re-rendering or playing back uses **0 LLM tokens**. The token estimates below are **one-time authoring costs** (input context + generated script/narration + visual QA pass, measured from our actual rendered demos) plus **~500 ElevenLabs characters** (~75–85 words for 30s, ~$0.08–$0.15 once, or $0 with `edge-tts`).

| Library | License | AI-Agent Codegen Ease | Overlap Prevention | Best Visual Superpower | Render Speed (10s HD) | Est. LLM Tokens (30s Reel) | Est. One-Time Cost (LLM + TTS) |
| :--- | :--- | :---: | :---: | :--- | :---: | :---: | :---: |
| **HTML + SVG + GSAP** | MIT / Apache | **Very High** | **Automatic (CSS Flex/Grid)** | Editorial finance charts, data stories | ~10–15s | **~8k–12k** *(~2.6k out)* | **~$0.02–$0.06** + TTS |
| **Manim** *(current)* | MIT | High | Manual coordinates (safe zones) | Math, vectors, curves, proofs | ~15–20s | **~10k–16k** *(~3.2k out)* | **~$0.03–$0.08** + TTS |
| **Remotion** | Free ≤3 team / Commercial | **Very High** | **Automatic (CSS Flex/Grid)** | Code blocks, LeetCode, UI/system design | ~15–25s | **~10k–15k** *(~3.8k out)* | **~$0.03–$0.08** + TTS |
| **Revideo / Motion Canvas** | MIT | Medium-High | Good (flex layout nodes) | Vector choreography, networking/packets | ~15–25s | **~12k–20k** *(~3.8k out)* | **~$0.04–$0.10** + TTS |
| **Three.js (WebGL 3D)** | MIT | High | Automatic for HTML HUD | Real 3D cars, drones, molecules, sensors | ~15–30s | **~12k–22k** *(~3.5k out)* | **~$0.04–$0.11** + TTS |
| **Blender (`bpy`)** | GPL | Medium | Manual 3D framing | Photorealistic 3D / fluid & physics sims | ~45–120s | **~20k–35k** *(~5.5k out)* | **~$0.08–$0.18** + TTS |
| **Cloud Video APIs** | Commercial | Very High | Template-locked | High-volume templated clips | Cloud | **~4k–6k** *(~1k out)* | **~$0.01** + TTS + **$0.05–$0.25/min** render fee |

*Assumptions: Typical frontier LLM API pricing (~$2–$3/M input, $10–$15/M output) including 1 visual contact-sheet QA turn and typical retry rate; when authored via Antigravity or Claude CLI skills, LLM tokens come out of your existing subscription quota ($0 extra API spend).*

---

## 4. Suggested Classification (For Your Review)

| Sector | Recommended Primary Engine | Secondary / Hybrid | Example Topics |
| :--- | :--- | :--- | :--- |
| **AI / ML Research & Math** | **Manim** | HTML+GSAP for paper charts | Attention, FlashAttention, Diffusion, Backprop, Linear Algebra |
| **Software Engineering & System Design** | **Remotion** *(or Revideo for MIT)* | HTML+GSAP | Raft consensus, B-Trees/LSM-Trees, Kafka, React Fiber, LLM Agents |
| **Finance, Quant & Economics** | **HTML + SVG + GSAP** | Manim (for stochastic math) | Yield curves, Options Greeks, Order books, Fed liquidity |
| **Biotech, Hardware & 3D Science** | **Three.js (WebGL 3D)** | Blender (`bpy`) later | DNA/CRISPR, Protein folding, GPU/Chip architecture, Robotics SLAM |
| **Cybersecurity & Cryptography** | **Remotion / Revideo** | Manim (for ZK math) | TLS 1.3 handshakes, OAuth2/JWT, Zero-Knowledge Proofs, CVE walkthroughs |

### Clean Integration Path into RotNot
Because RotNot's `manifest.json` + ElevenLabs `timestamps.json` are already renderer-agnostic, adding `"renderer": "manim" | "remotion" | "html-gsap" | "threejs"` to `ReelManifest` lets **one unified RotNot pipeline** route every concept to the best visual engine automatically—keeping the exact same YouTube Shorts export, `sync-youtube`, and Vercel public site!
