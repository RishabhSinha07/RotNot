"""NetworkX prerequisite DAG engine and repository integrity validator."""

from __future__ import annotations

from dataclasses import dataclass, field

import networkx as nx

from rotnot.schemas import (
    Concept,
    Domain,
    MasteryStatus,
    PrerequisiteStrength,
    Source,
    UserProfile,
)
from rotnot.store import DataStore, ReelBundle


@dataclass
class ValidationReport:
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    domain_count: int = 0
    source_count: int = 0
    concept_count: int = 0
    reel_count: int = 0

    @property
    def ok(self) -> bool:
        return len(self.errors) == 0


class KnowledgeGraph:
    """Directed acyclic prerequisite graph over Concept nodes.

    Edge direction: `prereq_id -> concept_id` (prerequisite unlocks concept).
    """

    def __init__(
        self,
        domains: dict[str, Domain],
        sources: dict[str, Source],
        concepts: dict[str, Concept],
        reels: dict[str, ReelBundle],
    ) -> None:
        self.domains = domains
        self.sources = sources
        self.concepts = concepts
        self.reels = reels
        self.graph: nx.DiGraph = nx.DiGraph()

        for cid, concept in concepts.items():
            self.graph.add_node(cid, concept=concept)
        for cid, concept in concepts.items():
            for edge in concept.prerequisites:
                self.graph.add_edge(
                    edge.concept_id,
                    cid,
                    strength=edge.strength.value,
                )

    @classmethod
    def from_store(cls, store: DataStore) -> KnowledgeGraph:
        return cls(
            domains=store.load_domains(),
            sources=store.load_sources(),
            concepts=store.load_concepts(),
            reels=store.load_reels(),
        )

    def validate(self) -> ValidationReport:
        report = ValidationReport(
            domain_count=len(self.domains),
            source_count=len(self.sources),
            concept_count=len(self.concepts),
            reel_count=len(self.reels),
        )

        # 1. Domain references
        for dom in self.domains.values():
            for cid in dom.entry_concepts:
                if cid not in self.concepts:
                    report.errors.append(
                        f"Domain '{dom.id}' references unknown entry concept '{cid}'."
                    )

        # 2. Concept references (domains, sources, prerequisites, reels)
        for cid, concept in self.concepts.items():
            for dom_id in concept.domain_ids:
                if dom_id not in self.domains:
                    report.errors.append(
                        f"Concept '{cid}' references unknown domain '{dom_id}'."
                    )
            for src_id in concept.source_ids:
                if src_id not in self.sources:
                    report.errors.append(
                        f"Concept '{cid}' references unknown source '{src_id}'."
                    )
            for edge in concept.prerequisites:
                if edge.concept_id not in self.concepts:
                    report.errors.append(
                        f"Concept '{cid}' requires unknown prerequisite '{edge.concept_id}'."
                    )
                if edge.concept_id == cid:
                    report.errors.append(f"Concept '{cid}' cannot depend on itself.")
            for tier, reel_ids in concept.reels.items():
                for rid in reel_ids:
                    if rid not in self.reels:
                        report.errors.append(
                            f"Concept '{cid}' ({tier.value}) references missing reel '{rid}'."
                        )
                    else:
                        bundle = self.reels[rid]
                        if bundle.manifest.concept_id != cid:
                            report.errors.append(
                                f"Reel '{rid}' manifest concept_id='{bundle.manifest.concept_id}' "
                                f"does not match concept '{cid}'."
                            )
                        if bundle.manifest.tier != tier:
                            report.errors.append(
                                f"Reel '{rid}' manifest tier='{bundle.manifest.tier.value}' "
                                f"does not match slot '{tier.value}' on concept '{cid}'."
                            )

        # 3. Reel references & credits
        for rid, bundle in self.reels.items():
            m = bundle.manifest
            if m.id != bundle.reel_dir.name:
                report.errors.append(
                    f"Reel folder '{bundle.reel_dir.name}' does not match manifest id '{m.id}'."
                )
            if m.concept_id not in self.concepts:
                report.errors.append(
                    f"Reel '{rid}' references unknown concept '{m.concept_id}'."
                )
            else:
                concept = self.concepts[m.concept_id]
                if rid not in concept.reels.get(m.tier, []):
                    report.warnings.append(
                        f"Reel '{rid}' is not listed under concept '{m.concept_id}' reels[{m.tier.value}]."
                    )
            for credit in m.credits:
                if credit.source_id not in self.sources:
                    report.errors.append(
                        f"Reel '{rid}' credit references unknown source '{credit.source_id}'."
                    )
            if m.supersedes and m.supersedes not in self.reels:
                report.warnings.append(
                    f"Reel '{rid}' supersedes '{m.supersedes}', which is not present."
                )

        # 4. Source concept references
        for sid, src in self.sources.items():
            for cid in (*src.introduces_concepts, *src.requires_concepts):
                if cid not in self.concepts:
                    report.warnings.append(
                        f"Source '{sid}' mentions concept '{cid}' which is not yet in data/concepts/."
                    )

        # 5. DAG acyclicity check
        if not nx.is_directed_acyclic_graph(self.graph):
            cycles = list(nx.simple_cycles(self.graph))
            for cycle in cycles[:5]:
                report.errors.append(
                    f"Prerequisite cycle detected: {' -> '.join(cycle + [cycle[0]])}"
                )

        return report

    def topological_order(self) -> list[str]:
        """Return concept IDs ordered from foundational prerequisites to advanced."""
        return [n for n in nx.topological_sort(self.graph) if n in self.concepts]

    def learning_path_to(self, target_concept_id: str) -> list[str]:
        """Return ordered prerequisite chain culminating in target_concept_id."""
        if target_concept_id not in self.concepts:
            raise KeyError(f"Unknown concept: {target_concept_id}")
        ancestors = nx.ancestors(self.graph, target_concept_id)
        sub = self.graph.subgraph(ancestors | {target_concept_id})
        return [n for n in nx.topological_sort(sub) if n in self.concepts]

    def required_prerequisites_met(self, concept_id: str, profile: UserProfile) -> bool:
        """Check whether all REQUIRED prerequisites are understood or mastered."""
        concept = self.concepts[concept_id]
        satisfied = {MasteryStatus.UNDERSTOOD, MasteryStatus.MASTERED}
        for edge in concept.prerequisites:
            if edge.strength != PrerequisiteStrength.REQUIRED:
                continue
            m = profile.mastery.get(edge.concept_id)
            if m is None or m.status not in satisfied:
                return False
        return True

    def frontier_concepts(self, profile: UserProfile) -> list[str]:
        """Concepts in user's domains that are not yet mastered and have required prereqs met."""
        allowed_domains = set(profile.interests)
        frontier: list[str] = []
        for cid in self.topological_order():
            concept = self.concepts[cid]
            if allowed_domains and not (set(concept.domain_ids) & allowed_domains):
                continue
            m = profile.mastery.get(cid)
            if m and m.status == MasteryStatus.MASTERED:
                continue
            if self.required_prerequisites_met(cid, profile):
                frontier.append(cid)
        return frontier

    def to_ui_dict(self, profile: UserProfile | None = None) -> dict:
        """Serializable representation of the graph + mastery for Part 2 UX."""
        nodes = []
        for cid in self.topological_order():
            c = self.concepts[cid]
            mastery = profile.mastery.get(cid) if profile else None
            nodes.append(
                {
                    "id": c.id,
                    "title": c.title,
                    "one_liner": c.one_liner,
                    "domain_ids": c.domain_ids,
                    "tags": c.tags,
                    "tiers": {t.value: rids for t, rids in c.reels.items()},
                    "status": mastery.status.value if mastery else MasteryStatus.UNSEEN.value,
                    "highest_tier": (
                        mastery.highest_tier.value
                        if mastery and mastery.highest_tier
                        else None
                    ),
                }
            )
        edges = [
            {
                "from": u,
                "to": v,
                "strength": data.get("strength", PrerequisiteStrength.REQUIRED.value),
            }
            for u, v, data in self.graph.edges(data=True)
            if u in self.concepts and v in self.concepts
        ]
        return {"nodes": nodes, "edges": edges}
