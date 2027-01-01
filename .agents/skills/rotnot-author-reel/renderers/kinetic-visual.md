# Renderer Playbook: Kinetic-Visual (`renderer: "remotion"`, `template: "kinetic-visual"`)

**Active Default for Viral Tech / Hardware / Engineering Explainers.**
*(Static dashboard slide-deck templates are **disabled** in `data/config.json` -> `workflows.static_slide_decks_enabled: false`; existing reels stay intact on disk, while all new explainer reels use this multi-shot kinetic workflow.)*

## Visual Rules (Zero Slide Chrome!)
1. **Pure pitch-black void (`#08080A`):** Use `KineticVoid` from `tools/web-renderer/KineticPrimitives.tsx`. **NEVER** add top slide headers, eyebrows, progress bars, boxed dashboard cards, or bottom subtitles.
2. **Upper-Third Captions ONLY (`UpperKineticCaption`):** Centered at `y = 205`, 2–4 words max, muted gray (`#848791`) inactive words + bold pure-white (`#FFFFFF`) active spoken word + `#3B82F6` corner-handle bounding box on punchwords.
3. **12–16 Rapid-Fire Modular Shots (2.5–5.5s each):** Split shots cleanly across `shots/ShotsPart1.tsx` + `shots/ShotsPart2.tsx` (orchestrated by a thin `Scene.tsx`). Every shot must render a **physical, tactile visual metaphor** (HTML5 `<canvas>` physics/ASCII/heatmaps/games, CSS 3D perspective stacks/floors/walls, rising OS objects, spring-slammed stamps with camera shake) with continuous camera motion (zoom, pan, rotateX/Y, or spring impact).
4. **Energetic Single-Take Voiceover + Synced 48 kHz Foley SFX:**
   - Synthesize continuous ElevenLabs Chris narration (`tools/blender-engine/synth_word_audio.py`) and speed-normalize cleanly (`ffmpeg -af "atempo=1.25"`, scaling `timestamps.json` by `1/1.25`) for brisk ~170 WPM Shorts/Reels pacing.
   - Generate synced `48 kHz` procedural Foley SFX (`whoosh`, `pop`, `click`, `slam`, `sparkle`) with `tools/web-renderer/synth_motion_sfx.py` and mix at `0.22` volume under voiceover.
5. **12-Shot Visual QA Gate:** Always extract a 12-frame contact sheet covering **every micro-shot** and inspect with `read_file` before delivering.

## Reference Example
- `experiments/viral-explainers/blood-ai-language/` (`Scene.tsx`, `shots/ShotsPart1.tsx`, `shots/ShotsPart2.tsx`)
