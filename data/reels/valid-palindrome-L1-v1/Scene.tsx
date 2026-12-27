import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def is_palindrome(s: str) -> bool:",
  "    l, r = 0, len(s) - 1",
  "    while l < r:",
  "        while l < r and not s[l].isalnum():",
  "            l += 1",
  "        while l < r and not s[r].isalnum():",
  "            r -= 1",
  "        if s[l].lower() != s[r].lower():",
  "            return False",
  "        l, r = l + 1, r - 1",
  "    return True",
];

const CONFIG: DsaReelConfig = {
  title: "Valid Palindrome",
  lcNumber: "125",
  patternTag: "TWO POINTERS",
  creditFallback: "LeetCode #125 · Valid Palindrome (Inward Two Pointers)",
  problemText: (
    <>
      Given string <code style={{ color: "#FCD34D" }}>s</code>, return <code style={{ color: "#86EFAC" }}>True</code> if it reads identically forward and backward after lowercasing and ignoring non-alphanumeric characters.
    </>
  ),
  exampleHeader: 'EXAMPLE · s = "A,b:ba"',
  exampleItems: ["A", ",", "b", ":", "b", "a"],
  exampleHighlightIndices: [0, 2, 4, 5],
  exampleResultText: 'Cleaned "abba" == "abba"  →  return True',
  constraints: ["Ignore spaces & punctuation", "Case-insensitive comparison"],
  intuitionBadge: "INWARD TWO POINTERS",
  bruteTitle: "FILTER + REVERSE COPY",
  bruteComplexity: "O(n) extra space",
  bruteDesc: "Building a new cleaned string and reversing it allocates two full O(n) copies in memory.",
  insightEyebrow: "MARCH FROM BOTH ENDS IN PLACE",
  insightFormula: "L →   compare   ← R",
  insightDesc: (
    <>
      Start <strong>L = 0</strong> and <strong>R = n − 1</strong>. Skip punctuation on the fly, compare lowercased chars, and step inward.
    </>
  ),
  insightCallout: "Zero new strings allocated → O(1) space",
  optimalTitle: "CONVERGING TWO POINTERS",
  optimalComplexity: "O(n) time · O(1) space",
  optimalDesc: (
    <>
      Each index is visited at most once until <strong>L &gt;= R</strong> — clean, linear, and zero extra allocations.
    </>
  ),
  arrayLabel: 's = "A,b:ba"',
  traceItems: ["A", ",", "b", ":", "b", "a"],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: 0, p1Label: "L", p2: 5, p2Label: "R", formulaText: "L=0, R=5", storeLabel: "compare =", storeItems: [{ text: "L:'A'", highlight: "gold" }, { text: "R:'a'", highlight: "cyan" }], status: "Start pointers at both ends: L=0 ('A'), R=5 ('a')" },
    { line: 7, p1: 0, p1Label: "L", p2: 5, p2Label: "R", hitIndices: [0, 5], formulaText: "'a' == 'a' ✓", storeLabel: "match =", storeItems: [{ text: "'a' == 'a'", highlight: "green" }], status: "s[0].lower() == s[5].lower() → Match!" },
    { line: 9, p1: 1, p1Label: "L", p2: 4, p2Label: "R", formulaText: "L=1, R=4", storeLabel: "check =", storeItems: [{ text: "L:','", highlight: "red" }, { text: "R:'b'", highlight: "cyan" }], status: "Advance inward: L=1 (','), R=4 ('b')" },
    { line: 4, p1: 1, p1Label: "L", p2: 4, p2Label: "R", badIndices: [1], formulaText: "skip ','", storeLabel: "skip =", storeItems: [{ text: "not isalnum(',')", highlight: "red" }], status: "',' is punctuation → increment L to 2" },
    { line: 7, p1: 2, p1Label: "L", p2: 4, p2Label: "R", hitIndices: [2, 4], formulaText: "'b' == 'b' ✓", storeLabel: "match =", storeItems: [{ text: "'b' == 'b'", highlight: "green" }], status: "s[2]='b' == s[4]='b' → Match!" },
    { line: 9, p1: 3, p1Label: "L", p2: 3, p2Label: "R", formulaText: "L == R (3)", storeLabel: "done =", storeItems: [{ text: "L >= R", highlight: "green" }], status: "Advance: L=3, R=3 → loop condition l < r ends" },
    { line: 10, hitIndices: [0, 2, 4, 5], formulaText: "return True", storeLabel: "return =", storeItems: [{ text: "True", highlight: "green" }], status: "Every valid pair matched → return True!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Single converging scan",
  spaceComplexity: "O(1)",
  spaceSub: "Two integer pointers only",
  triggerHeadline: (
    <>
      Symmetry or opposite-end pairing in place? → <span style={{ color: "#86EFAC" }}>L / R Two Pointers</span>
    </>
  ),
  triggerBullets: [
    "Guard every inner skip loop with (l < r) so all-punctuation strings never go out of bounds.",
    "Converging pointers eliminate O(n) copy space across string and sorted-array problems.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
