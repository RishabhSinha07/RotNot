import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def min_eating_speed(piles: list[int], h: int) -> int:",
  "    lo, hi = 1, max(piles)",
  "    while lo < hi:",
  "        mid = (lo + hi) // 2",
  "        hours = sum((p + mid - 1) // mid for p in piles)",
  "        if hours <= h:",
  "            hi = mid      # mid works; try slower",
  "        else:",
  "            lo = mid + 1  # too slow; must go faster",
  "    return lo",
];

const CONFIG: DsaReelConfig = {
  title: "Koko Eating Bananas",
  lcNumber: "875",
  patternTag: "BINARY SEARCH ON ANSWER",
  creditFallback: "LeetCode #875 · Koko Eating Bananas",
  problemText: (
    <>
      Given banana <code style={{ color: "#FCD34D" }}>piles</code> and <code style={{ color: "#7DD3FC" }}>h</code> hours, find the{" "}
      <strong>minimum eating speed k</strong> (bananas/hour) to finish every pile in ≤ h hours.
    </>
  ),
  exampleHeader: "EXAMPLE · piles = [3, 6, 7, 11], h = 8",
  exampleItems: [3, 6, 7, 11],
  exampleHighlightIndices: [0, 1, 2, 3],
  exampleResultText: "At k = 4: 1 + 2 + 2 + 3 = 8 hrs  →  return 4",
  constraints: ["Each pile takes ceil(p / k) hrs", "Return MINIMUM feasible speed k"],
  intuitionBadge: "SEARCH THE ANSWER SPACE [1..max(piles)]",
  bruteTitle: "TRY k = 1, 2, 3, ...",
  bruteComplexity: "O(n · M)",
  bruteDesc: "Testing every speed linearly times out when max(piles) reaches 10⁹.",
  insightEyebrow: "MONOTONIC PREDICATE: FALSE…FALSE, TRUE…TRUE",
  insightFormula: "hours(k) ≤ h  ?  hi = mid  :  lo = mid + 1",
  insightDesc: (
    <>
      Input isn't sorted — the <strong>feasibility of speed k</strong> is! Binary search the first <code style={{ color: "#86EFAC" }}>True</code>.
    </>
  ),
  insightCallout: "Fast integer ceiling: (p + k - 1) // k",
  optimalTitle: "ANSWER-SPACE BINARY SEARCH",
  optimalComplexity: "O(n log M)",
  optimalDesc: (
    <>
      Cuts 10⁹ candidate speeds down to <strong>30 checks</strong>, each taking a single O(n) pass over piles.
    </>
  ),
  arrayLabel: "candidate speed k ∈ [1..11] (h = 8)",
  traceItems: [1, 3, 4, 6, 8, 11],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: 0, p1Label: "lo", p2: 5, p2Label: "hi", formulaText: "k ∈ [1..11]", storeLabel: "piles =", storeItems: [{ text: "[3,6,7,11]", highlight: "cyan" }], status: "Search answer range lo=1 to hi=max(piles)=11" },
    { line: 4, p1: 0, p1Label: "lo", anchor: 3, anchorLabel: "mid", p2: 5, p2Label: "hi", formulaText: "k=6 → 1+1+2+2 = 6h ≤ 8", storeLabel: "feasible =", storeItems: [{ text: "6h ≤ 8 ✓", highlight: "green" }], status: "Test k=6: finishes in 6 hrs! Works → try slower" },
    { line: 6, p1: 0, p1Label: "lo", p2: 3, p2Label: "hi", formulaText: "hi = mid = 6", storeLabel: "range =", storeItems: [{ text: "[1..6]", highlight: "cyan" }], status: "Keep 6 as valid upper bound: hi = 6" },
    { line: 4, p1: 0, p1Label: "lo", anchor: 1, anchorLabel: "mid", p2: 3, p2Label: "hi", badIndices: [0, 1], formulaText: "k=3 → 1+2+3+4 = 10h > 8", storeLabel: "feasible =", storeItems: [{ text: "10h > 8 ✗", highlight: "red" }], status: "Test k=3: takes 10 hrs (too slow!) → lo = 4" },
    { line: 6, p1: 2, p1Label: "lo", anchor: 2, anchorLabel: "mid", p2: 3, p2Label: "hi", hitIndices: [2], formulaText: "k=4 → 1+2+2+3 = 8h ≤ 8", storeLabel: "feasible =", storeItems: [{ text: "8h ≤ 8 ✓", highlight: "green" }], status: "Test k=4: exact 8 hrs! Set hi = 4 → lo == hi" },
    { line: 9, hitIndices: [2], formulaText: "min speed k = 4", storeLabel: "return =", storeItems: [{ text: "4", highlight: "green" }], status: "Return lo = 4 in O(n log M) time!", done: true },
  ],
  timeComplexity: "O(n log M)",
  timeSub: "M = max(piles), O(n) check per step",
  spaceComplexity: "O(1)",
  spaceSub: "Constant extra variables",
  triggerHeadline: (
    <>
      "Minimize X such that feasible(X)"? → <span style={{ color: "#86EFAC" }}>Binary Search Answer</span>
    </>
  ),
  triggerBullets: [
    "Whenever feasibility flips monotonically (False → True), keep `hi = mid` on True and `lo = mid + 1` on False.",
    "Exact same pattern solves Ship Packages Within D Days and Split Array Largest Sum.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
