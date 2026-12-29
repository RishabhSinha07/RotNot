import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def daily_temperatures(temps: list[int]) -> list[int]:",
  "    res = [0] * len(temps)",
  "    stack: list[int] = []  # indices of cooler days",
  "    for i, t in enumerate(temps):",
  "        while stack and temps[stack[-1]] < t:",
  "            prev = stack.pop()",
  "            res[prev] = i - prev",
  "        stack.append(i)",
  "    return res",
];

const CONFIG: DsaReelConfig = {
  title: "Daily Temperatures",
  lcNumber: "739",
  patternTag: "MONOTONIC STACK",
  creditFallback: "LeetCode #739 · Daily Temperatures (Monotonic Stack)",
  problemText: (
    <>
      Given daily <code style={{ color: "#FCD34D" }}>temps</code>, return an array where{" "}
      <code style={{ color: "#86EFAC" }}>res[i]</code> is how many days to wait for a{" "}
      <strong>warmer temperature</strong> (or <code style={{ color: "#7DD3FC" }}>0</code> if none).
    </>
  ),
  exampleHeader: "EXAMPLE · temps = [73, 74, 75, 71, 69, 76]",
  exampleItems: [73, 74, 75, 71, 69, 76],
  exampleHighlightIndices: [1, 2, 5],
  exampleResultText: "return [1, 1, 3, 2, 1, 0]",
  constraints: ["Strictly warmer (t > prev)", "Default wait is 0 if none"],
  intuitionBadge: "MONOTONIC DECREASING STACK OF INDICES",
  bruteTitle: "LOOK AHEAD FOR EVERY DAY",
  bruteComplexity: "O(n²)",
  bruteDesc: "Scanning rightward from each day repeats the same comparisons over falling stretches.",
  insightEyebrow: "WARMER DAY RESOLVES ALL COOLER WAITING DAYS",
  insightFormula: "while temps[top] < t: res[pop] = i − pop",
  insightDesc: (
    <>
      Store <strong>unresolved indices</strong> in decreasing order. Any warmer day pops and answers all cooler days below it.
    </>
  ),
  insightCallout: "Pushed once + popped once → O(n) total",
  optimalTitle: "MONOTONIC DECREASING STACK",
  optimalComplexity: "O(n) / O(n)",
  optimalDesc: (
    <>
      Despite the inner <code style={{ color: "#FCD34D" }}>while</code> loop, each index can only be popped once — strictly <strong>O(n)</strong>.
    </>
  ),
  arrayLabel: "temps[]",
  traceItems: [73, 74, 75, 71, 69, 76],
  codeLines: CODE_LINES,
  trace: [
    { line: 7, p1: 0, p1Label: "i", formulaText: "push idx 0 (73)", storeLabel: "stack =", storeItems: [{ text: "0:73", highlight: "cyan" }], status: "Day 0 (73°): stack empty → push index 0" },
    { line: 6, p1: 1, p1Label: "i", hitIndices: [0], formulaText: "74 > 73 → res[0]=1", storeLabel: "stack =", storeItems: [{ text: "1:74", highlight: "green" }], status: "Day 1 (74°): warmer! Pop 0 → res[0]=1, push 1" },
    { line: 6, p1: 2, p1Label: "i", hitIndices: [0, 1], formulaText: "75 > 74 → res[1]=1", storeLabel: "stack =", storeItems: [{ text: "2:75", highlight: "green" }], status: "Day 2 (75°): warmer! Pop 1 → res[1]=1, push 2" },
    { line: 7, p1: 3, p1Label: "i", formulaText: "71 < 75 → wait", storeLabel: "stack =", storeItems: [{ text: "2:75" }, { text: "3:71", highlight: "gold" }], status: "Day 3 (71°): colder → push 3 (monotonic decreasing)" },
    { line: 7, p1: 4, p1Label: "i", formulaText: "69 < 71 → wait", storeLabel: "stack =", storeItems: [{ text: "2:75" }, { text: "3:71" }, { text: "4:69", highlight: "gold" }], status: "Day 4 (69°): colder → push 4 onto waiting stack" },
    { line: 6, p1: 5, p1Label: "i", hitIndices: [2, 3, 4, 5], formulaText: "76 pops 4, 3, 2!", storeLabel: "res =", storeItems: [{ text: "res[4]=1", highlight: "green" }, { text: "res[3]=2", highlight: "green" }, { text: "res[2]=3", highlight: "green" }], status: "Day 5 (76°): warmer than all 3! Pop & fill waits" },
    { line: 8, hitIndices: [0, 1, 2, 3, 4, 5], formulaText: "done!", storeLabel: "return =", storeItems: [{ text: "[1, 1, 3, 2, 1, 0]", highlight: "green" }], status: "Return [1, 1, 3, 2, 1, 0] in O(n) time!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Each index pushed & popped ≤ 1×",
  spaceComplexity: "O(n)",
  spaceSub: "Monotonic stack + output array",
  triggerHeadline: (
    <>
      "Next greater / warmer / smaller" element? → <span style={{ color: "#86EFAC" }}>Monotonic Stack</span>
    </>
  ),
  triggerBullets: [
    "Push INDICES (not just values) so distances are immediately `i - prev`.",
    "Decreasing stack finds next greater; increasing stack finds next smaller.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
