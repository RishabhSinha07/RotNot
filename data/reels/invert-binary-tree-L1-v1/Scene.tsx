import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def invert_tree(root: TreeNode | None) -> TreeNode | None:",
  "    if not root:",
  "        return None",
  "    root.left, root.right = root.right, root.left",
  "    invert_tree(root.left)",
  "    invert_tree(root.right)",
  "    return root",
];

const CONFIG: DsaReelConfig = {
  title: "Invert Binary Tree",
  lcNumber: "226",
  patternTag: "TREE DFS · LOCAL SWAP",
  creditFallback: "LeetCode #226 · Invert Binary Tree",
  problemText: (
    <>
      Given the <code style={{ color: "#FCD34D" }}>root</code> of a binary tree,{" "}
      <strong>mirror the entire tree left-to-right</strong> (swap every node's left &amp; right subtrees) and return <code style={{ color: "#86EFAC" }}>root</code>.
    </>
  ),
  exampleHeader: "LEVEL ORDER · [4, 2, 7, 1, 3, 6, 9]",
  exampleItems: [4, 2, 7, 1, 3, 6, 9],
  exampleHighlightIndices: [1, 2],
  exampleResultText: "Mirrored: [4, 7, 2, 9, 6, 3, 1]",
  constraints: ["Handle empty tree (None)", "Every subtree mirrors recursively"],
  intuitionBadge: "TRUST RECURSION · ONE LOCAL ACTION",
  bruteTitle: "MANUAL LEVEL-BY-LEVEL REBUILD",
  bruteComplexity: "Verbose",
  bruteDesc: "Tracking parent indices in arrays adds needless bookkeeping when recursion is 5 lines.",
  insightEyebrow: "THE BASELINE TREE DFS SHAPE",
  insightFormula: "swap(left, right) → recurse(left) → recurse(right)",
  insightDesc: (
    <>
      Handle <code style={{ color: "#FDA4AF" }}>if not root: return None</code>, swap the two child pointers in Python tuple syntax, and let recursion mirror both halves.
    </>
  ),
  insightCallout: "Python tuple swap avoids needing a temp variable!",
  optimalTitle: "IN-PLACE RECURSIVE DFS",
  optimalComplexity: "O(n) / O(h)",
  optimalDesc: (
    <>
      Visits every node once with zero heap allocations — only the call stack of depth <code style={{ color: "#7DD3FC" }}>h</code>.
    </>
  ),
  arrayLabel: "tree level array [root, L, R, LL, LR, RL, RR]",
  traceItems: [4, 2, 7, 1, 3, 6, 9],
  codeLines: CODE_LINES,
  trace: [
    { line: 3, p1: 0, p1Label: "node", formulaText: "swap(2, 7)", storeLabel: "action =", storeItems: [{ text: "4: L⇄R", highlight: "gold" }], status: "At root 4: swap children 2 and 7 (and their subtrees)" },
    { line: 4, p1: 1, p1Label: "node", overrideValues: [4, 7, 2, 6, 9, 1, 3], formulaText: "recurse left (7)", storeLabel: "tree =", storeItems: [{ text: "4 → (7, 2)", highlight: "cyan" }], status: "Now recurse into new left child: node 7" },
    { line: 3, p1: 1, p1Label: "node", overrideValues: [4, 7, 2, 9, 6, 1, 3], hitIndices: [1, 3, 4], formulaText: "7: swap(6, 9)", storeLabel: "action =", storeItems: [{ text: "7 → (9, 6)", highlight: "green" }], status: "At node 7: swap leaves 6 and 9 → (9, 6)" },
    { line: 5, p1: 2, p1Label: "node", overrideValues: [4, 7, 2, 9, 6, 1, 3], formulaText: "recurse right (2)", storeLabel: "tree =", storeItems: [{ text: "visit 2", highlight: "cyan" }], status: "Back to root 4 → recurse into new right child: node 2" },
    { line: 3, p1: 2, p1Label: "node", overrideValues: [4, 7, 2, 9, 6, 3, 1], hitIndices: [2, 5, 6], formulaText: "2: swap(1, 3)", storeLabel: "action =", storeItems: [{ text: "2 → (3, 1)", highlight: "green" }], status: "At node 2: swap leaves 1 and 3 → (3, 1)" },
    { line: 6, overrideValues: [4, 7, 2, 9, 6, 3, 1], hitIndices: [0, 1, 2, 3, 4, 5, 6], formulaText: "mirrored!", storeLabel: "return =", storeItems: [{ text: "[4,7,2,9,6,3,1]", highlight: "green" }], status: "Return root 4 — entire tree mirrored in O(n)!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "One swap per node",
  spaceComplexity: "O(h)",
  spaceSub: "Recursion stack (h = height)",
  triggerHeadline: (
    <>
      Transform every node identically? → <span style={{ color: "#86EFAC" }}>Base Case + Local Op + Recurse</span>
    </>
  ),
  triggerBullets: [
    "Never manually trace 4 levels deep: prove it works for 1 node assuming children already work.",
    "Space is O(h): O(log n) for balanced trees, O(n) worst-case for skewed chains.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
