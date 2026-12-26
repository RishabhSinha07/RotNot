"""Export a paper's full ordered prerequisite ramp into one YouTube Shorts folder."""

from __future__ import annotations

import json
import shutil
from dataclasses import dataclass
from pathlib import Path

from rotnot.graph import KnowledgeGraph
from rotnot.renderer import render_reel
from rotnot.schemas import ComplexityTier
from rotnot.store import DataStore, ReelBundle


@dataclass(frozen=True)
class ExportedShort:
    index: int
    reel_id: str
    concept_id: str
    concept_title: str
    tier: str
    duration_sec: float
    mp4_path: Path
    youtube_title: str
    youtube_description: str


@dataclass(frozen=True)
class PaperExportResult:
    source_id: str
    source_title: str
    export_dir: Path
    shorts: list[ExportedShort]
    upload_pack_path: Path


def _collect_ordered_reels_for_source(
    kg: KnowledgeGraph,
    source_id: str,
    include_prerequisites: bool = True,
) -> list[ReelBundle]:
    """Return ordered list of latest reels across a paper's full prerequisite learning ramp."""
    if source_id not in kg.sources:
        raise KeyError(f"Unknown source_id: {source_id}")
    source = kg.sources[source_id]

    target_concepts: set[str] = set()
    for cid in source.introduces_concepts:
        if cid in kg.concepts:
            target_concepts.add(cid)
    if not target_concepts:
        for cid, c in kg.concepts.items():
            if source_id in c.source_ids:
                target_concepts.add(cid)

    ordered_concepts: list[str] = []
    seen: set[str] = set()
    if include_prerequisites:
        for target in sorted(target_concepts):
            for cid in kg.learning_path_to(target):
                if cid not in seen:
                    seen.add(cid)
                    ordered_concepts.append(cid)
        # Re-sort in global topological order so prerequisites always come first
        topo = {cid: i for i, cid in enumerate(kg.topological_order())}
        ordered_concepts.sort(key=lambda cid: topo.get(cid, 999))
    else:
        topo = {cid: i for i, cid in enumerate(kg.topological_order())}
        ordered_concepts = sorted(target_concepts, key=lambda cid: topo.get(cid, 999))

    tiers = [ComplexityTier.L1, ComplexityTier.L2, ComplexityTier.L3]
    bundles: list[ReelBundle] = []
    for cid in ordered_concepts:
        concept = kg.concepts[cid]
        for tier in tiers:
            rids = concept.reels.get(tier, [])
            if not rids:
                continue
            candidates = [kg.reels[r] for r in rids if r in kg.reels]
            if not candidates:
                continue
            candidates.sort(key=lambda b: b.manifest.version, reverse=True)
            bundles.append(candidates[0])
    return bundles


def _tier_label(tier: str) -> str:
    return {
        "L1": "Intuition",
        "L2": "Mechanics",
        "L3": "Research Deep Dive",
    }.get(tier, tier)


def export_paper_shorts(
    store: DataStore,
    source_id: str,
    quality: str = "hd",
    tts_provider: str | None = None,
    include_prerequisites: bool = True,
    force: bool = False,
) -> PaperExportResult:
    """Render all reels for a paper (and its prerequisites) into exports/<source_id>/."""
    kg = KnowledgeGraph.from_store(store)
    bundles = _collect_ordered_reels_for_source(
        kg, source_id, include_prerequisites=include_prerequisites
    )
    if not bundles:
        raise ValueError(f"No authored reels found for source '{source_id}'.")

    source = kg.sources[source_id]
    export_dir = store.paths.root / "exports" / source_id
    export_dir.mkdir(parents=True, exist_ok=True)
    # Remove any older exported .mp4s in this paper folder so filenames never duplicate
    for old_mp4 in export_dir.glob("*.mp4"):
        old_mp4.unlink()

    short_source = source.id.removeprefix("arxiv-")
    total = len(bundles)
    exported: list[ExportedShort] = []

    for idx, bundle in enumerate(bundles, start=1):
        m = bundle.manifest
        concept = kg.concepts[m.concept_id]
        render_res = render_reel(
            store,
            reel_id=m.id,
            quality=quality,
            tts_provider=tts_provider,
            force=force,
        )
        short_hash = render_res.content_hash[:8]
        out_mp4 = export_dir / f"rotnot_{short_source}_p{idx:02d}_{m.id}_{short_hash}.mp4"
        shutil.copy2(render_res.video_path, out_mp4)

        yt_title = f"Part {idx}/{total}: {concept.title} ({_tier_label(m.tier.value)}) #Shorts"
        if len(yt_title) > 100:
            yt_title = yt_title[:97] + "..."

        credit_lines = "\n".join(f"- {c.display_text} ({c.url})" for c in m.credits)
        yt_desc = (
            f"{concept.one_liner}\n\n"
            f"Part {idx} of {total} in our deep-dive Shorts series on:\n"
            f"\"{source.title}\" ({source.citation_short})\n"
            f"Paper: {source.url}\n\n"
            f"Credits:\n{credit_lines}\n\n"
            f"Ref: rotnot:{m.id}:{short_hash}\n"
            f"#Shorts #AI #LLM #MachineLearning #ResearchPapers #RotNot"
        )

        exported.append(
            ExportedShort(
                index=idx,
                reel_id=m.id,
                concept_id=m.concept_id,
                concept_title=concept.title,
                tier=m.tier.value,
                duration_sec=round(render_res.duration_sec, 2),
                mp4_path=out_mp4,
                youtube_title=yt_title,
                youtube_description=yt_desc,
            )
        )

    # Write ready-to-paste YouTube Shorts Upload Pack (Markdown + JSON)
    cfg = store.load_config()
    playlist_line = (
        f"- **Target Playlist:** {cfg.youtube_playlist_name} ({cfg.youtube_playlist_url or cfg.youtube_playlist_id})"
        if cfg.youtube_playlist_id
        else f"- **Playlist Title:** {source.title} — Explained in Shorts ({total} Parts)"
    )
    md_lines = [
        f"# YouTube Shorts Upload Pack — {source.title}",
        "",
        f"- **Source:** {source.citation_short}",
        f"- **Paper URL:** {source.url}",
        playlist_line,
        f"- **Total Shorts:** {total} (9:16 1080×1920 HD, ≤60s)",
        "",
        "---",
        "",
    ]
    meta_records = []
    for s in exported:
        md_lines.extend(
            [
                f"## {s.index:02d}. `{s.mp4_path.name}` ({s.duration_sec:.1f}s • {s.tier})",
                "",
                f"**Title:** `{s.youtube_title}`",
                "",
                "**Description:**",
                "```text",
                s.youtube_description,
                "```",
                "",
            ]
        )
        meta_records.append(
            {
                "index": s.index,
                "file": s.mp4_path.name,
                "reel_id": s.reel_id,
                "concept_id": s.concept_id,
                "tier": s.tier,
                "duration_sec": s.duration_sec,
                "youtube_title": s.youtube_title,
                "youtube_description": s.youtube_description,
            }
        )

    upload_pack_path = export_dir / "youtube_upload_pack.md"
    upload_pack_path.write_text("\n".join(md_lines), encoding="utf-8")
    (export_dir / "metadata.json").write_text(
        json.dumps(
            {
                "source_id": source.id,
                "source_title": source.title,
                "source_url": source.url,
                "citation_short": source.citation_short,
                "shorts": meta_records,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

    return PaperExportResult(
        source_id=source.id,
        source_title=source.title,
        export_dir=export_dir,
        shorts=exported,
        upload_pack_path=upload_pack_path,
    )
