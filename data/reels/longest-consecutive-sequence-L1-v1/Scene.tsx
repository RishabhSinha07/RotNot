import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def longest_consecutive(nums: list[int]) -> int:",
  "    num_set = set(nums)",
  "    best = 0",
  "    for n in num_set:",
  "        if (n - 1) not in num_set:",
  "            length = 1",
  "            while (n + length) in num_set:",
  "                length += 1",
  "            best = max(best, length)",
  "    return best",
];

const CONFIG: DsaReelConfig = {
  title: "Longest Consecutive",
  lcNumber: "128",
  patternTag: "SEQUENCE START",
  creditFallback: "LeetCode #128 · Longest Consecutive Sequence (HashSet Start)",
  problemText: (
    <>
      Given an unsorted integer array <code style={{ color: "#FCD34D" }}>nums</code>, return the length of the longest consecutive elements sequence in{" "}
      <code style={{ color: "#86EFAC" }}>O(n)</code> time.
    </>
  ),
  exampleHeader: "EXAMPLE · [100, 4, 200, 1, 3, 2]",
  exampleItems: [100, 4, 200, 1, 3, 2],
  exampleHighlightIndices: [1, 3, 4, 5],
  exampleResultText: "Consecutive streak [1, 2, 3, 4]  →  length 4",
  constraints: ["Must run in O(n) — no sorting", "Duplicates may appear in input"],
  intuitionBadge: "TRUE START NODE INTUITION",
  bruteTitle: "SORT FIRST",
  bruteComplexity: "O(n log n)",
  bruteDesc: "Sorting makes streaks adjacent, but breaks the required O(n) linear time constraint.",
  insightEyebrow: "ONLY COUNT FROM TRUE SEQUENCE STARTS",
  insightFormula: "if (n − 1) not in num_set:",
  insightDesc: (
    <>
      If <strong>n − 1</strong> exists, n is in the middle of a streak — <strong>skip it</strong>. Expand upward only from real starts!
    </>
  ),
  insightCallout: "Each number is visited at most twice → O(n)",
  optimalTitle: "HASHSET + START-NODE GUARD",
  optimalComplexity: "O(n)",
  optimalDesc: (
    <>
      Even with a <code>while</code> inside a <code>for</code>, the inner loop runs at most <strong>n total steps</strong> across the entire run.
    </>
  ),
  arrayLabel: "num_set",
  traceItems: [100, 4, 200, 1, 3, 2],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: -1, formulaText: "build set", storeLabel: "best =", storeItems: [{ text: "0" }], status: "Load all numbers into HashSet for O(1) lookup" },
    { line: 8, p1: 0, formulaText: "99 absent → start", storeLabel: "best =", storeItems: [{ text: "100 (len 1)", highlight: "gold" }, { text: "best: 1" }], status: "n=100: 99 not in set → streak 1 → best=1" },
    { line: 4, p1: 1, badIndices: [1], formulaText: "3 in set → SKIP!", storeLabel: "best =", storeItems: [{ text: "skip 4", highlight: "red" }, { text: "best: 1" }], status: "n=4: 3 IS in set → not a start → skip!" },
    { line: 8, p1: 2, formulaText: "199 absent → start", storeLabel: "best =", storeItems: [{ text: "200 (len 1)", highlight: "gold" }, { text: "best: 1" }], status: "n=200: 199 not in set → streak 1 → best=1" },
    { line: 6, p1: 3, hitIndices: [3, 5], formulaText: "0 absent → START!", storeLabel: "streak =", storeItems: [{ text: "1→2", highlight: "green" }], status: "n=1: 0 absent → walk 1 → 2..." },
    { line: 6, p1: 3, hitIndices: [1, 3, 4, 5], formulaText: "1→2→3→4!", storeLabel: "streak =", storeItems: [{ text: "1→2→3→4", highlight: "green" }, { text: "best: 4", highlight: "gold" }], status: "Continue 3 → 4 (5 absent) → best = 4!" },
    { line: 4, p1: 4, badIndices: [4, 5], formulaText: "skip 3 & 2", storeLabel: "best =", storeItems: [{ text: "skip 3, 2", highlight: "red" }, { text: "best: 4", highlight: "green" }], status: "n=3 (2 in set) & n=2 (1 in set) → both skipped" },
    { line: 9, hitIndices: [1, 3, 4, 5], formulaText: "return 4", storeLabel: "return =", storeItems: [{ text: "length = 4", highlight: "green" }], status: "Return best = 4 in true O(n) time!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Each item counted once",
  spaceComplexity: "O(n)",
  spaceSub: "HashSet of unique values",
  triggerHeadline: (
    <>
      Unsorted streaks + O(n) required? → <span style={{ color: "#86EFAC" }}>HashSet Start Guard</span>
    </>
  ),
  triggerBullets: [
    "Iterate over num_set (not nums) so duplicate inputs never re-trigger the same streak.",
    "Guarding on (n - 1) not in num_set prevents nested O(n²) work completely.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
