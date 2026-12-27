import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def group_anagrams(strs: list[str]) -> list[list[str]]:",
  "    groups = defaultdict(list)",
  "    for word in strs:",
  "        counts = [0] * 26",
  "        for ch in word:",
  "            counts[ord(ch) - ord('a')] += 1",
  "        groups[tuple(counts)].append(word)",
  "    return list(groups.values())",
];

const CONFIG: DsaReelConfig = {
  title: "Group Anagrams",
  lcNumber: "49",
  patternTag: "CANONICAL KEY",
  creditFallback: "LeetCode #49 · Group Anagrams (Canonical Key Pattern)",
  problemText: (
    <>
      Given an array of strings <code style={{ color: "#FCD34D" }}>strs</code>, group all anagrams together into sublists in any order.
    </>
  ),
  exampleHeader: 'EXAMPLE · ["eat", "tea", "tan", "ate", "nat"]',
  exampleItems: ["eat", "tea", "tan", "ate", "nat"],
  exampleHighlightIndices: [0, 1, 3],
  exampleResultText: '[["eat", "tea", "ate"], ["tan", "nat"]]',
  constraints: ["Lowercase a–z (26 letters)", "Tuple key must be hashable"],
  intuitionBadge: "CANONICAL SIGNATURE KEY",
  bruteTitle: "SORT EVERY WORD AS KEY",
  bruteComplexity: "O(n · k log k)",
  bruteDesc: "Sorting each word of length k works, but pays an extra log k factor on every single string.",
  insightEyebrow: "SAME LETTERS → IDENTICAL TUPLE KEY",
  insightFormula: "key = tuple(counts[26])",
  insightDesc: (
    <>
      Count each word's 26 letter frequencies in <strong>O(k)</strong> and freeze as an immutable <strong>tuple</strong> key.
    </>
  ),
  insightCallout: '"eat", "tea", "ate" → identical (1a, 1e, 1t) bucket',
  optimalTitle: "COUNT-TUPLE HASHMAP",
  optimalComplexity: "O(n · k)",
  optimalDesc: (
    <>
      Every anagram hashes directly into its family list in linear time — zero sorting required.
    </>
  ),
  arrayLabel: "strs",
  traceItems: ["eat", "tea", "tan", "ate", "nat"],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: -1, formulaText: "init groups", storeLabel: "groups =", storeItems: [], status: "Create defaultdict(list) for anagram buckets" },
    { line: 6, p1: 0, formulaText: "key = (a1,e1,t1)", storeLabel: "groups =", storeItems: [{ text: "aet:[eat]", highlight: "gold" }], status: '"eat" → key (a1,e1,t1) → new bucket' },
    { line: 6, p1: 1, hitIndices: [0, 1], formulaText: "key = (a1,e1,t1)", storeLabel: "groups =", storeItems: [{ text: "aet:[eat,tea]", highlight: "green" }], status: '"tea" → same key → joins [eat, tea]' },
    { line: 6, p1: 2, formulaText: "key = (a1,n1,t1)", storeLabel: "groups =", storeItems: [{ text: "aet:[eat,tea]" }, { text: "ant:[tan]", highlight: "gold" }], status: '"tan" → key (a1,n1,t1) → new bucket' },
    { line: 6, p1: 3, hitIndices: [0, 1, 3], formulaText: "key = (a1,e1,t1)", storeLabel: "groups =", storeItems: [{ text: "aet:[eat,tea,ate]", highlight: "green" }, { text: "ant:[tan]" }], status: '"ate" → joins [eat, tea, ate]' },
    { line: 6, p1: 4, hitIndices: [2, 4], formulaText: "key = (a1,n1,t1)", storeLabel: "groups =", storeItems: [{ text: "aet:[eat,tea,ate]" }, { text: "ant:[tan,nat]", highlight: "green" }], status: '"nat" → joins [tan, nat]' },
    { line: 7, hitIndices: [0, 1, 2, 3, 4], formulaText: "2 groups", storeLabel: "return =", storeItems: [{ text: "[eat,tea,ate]", highlight: "green" }, { text: "[tan,nat]", highlight: "green" }], status: "Return list(groups.values()) in O(n · k)!", done: true },
  ],
  timeComplexity: "O(n · k)",
  timeSub: "n words × k max length",
  spaceComplexity: "O(n · k)",
  spaceSub: "Grouped strings + keys",
  triggerHeadline: (
    <>
      Cluster equivalent items together? → <span style={{ color: "#86EFAC" }}>Canonical Key + Map</span>
    </>
  ),
  triggerBullets: [
    "In Python, lists aren't hashable — always wrap the 26-slot count array in tuple(counts).",
    "Counting beats per-word sorting whenever alphabet size is bounded (a–z).",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
