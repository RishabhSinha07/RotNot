"""Personalization engine: frontier-based reel selection and feedback/improvement loops."""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass

from rotnot.graph import KnowledgeGraph
from rotnot.schemas import (
    TIER_ORDER,
    ComplexityTier,
    ConceptMastery,
    FeedbackAction,
    FeedbackEvent,
    MasteryStatus,
    UserProfile,
    utc_now,
)
from rotnot.store import DataStore, ReelBundle


@dataclass(frozen=True)
class FeedRecommendation:
    reel: ReelBundle
    reason: str
    concept_title: str


@dataclass(frozen=True)
class ImprovementCandidate:
    reel_id: str
    concept_id: str
    tier: ComplexityTier
    need_more_count: int
    understood_count: int
    need_more_rate: float
    notes: list[str]


def _ordered_tiers() -> list[ComplexityTier]:
    return [ComplexityTier.L1, ComplexityTier.L2, ComplexityTier.L3]


def _next_tier_for(mastery: ConceptMastery | None) -> ComplexityTier:
    if mastery is None or mastery.highest_tier is None:
        return ComplexityTier.L1
    if mastery.status == MasteryStatus.NEED_MORE:
        return mastery.highest_tier
    if mastery.highest_tier == ComplexityTier.L1:
        return ComplexityTier.L2
    return ComplexityTier.L3


def _latest_reel_for_tier(
    kg: KnowledgeGraph,
    concept_id: str,
    tier: ComplexityTier,
    exclude_ids: set[str],
) -> ReelBundle | None:
    concept = kg.concepts[concept_id]
    reel_ids = concept.reels.get(tier, [])
    if not reel_ids:
        return None
    # Prefer highest version not already superseded or excluded
    candidates = [kg.reels[rid] for rid in reel_ids if rid in kg.reels]
    candidates.sort(key=lambda b: b.manifest.version, reverse=True)
    for bundle in candidates:
        if bundle.manifest.id not in exclude_ids:
            return bundle
    return None


def recommend_next_reels(
    kg: KnowledgeGraph,
    profile: UserProfile,
    limit: int = 3,
    exclude_reel_ids: set[str] | None = None,
) -> list[FeedRecommendation]:
    """Select the next `limit` reels along the user's learning frontier."""
    excluded = set(exclude_reel_ids or set())
    frontier = kg.frontier_concepts(profile)
    recs: list[FeedRecommendation] = []

    # Priority 1: Concepts currently marked NEED_MORE (offer alternative/newer reel or same tier)
    # Priority 2: Unseen or LEARNING frontier concepts at their next tier
    # Priority 3: UNDERSTOOD frontier concepts ready to ramp to a deeper tier (L1 -> L2 -> L3)
    def priority_key(cid: str) -> tuple[int, int]:
        m = profile.mastery.get(cid)
        if m is None or m.status == MasteryStatus.UNSEEN:
            return (1, 0)
        if m.status == MasteryStatus.NEED_MORE:
            return (0, -m.need_more_count)
        if m.status == MasteryStatus.LEARNING:
            return (1, 1)
        if m.status == MasteryStatus.UNDERSTOOD:
            return (2, TIER_ORDER.get(m.highest_tier or ComplexityTier.L1, 1))
        return (3, 0)

    ordered_frontier = sorted(frontier, key=priority_key)

    for cid in ordered_frontier:
        if len(recs) >= limit:
            break
        concept = kg.concepts[cid]
        mastery = profile.mastery.get(cid)
        understood_set = set(mastery.understood_reels) if mastery else set()
        skip_ids = excluded | understood_set

        target_tier = _next_tier_for(mastery)
        # Try target tier first, then fall back to any available higher tier
        tiers_to_try = [t for t in _ordered_tiers() if TIER_ORDER[t] >= TIER_ORDER[target_tier]]
        if mastery and mastery.status == MasteryStatus.NEED_MORE:
            tiers_to_try = [target_tier, ComplexityTier.L1]

        chosen: ReelBundle | None = None
        for t in tiers_to_try:
            chosen = _latest_reel_for_tier(kg, cid, t, exclude_ids=skip_ids)
            if chosen is not None:
                break

        # If all reels for this concept were already seen/understood, allow replay if NEED_MORE
        if chosen is None and mastery and mastery.status == MasteryStatus.NEED_MORE:
            chosen = _latest_reel_for_tier(kg, cid, target_tier, exclude_ids=excluded)

        if chosen is not None:
            excluded.add(chosen.manifest.id)
            reason = (
                f"Reinforcing '{concept.title}' ({chosen.manifest.tier.value})"
                if mastery and mastery.status == MasteryStatus.NEED_MORE
                else f"Next frontier concept '{concept.title}' at {chosen.manifest.tier.value}"
            )
            recs.append(
                FeedRecommendation(
                    reel=chosen,
                    reason=reason,
                    concept_title=concept.title,
                )
            )

    # Fallback: if frontier yielded fewer than `limit` (e.g. missing prereq reels), surface any unseen reel
    if len(recs) < limit:
        for cid in kg.topological_order():
            if len(recs) >= limit:
                break
            concept = kg.concepts[cid]
            for t in _ordered_tiers():
                chosen = _latest_reel_for_tier(kg, cid, t, exclude_ids=excluded)
                if chosen is not None:
                    excluded.add(chosen.manifest.id)
                    recs.append(
                        FeedRecommendation(
                            reel=chosen,
                            reason=f"Available reel for '{concept.title}' ({t.value})",
                            concept_title=concept.title,
                        )
                    )
                    break

    return recs


def record_feedback(
    store: DataStore,
    kg: KnowledgeGraph,
    reel_id: str,
    action: FeedbackAction,
    watch_pct: float = 1.0,
    replays: int = 0,
    note: str | None = None,
) -> tuple[FeedbackEvent, UserProfile]:
    """Append feedback to local/feedback_log.jsonl and update mastery in local/user_profile.json."""
    if reel_id not in kg.reels:
        raise KeyError(f"Unknown reel_id: {reel_id}")
    bundle = kg.reels[reel_id]
    m = bundle.manifest

    event = FeedbackEvent(
        reel_id=reel_id,
        concept_id=m.concept_id,
        tier=m.tier,
        action=action,
        watch_pct=watch_pct,
        replays=replays,
        note=note,
    )
    store.append_feedback(event)

    profile = store.load_user_profile()
    if reel_id not in profile.seen_reels:
        profile.seen_reels.append(reel_id)

    cm = profile.mastery.get(m.concept_id) or ConceptMastery()
    now = utc_now()
    cm.updated_at = now

    if action == FeedbackAction.UNDERSTOOD:
        if reel_id not in cm.understood_reels:
            cm.understood_reels.append(reel_id)
        if cm.highest_tier is None or TIER_ORDER[m.tier] > TIER_ORDER[cm.highest_tier]:
            cm.highest_tier = m.tier
        # Mastered once highest available tier (or L3) is understood
        concept = kg.concepts.get(m.concept_id)
        available_tiers = list(concept.reels.keys()) if concept else [m.tier]
        max_available = max(available_tiers, key=lambda t: TIER_ORDER[t]) if available_tiers else m.tier
        if m.tier == ComplexityTier.L3 or TIER_ORDER[m.tier] >= TIER_ORDER[max_available]:
            cm.status = MasteryStatus.MASTERED if m.tier == ComplexityTier.L3 else MasteryStatus.UNDERSTOOD
        else:
            cm.status = MasteryStatus.UNDERSTOOD
    elif action == FeedbackAction.NEED_MORE:
        cm.status = MasteryStatus.NEED_MORE
        cm.need_more_count += 1
        if cm.highest_tier is None:
            cm.highest_tier = m.tier
    elif action == FeedbackAction.WATCHED and cm.status == MasteryStatus.UNSEEN:
        cm.status = MasteryStatus.LEARNING

    profile.mastery[m.concept_id] = cm
    profile.updated_at = now
    store.save_user_profile(profile)
    return event, profile


def build_improvement_report(store: DataStore) -> list[ImprovementCandidate]:
    """Aggregate feedback_log.jsonl to identify reels needing a v2 rewrite."""
    events = store.load_feedback_events()
    stats: dict[str, dict] = defaultdict(
        lambda: {
            "concept_id": "",
            "tier": ComplexityTier.L1,
            "need_more": 0,
            "understood": 0,
            "notes": [],
        }
    )
    for ev in events:
        entry = stats[ev.reel_id]
        entry["concept_id"] = ev.concept_id
        entry["tier"] = ev.tier
        if ev.action == FeedbackAction.NEED_MORE:
            entry["need_more"] += 1
            if ev.note:
                entry["notes"].append(ev.note)
        elif ev.action == FeedbackAction.UNDERSTOOD:
            entry["understood"] += 1

    candidates: list[ImprovementCandidate] = []
    for rid, s in stats.items():
        total = s["need_more"] + s["understood"]
        if s["need_more"] == 0:
            continue
        rate = s["need_more"] / total if total > 0 else 1.0
        candidates.append(
            ImprovementCandidate(
                reel_id=rid,
                concept_id=s["concept_id"],
                tier=s["tier"],
                need_more_count=s["need_more"],
                understood_count=s["understood"],
                need_more_rate=round(rate, 3),
                notes=s["notes"],
            )
        )
    candidates.sort(key=lambda c: (c.need_more_count, c.need_more_rate), reverse=True)
    return candidates
