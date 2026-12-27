import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def top_k_frequent(nums: list[int], k: int) -> list[int]:",
  "    count: dict[int, int] = {}",
  "    for n in nums:",
  "        count[n] = count.get(n, 0) + 1",
  "    buckets: list[list[int]] = [[] for _ in range(len(nums) + 1)]",
  "    for n, freq in count.items():",
  "        buckets[freq].append(n)",
  "    res: list[int] = []",
  "    for freq in range(len(buckets) - 1, 0, -1):",
  "        for n in buckets[freq]:",
  "            res.append(n)",
  "            if len(res) == k: return res",
];

const CONFIG: DsaReelConfig = {
  title: "Top K Frequent Elements",
  lcNumber: "347",
  patternTag: "BUCKET SORT",
  creditFallback: "LeetCode #347 · Top K Frequent Elements (Bucket Sort)",
  problemText: (
    <>
      Given an integer array <code style={{ color: "#FCD34D" }}>nums</code> and an integer{" "}
      <code style={{ color: "#FCD34D" }}>k</code>, return the <code style={{ color: "#86EFAC" }}>k</code> most frequent elements in better than{" "}
      <code style={{ color: "#7DD3FC" }}>O(n log n)</code> time.
    </>
  ),
  exampleHeader: "EXAMPLE · nums = [1, 1, 1, 2, 2, 3], k = 2",
  exampleItems: [1, 1, 1, 2, 2, 3],
  exampleHighlightIndices: [0, 1, 2, 3, 4],
  exampleResultText: "1 (3×) and 2 (2×)  →  return [1, 2]",
  constraints: ["Max frequency ≤ len(nums)", "Answer is guaranteed unique"],
  intuitionBadge: "FREQUENCY BUCKET SORT",
  bruteTitle: "SORT OR MIN-HEAP",
  bruteComplexity: "O(n log n) / O(n log k)",
  bruteDesc: "Sorting counts takes O(n log n); a size-k heap improves to O(n log k) — still not linear.",
  insightEyebrow: "BOUNDED FREQUENCY [1 .. N]",
  insightFormula: "buckets[freq].append(num)",
  insightDesc: (
    <>
      No number can appear more than <strong>N times</strong> — use frequency directly as an <strong>array index</strong>!
    </>
  ),
  insightCallout: "Walk buckets right-to-left → stop at k items",
  optimalTitle: "LINEAR BUCKET SORT",
  optimalComplexity: "O(n)",
  optimalDesc: (
    <>
      Count in O(n), drop into buckets in O(n), scan downward in O(n) — true <strong>O(n)</strong> total time.
    </>
  ),
  arrayLabel: "buckets[freq] (index = count)",
  traceItems: ["—", "[]", "[]", "[]", "[]", "[]", "[]"],
  codeLines: CODE_LINES,
  trace: [
    { line: 3, p1: -1, formulaText: "count nums", storeLabel: "count =", storeItems: [{ text: "1: 3", highlight: "gold" }, { text: "2: 2", highlight: "cyan" }, { text: "3: 1" }], status: "Pass 1: Count frequencies {1:3, 2:2, 3:1}" },
    { line: 6, p1: 3, p1Label: "f=3", overrideValues: ["—", "[]", "[]", "[1]", "[]", "[]", "[]"], formulaText: "buckets[3] ← 1", storeLabel: "count =", storeItems: [{ text: "1: 3", highlight: "gold" }, { text: "2: 2" }, { text: "3: 1" }], status: "Place 1 into bucket index 3" },
    { line: 6, p1: 2, p1Label: "f=2", overrideValues: ["—", "[]", "[2]", "[1]", "[]", "[]", "[]"], formulaText: "buckets[2] ← 2", storeLabel: "count =", storeItems: [{ text: "1: 3" }, { text: "2: 2", highlight: "gold" }, { text: "3: 1" }], status: "Place 2 into bucket index 2" },
    { line: 6, p1: 1, p1Label: "f=1", overrideValues: ["—", "[3]", "[2]", "[1]", "[]", "[]", "[]"], formulaText: "buckets[1] ← 3", storeLabel: "count =", storeItems: [{ text: "1: 3" }, { text: "2: 2" }, { text: "3: 1", highlight: "gold" }], status: "Place 3 into bucket index 1" },
    { line: 8, p2: 4, p2Label: "scan", overrideValues: ["—", "[3]", "[2]", "[1]", "[]", "[]", "[]"], formulaText: "6→4 empty", storeLabel: "res =", storeItems: [], status: "Scan backward: buckets 6, 5, 4 are empty" },
    { line: 10, p2: 3, p2Label: "scan", hitIndices: [3], overrideValues: ["—", "[3]", "[2]", "[1]", "[]", "[]", "[]"], formulaText: "collect 1", storeLabel: "res =", storeItems: [{ text: "1", highlight: "green" }], status: "Bucket 3 has 1 → res = [1] (len 1 < 2)" },
    { line: 11, p2: 2, p2Label: "scan", hitIndices: [2, 3], overrideValues: ["—", "[3]", "[2]", "[1]", "[]", "[]", "[]"], formulaText: "len(res)==2!", storeLabel: "res =", storeItems: [{ text: "1", highlight: "green" }, { text: "2", highlight: "green" }], status: "Bucket 2 has 2 → len(res)==k → return [1, 2]!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "True linear bucket sort",
  spaceComplexity: "O(n)",
  spaceSub: "Count map + n+1 buckets",
  triggerHeadline: (
    <>
      Top-K by bounded frequency [1..N]? → <span style={{ color: "#86EFAC" }}>Bucket Sort</span>
    </>
  ),
  triggerBullets: [
    "Whenever keys/frequencies are bounded by N, an index array replaces O(n log k) heap sorting.",
    "For streaming or unbounded weights, fall back to a size-k min-heap.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
