"""Typer CLI for RotNot Part 1 (Data Engine)."""

from __future__ import annotations

from typing import Optional

import typer
from rich.console import Console
from rich.table import Table

from rotnot.discovery import discover_papers
from rotnot.exporter import export_paper_shorts
from rotnot.fetcher import fetch_arxiv_paper
from rotnot.graph import KnowledgeGraph
from rotnot.personalization import (
    build_improvement_report,
    recommend_next_reels,
    record_feedback,
)
from rotnot.renderer import render_reel
from rotnot.router import route_renderer
from rotnot.schemas import FeedbackAction, RendererType
from rotnot.site_builder import build_static_site
from rotnot.store import DataStore
from rotnot.youtube import sync_youtube_playlist

app = typer.Typer(
    name="rotnot",
    help="RotNot Data Engine CLI: validate graphs, fetch papers, render Manim reels, and serve the local feed.",
    no_args_is_help=True,
)
console = Console()


@app.command()
def validate() -> None:
    """Validate all JSON schemas, cross-references, and DAG acyclicity in data/."""
    store = DataStore()
    kg = KnowledgeGraph.from_store(store)
    report = kg.validate()

    console.print(
        f"[bold]RotNot Data Check:[/bold] "
        f"{report.domain_count} domains, {report.source_count} sources, "
        f"{report.concept_count} concepts, {report.reel_count} reels"
    )
    for w in report.warnings:
        console.print(f"[yellow]WARN:[/yellow] {w}")
    for e in report.errors:
        console.print(f"[red]ERROR:[/red] {e}")

    if not report.ok:
        raise typer.Exit(code=1)
    console.print("[green]OK:[/green] All schemas and prerequisite DAG checks passed.")


@app.command()
def graph(
    target: Optional[str] = typer.Option(
        None, "--to", help="Show the ordered prerequisite learning path to a target concept."
    ),
) -> None:
    """Display the prerequisite knowledge graph and current local mastery."""
    store = DataStore()
    kg = KnowledgeGraph.from_store(store)
    profile = store.load_user_profile()

    if target:
        try:
            path = kg.learning_path_to(target)
        except KeyError as exc:
            console.print(f"[red]{exc}[/red]")
            raise typer.Exit(code=1) from exc
        console.print(f"[bold]Learning path to '{target}':[/bold] " + " -> ".join(path))
        return

    table = Table(title="RotNot Knowledge Graph")
    table.add_column("Concept", style="cyan")
    table.add_column("Prerequisites")
    table.add_column("Reels (Tiers)")
    table.add_column("Mastery", style="magenta")

    for cid in kg.topological_order():
        c = kg.concepts[cid]
        prereqs = ", ".join(p.concept_id for p in c.prerequisites) or "—"
        tiers = ", ".join(f"{t.value}({len(r)})" for t, r in c.reels.items() if r) or "—"
        m = profile.mastery.get(cid)
        status = m.status.value if m else "unseen"
        table.add_row(cid, prereqs, tiers, status)

    console.print(table)


@app.command()
def fetch(
    arxiv_id: str = typer.Argument(..., help="arXiv ID or URL (e.g. 2205.14135)"),
    domain: str = typer.Option("ai-llms", "--domain", "-d", help="Domain ID to tag the source with."),
    max_pages: int = typer.Option(15, "--max-pages", help="Max PDF pages to extract."),
) -> None:
    """Fetch an arXiv paper's metadata + extracted text for agent ingestion."""
    store = DataStore()
    res = fetch_arxiv_paper(store, arxiv_id, domain_id=domain, max_pages=max_pages)
    console.print(f"[green]Fetched:[/green] {res.source.title}")
    console.print(f"  Citation: {res.source.citation_short}")
    console.print(f"  Source JSON: {res.source_path}")
    console.print(f"  Extracted text ({res.page_count} pages, {res.char_count} chars): {res.text_path}")


@app.command()
def discover(
    topic: Optional[str] = typer.Option(
        None, "--topic", "-t", help="Optional focus topic (e.g. 'kv cache', 'reasoning')"
    ),
    mode: str = typer.Option(
        "trending", "--mode", "-m", help="trending (HF Daily + arXiv) | recent | relevance"
    ),
    limit: int = typer.Option(5, "--limit", "-n", help="Number of papers to recommend"),
    fetch_top: bool = typer.Option(
        False, "--fetch-top", help="Automatically fetch the #1 discovered paper into data/sources/"
    ),
) -> None:
    """Discover new research papers matched to local/user_profile.json preferences."""
    store = DataStore()
    papers = discover_papers(store, topic=topic, mode=mode, limit=limit)
    if not papers:
        console.print("[yellow]No new matching papers found.[/yellow]")
        return

    table = Table(title=f"Discovered Papers ({mode})")
    table.add_column("#", justify="right", style="dim")
    table.add_column("arXiv ID", style="cyan")
    table.add_column("Title", style="bold")
    table.add_column("Date")
    table.add_column("Why Recommended", style="green")

    for idx, p in enumerate(papers, start=1):
        table.add_row(str(idx), p.arxiv_id, p.title, p.published or "—", p.reason)

    console.print(table)
    console.print("\nIngest any paper with: [bold]uv run rotnot fetch <arxiv-id>[/bold]")

    if fetch_top:
        top = papers[0]
        domain = (store.load_user_profile().interests or ["ai-llms"])[0]
        res = fetch_arxiv_paper(store, top.arxiv_id, domain_id=domain)
        console.print(f"[green]Auto-fetched #1:[/green] {res.source.title} -> {res.text_path}")


@app.command(name="export-paper")
def export_paper(
    source_id: str = typer.Argument(..., help="Source ID under data/sources/ (e.g. arxiv-2612.34997)"),
    quality: str = typer.Option("hd", "--quality", "-q", help="hd (1080x1920) or draft (720x1280)"),
    tts: Optional[str] = typer.Option(
        None, "--tts", help="Override TTS provider: elevenlabs, edge-tts, or silent"
    ),
    no_prereqs: bool = typer.Option(
        False, "--no-prereqs", help="Only export concepts introduced by this paper (skip prerequisites)"
    ),
    force: bool = typer.Option(False, "--force", "-f", help="Force re-render all reels"),
) -> None:
    """Render and package all Shorts for a paper into one exports/<source-id>/ folder."""
    store = DataStore()
    res = export_paper_shorts(
        store,
        source_id=source_id,
        quality=quality,
        tts_provider=tts,
        include_prerequisites=not no_prereqs,
        force=force,
    )
    console.print(f"[green]Exported {len(res.shorts)} YouTube Shorts for:[/green] {res.source_title}")
    console.print(f"  Folder: [bold]{res.export_dir}[/bold]")
    for s in res.shorts:
        console.print(f"  {s.index:02d}. {s.mp4_path.name} ({s.duration_sec:.1f}s) — {s.youtube_title}")
    console.print(f"  Upload metadata: {res.upload_pack_path}")


@app.command()
def route(
    target: str = typer.Argument(
        ..., help="Existing concept ID (under data/concepts/) OR a freeform topic description"
    ),
    tag: Optional[list[str]] = typer.Option(None, "--tag", "-t", help="Extra routing tag(s)"),
    domain: Optional[list[str]] = typer.Option(None, "--domain", "-d", help="Domain hint(s)"),
    override: Optional[RendererType] = typer.Option(
        None, "--renderer", help="Force a specific renderer: manim | remotion | html-gsap | threejs"
    ),
) -> None:
    """Route a concept or topic to the optimal video renderer + workflow playbook."""
    store = DataStore()
    concepts = store.load_concepts()
    concept = concepts.get(target)
    decision = route_renderer(
        concept=concept,
        topic="" if concept else target,
        tags=list(tag) if tag else None,
        domain_ids=list(domain) if domain else None,
        override=override,
    )
    console.print(f"[bold cyan]Renderer:[/bold cyan] {decision.renderer.value}")
    console.print(f"  Entry file: [bold]{decision.entry_file}[/bold]")
    console.print(f"  Template:   {decision.template}")
    console.print(f"  Confidence: {decision.confidence:.0%}")
    console.print(f"  Signals:    {', '.join(decision.matched_signals) or 'default'}")
    console.print(f"  Reason:     {decision.reason}")
    console.print(f"  Playbook:   {decision.playbook_path}")


@app.command(name="build-site")
def build_site(
    out: Optional[str] = typer.Option(
        None, "--out", "-o", help="Output directory (defaults to ./site)"
    ),
) -> None:
    """Compile data/ into a 100% static, credential-free site/ bundle for Vercel or GitHub Pages."""
    from pathlib import Path

    store = DataStore()
    res = build_static_site(store, out_dir=Path(out) if out else None)
    console.print(f"[green]Built static public site:[/green] {res.out_dir}")
    console.print(
        f"  Catalog: {res.catalog_path} ({res.paper_count} papers, {res.published_reel_count} YouTube Shorts)"
    )
    console.print("  Deploy: push to GitHub and import into Vercel with Root Directory = site")


@app.command(name="sync-youtube")
def sync_youtube(
    playlist_id: Optional[str] = typer.Option(
        None, "--playlist", "-p", help="YouTube playlist ID (defaults to data/config.json)"
    ),
) -> None:
    """Sync uploaded YouTube Shorts from the RotNot playlist into reel manifests."""
    store = DataStore()
    pid, synced, unmatched = sync_youtube_playlist(store, playlist_id=playlist_id)
    console.print(f"[bold]YouTube Playlist:[/bold] https://www.youtube.com/playlist?list={pid}")
    for s in synced:
        tag = "[green]updated[/green]" if s.changed else "[dim]ok[/dim]"
        console.print(f"  {tag}  {s.reel_id} -> https://youtube.com/shorts/{s.youtube_id}")
    for vid, title in unmatched:
        console.print(f"  [yellow]unmatched[/yellow]  {vid} ({title})")
    console.print(f"\nSynced {len(synced)} reels ({sum(1 for s in synced if s.changed)} newly linked).")


@app.command()
def render(
    reel_id: str = typer.Argument(..., help="Reel ID (folder name under data/reels/)"),
    quality: str = typer.Option("hd", "--quality", "-q", help="hd (1080x1920) or draft (720x1280)"),
    tts: Optional[str] = typer.Option(
        None, "--tts", help="Override TTS provider: elevenlabs, edge-tts, or silent"
    ),
    force: bool = typer.Option(False, "--force", "-f", help="Re-render even if cached"),
) -> None:
    """Render a reel on the fly (TTS + Manim + ffmpeg) into .cache/renders/."""
    store = DataStore()
    res = render_reel(store, reel_id, quality=quality, tts_provider=tts, force=force)
    cache_tag = "cached" if res.cached else f"rendered ({res.provider_used})"
    console.print(f"[green]Ready ({cache_tag}):[/green] {res.video_path}")
    console.print(f"  Duration: {res.duration_sec:.2f}s | Hash: {res.content_hash}")
    if res.contact_sheet_path:
        console.print(f"  Beat preview sheet: {res.contact_sheet_path}")
    if res.duration_sec < 25 or res.duration_sec > 50:
        console.print(
            "[yellow]NOTE:[/yellow] Target duration is 30–45s; consider tuning narration.json."
        )


@app.command(name="next")
def next_feed(
    limit: int = typer.Option(3, "--limit", "-n", help="Number of recommended reels to show."),
) -> None:
    """Show the next recommended reels along your learning frontier."""
    store = DataStore()
    kg = KnowledgeGraph.from_store(store)
    profile = store.load_user_profile()
    recs = recommend_next_reels(kg, profile, limit=limit)
    if not recs:
        console.print("[yellow]No reels available yet. Author one with the rotnot-author-reel skill![/yellow]")
        return
    for idx, rec in enumerate(recs, start=1):
        m = rec.reel.manifest
        console.print(f"{idx}. [bold cyan]{m.id}[/bold cyan] ({m.tier.value}) — {rec.reason}")


@app.command()
def feedback(
    reel_id: str = typer.Argument(..., help="Reel ID"),
    action: FeedbackAction = typer.Argument(..., help="understood | need_more | skipped | watched"),
    note: Optional[str] = typer.Option(None, "--note", help="Optional note for future reel improvements"),
) -> None:
    """Record understood / need_more feedback for a reel and update local mastery."""
    store = DataStore()
    kg = KnowledgeGraph.from_store(store)
    ev, profile = record_feedback(store, kg, reel_id=reel_id, action=action, note=note)
    cm = profile.mastery[ev.concept_id]
    console.print(
        f"[green]Recorded[/green] {ev.action.value} for {reel_id} "
        f"-> concept '{ev.concept_id}' is now [bold]{cm.status.value}[/bold]."
    )


@app.command(name="improve-report")
def improve_report() -> None:
    """List reels with need_more feedback that should be upgraded to v2."""
    store = DataStore()
    candidates = build_improvement_report(store)
    if not candidates:
        console.print("[green]No reels flagged with need_more feedback yet.[/green]")
        return
    table = Table(title="Reels Flagged for Improvement")
    table.add_column("Reel ID", style="cyan")
    table.add_column("Need More", justify="right", style="red")
    table.add_column("Understood", justify="right", style="green")
    table.add_column("Notes")
    for c in candidates:
        table.add_row(
            c.reel_id,
            str(c.need_more_count),
            str(c.understood_count),
            "; ".join(c.notes) or "—",
        )
    console.print(table)


@app.command()
def profile(
    background: Optional[str] = typer.Option(None, "--background", help="Update your background summary"),
    interest: Optional[list[str]] = typer.Option(None, "--interest", help="Set domain interest(s)"),
    topic: Optional[list[str]] = typer.Option(None, "--topic", help="Set specific preference topic(s)"),
) -> None:
    """View or update local/user_profile.json."""
    store = DataStore()
    prof = store.load_user_profile()
    changed = False
    if background is not None:
        prof.background = background
        changed = True
    if interest:
        prof.interests = list(interest)
        changed = True
    if topic:
        prof.topics = list(topic)
        changed = True
    if changed:
        store.save_user_profile(prof)
        console.print("[green]Updated local/user_profile.json[/green]")
    console.print_json(prof.model_dump_json(indent=2))


@app.command()
def serve(
    host: str = typer.Option("127.0.0.1", "--host"),
    port: int = typer.Option(8000, "--port"),
) -> None:
    """Run the local FastAPI Data Engine server for Part 2 (UX)."""
    import uvicorn

    uvicorn.run("rotnot.api:app", host=host, port=port, reload=False)


if __name__ == "__main__":
    app()
