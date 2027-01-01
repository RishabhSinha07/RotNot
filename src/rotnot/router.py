"""Deterministic multi-renderer router for selecting the best video engine per concept/topic."""

from __future__ import annotations

import re
from dataclasses import dataclass

from rotnot.schemas import DEFAULT_ENTRY_FILES, Concept, RendererType


@dataclass(frozen=True)
class RouteDecision:
    renderer: RendererType
    entry_file: str
    template: str
    confidence: float
    matched_signals: list[str]
    reason: str
    playbook_path: str


_BLENDER_3D_KEYWORDS = {
    "blender",
    "blender-3d",
    "cinematic-3d",
    "photoreal",
    "urban-canyon",
    "gnss",
    "multipath",
    "tesla",
    "waymo",
    "anduril",
    "humanoid",
    "robotaxi",
    "point-cloud",
    "pose-graph",
    "engineering-interview",
    "robotics-interview",
}

_THREEJS_KEYWORDS = {
    "3d",
    "autonomous",
    "car",
    "vehicle",
    "drone",
    "lidar",
    "radar",
    "robotics",
    "robot",
    "mpc",
    "pid",
    "slam",
    "kinematics",
    "trajectory",
    "dna",
    "protein",
    "molecule",
    "molecular",
    "biotech",
    "crispr",
    "cell",
    "anatomy",
    "fluid",
    "aerodynamics",
    "airfoil",
    "orbit",
    "orbital",
    "satellite",
    "space",
    "physics",
    "simulation",
    "traffic",
    "supply-chain",
    "hardware-3d",
}

_LEETCODE_KEYWORDS = {
    "leetcode",
    "two-pointers",
    "sliding-window",
    "binary-search",
    "dynamic-programming",
    "backtracking",
    "trie",
    "heap",
    "linked-list",
    "trapping-rain-water",
    "bfs",
    "dfs",
    "dijkstra",
    "topological-sort",
    "coding-interview",
}

_KINETIC_VISUAL_KEYWORDS = {
    "kinetic",
    "kinetic-visual",
    "viral-explainer",
    "touchscreen",
    "capacitive",
    "airpods",
    "noise-cancellation",
    "battery",
    "zip-bomb",
    "blood",
    "programming-language",
    "ai-agent",
    "ai-agents",
    "how-it-works",
    "everyday-tech",
    "hardware-explainer",
}

_REMOTION_KEYWORDS = {
    "software",
    "swe",
    "system-design",
    "distributed",
    "raft",
    "paxos",
    "consensus",
    "kafka",
    "database",
    "btree",
    "b-tree",
    "lsm",
    "sql",
    "index",
    "cache",
    "redis",
    "microservice",
    "kubernetes",
    "docker",
    "networking",
    "tcp",
    "http",
    "tls",
    "oauth",
    "jwt",
    "security",
    "cybersecurity",
    "react",
    "typescript",
    "rust",
    "python",
    "compiler",
    "ast",
    "code",
    "api",
    "agent-workflow",
    "mcp",
    "ui",
    "frontend",
    "algorithm",
    "data-structure",
}

_HTML_GSAP_KEYWORDS = {
    "finance",
    "quant",
    "treasury",
    "yield",
    "yield-curve",
    "bond",
    "options",
    "greeks",
    "black-scholes",
    "stock",
    "stocks",
    "market",
    "trading",
    "order-book",
    "liquidity",
    "economics",
    "macro",
    "inflation",
    "fed",
    "interest-rate",
    "valuation",
    "portfolio",
    "dcf",
    "recession",
    "crypto",
    "defi",
    "chart",
    "timeline",
    "history",
    "geopolitics",
    "law",
}

_PUPPET_2D_KEYWORDS = {
    "story",
    "storytelling",
    "narrative",
    "character",
    "characters",
    "puppet",
    "stickman",
    "stick-figure",
    "dialogue",
    "fable",
    "parable",
    "psychology",
    "habits",
    "habit",
    "bias",
    "cognitive-bias",
    "decision-making",
    "behavioral",
    "productivity",
    "biography",
    "founder-story",
    "career",
    "interview-story",
    "mental-model",
    "whiteboard",
    "sketch",
    "scenario",
    "comedy",
    "philosophy",
    "stoicism",
}

_MANIM_KEYWORDS = {
    "math",
    "mathematics",
    "linear-algebra",
    "calculus",
    "probability",
    "statistics",
    "matrix",
    "vector",
    "eigenvalue",
    "gradient",
    "backprop",
    "softmax",
    "attention",
    "self-attention",
    "flash-attention",
    "transformer",
    "transformers",
    "llm",
    "llms",
    "rag",
    "reranking",
    "ov-circuit",
    "embedding",
    "diffusion",
    "theorem",
    "proof",
    "fourier",
    "cryptography",
    "zkp",
    "gpu",
    "sram",
    "hbm",
}

_PLAYBOOK_PATHS: dict[RendererType, str] = {
    RendererType.MANIM: ".agents/skills/rotnot-author-reel/renderers/manim.md",
    RendererType.REMOTION: ".agents/skills/rotnot-author-reel/renderers/remotion.md",
    RendererType.HTML_GSAP: ".agents/skills/rotnot-author-reel/renderers/html-gsap.md",
    RendererType.THREEJS: ".agents/skills/rotnot-author-reel/renderers/threejs.md",
    RendererType.PUPPET_2D: ".agents/skills/rotnot-author-reel/renderers/puppet-2d.md",
    RendererType.BLENDER_3D: ".agents/skills/rotnot-author-reel/renderers/blender-3d.md",
}


def _extract_tokens(text: str) -> set[str]:
    lowered = text.lower()
    words = set(re.findall(r"[a-z0-9]+(?:-[a-z0-9]+)*", lowered))
    # Also include individual hyphen-split parts
    expanded = set(words)
    for w in words:
        if "-" in w:
            expanded.update(w.split("-"))
    return expanded


def _match_keywords(text_lower: str, tokens: set[str], vocab: set[str]) -> list[str]:
    hits: list[str] = []
    for kw in sorted(vocab):
        if "-" in kw:
            if kw in text_lower or kw.replace("-", " ") in text_lower:
                hits.append(kw)
        elif kw in tokens:
            hits.append(kw)
    return hits


def route_renderer(
    *,
    concept: Concept | None = None,
    topic: str = "",
    tags: list[str] | None = None,
    domain_ids: list[str] | None = None,
    override: RendererType | None = None,
) -> RouteDecision:
    """Deterministically route a concept or topic description to the best RotNot renderer."""
    if override is not None:
        return RouteDecision(
            renderer=override,
            entry_file=DEFAULT_ENTRY_FILES[override],
            template="custom-override",
            confidence=1.0,
            matched_signals=["explicit_override"],
            reason=f"Explicitly overridden to '{override.value}'.",
            playbook_path=_PLAYBOOK_PATHS[override],
        )

    parts: list[str] = []
    if concept is not None:
        parts.extend([concept.id, concept.title, concept.one_liner, *concept.tags, *concept.domain_ids])
    if topic:
        parts.append(topic)
    if tags:
        parts.extend(tags)
    if domain_ids:
        parts.extend(domain_ids)

    combined = " ".join(parts)
    combined_lower = combined.lower()
    tokens = _extract_tokens(combined)

    hits_blender = _match_keywords(combined_lower, tokens, _BLENDER_3D_KEYWORDS)
    hits_3d = _match_keywords(combined_lower, tokens, _THREEJS_KEYWORDS)
    hits_lc = _match_keywords(combined_lower, tokens, _LEETCODE_KEYWORDS)
    hits_kinetic = _match_keywords(combined_lower, tokens, _KINETIC_VISUAL_KEYWORDS)
    hits_remotion = _match_keywords(combined_lower, tokens, _REMOTION_KEYWORDS)
    hits_gsap = _match_keywords(combined_lower, tokens, _HTML_GSAP_KEYWORDS)
    hits_puppet = _match_keywords(combined_lower, tokens, _PUPPET_2D_KEYWORDS)
    hits_manim = _match_keywords(combined_lower, tokens, _MANIM_KEYWORDS)

    # Score each renderer (specialized visual signals carry slightly higher weight than broad AI/LLM tags)
    scores: dict[RendererType, float] = {
        RendererType.BLENDER_3D: len(hits_blender) * 3.1,
        RendererType.THREEJS: len(hits_3d) * 2.4,
        RendererType.REMOTION: len(hits_kinetic) * 3.4 + len(hits_lc) * 3.0 + len(hits_remotion) * 2.0,
        RendererType.HTML_GSAP: len(hits_gsap) * 2.2,
        RendererType.PUPPET_2D: len(hits_puppet) * 2.5,
        RendererType.MANIM: len(hits_manim) * 1.6,
    }

    # Explicit domain bonuses when domain_ids are set
    all_domains = set(domain_ids or []) | (set(concept.domain_ids) if concept else set())
    if "finance" in all_domains or "economics" in all_domains:
        scores[RendererType.HTML_GSAP] += 3.0
    if "software-engineering" in all_domains or "leetcode" in all_domains or "system-design" in all_domains:
        scores[RendererType.REMOTION] += 3.0
    if "biotech" in all_domains or "robotics" in all_domains or "physics-3d" in all_domains:
        scores[RendererType.THREEJS] += 3.0
    if "engineering-interviews" in all_domains or "blender-3d" in all_domains:
        scores[RendererType.BLENDER_3D] += 3.6
    if "storytelling" in all_domains or "psychology" in all_domains or "philosophy" in all_domains:
        scores[RendererType.PUPPET_2D] += 3.2

    best_renderer = max(
        [
            RendererType.BLENDER_3D,
            RendererType.PUPPET_2D,
            RendererType.THREEJS,
            RendererType.REMOTION,
            RendererType.HTML_GSAP,
            RendererType.MANIM,
        ],
        key=lambda r: scores[r],
    )
    best_score = scores[best_renderer]

    if best_score <= 0.0:
        best_renderer = RendererType.MANIM
        return RouteDecision(
            renderer=RendererType.MANIM,
            entry_file=DEFAULT_ENTRY_FILES[RendererType.MANIM],
            template="concept-explainer",
            confidence=0.6,
            matched_signals=[],
            reason="Defaulting to Manim (clean vector/math fallback when no specialized sector signals matched).",
            playbook_path=_PLAYBOOK_PATHS[RendererType.MANIM],
        )

    total_score = sum(scores.values())
    confidence = round(min(0.99, best_score / max(total_score, 1e-6)), 2)

    playbook_path = _PLAYBOOK_PATHS[best_renderer]
    if best_renderer == RendererType.REMOTION:
        is_kinetic = bool(hits_kinetic) or "viral-explainers" in all_domains
        is_leetcode = (not is_kinetic) and (bool(hits_lc) or "leetcode" in all_domains)
        if is_kinetic:
            template = "kinetic-visual"
            matched = hits_kinetic + hits_remotion
            playbook_path = ".agents/skills/rotnot-author-reel/renderers/kinetic-visual.md"
            reason = "Detected viral/hardware/tech explainer signals → Remotion Kinetic-Visual (zero slide chrome, 12–16 rapid-fire modular Canvas/3D shots + synced 48 kHz Foley SFX)."
        elif is_leetcode:
            template = "two-phase-leetcode"
            matched = hits_lc + hits_remotion
            reason = "Detected LeetCode/algorithm signals → Remotion Two-Phase (Phase 1 Visual Intuition → Phase 2 Live Pointer-Synced Code)."
        else:
            template = "swe-architecture-code"
            matched = hits_lc + hits_remotion
            reason = "Detected software/system-design signals → Remotion (React + CSS + syntax-highlighted code & architecture packets)."
    elif best_renderer == RendererType.BLENDER_3D:
        template = "cinematic-3d-interview"
        matched = hits_blender
        reason = "Detected cinematic 3D robotics/company-interview signals → Headless Blender 3D (EEVEE GPU, Subsurf meshes, 6-layer semantic palette, Motion Blur & 4-frame Palette QA)."
    elif best_renderer == RendererType.THREEJS:
        template = "3d-world-simulation"
        matched = hits_3d
        reason = "Detected 3D physical/sensor/molecular signals → Three.js WebGL 3D (moving 3D world + live telemetry HUD)."
    elif best_renderer == RendererType.PUPPET_2D:
        template = "character-storytelling"
        matched = hits_puppet
        reason = "Detected storytelling/character/psychology signals → 2D Puppet Engine (@napi-rs/canvas + 2-bone IK + beat-synced gestures & safe-area QA)."
    elif best_renderer == RendererType.HTML_GSAP:
        template = "editorial-data-chart"
        matched = hits_gsap
        reason = "Detected finance/quant/editorial data signals → HTML + SVG + GSAP (smooth curve morphs & live KPI tickers)."
    else:
        template = "math-vector-proof"
        matched = hits_manim
        reason = "Detected AI/ML/math signals → Manim Community (precise vectors, equations, and transformations)."

    return RouteDecision(
        renderer=best_renderer,
        entry_file=DEFAULT_ENTRY_FILES[best_renderer],
        template=template,
        confidence=confidence,
        matched_signals=matched[:8],
        reason=reason,
        playbook_path=playbook_path,
    )
