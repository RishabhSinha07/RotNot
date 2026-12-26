"""Local FastAPI server bridging Part 1 (Data Engine) to Part 2 (UX)."""

from __future__ import annotations

import json
import logging
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi import BackgroundTasks, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from rotnot.discovery import discover_papers
from rotnot.exporter import _collect_ordered_reels_for_source
from rotnot.graph import KnowledgeGraph
from rotnot.personalization import (
    build_improvement_report,
    recommend_next_reels,
    record_feedback,
)
from rotnot.renderer import render_reel
from rotnot.router import route_renderer
from rotnot.schemas import FeedbackAction, MasteryStatus, RendererType, UserProfile
from rotnot.store import DataStore

WEB_DIR = Path(__file__).resolve().parent / "web"

logger = logging.getLogger("rotnot.api")

_render_pool = ThreadPoolExecutor(max_workers=1)


def _prefetch_render(store: DataStore, reel_id: str, quality: str) -> None:
    try:
        render_reel(store, reel_id, quality=quality)
    except Exception as exc:
        logger.warning("Background prefetch failed for %s: %s", reel_id, exc)


class FeedbackRequest(BaseModel):
    reel_id: str
    action: FeedbackAction
    watch_pct: float = Field(default=1.0, ge=0.0, le=1.0)
    replays: int = Field(default=0, ge=0)
    note: str | None = None


class ProfileUpdateRequest(BaseModel):
    interests: list[str] | None = None
    topics: list[str] | None = None
    background: str | None = None


def create_app(store: DataStore | None = None) -> FastAPI:
    data_store = store or DataStore()

    app = FastAPI(
        title="RotNot Data Engine API",
        version="0.1.0",
        description="Local API serving personalized micro-learning reels, knowledge graph state, and feedback loops.",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    if WEB_DIR.is_dir():
        app.mount("/static", StaticFiles(directory=str(WEB_DIR)), name="static")

    @app.get("/", include_in_schema=False)
    def serve_index() -> FileResponse:
        index_path = WEB_DIR / "index.html"
        if not index_path.exists():
            raise HTTPException(status_code=404, detail="Frontend index.html not found.")
        return FileResponse(index_path, media_type="text/html")

    @app.get("/health")
    def health() -> dict:
        kg = KnowledgeGraph.from_store(data_store)
        report = kg.validate()
        return {
            "status": "ok" if report.ok else "degraded",
            "concepts": report.concept_count,
            "reels": report.reel_count,
            "sources": report.source_count,
            "errors": report.errors,
        }

    @app.get("/graph")
    def get_graph() -> dict:
        kg = KnowledgeGraph.from_store(data_store)
        profile = data_store.load_user_profile()
        return kg.to_ui_dict(profile=profile)

    @app.get("/papers")
    def list_papers(
        include_prerequisites: bool = Query(default=True),
    ) -> dict:
        kg = KnowledgeGraph.from_store(data_store)
        profile = data_store.load_user_profile()
        satisfied = {MasteryStatus.UNDERSTOOD, MasteryStatus.MASTERED}

        papers_out = []
        for sid, src in sorted(
            kg.sources.items(), key=lambda kv: (kv[1].year or 0, kv[0]), reverse=True
        ):
            bundles = _collect_ordered_reels_for_source(
                kg, sid, include_prerequisites=include_prerequisites
            )
            seen_cids: list[str] = []
            for b in bundles:
                if b.manifest.concept_id not in seen_cids:
                    seen_cids.append(b.manifest.concept_id)

            concept_pills = []
            understood_count = 0
            for cid in seen_cids:
                c = kg.concepts[cid]
                m = profile.mastery.get(cid)
                status = m.status.value if m else MasteryStatus.UNSEEN.value
                if m and m.status in satisfied:
                    understood_count += 1
                concept_pills.append(
                    {
                        "id": cid,
                        "title": c.title,
                        "status": status,
                    }
                )

            papers_out.append(
                {
                    "id": src.id,
                    "type": src.type.value,
                    "title": src.title,
                    "authors": src.authors,
                    "year": src.year,
                    "url": src.url,
                    "citation_short": src.citation_short,
                    "abstract": src.abstract or "",
                    "domain_ids": src.domain_ids,
                    "reel_count": len(bundles),
                    "concept_count": len(seen_cids),
                    "understood_count": understood_count,
                    "concepts": concept_pills,
                }
            )
        cfg = data_store.load_config()
        return {
            "papers": papers_out,
            "playlist": cfg.model_dump(),
        }

    @app.get("/papers/{source_id}/reels")
    def get_paper_reels(
        source_id: str,
        background_tasks: BackgroundTasks,
        quality: str = Query(default="hd", pattern="^(draft|hd)$"),
        include_prerequisites: bool = Query(default=True),
        prefetch: bool = Query(default=False),
    ) -> dict:
        kg = KnowledgeGraph.from_store(data_store)
        if source_id not in kg.sources:
            raise HTTPException(status_code=404, detail=f"Unknown paper source: {source_id}")
        source = kg.sources[source_id]
        profile = data_store.load_user_profile()
        bundles = _collect_ordered_reels_for_source(
            kg, source_id, include_prerequisites=include_prerequisites
        )

        total = len(bundles)
        items = []
        for idx, bundle in enumerate(bundles, start=1):
            m = bundle.manifest
            concept = kg.concepts[m.concept_id]
            mastery = profile.mastery.get(m.concept_id)
            content_hash = bundle.content_hash()
            cache_dir = data_store.paths.renders_dir / m.id / f"{content_hash}_{quality}"
            cached = (cache_dir / "video.mp4").exists()
            if prefetch and not cached and idx <= 2:
                background_tasks.add_task(
                    _render_pool.submit, _prefetch_render, data_store, m.id, quality
                )
            items.append(
                {
                    "index": idx,
                    "total": total,
                    "reel_id": m.id,
                    "concept_id": m.concept_id,
                    "concept_title": concept.title,
                    "one_liner": concept.one_liner,
                    "tier": m.tier.value,
                    "target_duration_sec": m.target_duration_sec,
                    "aspect_ratio": m.aspect_ratio,
                    "credits": [c.model_dump() for c in m.credits],
                    "narration": bundle.narration.model_dump(),
                    "status": mastery.status.value if mastery else MasteryStatus.UNSEEN.value,
                    "need_more_count": mastery.need_more_count if mastery else 0,
                    "cached": cached,
                    "youtube_id": m.youtube_id,
                    "youtube_url": (
                        f"https://www.youtube.com/shorts/{m.youtube_id}"
                        if m.youtube_id
                        else None
                    ),
                    "media_url": f"/media/{m.id}?quality={quality}",
                }
            )

        return {
            "paper": {
                "id": source.id,
                "title": source.title,
                "authors": source.authors,
                "year": source.year,
                "url": source.url,
                "citation_short": source.citation_short,
                "abstract": source.abstract or "",
            },
            "reels": items,
        }

    @app.get("/profile", response_model=UserProfile)
    def get_profile() -> UserProfile:
        return data_store.load_user_profile()

    @app.put("/profile", response_model=UserProfile)
    def update_profile(body: ProfileUpdateRequest) -> UserProfile:
        profile = data_store.load_user_profile()
        if body.interests is not None:
            profile.interests = body.interests
        if body.topics is not None:
            profile.topics = body.topics
        if body.background is not None:
            profile.background = body.background
        data_store.save_user_profile(profile)
        return profile

    @app.get("/route")
    def get_route(
        topic: str = Query(..., min_length=1),
        renderer: RendererType | None = Query(default=None),
    ) -> dict:
        concepts = data_store.load_concepts()
        concept = concepts.get(topic)
        d = route_renderer(
            concept=concept,
            topic="" if concept else topic,
            override=renderer,
        )
        return {
            "renderer": d.renderer.value,
            "entry_file": d.entry_file,
            "template": d.template,
            "confidence": d.confidence,
            "matched_signals": d.matched_signals,
            "reason": d.reason,
            "playbook_path": d.playbook_path,
        }

    @app.get("/discover")
    def get_discover(
        topic: str | None = Query(default=None),
        mode: str = Query(default="trending", pattern="^(trending|recent|relevance)$"),
        limit: int = Query(default=5, ge=1, le=15),
    ) -> dict:
        papers = discover_papers(data_store, topic=topic, mode=mode, limit=limit)
        return {
            "papers": [
                {
                    "arxiv_id": p.arxiv_id,
                    "title": p.title,
                    "authors": p.authors,
                    "published": p.published,
                    "url": p.url,
                    "summary": p.summary,
                    "source_channel": p.source_channel,
                    "score": p.score,
                    "upvotes": p.upvotes,
                    "matched_terms": p.matched_terms,
                    "reason": p.reason,
                }
                for p in papers
            ]
        }

    @app.get("/feed/next")
    def get_next_feed(
        background_tasks: BackgroundTasks,
        limit: int = Query(default=2, ge=1, le=10),
        quality: str = Query(default="hd", pattern="^(draft|hd)$"),
        prefetch: bool = Query(default=True),
    ) -> dict:
        kg = KnowledgeGraph.from_store(data_store)
        profile = data_store.load_user_profile()
        recs = recommend_next_reels(kg, profile, limit=limit)

        items = []
        for rec in recs:
            m = rec.reel.manifest
            content_hash = rec.reel.content_hash()
            cache_dir = data_store.paths.renders_dir / m.id / f"{content_hash}_{quality}"
            cached = (cache_dir / "video.mp4").exists()
            if prefetch and not cached:
                background_tasks.add_task(
                    _render_pool.submit, _prefetch_render, data_store, m.id, quality
                )
            items.append(
                {
                    "reel_id": m.id,
                    "concept_id": m.concept_id,
                    "concept_title": rec.concept_title,
                    "tier": m.tier.value,
                    "target_duration_sec": m.target_duration_sec,
                    "aspect_ratio": m.aspect_ratio,
                    "reason": rec.reason,
                    "credits": [c.model_dump() for c in m.credits],
                    "narration": rec.reel.narration.model_dump(),
                    "cached": cached,
                    "youtube_id": m.youtube_id,
                    "youtube_url": (
                        f"https://www.youtube.com/shorts/{m.youtube_id}"
                        if m.youtube_id
                        else None
                    ),
                    "media_url": f"/media/{m.id}?quality={quality}",
                    "timestamps_url": f"/media/{m.id}/timestamps?quality={quality}",
                }
            )
        return {"items": items}

    @app.get("/media/{reel_id}")
    def get_reel_media(
        reel_id: str,
        quality: str = Query(default="hd", pattern="^(draft|hd)$"),
        tts: str | None = Query(default=None),
    ) -> FileResponse:
        try:
            res = render_reel(data_store, reel_id, quality=quality, tts_provider=tts)
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except RuntimeError as exc:
            raise HTTPException(status_code=500, detail=str(exc)) from exc
        return FileResponse(res.video_path, media_type="video/mp4", filename=f"{reel_id}.mp4")

    @app.get("/media/{reel_id}/timestamps")
    def get_reel_timestamps(
        reel_id: str,
        quality: str = Query(default="hd", pattern="^(draft|hd)$"),
    ) -> dict:
        try:
            bundle = data_store.load_reel(reel_id)
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        cache_dir = data_store.paths.renders_dir / reel_id / f"{bundle.content_hash()}_{quality}"
        ts_path = cache_dir / "timestamps.json"
        if not ts_path.exists():
            raise HTTPException(status_code=404, detail="Reel not yet rendered.")
        return json.loads(ts_path.read_text(encoding="utf-8"))

    @app.post("/feedback")
    def post_feedback(body: FeedbackRequest) -> dict:
        kg = KnowledgeGraph.from_store(data_store)
        try:
            event, profile = record_feedback(
                store=data_store,
                kg=kg,
                reel_id=body.reel_id,
                action=body.action,
                watch_pct=body.watch_pct,
                replays=body.replays,
                note=body.note,
            )
        except KeyError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        return {
            "recorded": event.model_dump(mode="json"),
            "concept_mastery": profile.mastery[event.concept_id].model_dump(mode="json"),
        }

    @app.get("/improve/report")
    def get_improve_report() -> dict:
        candidates = build_improvement_report(data_store)
        return {
            "candidates": [
                {
                    "reel_id": c.reel_id,
                    "concept_id": c.concept_id,
                    "tier": c.tier.value,
                    "need_more_count": c.need_more_count,
                    "understood_count": c.understood_count,
                    "need_more_rate": c.need_more_rate,
                    "notes": c.notes,
                }
                for c in candidates
            ]
        }

    return app


app = create_app()
