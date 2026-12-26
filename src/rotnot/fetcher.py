"""arXiv paper metadata and PDF text fetcher for agent ingestion workflows."""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

from rotnot.schemas import Source, SourceType
from rotnot.store import DataStore


@dataclass(frozen=True)
class FetchedPaper:
    source: Source
    source_path: Path | None
    text_path: Path
    page_count: int
    char_count: int


def normalize_arxiv_id(raw: str) -> str:
    """Accept '2205.14135', 'arXiv:2205.14135v2', or 'https://arxiv.org/abs/2205.14135'."""
    cleaned = raw.strip()
    m = re.search(r"(\d{4}\.\d{4,5})(?:v\d+)?", cleaned)
    if m:
        return m.group(1)
    cleaned = re.sub(r"^arxiv:", "", cleaned, flags=re.IGNORECASE)
    return cleaned.split("/")[-1]


def fetch_arxiv_paper(
    store: DataStore,
    arxiv_id_or_url: str,
    domain_id: str = "ai-llms",
    save_source_stub: bool = True,
    max_pages: int = 15,
) -> FetchedPaper:
    """Fetch arXiv metadata + PDF, extract plain text into .cache/papers/, and optionally save Source JSON."""
    import arxiv
    import httpx
    import pymupdf

    arxiv_id = normalize_arxiv_id(arxiv_id_or_url)
    store.paths.ensure_local_dirs()

    client = arxiv.Client()
    search = arxiv.Search(id_list=[arxiv_id])
    results = list(client.results(search))
    if not results:
        raise ValueError(f"No arXiv paper found for id '{arxiv_id}'.")
    paper = results[0]

    authors = [a.name for a in paper.authors]
    first_author_last = authors[0].split()[-1] if authors else "Unknown"
    year = paper.published.year if paper.published else None
    et_al = " et al." if len(authors) > 1 else ""
    citation_short = f"{first_author_last}{et_al}, {year or 'n.d.'} (arXiv:{arxiv_id})"

    source = Source(
        id=f"arxiv-{arxiv_id}",
        type=SourceType.PAPER,
        title=" ".join(paper.title.split()),
        authors=authors,
        year=year,
        url=f"https://arxiv.org/abs/{arxiv_id}",
        citation_short=citation_short,
        domain_ids=[domain_id],
        abstract=" ".join(paper.summary.split()),
    )

    pdf_path = store.paths.papers_cache_dir / f"{arxiv_id}.pdf"
    if not pdf_path.exists():
        pdf_url = getattr(paper, "pdf_url", None) or f"https://arxiv.org/pdf/{arxiv_id}.pdf"
        with httpx.Client(timeout=60.0, follow_redirects=True) as http_client:
            resp = http_client.get(pdf_url, headers={"User-Agent": "RotNot/0.1"})
            resp.raise_for_status()
            pdf_path.write_bytes(resp.content)

    doc = pymupdf.open(pdf_path)
    pages_text: list[str] = []
    limit = min(len(doc), max_pages)
    for i in range(limit):
        pages_text.append(f"--- PAGE {i + 1} ---\n{doc[i].get_text('text')}")
    page_count = len(doc)
    doc.close()

    full_text = (
        f"TITLE: {source.title}\n"
        f"AUTHORS: {', '.join(source.authors)}\n"
        f"CITATION: {source.citation_short}\n"
        f"URL: {source.url}\n\n"
        f"ABSTRACT:\n{source.abstract}\n\n"
        + "\n\n".join(pages_text)
    )
    text_path = store.paths.papers_cache_dir / f"{arxiv_id}.txt"
    text_path.write_text(full_text, encoding="utf-8")

    source_path: Path | None = None
    if save_source_stub:
        existing = store.paths.sources_dir / f"{source.id}.json"
        if not existing.exists():
            source_path = store.save_source(source)
        else:
            source_path = existing

    return FetchedPaper(
        source=source,
        source_path=source_path,
        text_path=text_path,
        page_count=page_count,
        char_count=len(full_text),
    )
