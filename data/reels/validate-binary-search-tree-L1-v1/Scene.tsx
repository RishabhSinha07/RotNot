import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def is_valid_bst(root: TreeNode | None) -> bool:",
  "    def dfs(node, lo: float, hi: float) -> bool:",
  "        if not node:",
  "            return True",
  "        if not (lo < node.val < hi):",
  "            return False",
  "        return (dfs(node.left, lo, node.val) and",
  "                dfs(node.right, node.val, hi))",
  "    return dfs(root, float('-inf'), float('inf'))",
];

const CONFIG: DsaReelConfig = {
  title: "Validate BST",
  lcNumber: "98",
  patternTag: "TOP-DOWN DFS · PASS BOUNDS",
  creditFallback: "LeetCode #98 · Validate Binary Search Tree",
  problemText: (
    <>
      Determine if a binary tree is a <strong>valid BST</strong>: every node in a left subtree must be{" "}
      <strong>strictly &lt;</strong> its ancestor, and every right subtree node <strong>strictly &gt;</strong> its ancestor.
    </>
  ),
  exampleHeader: "TRAP EXAMPLE · 5 → (1, 7 → (4, 8))",
  exampleItems: ["5", "1", "7", "4!", "8"],
  exampleHighlightIndices: [0, 3],
  exampleResultText: "4 < 7 locally, but 4 < root 5!  →  False",
  constraints: ["Strict inequality (no duplicates)", "Applies to ALL descendants"],
  intuitionBadge: "INFORMATION FLOWING DOWN THE CALL STACK",
  bruteTitle: "CHECK ONLY IMMEDIATE CHILDREN",
  bruteComplexity: "WRONG!",
  bruteDesc: "Testing left.val < node.val < right.val misses node 4 sitting in root 5's right subtree!",
  insightEyebrow: "CARRY STRICT (lo, hi) BOUNDS DOWNWARD",
  insightFormula: "left: (lo, val)   |   right: (val, hi)",
  insightDesc: (
    <>
      Start at <code style={{ color: "#7DD3FC" }}>(-∞, +∞)</code>. Going left caps <code style={{ color: "#FCD34D" }}>hi = val</code>; going right raises <code style={{ color: "#86EFAC" }}>lo = val</code>!
    </>
  ),
  insightCallout: "Must satisfy strict `lo < node.val < hi` at every node",
  optimalTitle: "TOP-DOWN INTERVAL BOUNDS DFS",
  optimalComplexity: "O(n) / O(h)",
  optimalDesc: (
    <>
      Catches deep ancestor violations immediately in one clean <strong>O(n)</strong> traversal.
    </>
  ),
  arrayLabel: "tree nodes [5, 1, 7, 4, 8]",
  traceItems: ["5", "1", "7", "4", "8"],
  codeLines: CODE_LINES,
  trace: [
    { line: 4, p1: 0, p1Label: "node", hitIndices: [0], formulaText: "-∞ < 5 < +∞ ✓", storeLabel: "bounds =", storeItems: [{ text: "(-∞, +∞)", highlight: "cyan" }], status: "Root 5 inside (-∞, +∞) ✓ → check left & right" },
    { line: 6, p1: 1, p1Label: "node", hitIndices: [0, 1], formulaText: "-∞ < 1 < 5 ✓", storeLabel: "bounds =", storeItems: [{ text: "(-∞, 5)", highlight: "green" }], status: "Left child 1 inside (-∞, 5) ✓ → returns True" },
    { line: 7, p1: 2, p1Label: "node", hitIndices: [0, 1, 2], formulaText: "5 < 7 < +∞ ✓", storeLabel: "bounds =", storeItems: [{ text: "(5, +∞)", highlight: "cyan" }], status: "Right child 7 inside (5, +∞) ✓ → tighten for children" },
    { line: 4, p1: 3, p1Label: "node", badIndices: [0, 3], formulaText: "5 < 4 < 7  ✗!", storeLabel: "bounds =", storeItems: [{ text: "(5, 7)", highlight: "red" }, { text: "4 ∉ (5,7)", highlight: "red" }], status: "Left of 7 is 4: bounds (5, 7) → 4 is NOT > 5! TRAP CAUGHT!" },
    { line: 5, badIndices: [3], formulaText: "return False", storeLabel: "return =", storeItems: [{ text: "False", highlight: "red" }], status: "Return False immediately in O(n) time!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Each node checked once",
  spaceComplexity: "O(h)",
  spaceSub: "Recursion stack depth h",
  triggerHeadline: (
    <>
      Constraint depends on ancestors above? → <span style={{ color: "#86EFAC" }}>Pass Bounds Down</span>
    </>
  ),
  triggerBullets: [
    "Top-down DFS passes constraints DOWN (`lo, hi`); bottom-up DFS passes measurements UP (height).",
    "Alternative check: BST in-order traversal must be strictly increasing (`prev < curr`).",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
