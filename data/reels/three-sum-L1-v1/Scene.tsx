import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def three_sum(nums: list[int]) -> list[list[int]]:",
  "    nums.sort(); res = []",
  "    for i, a in enumerate(nums):",
  "        if i > 0 and a == nums[i - 1]: continue",
  "        l, r = i + 1, len(nums) - 1",
  "        while l < r:",
  "            s = a + nums[l] + nums[r]",
  "            if s > 0: r -= 1",
  "            elif s < 0: l += 1",
  "            else:",
  "                res.append([a, nums[l], nums[r]])",
  "                l += 1; r -= 1",
  "                while l < r and nums[l] == nums[l-1]: l += 1",
  "    return res",
];

const CONFIG: DsaReelConfig = {
  title: "3Sum",
  lcNumber: "15",
  patternTag: "SORT + TWO POINTERS",
  creditFallback: "LeetCode #15 · 3Sum (Sort + Fix Anchor + Two Pointers)",
  problemText: (
    <>
      Given <code style={{ color: "#FCD34D" }}>nums</code>, return all <strong>unique</strong> triplets{" "}
      <code style={{ color: "#86EFAC" }}>[nums[i], nums[j], nums[k]]</code> at distinct indices that sum to{" "}
      <code style={{ color: "#7DD3FC" }}>0</code>.
    </>
  ),
  exampleHeader: "EXAMPLE · nums = [-1, 0, 1, 2, -1, -4]",
  exampleItems: [-1, 0, 1, 2, -1, -4],
  exampleHighlightIndices: [0, 1, 2, 3, 4],
  exampleResultText: "return [[-1, -1, 2], [-1, 0, 1]]",
  constraints: ["No duplicate triplets allowed", "Distinct indices i ≠ j ≠ k"],
  intuitionBadge: "SORT + FIX ONE + TWO POINTERS",
  bruteTitle: "3 NESTED LOOPS",
  bruteComplexity: "O(n³)",
  bruteDesc: "Checking every triple takes O(n³) and requires awkward set deduplication to remove repeats.",
  insightEyebrow: "SORT FIRST → REDUCE 3SUM TO 2SUM",
  insightFormula: "Fix a  →  find L + R = −a",
  insightDesc: (
    <>
      Sorting puts duplicates <strong>side by side</strong> (easy skip) and lets <strong>L / R pointers</strong> steer the sum up or down.
    </>
  ),
  insightCallout: "sum < 0 → L++   |   sum > 0 → R--",
  optimalTitle: "ANCHOR + INWARD TWO POINTERS",
  optimalComplexity: "O(n²)",
  optimalDesc: (
    <>
      Sorting O(n log n) is dominated by the O(n) two-pointer scan per anchor — clean <strong>O(n²)</strong> total time.
    </>
  ),
  arrayLabel: "sorted nums",
  traceItems: [-4, -1, -1, 0, 1, 2],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, formulaText: "nums.sort()", storeLabel: "res =", storeItems: [], status: "Sort array first: [-4, -1, -1, 0, 1, 2]" },
    { line: 6, anchor: 0, anchorLabel: "a", p1: 1, p1Label: "L", p2: 5, p2Label: "R", formulaText: "-4-1+2 = -3 < 0", storeLabel: "res =", storeItems: [], status: "Anchor a=-4: max sum stays < 0 → move anchor" },
    { line: 6, anchor: 1, anchorLabel: "a", p1: 2, p1Label: "L", p2: 5, p2Label: "R", hitIndices: [1, 2, 5], formulaText: "-1-1+2 = 0 ✓", storeLabel: "res =", storeItems: [{ text: "[-1,-1,2]", highlight: "green" }], status: "a=-1, L=-1, R=2 → sum=0! Append [-1, -1, 2]" },
    { line: 11, anchor: 1, anchorLabel: "a", p1: 3, p1Label: "L", p2: 4, p2Label: "R", formulaText: "L=3(0), R=4(1)", storeLabel: "res =", storeItems: [{ text: "[-1,-1,2]" }], status: "Move both inward: L=3 (0), R=4 (1)" },
    { line: 10, anchor: 1, anchorLabel: "a", p1: 3, p1Label: "L", p2: 4, p2Label: "R", hitIndices: [1, 3, 4], formulaText: "-1+0+1 = 0 ✓", storeLabel: "res =", storeItems: [{ text: "[-1,-1,2]" }, { text: "[-1,0,1]", highlight: "green" }], status: "a=-1, L=0, R=1 → sum=0! Append [-1, 0, 1]" },
    { line: 3, anchor: 2, anchorLabel: "a", badIndices: [2], formulaText: "nums[2]==nums[1]", storeLabel: "res =", storeItems: [{ text: "skip dup a=-1", highlight: "red" }], status: "Next anchor is duplicate -1 → continue (skip!)" },
    { line: 13, hitIndices: [1, 2, 3, 4, 5], formulaText: "2 unique triplets", storeLabel: "return =", storeItems: [{ text: "[-1,-1,2]", highlight: "green" }, { text: "[-1,0,1]", highlight: "green" }], status: "Return [[-1, -1, 2], [-1, 0, 1]] in O(n²)!", done: true },
  ],
  timeComplexity: "O(n²)",
  timeSub: "Sort + O(n) scan per anchor",
  spaceComplexity: "O(1)",
  spaceSub: "Aux space (excl. sort/output)",
  triggerHeadline: (
    <>
      Unique k-Sum triplets? → <span style={{ color: "#86EFAC" }}>Sort + Anchor + 2-Pointers</span>
    </>
  ),
  triggerBullets: [
    "Skip duplicates in TWO places: identical anchors (a == nums[i-1]) AND identical L after a hit.",
    "Sorting unlocks monotonic steering (sum < 0 → L++, sum > 0 → R--) with zero HashSet dedup.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
