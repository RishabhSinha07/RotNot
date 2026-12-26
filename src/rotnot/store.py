"""Load and save RotNot's Git-tracked data/ entities and local/ user state."""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from pathlib import Path

from rotnot.paths import RotNotPaths, get_paths
from rotnot.schemas import (
    DEFAULT_ENTRY_FILES,
    Concept,
    Domain,
    FeedbackEvent,
    Narration,
    ProjectConfig,
    ReelManifest,
    Source,
    UserProfile,
)


@dataclass(frozen=True)
class ReelBundle:
    manifest: ReelManifest
    narration: Narration
    scene_path: Path
    reel_dir: Path

    def content_hash(self) -> str:
        """Stable content hash of manifest + narration + scene.py for cache keys."""
        h = hashlib.sha256()
        for p in (
            self.reel_dir / "manifest.json",
            self.reel_dir / "narration.json",
            self.scene_path,
        ):
            if p.exists():
                h.update(p.name.encode("utf-8"))
                h.update(b"\0")
                h.update(p.read_bytes())
                h.update(b"\0")
        return h.hexdigest()[:16]


class DataStore:
    """File-backed store over Git-tracked data/ and gitignored local/."""

    def __init__(self, paths: RotNotPaths | None = None) -> None:
        self.paths = paths or get_paths()

    # -- Git-tracked entities ------------------------------------------------

    def load_config(self) -> ProjectConfig:
        cfg_path = self.paths.data_dir / "config.json"
        if not cfg_path.exists():
            return ProjectConfig()
        return ProjectConfig.model_validate_json(cfg_path.read_text(encoding="utf-8"))

    def save_config(self, config: ProjectConfig) -> Path:
        self.paths.ensure_data_dirs()
        cfg_path = self.paths.data_dir / "config.json"
        cfg_path.write_text(config.model_dump_json(indent=2) + "\n", encoding="utf-8")
        return cfg_path

    def save_reel_manifest(self, manifest: ReelManifest) -> Path:
        reel_dir = self.paths.reels_dir / manifest.id
        reel_dir.mkdir(parents=True, exist_ok=True)
        manifest_path = reel_dir / "manifest.json"
        manifest_path.write_text(manifest.model_dump_json(indent=2) + "\n", encoding="utf-8")
        return manifest_path

    def load_domains(self) -> dict[str, Domain]:
        out: dict[str, Domain] = {}
        if not self.paths.domains_dir.exists():
            return out
        for p in sorted(self.paths.domains_dir.glob("*.json")):
            dom = Domain.model_validate_json(p.read_text(encoding="utf-8"))
            out[dom.id] = dom
        return out

    def load_sources(self) -> dict[str, Source]:
        out: dict[str, Source] = {}
        if not self.paths.sources_dir.exists():
            return out
        for p in sorted(self.paths.sources_dir.glob("*.json")):
            src = Source.model_validate_json(p.read_text(encoding="utf-8"))
            out[src.id] = src
        return out

    def save_source(self, source: Source) -> Path:
        self.paths.ensure_data_dirs()
        target = self.paths.sources_dir / f"{source.id}.json"
        target.write_text(source.model_dump_json(indent=2) + "\n", encoding="utf-8")
        return target

    def load_concepts(self) -> dict[str, Concept]:
        out: dict[str, Concept] = {}
        if not self.paths.concepts_dir.exists():
            return out
        for p in sorted(self.paths.concepts_dir.glob("*.json")):
            concept = Concept.model_validate_json(p.read_text(encoding="utf-8"))
            out[concept.id] = concept
        return out

    def save_concept(self, concept: Concept) -> Path:
        self.paths.ensure_data_dirs()
        target = self.paths.concepts_dir / f"{concept.id}.json"
        target.write_text(concept.model_dump_json(indent=2) + "\n", encoding="utf-8")
        return target

    def load_reel(self, reel_id: str) -> ReelBundle:
        reel_dir = self.paths.reels_dir / reel_id
        manifest_path = reel_dir / "manifest.json"
        narration_path = reel_dir / "narration.json"
        if not manifest_path.exists():
            raise FileNotFoundError(f"Reel manifest not found: {manifest_path}")
        if not narration_path.exists():
            raise FileNotFoundError(f"Reel narration not found: {narration_path}")

        manifest = ReelManifest.model_validate_json(manifest_path.read_text(encoding="utf-8"))
        entry_name = manifest.entry_file or DEFAULT_ENTRY_FILES[manifest.renderer]
        scene_path = reel_dir / entry_name
        if not scene_path.exists():
            raise FileNotFoundError(
                f"Reel entry script not found for renderer '{manifest.renderer.value}': {scene_path}"
            )

        narration = Narration.model_validate_json(narration_path.read_text(encoding="utf-8"))
        return ReelBundle(
            manifest=manifest,
            narration=narration,
            scene_path=scene_path,
            reel_dir=reel_dir,
        )

    def load_reels(self) -> dict[str, ReelBundle]:
        out: dict[str, ReelBundle] = {}
        if not self.paths.reels_dir.exists():
            return out
        for d in sorted(self.paths.reels_dir.iterdir()):
            if d.is_dir() and (d / "manifest.json").exists():
                bundle = self.load_reel(d.name)
                out[bundle.manifest.id] = bundle
        return out

    # -- Local private user state --------------------------------------------

    def load_user_profile(self) -> UserProfile:
        if not self.paths.user_profile_path.exists():
            return UserProfile()
        return UserProfile.model_validate_json(
            self.paths.user_profile_path.read_text(encoding="utf-8")
        )

    def save_user_profile(self, profile: UserProfile) -> Path:
        self.paths.ensure_local_dirs()
        self.paths.user_profile_path.write_text(
            profile.model_dump_json(indent=2) + "\n", encoding="utf-8"
        )
        return self.paths.user_profile_path

    def append_feedback(self, event: FeedbackEvent) -> Path:
        self.paths.ensure_local_dirs()
        with self.paths.feedback_log_path.open("a", encoding="utf-8") as fh:
            fh.write(event.model_dump_json() + "\n")
        return self.paths.feedback_log_path

    def load_feedback_events(self) -> list[FeedbackEvent]:
        if not self.paths.feedback_log_path.exists():
            return []
        events: list[FeedbackEvent] = []
        for line in self.paths.feedback_log_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line:
                continue
            events.append(FeedbackEvent.model_validate(json.loads(line)))
        return events
