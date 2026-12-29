import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def length_of_longest_substring(s: str) -> int:",
  "    seen = set()",
  "    l = best = 0",
  "    for r, ch in enumerate(s):",
  "        while ch in seen:",
  "            seen.remove(s[l])",
  "            l += 1",
  "        seen.add(ch)",
  "        best = max(best, r - l + 1)",
  "    return best",
];

const CONFIG: DsaReelConfig = {
  title: "Longest Unique Substring",
  lcNumber: "3",
  patternTag: "VARIABLE SLIDING WINDOW",
  creditFallback: "LeetCode #3 · Longest Substring Without Repeating Chars",
  problemText: (
    <>
      Given string <code style={{ color: "#FCD34D" }}>s</code>, return the length of the{" "}
      <strong>longest contiguous substring</strong> with <strong>zero repeating characters</strong>.
    </>
  ),
  exampleHeader: 'EXAMPLE · s = "abcabb"',
  exampleItems: ["a", "b", "c", "a", "b", "b"],
  exampleHighlightIndices: [0, 1, 2],
  exampleResultText: 'Longest unique = "abc"  →  length 3',
  constraints: ["Must be contiguous (substring)", "All chars in window distinct"],
  intuitionBadge: "GROW RIGHT · SHRINK LEFT WHILE INVALID",
  bruteTitle: "TEST EVERY SUBSTRING",
  bruteComplexity: "O(n²)",
  bruteDesc: "Restarting a fresh set at every start index throws away work already verified.",
  insightEyebrow: "THE UNIVERSAL SLIDING WINDOW SKELETON",
  insightFormula: "while ch in seen: remove s[L], L++",
  insightDesc: (
    <>
      Expand <code style={{ color: "#7DD3FC" }}>R</code> one step; if a duplicate enters, contract{" "}
      <code style={{ color: "#FCD34D" }}>L</code> until the window is valid again.
    </>
  ),
  insightCallout: "Each char enters & leaves set once → O(n)",
  optimalTitle: "VARIABLE WINDOW + HASHSET",
  optimalComplexity: "O(n) / O(k)",
  optimalDesc: (
    <>
      <code style={{ color: "#FCD34D" }}>L</code> and <code style={{ color: "#7DD3FC" }}>R</code> never move backward, so inner{" "}
      <code style={{ color: "#86EFAC" }}>while</code> runs at most n times total.
    </>
  ),
  arrayLabel: 's = "abcabb"',
  traceItems: ["a", "b", "c", "a", "b", "b"],
  codeLines: CODE_LINES,
  trace: [
    { line: 8, p1: 0, p1Label: "L", p2: 0, p2Label: "R", formulaText: "len = 1", storeLabel: "seen =", storeItems: [{ text: "a", highlight: "cyan" }], status: "R=0 ('a'): add 'a' → window \"a\", best = 1" },
    { line: 8, p1: 0, p1Label: "L", p2: 1, p2Label: "R", formulaText: "len = 2", storeLabel: "seen =", storeItems: [{ text: "a" }, { text: "b", highlight: "cyan" }], status: "R=1 ('b'): unique → window \"ab\", best = 2" },
    { line: 8, p1: 0, p1Label: "L", p2: 2, p2Label: "R", hitIndices: [0, 1, 2], formulaText: "len = 3!", storeLabel: "seen =", storeItems: [{ text: "a" }, { text: "b" }, { text: "c", highlight: "green" }], status: "R=2 ('c'): unique → window \"abc\", best = 3!" },
    { line: 5, p1: 0, p1Label: "L", p2: 3, p2Label: "R", badIndices: [0, 3], formulaText: "'a' in seen!", storeLabel: "seen =", storeItems: [{ text: "drop a", highlight: "red" }, { text: "b" }, { text: "c" }], status: "R=3 ('a'): duplicate! Evict s[0]='a', slide L → 1" },
    { line: 8, p1: 1, p1Label: "L", p2: 3, p2Label: "R", formulaText: "len = 3", storeLabel: "seen =", storeItems: [{ text: "b" }, { text: "c" }, { text: "a", highlight: "cyan" }], status: "Window \"bca\" valid again → length 3, best = 3" },
    { line: 5, p1: 3, p1Label: "L", p2: 5, p2Label: "R", badIndices: [4, 5], formulaText: "'b' dup → L=5", storeLabel: "seen =", storeItems: [{ text: "b", highlight: "gold" }], status: "R=5 ('b'): shrink L past first 'b' → window \"b\"" },
    { line: 9, hitIndices: [0, 1, 2], formulaText: "best = 3", storeLabel: "return =", storeItems: [{ text: "3", highlight: "green" }], status: "Return 3 in O(n) amortized time!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "L & R each advance ≤ n times",
  spaceComplexity: "O(k)",
  spaceSub: "k = alphabet size in window",
  triggerHeadline: (
    <>
      Longest contiguous valid substring? → <span style={{ color: "#86EFAC" }}>Grow R, Shrink L</span>
    </>
  ),
  triggerBullets: [
    "A while loop inside a for loop is still O(n) whenever L only ever moves forward.",
    "Store window state in a set for uniqueness, or a dict for counts.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
