import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def min_window(s: str, t: str) -> str:",
  "    need = Counter(t); win = {}",
  "    have = l = 0; best = (float('inf'), 0, 0)",
  "    for r, ch in enumerate(s):",
  "        win[ch] = win.get(ch, 0) + 1",
  "        if ch in need and win[ch] == need[ch]:",
  "            have += 1",
  "        while have == len(need):",
  "            if r - l + 1 < best[0]: best = (r - l + 1, l, r)",
  "            out = s[l]; win[out] -= 1; l += 1",
  "            if out in need and win[out] < need[out]: have -= 1",
  "    return '' if best[0] == float('inf') else s[best[1]:best[2]+1]",
];

const CONFIG: DsaReelConfig = {
  title: "Minimum Window Substring",
  lcNumber: "76",
  patternTag: "HARD SLIDING WINDOW",
  creditFallback: "LeetCode #76 · Minimum Window Substring",
  problemText: (
    <>
      Given strings <code style={{ color: "#FCD34D" }}>s</code> and <code style={{ color: "#7DD3FC" }}>t</code>, return the{" "}
      <strong>shortest substring of s</strong> containing every character of <strong>t</strong> (with duplicates).
    </>
  ),
  exampleHeader: 'EXAMPLE · s = "ABCBAC", t = "AC"',
  exampleItems: ["A", "B", "C", "B", "A", "C"],
  exampleHighlightIndices: [4, 5],
  exampleResultText: 'Shortest covering window = "AC"  (length 2)',
  constraints: ["Must cover all char counts in t", "Return empty string if impossible"],
  intuitionBadge: "EXPAND UNTIL VALID · SHRINK TO TIGHTEST",
  bruteTitle: "CHECK ALL WINDOWS + COMPARE MAPS",
  bruteComplexity: "O(n²·k)",
  bruteDesc: "Re-verifying every character frequency inside every candidate window blows up.",
  insightEyebrow: "O(1) VALIDITY CHECK WITH ONE COUNTER",
  insightFormula: "have == len(need)  →  shrink L!",
  insightDesc: (
    <>
      Increment <code style={{ color: "#86EFAC" }}>have</code> only when a char hits its exact quota; decrement when shrinking breaks it.
    </>
  ),
  insightCallout: "Grow R to satisfy  |  Shrink L to minimize",
  optimalTitle: "TWO-PHASE EXPAND & CONTRACT",
  optimalComplexity: "O(n + m)",
  optimalDesc: (
    <>
      Each index enters at <code style={{ color: "#7DD3FC" }}>R</code> and leaves at <code style={{ color: "#FCD34D" }}>L</code> at most once — linear even on a Hard!
    </>
  ),
  arrayLabel: 's = "ABCBAC"  (t = "AC")',
  traceItems: ["A", "B", "C", "B", "A", "C"],
  codeLines: CODE_LINES,
  trace: [
    { line: 6, p1: 0, p1Label: "L", p2: 0, p2Label: "R", formulaText: "have=1/2 (A✓)", storeLabel: "win =", storeItems: [{ text: "A:1", highlight: "cyan" }], status: "R=0 ('A'): satisfies A quota → have = 1/2" },
    { line: 8, p1: 0, p1Label: "L", p2: 2, p2Label: "R", hitIndices: [0, 1, 2], formulaText: "have=2/2! len=3", storeLabel: "best =", storeItems: [{ text: '"ABC" (3)', highlight: "gold" }], status: "R=2 ('C'): have == 2! Record \"ABC\" (len 3)" },
    { line: 10, p1: 1, p1Label: "L", p2: 2, p2Label: "R", badIndices: [0], formulaText: "drop A → have=1/2", storeLabel: "best =", storeItems: [{ text: '"ABC" (3)' }], status: "Shrink L→1: dropping 'A' breaks quota → expand R" },
    { line: 6, p1: 1, p1Label: "L", p2: 4, p2Label: "R", formulaText: "A back! have=2/2", storeLabel: "win =", storeItems: [{ text: "A:1", highlight: "cyan" }, { text: "C:1" }], status: "R=4 ('A'): quota met again! Window \"BCBA\" (len 4)" },
    { line: 9, p1: 2, p1Label: "L", p2: 4, p2Label: "R", formulaText: "shrink L→2: \"CBA\"", storeLabel: "best =", storeItems: [{ text: '"ABC" (3)' }], status: "Shrink L past B and C, then R reaches index 5 ('C')" },
    { line: 8, p1: 4, p1Label: "L", p2: 5, p2Label: "R", hitIndices: [4, 5], formulaText: "have=2/2! len=2", storeLabel: "best =", storeItems: [{ text: '"AC" (2)', highlight: "green" }], status: "Shrink L→4: \"AC\" satisfies all counts with len 2!" },
    { line: 11, hitIndices: [4, 5], formulaText: 'return "AC"', storeLabel: "return =", storeItems: [{ text: '"AC"', highlight: "green" }], status: 'Return "AC" in O(n + m) linear time!', done: true },
  ],
  timeComplexity: "O(n + m)",
  timeSub: "Each char visited at most twice",
  spaceComplexity: "O(k)",
  spaceSub: "k = unique chars in s and t",
  triggerHeadline: (
    <>
      Shortest window covering target counts? → <span style={{ color: "#86EFAC" }}>have == need Window</span>
    </>
  ),
  triggerBullets: [
    "Track satisfied distinct chars with a single integer `have` to avoid O(k) map comparisons.",
    "Update best INSIDE the shrinking while-loop, right before evicting s[L].",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
