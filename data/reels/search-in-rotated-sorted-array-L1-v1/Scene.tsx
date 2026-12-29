import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def search(nums: list[int], target: int) -> int:",
  "    lo, hi = 0, len(nums) - 1",
  "    while lo <= hi:",
  "        mid = (lo + hi) // 2",
  "        if nums[mid] == target: return mid",
  "        if nums[lo] <= nums[mid]:   # left half sorted",
  "            if nums[lo] <= target < nums[mid]: hi = mid - 1",
  "            else: lo = mid + 1",
  "        else:                       # right half sorted",
  "            if nums[mid] < target <= nums[hi]: lo = mid + 1",
  "            else: hi = mid - 1",
  "    return -1",
];

const CONFIG: DsaReelConfig = {
  title: "Search Rotated Array",
  lcNumber: "33",
  patternTag: "SORTED-HALF BINARY SEARCH",
  creditFallback: "LeetCode #33 · Search in Rotated Sorted Array",
  problemText: (
    <>
      Given a rotated sorted unique array <code style={{ color: "#FCD34D" }}>nums</code> and{" "}
      <code style={{ color: "#7DD3FC" }}>target</code>, return its index in{" "}
      <code style={{ color: "#86EFAC" }}>O(log n)</code> (or <code style={{ color: "#FDA4AF" }}>-1</code>).
    </>
  ),
  exampleHeader: "EXAMPLE · nums = [4, 5, 6, 7, 0, 1, 2], target = 0",
  exampleItems: [4, 5, 6, 7, 0, 1, 2],
  exampleHighlightIndices: [4],
  exampleResultText: "nums[4] == 0  →  return 4",
  constraints: ["Distinct integers", "Must run in O(log n) time"],
  intuitionBadge: "ONE HALF IS ALWAYS CLEANLY SORTED",
  bruteTitle: "LINEAR SCAN",
  bruteComplexity: "O(n)",
  bruteDesc: "Checking elements one by one fails the required O(log n) complexity.",
  insightEyebrow: "TWO-QUESTION DECISION AT EVERY MID",
  insightFormula: "1) Which half is sorted?  2) Is target inside?",
  insightDesc: (
    <>
      At any midpoint, either <code style={{ color: "#FCD34D" }}>[lo..mid]</code> or <code style={{ color: "#7DD3FC" }}>[mid..hi]</code> has no cliff — test target against that sorted half!
    </>
  ),
  insightCallout: "Inside sorted half → keep it  |  Else → jump across",
  optimalTitle: "SINGLE-PASS ROTATED SEARCH",
  optimalComplexity: "O(log n)",
  optimalDesc: (
    <>
      No need to find the pivot first — every midpoint cleanly eliminates half the array in <strong>one loop</strong>.
    </>
  ),
  arrayLabel: "nums[] (target = 0)",
  traceItems: [4, 5, 6, 7, 0, 1, 2],
  codeLines: CODE_LINES,
  trace: [
    { line: 5, p1: 0, p1Label: "lo", anchor: 3, anchorLabel: "mid", p2: 6, p2Label: "hi", formulaText: "4 ≤ 7 → left sorted", storeLabel: "check =", storeItems: [{ text: "0 ∈ [4..7)? No", highlight: "red" }], status: "mid=3 (7): left [4..7] sorted, 0 NOT inside → go right" },
    { line: 7, p1: 4, p1Label: "lo", p2: 6, p2Label: "hi", badIndices: [0, 1, 2, 3], formulaText: "lo = 3 + 1 = 4", storeLabel: "range =", storeItems: [{ text: "[4..6]", highlight: "cyan" }], status: "Discard left half [0..3] → search [0, 1, 2]" },
    { line: 6, p1: 4, p1Label: "lo", anchor: 5, anchorLabel: "mid", p2: 6, p2Label: "hi", formulaText: "0 ≤ 1 → left sorted", storeLabel: "check =", storeItems: [{ text: "0 ∈ [0..1)? Yes!", highlight: "green" }], status: "mid=5 (1): left [0..1] sorted, 0 IS inside → hi = 4" },
    { line: 4, p1: 4, p1Label: "lo", anchor: 4, anchorLabel: "mid", p2: 4, p2Label: "hi", hitIndices: [4], formulaText: "nums[4] == 0 ✓", storeLabel: "return =", storeItems: [{ text: "4", highlight: "green" }], status: "mid=4 hits target 0 → return index 4!", done: true },
  ],
  timeComplexity: "O(log n)",
  timeSub: "Eliminates half each iteration",
  spaceComplexity: "O(1)",
  spaceSub: "Iterative pointers only",
  triggerHeadline: (
    <>
      Target in rotated sorted array? → <span style={{ color: "#86EFAC" }}>Sorted Half First</span>
    </>
  ),
  triggerBullets: [
    "Use `nums[lo] <= nums[mid]` (less-or-equal!) so 2-element ranges where lo == mid work cleanly.",
    "Never guess about the unsorted half — test membership ONLY on the guaranteed sorted half.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
