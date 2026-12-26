---
name: rotnot-improve-reel
description: >-
  Analyze need_more feedback from local/feedback_log.jsonl and author an improved
  v2 reel (manifest.json, narration.json, scene.py) that supersedes the weaker version.
---

# RotNot: Improve a Reel from User Feedback

Use this skill when one or more reels have been marked `need_more` by the user.

## Procedure

1. **Inspect flagged reels:**
   Run:
   ```bash
   uv run rotnot improve-report
   ```
   Also inspect `local/feedback_log.jsonl` for specific `note` comments, `replays`, and `watch_pct`.

2. **Diagnose why the reel wasn't enough:**
   Read the existing `data/reels/<old-reel-id>/{manifest.json,narration.json,scene.py}` and `data/concepts/<concept-id>.json`:
   - Was a prerequisite missing? If so, add the prerequisite concept to `data/concepts/` and link it before rewriting.
   - Was the pacing too fast or abstract? Split dense beats, add a concrete numeric/visual example, or simplify jargon.

3. **Author version `v(N+1)`:**
   - Create `data/reels/<concept-id>-<tier>-v<N+1>/` following the `rotnot-author-reel` skill.
   - Set `"version": N+1` and `"supersedes": "<old-reel-id>"` in `manifest.json`.
   - Append the new reel ID to `data/concepts/<concept-id>.json` under `reels["<tier>"]` (the feed engine automatically prefers the highest version).

4. **Validate and test-render:**
   ```bash
   uv run rotnot validate
   uv run rotnot render <new-reel-id> --quality draft
   ```
   Iterate until validation and rendering succeed cleanly within 30–45s.
