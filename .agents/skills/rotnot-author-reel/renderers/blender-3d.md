# Renderer Playbook: Headless Blender 3D (`renderer: "blender-3d"`, `scene_blender.py`)

**Best for:** Cinematic, high-retention 3D engineering interview explainers (Tesla / Waymo / Anduril / SpaceX robotics, GNSS multipath, SLAM, pose graphs, LiDAR point clouds, aerospace, hardware physics) where wet-asphalt PBR reflections, Subsurf aerodynamic geometry, native GPU bloom, and Motion Blur beat browser WebGL.

## Contract with `rotnot render`
- Set `"renderer": "blender-3d"` in `manifest.json`; default entry file is `scene_blender.py`.
- `rotnot render` invokes headless Blender (`blender -b --python scene_blender.py -- ...`) with `tools/blender-engine` added to `PYTHONPATH` so your script can `from palette import PALETTE, EMISSION, DEFAULT_SCENE_OPTIONS, hex_to_linear_rgba`.
- Your `scene_blender.py` must parse CLI flags after `--`:
  - `--timestamps <timestamps.json>`
  - `--out <silent.mp4>`
  - `--width <1080>` `--height <1920>` `--fps <30>` `--samples <10>`
  - `--preview-frames` (optional fast QA mode that outputs 4 keyframe PNGs in ~6 seconds!)

## Universal 6-Layer Semantic 3D Color System (`tools/blender-engine/palette.py`)
Always import `PALETTE` and `EMISSION` from `tools/blender-engine/palette.py` instead of ad-hoc colors. Every layer has a strict contrast role so the hero subject pops at 10:1 contrast from every angle:

| Layer | Role | Hex | Emission / Finish |
| :--- | :--- | :--- | :--- |
| **L0 — Void & Ground** | Deep slate sky & satin road (never pure `#000`) | `#090D16` / `#1A2233` | Matte-satin road (`roughness ~0.26–0.32`), subtle reflections |
| **L1 — Environment** | Recessed wireframe buildings / grid / props | `#3B5278` (core `#0E1422`) | Low emission `≤ 0.80` — adds depth without visual noise |
| **L2 — Hero Subject** | Primary vehicle, robot, sensor, or chip | `#F1F5F9` Ceramic White + `#38BDF8` trim | Clearcoat (`Coat Weight 1.0`) + subtle fill (`0.32`) |
| **L3 — Primary Signal** | Baseline, Day 1 scan, nominal trajectory | `#34D399` Mint Emerald | Emission `2.8` |
| **L4 — Conflict / Error** | Drift, Day 2 scan, obstacle, anomaly | `#F43F5E` Signal Coral | Emission `3.2` (color-blind safe vs L3) |
| **L5 — Active Energy** | Live rays, photon pulses, quiz reveal, focus | `#FBBF24` Amber Gold & `#38BDF8` Sky Cyan | Emission `2.8–4.2` |

## Smooth Geometry & Pacing Rules (Zero Blocky Primitives!)
1. **No raw boxy cubes for hero subjects:** Sculpt vehicles/robots/drones with lofted `bmesh` profiles + **Subdivision Surface (`levels=2, render_levels=2`)** + `Shade Smooth`, dark curved panoramic glass, contoured wheel arches, mirrors, and clearcoat PBR materials.
2. **Hairline signal splines & micro-dot point clouds:** Keep NURBS signal curves razor-thin (`bevel_depth = 0.022–0.028m`) and use fine octahedral point-cloud clusters (`0.04–0.07m`) rather than chunky spheres or thick pipes.
3. **High-speed kinetic pacing:** Move hero vehicles fast enough (`18–26 m/s`) with passing neutral traffic (`#475569`) and **5–6 camera cuts** (chase → low wide urban canyon → hero orbit → side profile → top-down comparison → dramatic pull-back) so the frame never feels static.
4. **Blender 5.x Apple Silicon Metal API:**
   - Enable `BLENDER_EEVEE_NEXT` (fallback `BLENDER_EEVEE`), `AgX` (`AgX - Punchy`), `use_motion_blur = True` (`motion_blur_shutter = 0.32`), and compositor `CompositorNodeGlare` (`FOG_GLOW`) for subtle bloom.
   - In Blender 5.x, set `scene.render.image_settings.media_type = "VIDEO"` (NOT `file_format = "FFMPEG"`!) for MP4 output, and switch to `media_type = "IMAGE"` + `file_format = "PNG"` when exporting `--preview-frames`.
5. **Opt-In Modular Shaders (`DEFAULT_SCENE_OPTIONS`):** Keep `erosion_noise_terrain`, `wave_shader`, and `volumetric_haze` off by default and toggle them on only for terrain/drone, RF/fluid, or aerospace topics.

## Mandatory 4-Frame Visual Palette QA Loop
Never commit to a full 1,500–1,800 frame HD render before verifying colors and geometry:
1. Run `blender -b --python scene_blender.py -- --preview-frames --out /tmp/preview.mp4` (~6 seconds on Apple Silicon Metal).
2. Inspect all 4 preview stills via `read_file` to verify:
   - Hero subject stands out cleanly against road/floor from both chase and overhead angles.
   - Zero boxy meshes, zero neon clutter, and clean upper-frame space for bare floating math / quiz overlays.
3. Only after all 4 stills pass, render the full HD video.

## Natural Single-Take Voiceover + Kinetic HUD Compositor
- **Voiceover (`tools/blender-engine/synth_word_audio.py`):** Synthesize the entire script in **one continuous ElevenLabs `/with-timestamps` request** using a natural conversational voice (default **Chris**, `iP95p4xoKVk53GoZ742B`, `stability: 0.34`, `similarity_boost: 0.78`, `style: 0.28`) so intonation and pacing sound genuinely human — never concatenate choppy per-beat clips.
- **Kinetic Captions, Bare Math & A–D Quiz (`tools/blender-engine/composite_hud.mjs`):** Composite 1–2 word centered kinetic white captions synced to exact word timestamps, bare floating serif equations (`Δd = c · Δt`), an interactive A–D multiple-choice engineering interview ending with reveal, and the subtle `@_RishabhSinha` footer handle in one fast `ffmpeg` pass.

## Reference Prototype
- Scene script: `experiments/blender-poc/scene_urban_canyon.py`
- Universal palette: `tools/blender-engine/palette.py`
- Single-take word-synced audio: `tools/blender-engine/synth_word_audio.py`
- Kinetic HUD & quiz compositor: `tools/blender-engine/composite_hud.mjs`
