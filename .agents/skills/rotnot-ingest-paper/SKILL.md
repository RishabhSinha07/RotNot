---
name: rotnot-ingest-paper
description: >-
  Ingest a research paper (arXiv ID/URL) or topic into RotNot's prerequisite
  knowledge graph under data/sources/ and data/concepts/, decomposing missing
  prerequisites backward so users ramp up smoothly.
---

# RotNot: Ingest Paper into Knowledge Graph

Use this skill whenever the user wants to add a new research paper (or topic) to RotNot's knowledge graph. Works in **Antigravity**, **Claude CLI**, or any coding agent.

## Procedure

1. **Discover or fetch the paper:**
   - If the user did not specify an arXiv ID, discover personalized papers first:
     ```bash
     uv run rotnot discover --mode trending --limit 5
     ```
     Pick the highest-signal paper matching their profile (or ask the user to choose).
   - Fetch the chosen paper:
     ```bash
     uv run rotnot fetch <arxiv-id-or-url> --domain <domain-id>
     ```
     This saves a stub `data/sources/arxiv-<id>.json` and extracts the paper text to `.cache/papers/<id>.txt`.

2. **Inspect the existing graph:**
   Run:
   ```bash
   uv run rotnot graph
   ```
   Read existing files in `data/concepts/` so you reuse existing concept IDs instead of duplicating them.

3. **Design an end-to-end paper story arc (not disconnected concept cards):**
   Read `.cache/papers/<id>.txt` (abstract, intro, method, experiments, limitations) and break the paper into a **4–6 episode sequential narrative** that explains the *entire paper end-to-end*—weaving prerequisites inline only where the story needs them:
   - **Episode 1 — The Problem & Core Claim:** Hook the viewer with the concrete failure case and the paper's central insight.
   - **Episode 2 — Why Prior Methods Fail (+ Key Prerequisite):** Explain the baseline bottleneck and any needed foundation inside the context of the paper's example.
   - **Episode 3–4 — The Method Step-by-Step:** Walk through the paper's actual architecture/algorithm end-to-end (how pieces connect, not isolated definitions).
   - **Episode 5 — Experiments, Ablations & Takeaways:** Show real benchmark numbers, what breaks when you ablate the core idea, limitations, and why it matters.
   - **Synthesis Pass (Paper Correlation Map):** For every concept node in the paper's sequence—even foundational prerequisites—write down its explicit **paper correlation** (how the target paper relies on, breaks, or extends that concept) before authoring reels, so every episode clears the concept *and* ties back to the paper at the end.
   - Map each episode to a concept node in `data/concepts/` chained via `prerequisites` (`ep1 -> ep2 -> ep3 -> ep4 -> ep5`), linking foundational concepts as `recommended` prerequisites so the paper playlist stays tightly focused on the paper itself (`--no-prereqs` in `export-paper` exports just the paper's episodes cleanly).

4. **Write / update JSON files:**
   - Update `data/sources/arxiv-<id>.json` with `introduces_concepts` and `requires_concepts`.
   - Create or update `data/concepts/<concept-id>.json` for each new concept:
     - `domain_ids`: list of valid domain IDs in `data/domains/`
     - `prerequisites`: list of `{"concept_id": "...", "strength": "required" | "recommended"}`
     - `source_ids`: include `arxiv-<id>` (and foundational papers if relevant)
     - `reels`: `{}` (until reels are authored)
   - Never create circular prerequisite edges (must be a strict DAG).

5. **Validate the graph:**
   Run:
   ```bash
   uv run rotnot validate
   uv run rotnot graph --to <target-concept-id>
   ```
   Fix every reported error before finishing.

6. **Report next steps:**
   Show the user the resulting learning path (`A -> B -> C`) and offer to author reels for any concepts along the path using the `rotnot-author-reel` skill.
