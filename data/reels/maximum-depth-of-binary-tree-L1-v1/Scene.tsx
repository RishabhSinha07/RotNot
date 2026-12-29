import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def max_depth(root: TreeNode | None) -> int:",
  "    if not root:",
  "        return 0",
  "    left_h = max_depth(root.left)",
  "    right_h = max_depth(root.right)",
  "    return 1 + max(left_h, right_h)",
];

const CONFIG: DsaReelConfig = {
  title: "Max Depth of Binary Tree",
  lcNumber: "104",
  patternTag: "BOTTOM-UP TREE DFS",
  creditFallback: "LeetCode #104 · Maximum Depth of Binary Tree",
  problemText: (
    <>
      Given <code style={{ color: "#FCD34D" }}>root</code> of a binary tree, return its{" "}
      <strong>maximum depth</strong> — the number of nodes along the longest path from root down to any leaf.
    </>
  ),
  exampleHeader: "EXAMPLE · root = 3 → (9, 20 → (15, 7))",
  exampleItems: ["3", "9", "20", "15", "7"],
  exampleHighlightIndices: [0, 2, 3],
  exampleResultText: "Longest path 3 → 20 → 15  →  depth 3",
  constraints: ["Empty tree has depth 0", "Single root node has depth 1"],
  intuitionBadge: "INFORMATION FLOWING UP THE CALL STACK",
  bruteTitle: "ENUMERATE EVERY ROOT-TO-LEAF PATH",
  bruteComplexity: "Extra state",
  bruteDesc: "Storing full paths wastes memory when a node only needs two integers from its children.",
  insightEyebrow: "ONE RECURRENCE RULES ALL HEIGHT PROBLEMS",
  insightFormula: "depth(node) = 1 + max(depth(L), depth(R))",
  insightDesc: (
    <>
      Null returns <code style={{ color: "#7DD3FC" }}>0</code>. Each parent asks both children for their height and adds <code style={{ color: "#86EFAC" }}>1</code> for itself!
    </>
  ),
  insightCallout: "Information flows BOTTOM-UP: leaves → root",
  optimalTitle: "POST-ORDER HEIGHT RETURN",
  optimalComplexity: "O(n) / O(h)",
  optimalDesc: (
    <>
      5 clean lines — the exact foundation for Diameter, Balanced Tree, and Max Path Sum.
    </>
  ),
  arrayLabel: "tree nodes [3, 9, 20, 15, 7]",
  traceItems: ["3", "9", "20", "15", "7"],
  codeLines: CODE_LINES,
  trace: [
    { line: 3, p1: 0, p1Label: "call", formulaText: "ask left (9)", storeLabel: "heights =", storeItems: [{ text: "3 waiting...", highlight: "cyan" }], status: "Start at root 3 → ask left child (9) for height" },
    { line: 5, p1: 1, p1Label: "leaf", hitIndices: [1], formulaText: "9: 1 + max(0,0) = 1", storeLabel: "heights =", storeItems: [{ text: "h(9)=1", highlight: "green" }], status: "Leaf 9 has None children (0,0) → returns 1 up to 3" },
    { line: 5, p1: 3, p1Label: "leaf", p2: 4, p2Label: "leaf", hitIndices: [3, 4], formulaText: "15→1, 7→1", storeLabel: "heights =", storeItems: [{ text: "h(9)=1" }, { text: "h(15)=1", highlight: "green" }, { text: "h(7)=1", highlight: "green" }], status: "Right subtree leaves 15 and 7 each return 1 to 20" },
    { line: 5, p1: 2, p1Label: "node", hitIndices: [2, 3, 4], formulaText: "20: 1 + max(1,1) = 2", storeLabel: "heights =", storeItems: [{ text: "h(9)=1" }, { text: "h(20)=2", highlight: "gold" }], status: "Node 20 computes 1 + max(1, 1) = 2 → returns 2 to 3" },
    { line: 5, p1: 0, p1Label: "root", hitIndices: [0, 2, 3], formulaText: "3: 1 + max(1,2) = 3!", storeLabel: "return =", storeItems: [{ text: "3", highlight: "green" }], status: "Root 3 computes 1 + max(1, 2) = 3 → return 3!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Each node visited once",
  spaceComplexity: "O(h)",
  spaceSub: "Call stack depth h",
  triggerHeadline: (
    <>
      Height / count / sum from children? → <span style={{ color: "#86EFAC" }}>Return Value Bottom-Up</span>
    </>
  ),
  triggerBullets: [
    "Whenever a node's answer depends on its subtrees, recurse first (post-order) and combine return values.",
    "Always verify the base case: `None` returns `0` for node-count height.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
