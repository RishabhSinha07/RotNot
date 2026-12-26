# Renderer Playbook: Manim (`renderer: "manim"`, `scene.py`)

**Best for:** AI/ML research math, linear algebra, vectors, matrices, probability distributions, proofs, and algorithmic curves.

## Requirements
- Subclass `RotNotScene` from `rotnot.scene_base`.
- Set `"renderer": "manim"` and `"scene_class": "<ClassName>"` in `manifest.json`.
- Call `self.add_credit_banner()` and `self.add_header(title, badge="L1 • Intuition")` at the start of `construct()`.
- Wrap every narration section in `with self.beat("<beat_id>"):` so animations stay locked to ElevenLabs voiceover timings.
- Use `self.make_text(...)` and `self.make_card(...)` + Unicode math (`×`, `Σ`, `√`, `ᵀ`, `→`). **Do NOT use `MathTex`/`Tex`** unless `pdflatex` is installed.

## Strict 9:16 Safe Zones (`frame_width=9.0`, `frame_height=16.0`)
- Header zone: `y ∈ [5.5, 7.4]` (reserved for `add_header`)
- Main stage zone: `y ∈ [-5.2, 5.0]`, `width ≤ 7.8`
- Footer zone: `y ∈ [-7.5, -6.1]` (reserved for `add_credit_banner`)
- Fade out old lower-stage elements before introducing new ones so nothing collides.

## Reference Examples
- `data/reels/self-attention-L1-v1/scene.py`
- `data/reels/flash-attention-L3-v1/scene.py`
