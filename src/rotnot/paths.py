"""Workspace and datastore path resolution for RotNot."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


def find_repo_root(start: Path | None = None) -> Path:
    """Locate the RotNot repository root (directory containing pyproject.toml or data/)."""
    env_root = os.environ.get("ROTNOT_ROOT")
    if env_root:
        return Path(env_root).expanduser().resolve()

    cur = (start or Path.cwd()).resolve()
    for candidate in (cur, *cur.parents):
        if (candidate / "pyproject.toml").exists() or (candidate / "data").is_dir():
            return candidate
    return cur


@dataclass(frozen=True)
class RotNotPaths:
    root: Path

    @property
    def data_dir(self) -> Path:
        return self.root / "data"

    @property
    def domains_dir(self) -> Path:
        return self.data_dir / "domains"

    @property
    def sources_dir(self) -> Path:
        return self.data_dir / "sources"

    @property
    def concepts_dir(self) -> Path:
        return self.data_dir / "concepts"

    @property
    def reels_dir(self) -> Path:
        return self.data_dir / "reels"

    @property
    def local_dir(self) -> Path:
        return self.root / "local"

    @property
    def user_profile_path(self) -> Path:
        return self.local_dir / "user_profile.json"

    @property
    def feedback_log_path(self) -> Path:
        return self.local_dir / "feedback_log.jsonl"

    @property
    def cache_dir(self) -> Path:
        return self.root / ".cache"

    @property
    def renders_dir(self) -> Path:
        return self.cache_dir / "renders"

    @property
    def papers_cache_dir(self) -> Path:
        return self.cache_dir / "papers"

    def ensure_data_dirs(self) -> None:
        for d in (self.domains_dir, self.sources_dir, self.concepts_dir, self.reels_dir):
            d.mkdir(parents=True, exist_ok=True)

    def ensure_local_dirs(self) -> None:
        for d in (self.local_dir, self.renders_dir, self.papers_cache_dir):
            d.mkdir(parents=True, exist_ok=True)


def get_paths(root: Path | None = None) -> RotNotPaths:
    return RotNotPaths(root=find_repo_root(root))
