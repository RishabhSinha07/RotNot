import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def two_sum_sorted(nums: list[int], target: int) -> list[int]:",
  "    l, r = 0, len(nums) - 1",
  "    while l < r:",
  "        s = nums[l] + nums[r]",
  "        if s > target:",
  "            r -= 1",
  "        elif s < target:",
  "            l += 1",
  "        else:",
  "            return [l + 1, r + 1]",
];

const CONFIG: DsaReelConfig = {
  title: "Two Sum II",
  lcNumber: "167",
  patternTag: "INWARD TWO POINTERS",
  creditFallback: "LeetCode #167 · Two Sum II (Inward Two Pointers)",
  problemText: (
    <>
      Given a <strong>sorted</strong> array <code style={{ color: "#FCD34D" }}>nums</code> and{" "}
      <code style={{ color: "#7DD3FC" }}>target</code>, return the <strong>1-indexed</strong> positions of two elements that add to target using{" "}
      <code style={{ color: "#86EFAC" }}>O(1)</code> extra space.
    </>
  ),
  exampleHeader: "EXAMPLE · nums = [2, 7, 11, 15], target = 9",
  exampleItems: [2, 7, 11, 15],
  exampleHighlightIndices: [0, 1],
  exampleResultText: "2 + 7 = 9  →  return [1, 2]  (1-indexed)",
  constraints: ["Array is already sorted", "Must use O(1) extra space"],
  intuitionBadge: "SORTED STEERING · ZERO EXTRA MEMORY",
  bruteTitle: "HASH MAP (UNSORTED APPROACH)",
  bruteComplexity: "O(n) space",
  bruteDesc: "A dictionary solves unsorted Two Sum, but ignores sorted order and breaks the O(1) space rule.",
  insightEyebrow: "SORTED ORDER GIVES MONOTONIC STEERING",
  insightFormula: "s > target → R--   |   s < target → L++",
  insightDesc: (
    <>
      Start at both ends. Because values grow left to right, each comparison safely <strong>eliminates an entire row or column</strong>.
    </>
  ),
  insightCallout: "1 comparison kills 1 end → at most n steps",
  optimalTitle: "INWARD TWO POINTERS",
  optimalComplexity: "O(n) / O(1)",
  optimalDesc: (
    <>
      Left and right pointers walk inward until they hit <code style={{ color: "#86EFAC" }}>target</code> with zero extra memory.
    </>
  ),
  arrayLabel: "sorted nums (target = 9)",
  traceItems: [2, 7, 11, 15],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: 0, p1Label: "L", p2: 3, p2Label: "R", formulaText: "L=0, R=3", storeLabel: "sum =", storeItems: [{ text: "init" }], status: "Place L at start (2) and R at end (15)" },
    { line: 4, p1: 0, p1Label: "L", p2: 3, p2Label: "R", formulaText: "2 + 15 = 17 > 9", storeLabel: "sum =", storeItems: [{ text: "17 > 9", highlight: "red" }], status: "17 is too large → move R left to shrink sum" },
    { line: 5, p1: 0, p1Label: "L", p2: 2, p2Label: "R", formulaText: "r = 2 (val 11)", storeLabel: "sum =", storeItems: [{ text: "R → 2", highlight: "cyan" }], status: "Decrement R to index 2 (11)" },
    { line: 4, p1: 0, p1Label: "L", p2: 2, p2Label: "R", formulaText: "2 + 11 = 13 > 9", storeLabel: "sum =", storeItems: [{ text: "13 > 9", highlight: "red" }], status: "13 is still too large → move R left again" },
    { line: 5, p1: 0, p1Label: "L", p2: 1, p2Label: "R", formulaText: "r = 1 (val 7)", storeLabel: "sum =", storeItems: [{ text: "R → 1", highlight: "cyan" }], status: "Decrement R to index 1 (7)" },
    { line: 9, p1: 0, p1Label: "L", p2: 1, p2Label: "R", hitIndices: [0, 1], formulaText: "2 + 7 = 9 ✓", storeLabel: "return =", storeItems: [{ text: "[1, 2]", highlight: "green" }], status: "Exact match! Return 1-indexed [l+1, r+1] = [1, 2]", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Each pointer moves at most n steps",
  spaceComplexity: "O(1)",
  spaceSub: "Only two index integers",
  triggerHeadline: (
    <>
      Sorted array + pair target + O(1) space? → <span style={{ color: "#86EFAC" }}>Inward Two Pointers</span>
    </>
  ),
  triggerBullets: [
    "Sorted order turns an O(n) hash map into O(1) space because sum changes monotonically.",
    "Always watch for 1-indexed return requirements ([l + 1, r + 1]).",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
