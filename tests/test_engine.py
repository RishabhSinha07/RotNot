"""Unit tests for RotNot Part 1 (Data Engine)."""

from __future__ import annotations

import shutil
from pathlib import Path

from fastapi.testclient import TestClient

from rotnot.api import create_app
from rotnot.discovery import _score_candidate, extract_preference_terms
from rotnot.exporter import _collect_ordered_reels_for_source
from rotnot.fetcher import normalize_arxiv_id
from rotnot.site_builder import build_static_site
from rotnot.youtube import match_video_to_reel_id
from rotnot.graph import KnowledgeGraph
from rotnot.paths import RotNotPaths
from rotnot.personalization import (
    build_improvement_report,
    recommend_next_reels,
    record_feedback,
)
from rotnot.router import route_renderer
from rotnot.schemas import (
    ComplexityTier,
    Concept,
    FeedbackAction,
    MasteryStatus,
    PrerequisiteEdge,
    PrerequisiteStrength,
    RendererType,
)
from rotnot.store import DataStore


def _make_temp_store(tmp_path: Path) -> DataStore:
    repo_root = Path(__file__).resolve().parents[1]
    shutil.copytree(repo_root / "data", tmp_path / "data")
    return DataStore(paths=RotNotPaths(root=tmp_path))


def test_seed_repo_validates_cleanly(tmp_path: Path) -> None:
    store = _make_temp_store(tmp_path)
    kg = KnowledgeGraph.from_store(store)
    report = kg.validate()
    assert report.ok, f"Unexpected errors: {report.errors}"
    assert report.concept_count >= 2
    assert report.reel_count >= 1
    assert kg.learning_path_to("self-attention") == ["dot-product", "self-attention"]


def test_cycle_detection(tmp_path: Path) -> None:
    store = _make_temp_store(tmp_path)
    # Introduce a cycle: dot-product requires self-attention
    dot = store.load_concepts()["dot-product"]
    dot.prerequisites.append(
        PrerequisiteEdge(concept_id="self-attention", strength=PrerequisiteStrength.REQUIRED)
    )
    store.save_concept(dot)

    kg = KnowledgeGraph.from_store(store)
    report = kg.validate()
    assert not report.ok
    assert any("cycle" in e.lower() for e in report.errors)


def test_personalization_feedback_and_improvement_loop(tmp_path: Path) -> None:
    store = _make_temp_store(tmp_path)
    kg = KnowledgeGraph.from_store(store)

    # Mark dot-product understood via profile so self-attention enters the frontier
    profile = store.load_user_profile()
    recs = recommend_next_reels(kg, profile, limit=2)
    assert len(recs) >= 1
    assert recs[0].reel.manifest.id in {"dot-product-L1-v1", "self-attention-L1-v1"}

    # Record need_more with a note
    ev, updated = record_feedback(
        store,
        kg,
        reel_id="self-attention-L1-v1",
        action=FeedbackAction.NEED_MORE,
        note="Explain Query vs Key more slowly",
    )
    assert ev.action == FeedbackAction.NEED_MORE
    assert updated.mastery["self-attention"].status == MasteryStatus.NEED_MORE
    assert updated.mastery["self-attention"].need_more_count == 1

    candidates = build_improvement_report(store)
    assert len(candidates) == 1
    assert candidates[0].reel_id == "self-attention-L1-v1"
    assert candidates[0].notes == ["Explain Query vs Key more slowly"]

    # Now mark understood
    _, updated2 = record_feedback(
        store,
        kg,
        reel_id="self-attention-L1-v1",
        action=FeedbackAction.UNDERSTOOD,
    )
    assert updated2.mastery["self-attention"].status == MasteryStatus.UNDERSTOOD
    assert updated2.mastery["self-attention"].highest_tier == ComplexityTier.L1


def test_fastapi_endpoints(tmp_path: Path) -> None:
    store = _make_temp_store(tmp_path)
    app = create_app(store=store)
    client = TestClient(app)

    r_health = client.get("/health")
    assert r_health.status_code == 200
    assert r_health.json()["status"] == "ok"

    r_graph = client.get("/graph")
    assert r_graph.status_code == 200
    assert len(r_graph.json()["nodes"]) >= 2
    assert len(r_graph.json()["edges"]) >= 1

    r_feed = client.get("/feed/next?limit=2&prefetch=false")
    assert r_feed.status_code == 200
    items = r_feed.json()["items"]
    assert len(items) >= 1
    assert len(items[0]["credits"]) >= 1

    r_fb = client.post(
        "/feedback",
        json={"reel_id": "self-attention-L1-v1", "action": "need_more", "note": "Too fast"},
    )
    assert r_fb.status_code == 200
    assert r_fb.json()["concept_mastery"]["status"] == "need_more"

    r_imp = client.get("/improve/report")
    assert r_imp.status_code == 200
    assert r_imp.json()["candidates"][0]["reel_id"] == "self-attention-L1-v1"

    r_index = client.get("/")
    assert r_index.status_code == 200
    assert "RotNot" in r_index.text

    r_papers = client.get("/papers")
    assert r_papers.status_code == 200
    papers = r_papers.json()["papers"]
    assert any(p["id"] == "arxiv-2612.34997" for p in papers)

    r_paper_reels = client.get("/papers/arxiv-2612.34997/reels")
    assert r_paper_reels.status_code == 200
    reels = r_paper_reels.json()["reels"]
    assert len(reels) == 5
    assert reels[0]["index"] == 1
    assert reels[-1]["reel_id"] == "ovhead-reranking-L3-v1"


def test_normalize_arxiv_id() -> None:
    assert normalize_arxiv_id("2205.14135") == "2205.14135"
    assert normalize_arxiv_id("arXiv:1706.03762v7") == "1706.03762"
    assert normalize_arxiv_id("https://arxiv.org/abs/2205.14135v2") == "2205.14135"


def test_preference_extraction_and_scoring(tmp_path: Path) -> None:
    store = _make_temp_store(tmp_path)
    profile = store.load_user_profile()
    profile.topics = ["llm inference", "kv cache"]
    profile.background = "Worked on transformers and attention mechanisms for years"
    store.save_user_profile(profile)

    categories, terms = extract_preference_terms(store, profile)
    assert "cs.CL" in categories
    assert "llm inference" in terms
    assert "transformers" in terms

    high_score, matched = _score_candidate(
        title="Fast LLM Inference with Compressed KV Cache",
        summary="We optimize transformer attention decoding.",
        terms=terms,
        upvotes=40,
    )
    low_score, _ = _score_candidate(
        title="Protein Folding in Marine Sponges",
        summary="A study of underwater biology.",
        terms=terms,
        upvotes=0,
    )
    assert high_score > low_score
    assert "llm inference" in matched
    assert "kv cache" in matched


def test_collect_ordered_reels_for_paper(tmp_path: Path) -> None:
    store = _make_temp_store(tmp_path)
    kg = KnowledgeGraph.from_store(store)
    bundles = _collect_ordered_reels_for_source(kg, "arxiv-2612.34997", include_prerequisites=True)
    ids = [b.manifest.id for b in bundles]
    assert ids == [
        "dot-product-L1-v1",
        "self-attention-L1-v1",
        "qk-vs-ov-circuits-L1-v1",
        "hidden-state-answer-direction-L2-v1",
        "ovhead-reranking-L3-v1",
    ]


def test_youtube_title_matching() -> None:
    reel_ids = [
        "dot-product-L1-v1",
        "self-attention-L1-v1",
        "ovhead-reranking-L3-v1",
    ]
    assert (
        match_video_to_reel_id(
            "rotnot 2612 34997 p02 self attention L1 v1 575e836e", reel_ids
        )
        == "self-attention-L1-v1"
    )
    assert (
        match_video_to_reel_id(
            "rotnot 2612 34997 p05 ovhead reranking L3 v1 6092f74c", reel_ids
        )
        == "ovhead-reranking-L3-v1"
    )
    assert match_video_to_reel_id("unrelated video", reel_ids) is None


def test_build_static_site(tmp_path: Path) -> None:
    store = _make_temp_store(tmp_path)
    out = tmp_path / "site_out"
    res = build_static_site(store, out_dir=out)
    assert res.paper_count >= 1
    assert res.published_reel_count >= 5
    assert (out / "index.html").exists()
    assert (out / "styles.css").exists()
    assert (out / "app.js").exists()
    assert (out / "vercel.json").exists()
    assert (out / "data" / "catalog.json").exists()


def test_multi_renderer_router_and_api(tmp_path: Path) -> None:
    # 1. AI/Math -> Manim
    d_math = route_renderer(topic="Scaled dot-product self-attention matrix softmax")
    assert d_math.renderer == RendererType.MANIM
    assert d_math.entry_file == "scene.py"

    # 2. LeetCode -> Remotion two-phase-leetcode template
    d_lc = route_renderer(topic="LeetCode #42 Trapping Rain Water two-pointers Python")
    assert d_lc.renderer == RendererType.REMOTION
    assert d_lc.entry_file == "Scene.tsx"
    assert d_lc.template == "two-phase-leetcode"

    # 3. SWE / System Design -> Remotion
    d_swe = route_renderer(topic="Raft consensus leader election distributed systems")
    assert d_swe.renderer == RendererType.REMOTION
    assert d_swe.template == "swe-architecture-code"

    # 4. Finance / Quant -> HTML + GSAP
    d_fin = route_renderer(topic="US Treasury yield curve inversion bond market recession")
    assert d_fin.renderer == RendererType.HTML_GSAP
    assert d_fin.entry_file == "scene.html"

    # 5. 3D Robotics / Biotech / Physics -> Three.js
    d_3d = route_renderer(topic="Autonomous car LiDAR sensor MPC trajectory 3D simulation")
    assert d_3d.renderer == RendererType.THREEJS
    assert d_3d.entry_file == "scene.html"

    # 6. Storytelling / Psychology / Character Narrative -> Puppet 2D
    d_story = route_renderer(topic="The Spotlight Effect cognitive bias psychology storytelling character")
    assert d_story.renderer == RendererType.PUPPET_2D
    assert d_story.entry_file == "scene.mjs"
    assert d_story.template == "character-storytelling"

    # 7. Cinematic 3D Engineering Interview -> Headless Blender 3D
    d_blender = route_renderer(
        topic="Waymo Tesla urban canyon GNSS multipath pose-graph engineering interview blender"
    )
    assert d_blender.renderer == RendererType.BLENDER_3D
    assert d_blender.entry_file == "scene_blender.py"
    assert d_blender.template == "cinematic-3d-interview"

    # 7b. Kinetic-Visual Viral Tech Explainer -> Remotion kinetic-visual
    d_kv = route_renderer(topic="How your phone touchscreen detects your finger capacitive hardware-explainer")
    assert d_kv.renderer == RendererType.REMOTION
    assert d_kv.template == "kinetic-visual"
    assert d_kv.playbook_path.endswith("kinetic-visual.md")

    # 8. Explicit override
    d_override = route_renderer(
        topic="Self-attention transformers",
        override=RendererType.THREEJS,
    )
    assert d_override.renderer == RendererType.THREEJS
    assert d_override.confidence == 1.0

    # 7. FastAPI /route endpoint
    store = _make_temp_store(tmp_path)
    client = TestClient(create_app(store=store))
    r = client.get("/route", params={"topic": "LeetCode sliding window two-pointers"})
    assert r.status_code == 200
    payload = r.json()
    assert payload["renderer"] == "remotion"
    assert payload["template"] == "two-phase-leetcode"


def test_multi_renderer_manifest_loading(tmp_path: Path) -> None:
    store = _make_temp_store(tmp_path)
    # Create a minimal Three.js reel referencing existing concept 'self-attention'
    reel_dir = store.paths.reels_dir / "self-attention-L2-v1"
    reel_dir.mkdir(parents=True, exist_ok=True)
    (reel_dir / "manifest.json").write_text(
        """{
  "id": "self-attention-L2-v1",
  "concept_id": "self-attention",
  "tier": "L2",
  "version": 1,
  "renderer": "threejs",
  "target_duration_sec": 30,
  "credits": [{"source_id": "arxiv-1706.03762", "display_text": "Vaswani et al., 2017", "url": "https://arxiv.org/abs/1706.03762"}]
}""",
        encoding="utf-8",
    )
    (reel_dir / "narration.json").write_text(
        """{
  "voice": {"provider": "silent", "voice_id": "none", "speed": 1.0},
  "beats": [{"id": "hook", "text": "Hello 3D world."}]
}""",
        encoding="utf-8",
    )
    (reel_dir / "scene.html").write_text("<html><body><script>window.__renderAt=()=>{}</script></body></html>", encoding="utf-8")

    bundle = store.load_reel("self-attention-L2-v1")
    assert bundle.manifest.renderer == RendererType.THREEJS
    assert bundle.scene_path.name == "scene.html"
    assert bundle.content_hash()

    # Also verify puppet-2d resolves scene.mjs cleanly
    p_dir = store.paths.reels_dir / "dot-product-L2-v1"
    p_dir.mkdir(parents=True, exist_ok=True)
    (p_dir / "manifest.json").write_text(
        """{
  "id": "dot-product-L2-v1",
  "concept_id": "dot-product",
  "tier": "L2",
  "version": 1,
  "renderer": "puppet-2d",
  "target_duration_sec": 30,
  "credits": [{"source_id": "arxiv-1706.03762", "display_text": "Vaswani et al., 2017", "url": "https://arxiv.org/abs/1706.03762"}]
}""",
        encoding="utf-8",
    )
    (p_dir / "narration.json").write_text(
        """{"beats": [{"id": "hook", "text": "Hello puppet."}]}""",
        encoding="utf-8",
    )
    (p_dir / "scene.mjs").write_text("export function createScene(){ return () => {}; }", encoding="utf-8")
    p_bundle = store.load_reel("dot-product-L2-v1")
    assert p_bundle.manifest.renderer == RendererType.PUPPET_2D
    assert p_bundle.scene_path.name == "scene.mjs"

    # Also verify blender-3d resolves scene_blender.py cleanly
    b_dir = store.paths.reels_dir / "dot-product-L3-v1"
    b_dir.mkdir(parents=True, exist_ok=True)
    (b_dir / "manifest.json").write_text(
        """{
  "id": "dot-product-L3-v1",
  "concept_id": "dot-product",
  "tier": "L3",
  "version": 1,
  "renderer": "blender-3d",
  "target_duration_sec": 45,
  "credits": [{"source_id": "arxiv-1706.03762", "display_text": "Vaswani et al., 2017", "url": "https://arxiv.org/abs/1706.03762"}]
}""",
        encoding="utf-8",
    )
    (b_dir / "narration.json").write_text(
        """{"beats": [{"id": "hook", "text": "Hello Blender 3D."}]}""",
        encoding="utf-8",
    )
    (b_dir / "scene_blender.py").write_text("# blender entry\n", encoding="utf-8")
    b_bundle = store.load_reel("dot-product-L3-v1")
    assert b_bundle.manifest.renderer == RendererType.BLENDER_3D
    assert b_bundle.scene_path.name == "scene_blender.py"


def test_blender_universal_palette_module() -> None:
    import importlib.util

    palette_path = Path(__file__).resolve().parents[1] / "tools" / "blender-engine" / "palette.py"
    spec = importlib.util.spec_from_file_location("rotnot_blender_palette", palette_path)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)

    for key in ("void_bg", "ground_road", "env_wire", "hero_body", "signal_primary", "signal_error", "accent_energy"):
        assert key in mod.PALETTE
        rgba = mod.hex_to_linear_rgba(mod.PALETTE[key])
        assert len(rgba) == 4 and all(0.0 <= c <= 1.0 for c in rgba)
    assert mod.DEFAULT_SCENE_OPTIONS["motion_blur"] is True
    assert mod.DEFAULT_SCENE_OPTIONS["color_transform"] == "AgX"


def test_global_footer_watermark_config_and_overlay(tmp_path: Path) -> None:
    from rotnot.renderer import _build_watermark_overlay
    from rotnot.schemas import WatermarkConfig

    # Repo data/config.json should configure footer-only YouTube handle watermark
    repo_store = DataStore()
    cfg = repo_store.load_config()
    assert cfg.watermark.enabled is True
    assert cfg.watermark.style == "footer"
    assert cfg.watermark.handle == "@_RishabhSinha"

    # Generates a real transparent PNG overlay
    out_png = tmp_path / "watermark.png"
    produced = _build_watermark_overlay(
        store=repo_store,
        watermark=cfg.watermark,
        pixel_w=1080,
        pixel_h=1920,
        out_png=out_png,
    )
    assert produced == out_png
    assert out_png.exists() and out_png.stat().st_size > 500

    # Disabled watermark produces None cleanly
    disabled = _build_watermark_overlay(
        store=repo_store,
        watermark=WatermarkConfig(enabled=False, style="none", handle="@_RishabhSinha"),
        pixel_w=1080,
        pixel_h=1920,
        out_png=tmp_path / "disabled.png",
    )
    assert disabled is None





