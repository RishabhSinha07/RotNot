import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def contains_duplicate(nums: list[int]) -> bool:",
  "    seen: set[int] = set()",
  "    for num in nums:",
  "        if num in seen:",
  "            return True",
  "        seen.add(num)",
  "    return False",
];

const CONFIG: DsaReelConfig = {
  title: "Contains Duplicate",
  lcNumber: "217",
  patternTag: "HASHSET",
  creditFallback: "LeetCode #217 · Contains Duplicate (HashSet Pattern)",
  problemText: (
    <>
      Given an integer array <code style={{ color: "#FCD34D" }}>nums</code>, return{" "}
      <code style={{ color: "#86EFAC" }}>True</code> if any value appears at least twice, and{" "}
      <code style={{ color: "#FDA4AF" }}>False</code> if every element is distinct.
    </>
  ),
  exampleHeader: "EXAMPLE · nums = [1, 2, 3, 1]",
  exampleItems: [1, 2, 3, 1],
  exampleHighlightIndices: [0, 3],
  exampleResultText: "1 repeats at index 0 & 3  →  return True",
  constraints: ["Early exit on 1st duplicate", "No index or count needed"],
  intuitionBadge: "HASHSET INTUITION",
  bruteTitle: "BRUTE FORCE / SORTING",
  bruteComplexity: "O(n²) / O(n log n)",
  bruteDesc: "Nested pair checks take O(n²); sorting first costs O(n log n) even when a duplicate sits at index 1.",
  insightEyebrow: "EXISTENCE ONLY · NO COUNTS NEEDED",
  insightFormula: "if num in seen: return True",
  insightDesc: (
    <>
      We only care whether a value was <strong>seen before</strong> — a plain <strong>HashSet</strong> beats a dict or sort.
    </>
  ),
  insightCallout: "Membership check + insert = O(1) average",
  optimalTitle: "SINGLE-PASS HASHSET",
  optimalComplexity: "O(n)",
  optimalDesc: (
    <>
      Check membership before inserting. The instant a collision occurs, return <strong>True</strong> immediately.
    </>
  ),
  arrayLabel: "nums",
  traceItems: [1, 2, 3, 1],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: -1, formulaText: "init set", storeLabel: "seen =", storeItems: [], status: "Initialize empty HashSet: seen = set()" },
    { line: 2, p1: 0, formulaText: "num = 1", storeLabel: "seen =", storeItems: [], status: "Visit index 0: num = 1" },
    { line: 3, p1: 0, formulaText: "1 in seen? No", storeLabel: "seen =", storeItems: [], status: "Is 1 in seen? No" },
    { line: 5, p1: 0, formulaText: "add(1)", storeLabel: "seen =", storeItems: [{ text: "1", highlight: "cyan" }], status: "Insert 1 into seen" },
    { line: 2, p1: 1, formulaText: "num = 2", storeLabel: "seen =", storeItems: [{ text: "1" }], status: "Visit index 1: num = 2" },
    { line: 5, p1: 1, formulaText: "add(2)", storeLabel: "seen =", storeItems: [{ text: "1" }, { text: "2", highlight: "cyan" }], status: "2 not in seen → insert 2" },
    { line: 2, p1: 2, formulaText: "num = 3", storeLabel: "seen =", storeItems: [{ text: "1" }, { text: "2" }], status: "Visit index 2: num = 3" },
    { line: 5, p1: 2, formulaText: "add(3)", storeLabel: "seen =", storeItems: [{ text: "1" }, { text: "2" }, { text: "3", highlight: "cyan" }], status: "3 not in seen → insert 3" },
    { line: 2, p1: 3, formulaText: "num = 1", storeLabel: "seen =", storeItems: [{ text: "1" }, { text: "2" }, { text: "3" }], status: "Visit index 3: num = 1" },
    { line: 3, p1: 3, badIndices: [0, 3], formulaText: "1 in seen? YES!", storeLabel: "seen =", storeItems: [{ text: "1", highlight: "red" }, { text: "2" }, { text: "3" }], status: "Duplicate detected: 1 is already in seen!" },
    { line: 4, p1: 3, hitIndices: [0, 3], formulaText: "return True", storeLabel: "seen =", storeItems: [{ text: "1", highlight: "green" }, { text: "2" }, { text: "3" }], status: "Return True immediately in O(n)!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Single linear pass",
  spaceComplexity: "O(n)",
  spaceSub: "HashSet up to n items",
  triggerHeadline: (
    <>
      Only need existence or duplicate checks? → <span style={{ color: "#86EFAC" }}>HashSet</span>
    </>
  ),
  triggerBullets: [
    "Don't allocate a HashMap if you never need counts or indices — a set is simpler & faster.",
    "Only fall back to O(n log n) sorting if extra O(n) space is explicitly forbidden.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
