import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def is_balanced(root: TreeNode | None) -> bool:",
  "    def dfs(node: TreeNode | None) -> int:",
  "        if not node: return 0",
  "        l = dfs(node.left)",
  "        if l == -1: return -1",
  "        r = dfs(node.right)",
  "        if r == -1 or abs(l - r) > 1:",
  "            return -1",
  "        return 1 + max(l, r)",
  "    return dfs(root) != -1",
];

const CONFIG: DsaReelConfig = {
  title: "Balanced Binary Tree",
  lcNumber: "110",
  patternTag: "BOTTOM-UP SENTINEL DFS",
  creditFallback: "LeetCode #110 · Balanced Binary Tree",
  problemText: (
    <>
      Return <code style={{ color: "#86EFAC" }}>True</code> if a binary tree is <strong>height-balanced</strong>: for{" "}
      <strong>every node</strong>, <code style={{ color: "#FCD34D" }}>|height(left) − height(right)| ≤ 1</code>.
    </>
  ),
  exampleHeader: "EXAMPLE · 1 → (2 → (3 → 4, None), 2R)",
  exampleItems: ["1", "2", "2R", "3", "4"],
  exampleHighlightIndices: [1, 3, 4],
  exampleResultText: "At node 2: |2 − 0| = 2 > 1  →  False",
  constraints: ["Must hold at EVERY node", "Empty tree is balanced (True)"],
  intuitionBadge: "POISON SENTINEL -1 SHORT-CIRCUITS IN O(n)",
  bruteTitle: "TOP-DOWN HEIGHT AT EVERY NODE",
  bruteComplexity: "O(n²)",
  bruteDesc: "Recursing height() from the root down re-measures deep subtrees over and over.",
  insightEyebrow: "RETURN HEIGHT IF OK · RETURN -1 IF BROKEN",
  insightFormula: "abs(l − r) > 1  →  return -1 (poison!)",
  insightDesc: (
    <>
      Check children <strong>bottom-up</strong>. The instant any subtree fails, bubble <code style={{ color: "#FDA4AF" }}>-1</code> straight to the root without extra work!
    </>
  ),
  insightCallout: "Short-circuit right after `l == -1` — skip right subtree!",
  optimalTitle: "SINGLE-PASS SENTINEL DFS",
  optimalComplexity: "O(n) / O(h)",
  optimalDesc: (
    <>
      One integer return value encodes both <strong>height (≥ 0)</strong> and <strong>failure (−1)</strong> cleanly.
    </>
  ),
  arrayLabel: "skewed tree [1, 2, 2R, 3, 4]",
  traceItems: ["1", "2", "2R", "3", "4"],
  codeLines: CODE_LINES,
  trace: [
    { line: 8, p1: 4, p1Label: "leaf", hitIndices: [4], formulaText: "dfs(4) → 1", storeLabel: "heights =", storeItems: [{ text: "h(4)=1", highlight: "green" }], status: "Leaf 4: l=0, r=0 → balanced, returns height 1" },
    { line: 8, p1: 3, p1Label: "node", hitIndices: [3, 4], formulaText: "dfs(3): |1−0|≤1 → 2", storeLabel: "heights =", storeItems: [{ text: "h(3)=2", highlight: "green" }], status: "Node 3: l=1, r=0 (diff 1 ≤ 1) → returns height 2" },
    { line: 6, p1: 1, p1Label: "node", badIndices: [1, 3, 4], formulaText: "dfs(2): |2−0| = 2 > 1!", storeLabel: "status =", storeItems: [{ text: "IMBALANCED!", highlight: "red" }], status: "Node 2: l=2, r=0 → |2 − 0| = 2 > 1!" },
    { line: 7, p1: 1, p1Label: "node", badIndices: [1], formulaText: "return -1 upward", storeLabel: "sentinel =", storeItems: [{ text: "-1", highlight: "red" }], status: "Node 2 returns -1 poison sentinel to root 1" },
    { line: 4, p1: 0, p1Label: "root", badIndices: [0, 1], formulaText: "l == -1 → short-circuit!", storeLabel: "skip =", storeItems: [{ text: "skip right 2R", highlight: "gold" }], status: "Root 1 sees l == -1 → skips right subtree immediately!" },
    { line: 9, badIndices: [1, 3, 4], formulaText: "-1 != -1 → False", storeLabel: "return =", storeItems: [{ text: "False", highlight: "red" }], status: "Return False in O(n) time!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Each node visited at most once",
  spaceComplexity: "O(h)",
  spaceSub: "Call stack height h",
  triggerHeadline: (
    <>
      Bottom-up height + boolean validity? → <span style={{ color: "#86EFAC" }}>-1 Poison Sentinel</span>
    </>
  ),
  triggerBullets: [
    "Returning `-1` avoids allocating tuple pairs `(is_ok, height)` at every recursive call.",
    "Always check `if l == -1: return -1` BEFORE recursing into `node.right` for early exit.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
