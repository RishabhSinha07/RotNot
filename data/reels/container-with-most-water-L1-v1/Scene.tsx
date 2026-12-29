import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def max_area(height: list[int]) -> int:",
  "    l, r, best = 0, len(height) - 1, 0",
  "    while l < r:",
  "        area = min(height[l], height[r]) * (r - l)",
  "        best = max(best, area)",
  "        if height[l] < height[r]:",
  "            l += 1",
  "        else:",
  "            r -= 1",
  "    return best",
];

const CONFIG: DsaReelConfig = {
  title: "Container With Most Water",
  lcNumber: "11",
  patternTag: "GREEDY TWO POINTERS",
  creditFallback: "LeetCode #11 · Container With Most Water",
  problemText: (
    <>
      Given vertical wall heights <code style={{ color: "#FCD34D" }}>height</code>, pick two lines that hold the{" "}
      <strong>maximum water area</strong>: <code style={{ color: "#86EFAC" }}>min(h[l], h[r]) × (r − l)</code>.
    </>
  ),
  exampleHeader: "EXAMPLE · height = [1, 8, 6, 2, 5, 4, 8]",
  exampleItems: [1, 8, 6, 2, 5, 4, 8],
  exampleHighlightIndices: [1, 6],
  exampleResultText: "min(8, 8) × (6 − 1) = 40 max area",
  constraints: ["Water spills over shorter wall", "Cannot slant the container"],
  intuitionBadge: "ALWAYS MOVE THE SHORTER WALL",
  bruteTitle: "ALL WALL PAIRS",
  bruteComplexity: "O(n²)",
  bruteDesc: "Testing every (l, r) pair checks n(n−1)/2 rectangles — too slow for 10⁵ walls.",
  insightEyebrow: "WHY MOVING THE TALLER WALL NEVER HELPS",
  insightFormula: "area = min(h[L], h[R]) × (R − L)",
  insightDesc: (
    <>
      Width always shrinks by 1. Keeping the <strong>shorter wall</strong> freezes the height cap, so area can only drop.
    </>
  ),
  insightCallout: "h[L] < h[R] → L++   |   else → R--",
  optimalTitle: "WIDEST SPAN + ADVANCE BOTTLENECK",
  optimalComplexity: "O(n) / O(1)",
  optimalDesc: (
    <>
      Start at maximum width and discard the shorter wall each step — guaranteed to visit the optimal pair in <strong>one pass</strong>.
    </>
  ),
  arrayLabel: "height[]",
  traceItems: [1, 8, 6, 2, 5, 4, 8],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: 0, p1Label: "L", p2: 6, p2Label: "R", formulaText: "w = 6", storeLabel: "best =", storeItems: [{ text: "0" }], status: "Start at widest span: L=0 (h=1), R=6 (h=8)" },
    { line: 4, p1: 0, p1Label: "L", p2: 6, p2Label: "R", formulaText: "min(1,8)×6 = 6", storeLabel: "best =", storeItems: [{ text: "6", highlight: "gold" }], status: "Area = 1 × 6 = 6 → best = 6" },
    { line: 6, p1: 1, p1Label: "L", p2: 6, p2Label: "R", formulaText: "h[0] < h[6] → L++", storeLabel: "best =", storeItems: [{ text: "6" }], status: "Left wall is shorter (1 < 8) → advance L to 1" },
    { line: 4, p1: 1, p1Label: "L", p2: 6, p2Label: "R", hitIndices: [1, 6], formulaText: "min(8,8)×5 = 40!", storeLabel: "best =", storeItems: [{ text: "40", highlight: "green" }], status: "Both walls 8, width 5 → area = 40! New best!" },
    { line: 8, p1: 1, p1Label: "L", p2: 5, p2Label: "R", formulaText: "min(8,4)×4 = 16", storeLabel: "best =", storeItems: [{ text: "40", highlight: "green" }], status: "Move R inward (h=4): area = 16, best stays 40" },
    { line: 8, p1: 1, p1Label: "L", p2: 4, p2Label: "R", formulaText: "min(8,5)×3 = 15", storeLabel: "best =", storeItems: [{ text: "40", highlight: "green" }], status: "Remaining narrower spans stay ≤ 40" },
    { line: 9, hitIndices: [1, 6], formulaText: "max area = 40", storeLabel: "return =", storeItems: [{ text: "40", highlight: "green" }], status: "Return 40 in O(n) time and O(1) space!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Single inward convergence",
  spaceComplexity: "O(1)",
  spaceSub: "Just L, R, and best",
  triggerHeadline: (
    <>
      Maximize width × min(endpoints)? → <span style={{ color: "#86EFAC" }}>Advance Shorter Side</span>
    </>
  ),
  triggerBullets: [
    "Width decreases on every move, so keeping the limiting wall can never improve the answer.",
    "You never need to sort — index positions themselves define the width.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
