"""Sync uploaded YouTube Shorts from the configured RotNot playlist into reel manifests."""

from __future__ import annotations

import re
from dataclasses import dataclass

import httpx

from rotnot.store import DataStore


@dataclass(frozen=True)
class SyncedReel:
    reel_id: str
    youtube_id: str
    youtube_title: str
    changed: bool


def _normalize_slug(text: str) -> str:
    """Normalize hyphens, underscores, spaces, and case so YouTube draft titles match reel IDs."""
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def fetch_playlist_videos(playlist_id: str, timeout: float = 20.0) -> list[tuple[str, str]]:
    """Fetch (video_id, title) pairs from a public/unlisted YouTube playlist without an API key."""
    url = f"https://www.youtube.com/playlist?list={playlist_id}"
    headers = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"}
    with httpx.Client(timeout=timeout, follow_redirects=True, headers=headers) as client:
        resp = client.get(url)
        resp.raise_for_status()
        html = resp.text

    video_ids = list(dict.fromkeys(re.findall(r'"videoId":"([A-Za-z0-9_-]{11})"', html)))
    videos: list[tuple[str, str]] = []
    with httpx.Client(timeout=timeout, follow_redirects=True) as client:
        for vid in video_ids:
            oe = client.get(
                f"https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={vid}&format=json"
            )
            if oe.status_code == 200:
                title = str(oe.json().get("title") or "")
                videos.append((vid, title))
    return videos


def match_video_to_reel_id(title: str, reel_ids: list[str]) -> str | None:
    """Match a YouTube video title (e.g. from unique filename or Ref tag) to a local reel_id."""
    norm_title = _normalize_slug(title)
    # Match longest reel_id first to avoid partial prefix collisions
    for rid in sorted(reel_ids, key=len, reverse=True):
        if _normalize_slug(rid) in norm_title:
            return rid
    return None


def sync_youtube_playlist(
    store: DataStore,
    playlist_id: str | None = None,
) -> tuple[str, list[SyncedReel], list[tuple[str, str]]]:
    """Sync video IDs from the YouTube playlist into matching data/reels/*/manifest.json files."""
    cfg = store.load_config()
    pid = playlist_id or cfg.youtube_playlist_id
    if not pid:
        raise ValueError("No YouTube playlist ID configured in data/config.json.")

    reels = store.load_reels()
    reel_ids = list(reels.keys())
    videos = fetch_playlist_videos(pid)

    synced: list[SyncedReel] = []
    unmatched: list[tuple[str, str]] = []

    for vid, title in videos:
        matched_rid = match_video_to_reel_id(title, reel_ids)
        if not matched_rid:
            unmatched.append((vid, title))
            continue
        bundle = reels[matched_rid]
        changed = bundle.manifest.youtube_id != vid
        if changed:
            updated = bundle.manifest.model_copy(update={"youtube_id": vid})
            store.save_reel_manifest(updated)
        synced.append(
            SyncedReel(
                reel_id=matched_rid,
                youtube_id=vid,
                youtube_title=title,
                changed=changed,
            )
        )

    return pid, synced, unmatched
