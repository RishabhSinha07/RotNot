import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def product_except_self(nums: list[int]) -> list[int]:",
  "    res = [1] * len(nums)",
  "    prefix = 1",
  "    for i in range(len(nums)):",
  "        res[i] = prefix",
  "        prefix *= nums[i]",
  "    suffix = 1",
  "    for i in range(len(nums) - 1, -1, -1):",
  "        res[i] *= suffix",
  "        suffix *= nums[i]",
  "    return res",
];

const CONFIG: DsaReelConfig = {
  title: "Product Except Self",
  lcNumber: "238",
  patternTag: "PREFIX / SUFFIX",
  creditFallback: "LeetCode #238 · Product of Array Except Self (Prefix/Suffix)",
  problemText: (
    <>
      Given <code style={{ color: "#FCD34D" }}>nums</code>, return <code style={{ color: "#86EFAC" }}>res</code> where{" "}
      <code style={{ color: "#86EFAC" }}>res[i]</code> is the product of all elements except{" "}
      <code style={{ color: "#FCD34D" }}>nums[i]</code> — in <code style={{ color: "#7DD3FC" }}>O(n)</code> without division.
    </>
  ),
  exampleHeader: "EXAMPLE · nums = [1, 2, 3, 4]",
  exampleItems: [1, 2, 3, 4],
  exampleHighlightIndices: [0, 1, 2, 3],
  exampleResultText: "return [24, 12, 8, 6]  (no division!)",
  constraints: ["Division is forbidden", "O(1) extra space (excl. output)"],
  intuitionBadge: "PREFIX × SUFFIX INTUITION",
  bruteTitle: "NESTED MULTIPLY / TOTAL ÷ X",
  bruteComplexity: "O(n²) / Banned",
  bruteDesc: "Multiplying all others per index is O(n²); dividing total product fails on zeros and is banned.",
  insightEyebrow: "SPLIT EVERY INDEX INTO LEFT × RIGHT",
  insightFormula: "res[i] = prefix(left) × suffix(right)",
  insightDesc: (
    <>
      Pass 1 sweeps <strong>left → right</strong> storing products before i. Pass 2 sweeps <strong>right → left</strong> multiplying products after i.
    </>
  ),
  insightCallout: "Reuse res[] in place → O(1) extra memory",
  optimalTitle: "TWO-PASS IN-PLACE ACCUMULATION",
  optimalComplexity: "O(n) time · O(1) aux",
  optimalDesc: (
    <>
      Two clean scalars (<strong>prefix</strong> and <strong>suffix</strong>) compute every answer with zero division.
    </>
  ),
  arrayLabel: "res[] (input nums = [1, 2, 3, 4])",
  traceItems: [1, 1, 1, 1],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: -1, overrideValues: [1, 1, 1, 1], formulaText: "prefix = 1", storeLabel: "running =", storeItems: [{ text: "prefix: 1", highlight: "gold" }], status: "Initialize res = [1, 1, 1, 1], prefix = 1" },
    { line: 4, p1: 0, p1Label: "→0", overrideValues: [1, 1, 1, 1], formulaText: "res[0]=1, pre=1", storeLabel: "running =", storeItems: [{ text: "prefix: 1", highlight: "gold" }], status: "i=0: res[0] = 1, prefix *= 1 → 1" },
    { line: 4, p1: 1, p1Label: "→1", overrideValues: [1, 1, 1, 1], formulaText: "res[1]=1, pre=2", storeLabel: "running =", storeItems: [{ text: "prefix: 2", highlight: "gold" }], status: "i=1: res[1] = 1, prefix *= 2 → 2" },
    { line: 4, p1: 2, p1Label: "→2", overrideValues: [1, 1, 2, 1], formulaText: "res[2]=2, pre=6", storeLabel: "running =", storeItems: [{ text: "prefix: 6", highlight: "gold" }], status: "i=2: res[2] = 2, prefix *= 3 → 6" },
    { line: 4, p1: 3, p1Label: "→3", overrideValues: [1, 1, 2, 6], formulaText: "res=[1,1,2,6]", storeLabel: "running =", storeItems: [{ text: "prefix done", highlight: "cyan" }], status: "i=3: res[3] = 6 — prefix pass complete!" },
    { line: 8, p2: 3, p2Label: "3←", hitIndices: [3], overrideValues: [1, 1, 2, 6], formulaText: "6×1=6, suf=4", storeLabel: "running =", storeItems: [{ text: "suffix: 4", highlight: "cyan" }], status: "i=3: res[3] *= 1 → 6, suffix *= 4 → 4" },
    { line: 8, p2: 2, p2Label: "2←", hitIndices: [2, 3], overrideValues: [1, 1, 8, 6], formulaText: "2×4=8, suf=12", storeLabel: "running =", storeItems: [{ text: "suffix: 12", highlight: "cyan" }], status: "i=2: res[2] *= 4 → 8, suffix *= 3 → 12" },
    { line: 8, p2: 1, p2Label: "1←", hitIndices: [1, 2, 3], overrideValues: [1, 12, 8, 6], formulaText: "1×12=12, suf=24", storeLabel: "running =", storeItems: [{ text: "suffix: 24", highlight: "cyan" }], status: "i=1: res[1] *= 12 → 12, suffix *= 2 → 24" },
    { line: 10, p2: 0, p2Label: "0←", hitIndices: [0, 1, 2, 3], overrideValues: [24, 12, 8, 6], formulaText: "return res!", storeLabel: "return =", storeItems: [{ text: "[24, 12, 8, 6]", highlight: "green" }], status: "i=0: res[0] *= 24 → return [24, 12, 8, 6]!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Two linear sweeps",
  spaceComplexity: "O(1)",
  spaceSub: "Aux space (output excluded)",
  triggerHeadline: (
    <>
      Answer at i needs everything left &amp; right of i? → <span style={{ color: "#86EFAC" }}>Prefix + Suffix</span>
    </>
  ),
  triggerBullets: [
    "No division needed — works seamlessly even when nums contains one or multiple zeros.",
    "Write prefix directly into res[], then multiply suffix in place on the reverse sweep.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
