import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def largest_rectangle(heights: list[int]) -> int:",
  "    stack: list[tuple[int, int]] = []  # (start, h)",
  "    best = 0",
  "    for i, h in enumerate(heights + [0]):",
  "        start = i",
  "        while stack and stack[-1][1] > h:",
  "            idx, height = stack.pop()",
  "            best = max(best, height * (i - idx))",
  "            start = idx",
  "        stack.append((start, h))",
  "    return best",
];

const CONFIG: DsaReelConfig = {
  title: "Largest Histogram Rectangle",
  lcNumber: "84",
  patternTag: "MONOTONIC INCREASING STACK",
  creditFallback: "LeetCode #84 · Largest Rectangle in Histogram",
  problemText: (
    <>
      Given bar heights <code style={{ color: "#FCD34D" }}>heights</code> (each width 1), return the{" "}
      <strong>largest rectangle area</strong> contained inside the histogram.
    </>
  ),
  exampleHeader: "EXAMPLE · heights = [2, 1, 5, 6, 2, 3]",
  exampleItems: [2, 1, 5, 6, 2, 3],
  exampleHighlightIndices: [2, 3],
  exampleResultText: "Bars 5 & 6 → height 5 × width 2 = 10",
  constraints: ["Rectangle height ≤ shortest bar inside", "Width = consecutive bars spanned"],
  intuitionBadge: "SHORTER BAR CAPS TALLER BARS BEHIND IT",
  bruteTitle: "EXPAND LEFT & RIGHT PER BAR",
  bruteComplexity: "O(n²)",
  bruteDesc: "Scanning outward from every bar to find its first shorter neighbor takes quadratic time.",
  insightEyebrow: "POP TALLER BARS & INHERIT THEIR LEFT BOUND",
  insightFormula: "area = popped_h × (i − popped_start)",
  insightDesc: (
    <>
      Keep an <strong>increasing stack</strong> of <code style={{ color: "#7DD3FC" }}>(start, h)</code>. Shorter bar closes taller bars and slides its own <code style={{ color: "#FCD34D" }}>start</code> left!
    </>
  ),
  insightCallout: "Append sentinel [0] to flush all remaining bars",
  optimalTitle: "MONOTONIC INCREASING STACK",
  optimalComplexity: "O(n) / O(n)",
  optimalDesc: (
    <>
      Every bar is pushed once and popped once — clean 10-line <strong>O(n)</strong> solution to a classic Hard.
    </>
  ),
  arrayLabel: "heights[] (+ sentinel 0)",
  traceItems: [2, 1, 5, 6, 2, 3],
  codeLines: CODE_LINES,
  trace: [
    { line: 9, p1: 0, p1Label: "i", formulaText: "push (0, h=2)", storeLabel: "stack =", storeItems: [{ text: "(0,2)", highlight: "cyan" }], status: "i=0 (h=2): push (start=0, height=2)" },
    { line: 8, p1: 1, p1Label: "i", badIndices: [0], formulaText: "1<2 → pop (0,2): area=2", storeLabel: "stack =", storeItems: [{ text: "(0,1)", highlight: "gold" }], status: "i=1 (h=1): pops (0,2) area 2; h=1 inherits start=0!" },
    { line: 9, p1: 3, p1Label: "i", formulaText: "increasing: 1 < 5 < 6", storeLabel: "stack =", storeItems: [{ text: "(0,1)" }, { text: "(2,5)" }, { text: "(3,6)", highlight: "cyan" }], status: "i=2,3 (h=5,6): both taller → push (2,5) and (3,6)" },
    { line: 7, p1: 4, p1Label: "i", formulaText: "2<6 → pop (3,6): 6×1=6", storeLabel: "best =", storeItems: [{ text: "6", highlight: "gold" }, { text: "pop (3,6)" }], status: "i=4 (h=2): pops (3,6) → area 6 × (4−3) = 6" },
    { line: 7, p1: 4, p1Label: "i", hitIndices: [2, 3], formulaText: "2<5 → pop (2,5): 5×2=10!", storeLabel: "best =", storeItems: [{ text: "10!", highlight: "green" }, { text: "push (2,2)", highlight: "cyan" }], status: "i=4 (h=2): pops (2,5) → 5×2 = 10! Push (2,2)" },
    { line: 7, p1: 5, p1Label: "i", formulaText: "sentinel 0 flushes stack", storeLabel: "best =", storeItems: [{ text: "10", highlight: "green" }], status: "i=5 (h=3) then sentinel 0 flushes (0,1)=6, (2,2)=8" },
    { line: 10, hitIndices: [2, 3], formulaText: "max area = 10", storeLabel: "return =", storeItems: [{ text: "10", highlight: "green" }], status: "Return 10 in O(n) time with sentinel flush!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Each bar pushed & popped once",
  spaceComplexity: "O(n)",
  spaceSub: "Increasing stack of (start, h)",
  triggerHeadline: (
    <>
      Max span bounded by first smaller bar? → <span style={{ color: "#86EFAC" }}>Increasing Stack + [0]</span>
    </>
  ),
  triggerBullets: [
    "Inheriting `start = idx` tracks how far left a shorter bar can retroactively extend.",
    "Appending a sentinel `0` eliminates a duplicate post-loop cleanup block.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
