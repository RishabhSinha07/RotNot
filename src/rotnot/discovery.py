"""Preference-driven research paper discovery (arXiv + HuggingFace Daily Papers)."""

from __future__ import annotations

import math
import re
from dataclasses import dataclass, field

import httpx

from rotnot.fetcher import normalize_arxiv_id
from rotnot.graph import KnowledgeGraph
from rotnot.schemas import MasteryStatus, UserProfile
from rotnot.store import DataStore

_STOPWORDS = {
    "about",
    "after",
    "also",
    "and",
    "any",
    "are",
    "been",
    "build",
    "building",
    "comfortable",
    "currently",
    "deep",
    "details",
    "dives",
    "for",
    "from",
    "have",
    "how",
    "interest",
    "interested",
    "into",
    "just",
    "know",
    "learn",
    "learning",
    "like",
    "more",
    "new",
    "paper",
    "papers",
    "research",
    "several",
    "some",
    "that",
    "the",
    "their",
    "them",
    "this",
    "want",
    "wants",
    "with",
    "work",
    "worked",
    "working",
    "years",
}


@dataclass(frozen=True)
class DiscoveredPaper:
    arxiv_id: str
    title: str
    authors: list[str]
    published: str
    url: str
    summary: str
    source_channel: str  # "hf-daily" | "arxiv"
    score: float
    upvotes: int = 0
    matched_terms: list[str] = field(default_factory=list)
    reason: str = ""


def extract_preference_terms(
    store: DataStore,
    profile: UserProfile,
    extra_topic: str | None = None,
) -> tuple[list[str], list[str]]:
    """Derive (arxiv_categories, weighted_terms) from user profile, domains, and graph frontier."""
    domains = store.load_domains()
    kg = KnowledgeGraph.from_store(store)

    categories: list[str] = []
    terms: list[str] = []

    if extra_topic:
        terms.append(extra_topic.strip().lower())

    # 1. Explicit user topics
    for t in profile.topics:
        cleaned = t.strip().lower()
        if cleaned and cleaned not in terms:
            terms.append(cleaned)

    # 2. Domain metadata (categories + default topics)
    for dom_id in profile.interests:
        dom = domains.get(dom_id)
        if not dom:
            continue
        for cat in dom.arxiv_categories:
            if cat not in categories:
                categories.append(cat)
        if not profile.topics and not extra_topic:
            for dt in dom.default_topics:
                if dt.lower() not in terms:
                    terms.append(dt.lower())

    # 3. Keywords from user background summary
    if profile.background:
        raw_words = re.findall(r"[a-zA-Z0-9][a-zA-Z0-9\-+]{1,}", profile.background.lower())
        for w in raw_words:
            if w in _STOPWORDS or len(w) < 3:
                continue
            if w not in terms:
                terms.append(w)

    # 4. Boost concepts on the user's current frontier or marked need_more
    for cid in kg.frontier_concepts(profile):
        c = kg.concepts[cid]
        m = profile.mastery.get(cid)
        if m and m.status == MasteryStatus.NEED_MORE:
            terms.insert(0, c.title.lower())
        elif c.title.lower() not in terms:
            terms.append(c.title.lower())

    return categories, terms


def _score_candidate(
    title: str,
    summary: str,
    terms: list[str],
    upvotes: int = 0,
) -> tuple[float, list[str]]:
    title_l = title.lower()
    summary_l = summary.lower()
    matched: list[str] = []
    score = 0.0

    for idx, term in enumerate(terms):
        # Earlier terms (explicit topic / user topics) carry slightly higher weight
        pos_weight = 1.6 if idx < 3 else 1.0
        in_title = term in title_l
        in_summary = term in summary_l
        if in_title:
            score += 3.0 * pos_weight
            matched.append(term)
        elif in_summary:
            score += 1.2 * pos_weight
            matched.append(term)
        elif " " in term:
            # Partial token overlap for multi-word phrases
            parts = [p for p in term.split() if len(p) >= 3 and p not in _STOPWORDS]
            hits = sum(1 for p in parts if p in title_l or p in summary_l)
            if parts and hits == len(parts):
                score += 1.5 * pos_weight
                matched.append(term)

    if upvotes > 0:
        score += min(5.0, math.log1p(upvotes) * 0.9)

    # Deduplicate matched terms preserving order
    dedup_matched = list(dict.fromkeys(matched))
    return round(score, 2), dedup_matched


def _fetch_hf_daily_papers(timeout: float = 15.0) -> list[dict]:
    """Fetch trending papers from HuggingFace Daily Papers public API."""
    url = "https://huggingface.co/api/daily_papers"
    with httpx.Client(timeout=timeout, follow_redirects=True) as client:
        resp = client.get(url)
        resp.raise_for_status()
        data = resp.json()
    return data if isinstance(data, list) else []


def _fetch_arxiv_candidates(
    categories: list[str],
    terms: list[str],
    mode: str,
    max_results: int = 25,
) -> list[dict]:
    import arxiv

    cat_clause = (
        "(" + " OR ".join(f"cat:{c}" for c in categories) + ")"
        if categories
        else ""
    )
    query_terms = terms[:4]
    term_clause = (
        "("
        + " OR ".join(
            f'all:"{t}"' if " " in t else f"all:{t}"
            for t in query_terms
        )
        + ")"
        if query_terms
        else ""
    )

    if cat_clause and term_clause:
        query = f"{cat_clause} AND {term_clause}"
    else:
        query = term_clause or cat_clause or "cat:cs.CL"

    sort_by = (
        arxiv.SortCriterion.SubmittedDate
        if mode == "recent"
        else arxiv.SortCriterion.Relevance
    )
    client = arxiv.Client(page_size=min(25, max_results), delay_seconds=1.0, num_retries=2)
    search = arxiv.Search(query=query, max_results=max_results, sort_by=sort_by)

    out: list[dict] = []
    for r in client.results(search):
        aid = normalize_arxiv_id(r.get_short_id())
        out.append(
            {
                "arxiv_id": aid,
                "title": " ".join(r.title.split()),
                "authors": [a.name for a in r.authors],
                "published": r.published.strftime("%Y-%m-%d") if r.published else "",
                "url": f"https://arxiv.org/abs/{aid}",
                "summary": " ".join(r.summary.split()),
                "upvotes": 0,
                "channel": "arxiv",
            }
        )
    return out


def discover_papers(
    store: DataStore,
    topic: str | None = None,
    mode: str = "trending",
    limit: int = 5,
    exclude_ingested: bool = True,
) -> list[DiscoveredPaper]:
    """Discover and rank research papers tailored to local/user_profile.json.

    Modes:
      - 'trending': combines HuggingFace Daily Papers (for AI/ML domains) + arXiv search.
      - 'recent': newest arXiv submissions matching your domain & preference terms.
      - 'relevance': highest-relevance arXiv papers matching your topic/profile.
    """
    profile = store.load_user_profile()
    categories, terms = extract_preference_terms(store, profile, extra_topic=topic)

    existing_ids: set[str] = set()
    if exclude_ingested:
        for sid in store.load_sources():
            if sid.startswith("arxiv-"):
                existing_ids.add(normalize_arxiv_id(sid.removeprefix("arxiv-")))

    raw_by_id: dict[str, dict] = {}

    # 1. HuggingFace Daily Papers for AI/ML trending discovery
    is_ai_domain = "ai-llms" in profile.interests or bool(
        set(categories) & {"cs.CL", "cs.LG", "cs.AI"}
    )
    if mode == "trending" and is_ai_domain:
        try:
            for item in _fetch_hf_daily_papers():
                paper = item.get("paper") or {}
                raw_id = str(paper.get("id") or "")
                if not raw_id:
                    continue
                aid = normalize_arxiv_id(raw_id)
                if aid in existing_ids:
                    continue
                authors = [
                    a.get("name", "") for a in paper.get("authors", []) if isinstance(a, dict)
                ]
                published = str(paper.get("publishedAt") or "")[:10]
                raw_by_id[aid] = {
                    "arxiv_id": aid,
                    "title": " ".join(str(paper.get("title") or item.get("title") or "").split()),
                    "authors": [a for a in authors if a],
                    "published": published,
                    "url": f"https://arxiv.org/abs/{aid}",
                    "summary": " ".join(str(paper.get("summary") or "").split()),
                    "upvotes": int(paper.get("upvotes") or 0),
                    "channel": "hf-daily",
                }
        except Exception:
            # Fall back cleanly to arXiv if HF Daily Papers is unreachable
            pass

    # 2. arXiv query (always run for recent/relevance, or to supplement trending)
    if mode != "trending" or topic or len(raw_by_id) < limit * 2:
        arxiv_mode = "recent" if mode == "recent" else "relevance"
        for item in _fetch_arxiv_candidates(categories, terms, mode=arxiv_mode, max_results=20):
            aid = item["arxiv_id"]
            if aid in existing_ids or aid in raw_by_id:
                continue
            raw_by_id[aid] = item

    # 3. Rank candidates against user preferences
    ranked: list[DiscoveredPaper] = []
    for item in raw_by_id.values():
        score, matched = _score_candidate(
            item["title"],
            item["summary"],
            terms,
            upvotes=item["upvotes"],
        )
        # If explicit topic was requested, require at least some term match unless empty
        if topic and not matched and item["channel"] == "hf-daily":
            continue

        reasons: list[str] = []
        if matched:
            reasons.append("Matches: " + ", ".join(matched[:4]))
        if item["upvotes"] > 0:
            reasons.append(f"{item['upvotes']} HF upvotes")
        if not reasons:
            reasons.append(f"Recent in {', '.join(categories[:2]) or 'domain'}")

        ranked.append(
            DiscoveredPaper(
                arxiv_id=item["arxiv_id"],
                title=item["title"],
                authors=item["authors"],
                published=item["published"],
                url=item["url"],
                summary=item["summary"],
                source_channel=item["channel"],
                score=score,
                upvotes=item["upvotes"],
                matched_terms=matched,
                reason=" • ".join(reasons),
            )
        )

    ranked.sort(key=lambda p: (p.score, p.upvotes, p.published), reverse=True)
    return ranked[:limit]
