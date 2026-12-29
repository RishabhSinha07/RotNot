import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def find_min(nums: list[int]) -> int:",
  "    lo, hi = 0, len(nums) - 1",
  "    while lo < hi:",
  "        mid = (lo + hi) // 2",
  "        if nums[mid] > nums[hi]:",
  "            lo = mid + 1  # cliff is strictly right",
  "        else:",
  "            hi = mid      # mid could be the min",
  "    return nums[lo]",
];

const CONFIG: DsaReelConfig = {
  title: "Min in Rotated Array",
  lcNumber: "153",
  patternTag: "ROTATED BINARY SEARCH",
  creditFallback: "LeetCode #153 · Find Minimum in Rotated Sorted Array",
  problemText: (
    <>
      A strictly sorted unique array <code style={{ color: "#FCD34D" }}>nums</code> was rotated at an unknown pivot. Return the{" "}
      <strong>minimum element</strong> in <code style={{ color: "#86EFAC" }}>O(log n)</code> time.
    </>
  ),
  exampleHeader: "EXAMPLE · nums = [4, 5, 6, 7, 0, 1, 2]",
  exampleItems: [4, 5, 6, 7, 0, 1, 2],
  exampleHighlightIndices: [4],
  exampleResultText: "Cliff drops 7 → 0  →  return 0",
  constraints: ["All elements are unique", "May be rotated 0 to n times"],
  intuitionBadge: "ALWAYS COMPARE nums[mid] WITH nums[hi]",
  bruteTitle: "LINEAR SCAN FOR MIN",
  bruteComplexity: "O(n)",
  bruteDesc: "Calling min(nums) visits every element and ignores the two sorted ramps.",
  insightEyebrow: "WHICH RAMP IS MID ON?",
  insightFormula: "nums[mid] > nums[hi]  →  lo = mid + 1",
  insightDesc: (
    <>
      If <code style={{ color: "#FCD34D" }}>mid &gt; hi</code>, mid is on the high left ramp so the drop is to its right. Otherwise mid is on the low ramp (keep <code style={{ color: "#7DD3FC" }}>hi = mid</code>).
    </>
  ),
  insightCallout: "Works even if the array wasn't rotated at all!",
  optimalTitle: "PIVOT CLIFF BINARY SEARCH",
  optimalComplexity: "O(log n)",
  optimalDesc: (
    <>
      Zero special cases — <code style={{ color: "#86EFAC" }}>lo == hi</code> always converges straight onto the global minimum.
    </>
  ),
  arrayLabel: "rotated nums[]",
  traceItems: [4, 5, 6, 7, 0, 1, 2],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: 0, p1Label: "lo", p2: 6, p2Label: "hi", formulaText: "range [0..6]", storeLabel: "hi val =", storeItems: [{ text: "2", highlight: "cyan" }], status: "Two sorted ramps [4,5,6,7] and [0,1,2]" },
    { line: 4, p1: 0, p1Label: "lo", anchor: 3, anchorLabel: "mid", p2: 6, p2Label: "hi", formulaText: "nums[3]=7 > nums[6]=2", storeLabel: "ramp =", storeItems: [{ text: "left ramp → right", highlight: "gold" }], status: "7 > 2: mid is on high ramp → cliff must be right!" },
    { line: 5, p1: 4, p1Label: "lo", p2: 6, p2Label: "hi", badIndices: [0, 1, 2, 3], formulaText: "lo = 3 + 1 = 4", storeLabel: "range =", storeItems: [{ text: "[4..6]", highlight: "cyan" }], status: "Discard [0..3] → search [0, 1, 2]" },
    { line: 7, p1: 4, p1Label: "lo", anchor: 5, anchorLabel: "mid", p2: 6, p2Label: "hi", formulaText: "nums[5]=1 ≤ nums[6]=2", storeLabel: "ramp =", storeItems: [{ text: "hi = mid = 5", highlight: "cyan" }], status: "1 ≤ 2: mid is on low ramp → hi = 5" },
    { line: 7, p1: 4, p1Label: "lo", anchor: 4, anchorLabel: "mid", p2: 5, p2Label: "hi", hitIndices: [4], formulaText: "nums[4]=0 ≤ nums[5]=1", storeLabel: "ramp =", storeItems: [{ text: "hi = 4 (lo==hi)", highlight: "green" }], status: "0 ≤ 1: hi = 4 → lo == hi, loop ends!" },
    { line: 8, hitIndices: [4], formulaText: "nums[4] = 0", storeLabel: "return =", storeItems: [{ text: "0", highlight: "green" }], status: "Return nums[4] = 0 in O(log n) time!", done: true },
  ],
  timeComplexity: "O(log n)",
  timeSub: "Halves search window each step",
  spaceComplexity: "O(1)",
  spaceSub: "Three integer pointers",
  triggerHeadline: (
    <>
      Pivot / minimum in rotated sorted array? → <span style={{ color: "#86EFAC" }}>Compare mid vs hi</span>
    </>
  ),
  triggerBullets: [
    "Compare `nums[mid]` against `nums[hi]` (NOT `nums[lo]`) so unrotated arrays work with zero extra branches.",
    "Use `hi = mid` (not `mid - 1`) because `mid` itself might be the minimum.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
