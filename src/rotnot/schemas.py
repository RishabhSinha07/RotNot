"""Pydantic v2 schemas for RotNot's Git-tracked data model and local user state."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, Field, field_validator


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class ComplexityTier(StrEnum):
    L1 = "L1"  # Intuition / mental model
    L2 = "L2"  # Mechanics / how it works
    L3 = "L3"  # Research / math / paper details


class RendererType(StrEnum):
    MANIM = "manim"            # Python mathematical animations (AI/ML, math, proofs)
    REMOTION = "remotion"      # React + TS (SWE, system design, 2-phase LeetCode)
    HTML_GSAP = "html-gsap"    # Plain HTML/SVG + GSAP (Finance, quant, editorial charts)
    THREEJS = "threejs"        # Three.js WebGL 3D (Fast lightweight browser 3D sims)
    PUPPET_2D = "puppet-2d"    # Native @napi-rs/canvas 2D Puppet + IK (Storytelling, character explainers)
    BLENDER_3D = "blender-3d"  # Headless Blender EEVEE GPU 3D (Cinematic engineering & robotics interviews)


DEFAULT_ENTRY_FILES: dict[RendererType, str] = {
    RendererType.MANIM: "scene.py",
    RendererType.REMOTION: "Scene.tsx",
    RendererType.HTML_GSAP: "scene.html",
    RendererType.THREEJS: "scene.html",
    RendererType.PUPPET_2D: "scene.mjs",
    RendererType.BLENDER_3D: "scene_blender.py",
}


TIER_ORDER: dict[ComplexityTier, int] = {
    ComplexityTier.L1: 1,
    ComplexityTier.L2: 2,
    ComplexityTier.L3: 3,
}


class PrerequisiteStrength(StrEnum):
    REQUIRED = "required"
    RECOMMENDED = "recommended"


class SourceType(StrEnum):
    PAPER = "paper"
    ARTICLE = "article"
    BOOK = "book"
    TALK = "talk"
    OTHER = "other"


class MasteryStatus(StrEnum):
    UNSEEN = "unseen"
    LEARNING = "learning"
    UNDERSTOOD = "understood"
    NEED_MORE = "need_more"
    MASTERED = "mastered"


class FeedbackAction(StrEnum):
    UNDERSTOOD = "understood"
    NEED_MORE = "need_more"
    SKIPPED = "skipped"
    WATCHED = "watched"


class WatermarkConfig(BaseModel):
    enabled: bool = True
    style: Literal["footer", "none"] = "footer"
    handle: str = "@_RishabhSinha"
    opacity: float = Field(default=0.72, ge=0.05, le=1.0)


class WorkflowConfig(BaseModel):
    kinetic_visual_enabled: bool = True
    static_slide_decks_enabled: bool = False


class ProjectConfig(BaseModel):
    youtube_playlist_id: str | None = None
    youtube_playlist_name: str = "RotNot"
    youtube_playlist_url: str | None = None
    watermark: WatermarkConfig = Field(default_factory=WatermarkConfig)
    workflows: WorkflowConfig = Field(default_factory=WorkflowConfig)


class Domain(BaseModel):
    id: str = Field(..., pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    name: str
    description: str
    entry_concepts: list[str] = Field(default_factory=list)
    arxiv_categories: list[str] = Field(default_factory=list)
    default_topics: list[str] = Field(default_factory=list)


class Source(BaseModel):
    id: str = Field(..., pattern=r"^[a-z0-9]+(?:-[a-z0-9.]+)*$")
    type: SourceType = SourceType.PAPER
    title: str
    authors: list[str] = Field(default_factory=list)
    year: int | None = None
    url: str
    citation_short: str
    domain_ids: list[str] = Field(default_factory=list)
    introduces_concepts: list[str] = Field(default_factory=list)
    requires_concepts: list[str] = Field(default_factory=list)
    abstract: str | None = None


class PrerequisiteEdge(BaseModel):
    concept_id: str
    strength: PrerequisiteStrength = PrerequisiteStrength.REQUIRED


class Concept(BaseModel):
    id: str = Field(..., pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
    domain_ids: list[str] = Field(min_length=1)
    title: str
    one_liner: str
    tags: list[str] = Field(default_factory=list)
    prerequisites: list[PrerequisiteEdge] = Field(default_factory=list)
    source_ids: list[str] = Field(default_factory=list)
    reels: dict[ComplexityTier, list[str]] = Field(default_factory=dict)


class VoiceConfig(BaseModel):
    provider: Literal["elevenlabs", "edge-tts", "silent"] = "edge-tts"
    voice_id: str = "en-US-AndrewNeural"
    speed: float = Field(default=1.0, ge=0.5, le=2.0)


class Credit(BaseModel):
    source_id: str
    display_text: str
    url: str


class ReelManifest(BaseModel):
    id: str = Field(..., pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*-L[123]-v[0-9]+$")
    concept_id: str
    tier: ComplexityTier
    version: int = Field(default=1, ge=1)
    target_duration_sec: int = Field(default=40, ge=15, le=120)
    aspect_ratio: Literal["9:16", "16:9"] = "9:16"
    renderer: RendererType = RendererType.MANIM
    entry_file: str | None = None
    scene_class: str = "RotNotScene"
    voice: VoiceConfig = Field(default_factory=VoiceConfig)
    credits: list[Credit] = Field(min_length=1)
    youtube_id: str | None = None
    supersedes: str | None = None
    created_at: datetime = Field(default_factory=utc_now)


class NarrationBeat(BaseModel):
    id: str = Field(..., pattern=r"^[a-z0-9_]+$")
    text: str = Field(..., min_length=1)
    visual_cue: str = ""
    pause_after_sec: float = Field(default=0.35, ge=0.0, le=5.0)


class Narration(BaseModel):
    beats: list[NarrationBeat] = Field(min_length=1)

    @field_validator("beats")
    @classmethod
    def unique_beat_ids(cls, beats: list[NarrationBeat]) -> list[NarrationBeat]:
        seen: set[str] = set()
        for b in beats:
            if b.id in seen:
                raise ValueError(f"Duplicate narration beat id: {b.id}")
            seen.add(b.id)
        return beats


class ConceptMastery(BaseModel):
    status: MasteryStatus = MasteryStatus.UNSEEN
    highest_tier: ComplexityTier | None = None
    understood_reels: list[str] = Field(default_factory=list)
    need_more_count: int = 0
    updated_at: datetime = Field(default_factory=utc_now)


class UserProfile(BaseModel):
    user_id: str = "local-default"
    interests: list[str] = Field(default_factory=lambda: ["ai-llms"])
    topics: list[str] = Field(default_factory=list)
    background: str = ""
    mastery: dict[str, ConceptMastery] = Field(default_factory=dict)
    seen_reels: list[str] = Field(default_factory=list)
    updated_at: datetime = Field(default_factory=utc_now)


class FeedbackEvent(BaseModel):
    ts: datetime = Field(default_factory=utc_now)
    reel_id: str
    concept_id: str
    tier: ComplexityTier
    action: FeedbackAction
    watch_pct: float = Field(default=1.0, ge=0.0, le=1.0)
    replays: int = Field(default=0, ge=0)
    note: str | None = None
