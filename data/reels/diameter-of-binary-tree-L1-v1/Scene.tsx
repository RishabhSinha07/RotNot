import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def diameter_of_binary_tree(root: TreeNode | None) -> int:",
  "    best = 0",
  "    def height(node: TreeNode | None) -> int:",
  "        nonlocal best",
  "        if not node: return 0",
  "        l, r = height(node.left), height(node.right)",
  "        best = max(best, l + r)    # path bending here",
  "        return 1 + max(l, r)       # branch sent upward",
  "    height(root)",
  "    return best",
];

const CONFIG: DsaReelConfig = {
  title: "Diameter of Binary Tree",
  lcNumber: "543",
  patternTag: "RETURN ONE · TRACK ANOTHER",
  creditFallback: "LeetCode #543 · Diameter of Binary Tree",
  problemText: (
    <>
      Return the length (in <strong>edges</strong>) of the <strong>longest path between any two nodes</strong> in a binary tree. The path may or may not pass through <code style={{ color: "#FCD34D" }}>root</code>.
    </>
  ),
  exampleHeader: "EXAMPLE · 1 → (2 → (4, 5), 3)",
  exampleItems: ["1", "2", "3", "4", "5"],
  exampleHighlightIndices: [3, 1, 0, 2],
  exampleResultText: "Path 4 → 2 → 1 → 3  =  3 edges",
  constraints: ["Length is EDGE count (nodes − 1)", "May NOT pass through root"],
  intuitionBadge: "RETURN HEIGHT UP · UPDATE NONLOCAL BEST",
  bruteTitle: "RECOMPUTE HEIGHT AT EVERY NODE",
  bruteComplexity: "O(n²)",
  bruteDesc: "Calling max_depth(left) + max_depth(right) at each node repeats work on skewed trees.",
  insightEyebrow: "THE #1 INTERVIEW TREE DFS PATTERN",
  insightFormula: "track: l + r   |   return: 1 + max(l, r)",
  insightDesc: (
    <>
      A path bending at <code style={{ color: "#FCD34D" }}>node</code> uses <strong>both</strong> branches (<code style={{ color: "#86EFAC" }}>l + r</code>), but parents can only extend <strong>one</strong> branch upward!
    </>
  ),
  insightCallout: "Mutate nonlocal `best` at every node in 1 pass",
  optimalTitle: "SINGLE-PASS POST-ORDER + ACCUMULATOR",
  optimalComplexity: "O(n) / O(h)",
  optimalDesc: (
    <>
      Computes height and global best simultaneously — exact same shape as Binary Tree Max Path Sum!
    </>
  ),
  arrayLabel: "tree nodes [1, 2, 3, 4, 5]",
  traceItems: ["1", "2", "3", "4", "5"],
  codeLines: CODE_LINES,
  trace: [
    { line: 7, p1: 3, p1Label: "node", p2: 4, p2Label: "node", formulaText: "h(4)=1, h(5)=1", storeLabel: "best =", storeItems: [{ text: "0" }, { text: "h(4)=1" }, { text: "h(5)=1" }], status: "Leaves 4 & 5 have l=0, r=0 → each returns height 1" },
    { line: 6, p1: 1, p1Label: "node", hitIndices: [3, 1, 4], formulaText: "node 2: l+r = 1+1 = 2", storeLabel: "best =", storeItems: [{ text: "2", highlight: "gold" }, { text: "ret h=2", highlight: "cyan" }], status: "At node 2: bend 4→2→5 is 2 edges (best=2); return h=2" },
    { line: 7, p1: 2, p1Label: "node", formulaText: "h(3) = 1", storeLabel: "best =", storeItems: [{ text: "2" }, { text: "h(3)=1", highlight: "cyan" }], status: "Leaf 3 has l=0, r=0 → returns height 1 up to root 1" },
    { line: 6, p1: 0, p1Label: "root", hitIndices: [3, 1, 0, 2], formulaText: "root 1: l+r = 2+1 = 3!", storeLabel: "best =", storeItems: [{ text: "3!", highlight: "green" }], status: "At root 1: left h=2 + right h=1 = 3 edges → best = 3!" },
    { line: 9, hitIndices: [3, 1, 0, 2], formulaText: "diameter = 3", storeLabel: "return =", storeItems: [{ text: "3", highlight: "green" }], status: "Return best = 3 in a single O(n) pass!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Each node computed once",
  spaceComplexity: "O(h)",
  spaceSub: "Recursion call stack",
  triggerHeadline: (
    <>
      Best path bending anywhere in a tree? → <span style={{ color: "#86EFAC" }}>Return Branch, Track Bend</span>
    </>
  ),
  triggerBullets: [
    "Separate what you RETURN (single extendable branch: `1 + max(l, r)`) from what you TRACK (`l + r`).",
    "This exact pattern unlocks LC #124 Binary Tree Maximum Path Sum (Hard) later!",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
