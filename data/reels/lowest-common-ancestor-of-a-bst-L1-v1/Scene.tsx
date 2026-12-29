import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def lowest_common_ancestor(root, p, q):",
  "    curr = root",
  "    while curr:",
  "        if p.val < curr.val and q.val < curr.val:",
  "            curr = curr.left",
  "        elif p.val > curr.val and q.val > curr.val:",
  "            curr = curr.right",
  "        else:",
  "            return curr   # split point IS the LCA!",
];

const CONFIG: DsaReelConfig = {
  title: "LCA of a BST",
  lcNumber: "235",
  patternTag: "BST ORDERING · SPLIT POINT",
  creditFallback: "LeetCode #235 · Lowest Common Ancestor of a BST",
  problemText: (
    <>
      Given a <strong>Binary Search Tree</strong> and two nodes <code style={{ color: "#FCD34D" }}>p</code> and{" "}
      <code style={{ color: "#7DD3FC" }}>q</code>, return their <strong>lowest common ancestor</strong> (a node can be its own descendant).
    </>
  ),
  exampleHeader: "BST · root = 6 → (2 → (0, 4), 8),  p = 2, q = 4",
  exampleItems: [6, 2, 8, 0, 4],
  exampleHighlightIndices: [1],
  exampleResultText: "Split happens at 2 (2 == p, 4 > 2)  →  return 2",
  constraints: ["Valid BST: left < root < right", "Both p and q exist in tree"],
  intuitionBadge: "THE FIRST SPLIT NODE IS ALWAYS THE LCA",
  bruteTitle: "GENERAL BINARY TREE DFS",
  bruteComplexity: "O(n) / O(h)",
  bruteDesc: "Searching both subtrees ignores BST ordering and visits every node unnecessarily.",
  insightEyebrow: "ONE PATH DOWN · ZERO RECURSION",
  insightFormula: "both < curr → left  |  both > curr → right  |  else → LCA",
  insightDesc: (
    <>
      Walk down while <code style={{ color: "#FCD34D" }}>p</code> and <code style={{ color: "#7DD3FC" }}>q</code> stay on the <strong>same side</strong>. The instant they diverge (or match curr), stop!
    </>
  ),
  insightCallout: "Iterative while loop runs in O(1) extra space!",
  optimalTitle: "ITERATIVE BST SPLIT SEARCH",
  optimalComplexity: "O(h) / O(1)",
  optimalDesc: (
    <>
      Never backtracks — cuts straight down a single branch in <strong>O(log n)</strong> on balanced BSTs.
    </>
  ),
  arrayLabel: "BST nodes [6, 2, 8, 0, 4]  (p=2, q=4)",
  traceItems: [6, 2, 8, 0, 4],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: 0, p1Label: "curr", formulaText: "curr = 6", storeLabel: "targets =", storeItems: [{ text: "p=2", highlight: "gold" }, { text: "q=4", highlight: "cyan" }], status: "Start at root 6: compare p=2 and q=4 against 6" },
    { line: 3, p1: 0, p1Label: "curr", formulaText: "2 < 6 AND 4 < 6", storeLabel: "dir =", storeItems: [{ text: "both smaller → LEFT", highlight: "cyan" }], status: "Both 2 and 4 are strictly < 6 → discard right (8)!" },
    { line: 4, p1: 1, p1Label: "curr", badIndices: [2], formulaText: "curr = curr.left (2)", storeLabel: "curr =", storeItems: [{ text: "Node(2)", highlight: "gold" }], status: "Step left to node 2" },
    { line: 7, p1: 1, p1Label: "curr", hitIndices: [1, 4], formulaText: "2 == 2, 4 > 2 → SPLIT!", storeLabel: "match =", storeItems: [{ text: "SPLIT AT 2!", highlight: "green" }], status: "Neither both < 2 nor both > 2 → split point found!" },
    { line: 8, hitIndices: [1], formulaText: "LCA = Node(2)", storeLabel: "return =", storeItems: [{ text: "Node(2)", highlight: "green" }], status: "Return Node(2) in O(h) time and O(1) space!", done: true },
  ],
  timeComplexity: "O(h)",
  timeSub: "O(log n) balanced, O(n) skewed",
  spaceComplexity: "O(1)",
  spaceSub: "Iterative single pointer",
  triggerHeadline: (
    <>
      LCA inside a BST? → <span style={{ color: "#86EFAC" }}>Walk Down to First Split</span>
    </>
  ),
  triggerBullets: [
    "Always notice 'BST' vs 'Binary Tree' in the prompt — BST cuts time from O(n) to O(h) and space to O(1).",
    "The `else` branch automatically handles both opposite-side splits AND when `curr` equals `p` or `q`.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
