import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def search(nums: list[int], target: int) -> int:",
  "    lo, hi = 0, len(nums) - 1",
  "    while lo <= hi:",
  "        mid = lo + (hi - lo) // 2",
  "        if nums[mid] == target:",
  "            return mid",
  "        elif nums[mid] < target:",
  "            lo = mid + 1",
  "        else:",
  "            hi = mid - 1",
  "    return -1",
];

const CONFIG: DsaReelConfig = {
  title: "Binary Search",
  lcNumber: "704",
  patternTag: "CLOSED INTERVAL [lo, hi]",
  creditFallback: "LeetCode #704 · Binary Search",
  problemText: (
    <>
      Given sorted integers <code style={{ color: "#FCD34D" }}>nums</code> and{" "}
      <code style={{ color: "#7DD3FC" }}>target</code>, return its index in{" "}
      <code style={{ color: "#86EFAC" }}>O(log n)</code> time, or <code style={{ color: "#FDA4AF" }}>-1</code> if not found.
    </>
  ),
  exampleHeader: "EXAMPLE · nums = [-1, 0, 3, 5, 9, 12], target = 9",
  exampleItems: [-1, 0, 3, 5, 9, 12],
  exampleHighlightIndices: [4],
  exampleResultText: "nums[4] == 9  →  return 4",
  constraints: ["Strictly ascending order", "Required time: O(log n)"],
  intuitionBadge: "ONE INVARIANT · ZERO OFF-BY-ONE BUGS",
  bruteTitle: "LINEAR SCAN",
  bruteComplexity: "O(n)",
  bruteDesc: "Scanning left to right ignores sorted order and fails the O(log n) constraint.",
  insightEyebrow: "LOCK THE CLOSED INTERVAL [lo, hi]",
  insightFormula: "while lo <= hi  →  mid ± 1",
  insightDesc: (
    <>
      Both <code style={{ color: "#FCD34D" }}>lo</code> and <code style={{ color: "#7DD3FC" }}>hi</code> are valid candidates. Since <code style={{ color: "#C084FC" }}>mid</code> is just tested, always exclude it!
    </>
  ),
  insightCallout: "Too small → lo = mid + 1  |  Too big → hi = mid - 1",
  optimalTitle: "STRICT HALVING INVARIANT",
  optimalComplexity: "O(log n)",
  optimalDesc: (
    <>
      Every iteration shrinks the search range by half and strictly progresses — infinite loops are impossible.
    </>
  ),
  arrayLabel: "nums[] (target = 9)",
  traceItems: [-1, 0, 3, 5, 9, 12],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: 0, p1Label: "lo", p2: 5, p2Label: "hi", formulaText: "range [0..5]", storeLabel: "mid =", storeItems: [{ text: "init" }], status: "Closed search range [0, 5] covers all 6 elements" },
    { line: 3, p1: 0, p1Label: "lo", anchor: 2, anchorLabel: "mid", p2: 5, p2Label: "hi", formulaText: "mid = 2 (val 3)", storeLabel: "check =", storeItems: [{ text: "3 < 9", highlight: "gold" }], status: "Check nums[2] = 3: smaller than target 9" },
    { line: 7, p1: 3, p1Label: "lo", p2: 5, p2Label: "hi", badIndices: [0, 1, 2], formulaText: "lo = mid + 1 = 3", storeLabel: "range =", storeItems: [{ text: "[3..5]", highlight: "cyan" }], status: "Discard left half [0..2] forever → lo = 3" },
    { line: 3, p1: 3, p1Label: "lo", anchor: 4, anchorLabel: "mid", p2: 5, p2Label: "hi", formulaText: "mid = 4 (val 9)", storeLabel: "check =", storeItems: [{ text: "9 == 9 ✓", highlight: "green" }], status: "Mid = 3 + (5 − 3) // 2 = 4 → nums[4] is 9!" },
    { line: 5, hitIndices: [4], formulaText: "found at idx 4!", storeLabel: "return =", storeItems: [{ text: "4", highlight: "green" }], status: "Return 4 in just 2 comparisons — O(log n)!", done: true },
  ],
  timeComplexity: "O(log n)",
  timeSub: "Search space halves each step",
  spaceComplexity: "O(1)",
  spaceSub: "Iterative lo, hi, mid",
  triggerHeadline: (
    <>
      Sorted lookup in O(log n)? → <span style={{ color: "#86EFAC" }}>Closed [lo, hi] + mid ± 1</span>
    </>
  ),
  triggerBullets: [
    "Keep lo <= hi and ALWAYS move to mid + 1 or mid - 1 to guarantee termination.",
    "Use `lo + (hi - lo) // 2` as a clean habit (overflow-safe in typed languages).",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
