import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def is_anagram(s: str, t: str) -> bool:",
  "    if len(s) != len(t):",
  "        return False",
  "    count: dict[str, int] = {}",
  "    for ch in s:",
  "        count[ch] = count.get(ch, 0) + 1",
  "    for ch in t:",
  "        if count.get(ch, 0) == 0:",
  "            return False",
  "        count[ch] -= 1",
  "    return True",
];

const CONFIG: DsaReelConfig = {
  title: "Valid Anagram",
  lcNumber: "242",
  patternTag: "FREQUENCY MAP",
  creditFallback: "LeetCode #242 · Valid Anagram (Frequency Map Pattern)",
  problemText: (
    <>
      Given two strings <code style={{ color: "#FCD34D" }}>s</code> and{" "}
      <code style={{ color: "#FCD34D" }}>t</code>, return <code style={{ color: "#86EFAC" }}>True</code> if{" "}
      <code style={{ color: "#FCD34D" }}>t</code> uses the exact same characters and counts as{" "}
      <code style={{ color: "#FCD34D" }}>s</code>.
    </>
  ),
  exampleHeader: 'EXAMPLE · s = "rat", t = "tar"',
  exampleItems: ["r", "a", "t", "↔", "t", "a", "r"],
  exampleHighlightIndices: [0, 1, 2, 4, 5, 6],
  exampleResultText: "r:1, a:1, t:1 in both  →  return True",
  constraints: ["Different lengths → False fast", "Order does not matter"],
  intuitionBadge: "FREQUENCY BALANCE INTUITION",
  bruteTitle: "SORT BOTH STRINGS",
  bruteComplexity: "O(n log n)",
  bruteDesc: "Sorting sorted(s) == sorted(t) works, but pays an unnecessary O(n log n) comparison tax.",
  insightEyebrow: "ORDER DOESN'T MATTER · ONLY COUNTS DO",
  insightFormula: "add(s)  −  sub(t)  ==  0",
  insightDesc: (
    <>
      Increment each letter in <strong>s</strong>, then decrement each letter in <strong>t</strong>. Every bucket must zero out.
    </>
  ),
  insightCallout: "Early-exit if any count hits 0 before decrement",
  optimalTitle: "SINGLE FREQUENCY COUNTER",
  optimalComplexity: "O(n) time · O(1) space",
  optimalDesc: (
    <>
      With 26 lowercase letters, the counter holds at most <strong>26 keys</strong> — constant O(1) auxiliary space.
    </>
  ),
  arrayLabel: 's="rat" | t="tar"',
  traceItems: ["r", "a", "t", "t", "a", "r"],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: -1, formulaText: "len(3) == len(3)", storeLabel: "count =", storeItems: [], status: "Check lengths first: 3 == 3 (pass)" },
    { line: 5, p1: 0, p1Label: "s", formulaText: "+1 'r'", storeLabel: "count =", storeItems: [{ text: "r: 1", highlight: "gold" }], status: "s[0]='r' → count['r'] = 1" },
    { line: 5, p1: 1, p1Label: "s", formulaText: "+1 'a'", storeLabel: "count =", storeItems: [{ text: "r: 1" }, { text: "a: 1", highlight: "gold" }], status: "s[1]='a' → count['a'] = 1" },
    { line: 5, p1: 2, p1Label: "s", formulaText: "+1 't'", storeLabel: "count =", storeItems: [{ text: "r: 1" }, { text: "a: 1" }, { text: "t: 1", highlight: "gold" }], status: "s[2]='t' → count['t'] = 1" },
    { line: 9, p2: 3, p2Label: "t", hitIndices: [2, 3], formulaText: "-1 't'", storeLabel: "count =", storeItems: [{ text: "r: 1" }, { text: "a: 1" }, { text: "t: 0", highlight: "green" }], status: "t[0]='t' matched → count['t'] = 0" },
    { line: 9, p2: 4, p2Label: "t", hitIndices: [1, 4], formulaText: "-1 'a'", storeLabel: "count =", storeItems: [{ text: "r: 1" }, { text: "a: 0", highlight: "green" }, { text: "t: 0" }], status: "t[1]='a' matched → count['a'] = 0" },
    { line: 9, p2: 5, p2Label: "t", hitIndices: [0, 5], formulaText: "-1 'r'", storeLabel: "count =", storeItems: [{ text: "r: 0", highlight: "green" }, { text: "a: 0", highlight: "green" }, { text: "t: 0", highlight: "green" }], status: "t[2]='r' matched → count['r'] = 0" },
    { line: 10, hitIndices: [0, 1, 2, 3, 4, 5], formulaText: "all zeros!", storeLabel: "count =", storeItems: [{ text: "r: 0", highlight: "green" }, { text: "a: 0", highlight: "green" }, { text: "t: 0", highlight: "green" }], status: "All frequencies balanced → return True!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Two linear passes",
  spaceComplexity: "O(1)",
  spaceSub: "At most 26 chars (O(k) Unicode)",
  triggerHeadline: (
    <>
      Order irrelevant + exact counts decide? → <span style={{ color: "#86EFAC" }}>Frequency Map</span>
    </>
  ),
  triggerBullets: [
    "Always short-circuit on len(s) != len(t) before allocating anything.",
    "Use a 26-slot array or dict; for Unicode follow-ups, a dict scales cleanly to O(k).",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
