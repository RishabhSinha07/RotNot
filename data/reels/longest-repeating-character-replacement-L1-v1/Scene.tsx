import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def character_replacement(s: str, k: int) -> int:",
  "    counts: dict[str, int] = {}",
  "    l = max_f = best = 0",
  "    for r, ch in enumerate(s):",
  "        counts[ch] = counts.get(ch, 0) + 1",
  "        max_f = max(max_f, counts[ch])",
  "        while (r - l + 1) - max_f > k:",
  "            counts[s[l]] -= 1",
  "            l += 1",
  "        best = max(best, r - l + 1)",
  "    return best",
];

const CONFIG: DsaReelConfig = {
  title: "Repeating Char Replacement",
  lcNumber: "424",
  patternTag: "WINDOW + FREQUENCY COUNTER",
  creditFallback: "LeetCode #424 · Longest Repeating Character Replacement",
  problemText: (
    <>
      Given uppercase string <code style={{ color: "#FCD34D" }}>s</code> and budget{" "}
      <code style={{ color: "#7DD3FC" }}>k</code>, replace at most <strong>k characters</strong> to get the{" "}
      <strong>longest substring of one repeating letter</strong>.
    </>
  ),
  exampleHeader: 'EXAMPLE · s = "AABABB", k = 1',
  exampleItems: ["A", "A", "B", "A", "B", "B"],
  exampleHighlightIndices: [0, 1, 2, 3],
  exampleResultText: 'Flip index 2 (B→A) → "AAAA"  (length 4)',
  constraints: ["At most k replacements allowed", "Only 26 uppercase English letters"],
  intuitionBadge: "KEEP DOMINANT LETTER · FLIP THE REST",
  bruteTitle: "TRY ALL SUBSTRINGS × 26 LETTERS",
  bruteComplexity: "O(26·n²)",
  bruteDesc: "Checking every window from scratch recomputes letter frequencies over and over.",
  insightEyebrow: "EXACT REPLACEMENTS NEEDED IN WINDOW",
  insightFormula: "(R − L + 1) − max_f  ≤  k",
  insightDesc: (
    <>
      Keep the <strong>most frequent letter</strong> (<code style={{ color: "#FCD34D" }}>max_f</code>). Every other char in the window must be flipped.
    </>
  ),
  insightCallout: "flips > k → shrink L and decrement counts[s[L]]",
  optimalTitle: "SLIDING WINDOW + COUNTER",
  optimalComplexity: "O(n) / O(1)",
  optimalDesc: (
    <>
      26-letter counter stays <code style={{ color: "#86EFAC" }}>O(1)</code> space, and <code style={{ color: "#FCD34D" }}>max_f</code> only needs to grow to beat <code style={{ color: "#7DD3FC" }}>best</code>.
    </>
  ),
  arrayLabel: 's = "AABABB" (k = 1)',
  traceItems: ["A", "A", "B", "A", "B", "B"],
  codeLines: CODE_LINES,
  trace: [
    { line: 5, p1: 0, p1Label: "L", p2: 1, p2Label: "R", formulaText: "len=2, max_f=2, flips=0", storeLabel: "counts =", storeItems: [{ text: "A:2", highlight: "cyan" }], status: "Window \"AA\": 0 flips needed (≤ 1) → best = 2" },
    { line: 5, p1: 0, p1Label: "L", p2: 2, p2Label: "R", formulaText: "len=3, max_f=2, flips=1", storeLabel: "counts =", storeItems: [{ text: "A:2" }, { text: "B:1", highlight: "gold" }], status: "Window \"AAB\": 3−2 = 1 flip (≤ 1) → best = 3" },
    { line: 9, p1: 0, p1Label: "L", p2: 3, p2Label: "R", hitIndices: [0, 1, 2, 3], formulaText: "len=4, max_f=3, flips=1 ✓", storeLabel: "counts =", storeItems: [{ text: "A:3", highlight: "green" }, { text: "B:1" }], status: "Window \"AABA\": 4−3 = 1 flip → best = 4!" },
    { line: 6, p1: 0, p1Label: "L", p2: 4, p2Label: "R", badIndices: [0, 4], formulaText: "5 − 3 = 2 > k!", storeLabel: "counts =", storeItems: [{ text: "A:3" }, { text: "B:2", highlight: "red" }], status: "Window \"AABAB\": needs 2 flips (> 1) → must shrink!" },
    { line: 8, p1: 1, p1Label: "L", p2: 4, p2Label: "R", formulaText: "evict A, L→1", storeLabel: "counts =", storeItems: [{ text: "A:2", highlight: "cyan" }, { text: "B:2" }], status: "Drop s[0]='A', L moves to 1 → window size stays 4" },
    { line: 8, p1: 2, p1Label: "L", p2: 5, p2Label: "R", formulaText: "evict A, L→2", storeLabel: "counts =", storeItems: [{ text: "A:1" }, { text: "B:3", highlight: "cyan" }], status: "R=5 ('B'): shrink L→2, window \"BABB\" size 4" },
    { line: 10, hitIndices: [0, 1, 2, 3], formulaText: "best = 4", storeLabel: "return =", storeItems: [{ text: "4", highlight: "green" }], status: "Return 4 in O(n) time and O(1) space!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Single pass, no rescan of max_f",
  spaceComplexity: "O(1)",
  spaceSub: "Fixed 26-letter alphabet",
  triggerHeadline: (
    <>
      Longest window with ≤ k mismatches? → <span style={{ color: "#86EFAC" }}>len − max_freq ≤ k</span>
    </>
  ),
  triggerBullets: [
    "Track window frequencies in a dict and test (r - l + 1) - max_f > k.",
    "You never need to recompute max_f downward — a smaller max_f cannot yield a longer answer.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
