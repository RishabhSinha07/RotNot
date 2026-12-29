import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def level_order(root: TreeNode | None) -> list[list[int]]:",
  "    if not root: return []",
  "    q, res = deque([root]), []",
  "    while q:",
  "        level = []",
  "        for _ in range(len(q)):   # snapshot current level!",
  "            node = q.popleft()",
  "            level.append(node.val)",
  "            if node.left:  q.append(node.left)",
  "            if node.right: q.append(node.right)",
  "        res.append(level)",
  "    return res",
];

const CONFIG: DsaReelConfig = {
  title: "Tree Level Order BFS",
  lcNumber: "102",
  patternTag: "BFS DEQUE + LEVEL SNAPSHOT",
  creditFallback: "LeetCode #102 · Binary Tree Level Order Traversal",
  problemText: (
    <>
      Given <code style={{ color: "#FCD34D" }}>root</code> of a binary tree, return its node values grouped{" "}
      <strong>level by level</strong> from left to right as <code style={{ color: "#86EFAC" }}>list[list[int]]</code>.
    </>
  ),
  exampleHeader: "EXAMPLE · 3 → (9, 20 → (15, 7))",
  exampleItems: ["3", "9", "20", "15", "7"],
  exampleHighlightIndices: [1, 2],
  exampleResultText: "return [[3], [9, 20], [15, 7]]",
  constraints: ["Left-to-right within each level", "Empty tree returns []"],
  intuitionBadge: "SNAPSHOT len(q) TO SEAL EACH LEVEL",
  bruteTitle: "LIST.POP(0) AS A QUEUE",
  bruteComplexity: "O(n²) shift",
  bruteDesc: "Popping index 0 from a Python list shifts all remaining elements — always use collections.deque!",
  insightEyebrow: "THE UNIVERSAL LEVEL-BY-LEVEL BFS LOOP",
  insightFormula: "for _ in range(len(q)): popleft → push children",
  insightDesc: (
    <>
      <code style={{ color: "#FCD34D" }}>len(q)</code> is evaluated <strong>once</strong> at loop entry — locking the exact count of nodes on this level even as children append!
    </>
  ),
  insightCallout: "Zero (node, depth) tuples needed — pure FIFO layers",
  optimalTitle: "DEQUE BFS WITH LEVEL SNAPSHOT",
  optimalComplexity: "O(n) / O(w)",
  optimalDesc: (
    <>
      <code style={{ color: "#7DD3FC" }}>popleft()</code> is strictly O(1), and every node enters &amp; exits the queue once.
    </>
  ),
  arrayLabel: "tree nodes [3, 9, 20, 15, 7]",
  traceItems: ["3", "9", "20", "15", "7"],
  codeLines: CODE_LINES,
  trace: [
    { line: 2, p1: 0, p1Label: "q", formulaText: "q = [3]", storeLabel: "res =", storeItems: [], status: "Seed deque with root [3]" },
    { line: 5, p1: 0, p1Label: "pop", hitIndices: [0], formulaText: "len(q)=1 → pop 3", storeLabel: "q =", storeItems: [{ text: "9", highlight: "cyan" }, { text: "20", highlight: "cyan" }], status: "Level 0 (size 1): pop 3, push children 9 & 20 → res=[[3]]" },
    { line: 5, p1: 1, p1Label: "pop", p2: 2, p2Label: "pop", hitIndices: [1, 2], formulaText: "len(q)=2 → pop 9, 20", storeLabel: "q =", storeItems: [{ text: "15", highlight: "cyan" }, { text: "7", highlight: "cyan" }], status: "Level 1 (size 2): pop 9 & 20, push 15 & 7 → res=[[3],[9,20]]" },
    { line: 5, p1: 3, p1Label: "pop", p2: 4, p2Label: "pop", hitIndices: [3, 4], formulaText: "len(q)=2 → pop 15, 7", storeLabel: "q =", storeItems: [], status: "Level 2 (size 2): pop 15 & 7 (no children) → queue empty!" },
    { line: 11, hitIndices: [0, 1, 2, 3, 4], formulaText: "3 levels collected", storeLabel: "return =", storeItems: [{ text: "[[3],[9,20],[15,7]]", highlight: "green" }], status: "Return [[3], [9, 20], [15, 7]] in O(n) time!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Each node enqueued/dequeued 1×",
  spaceComplexity: "O(w)",
  spaceSub: "w = max level width (≤ n/2)",
  triggerHeadline: (
    <>
      Tree levels, right view, or BFS time steps? → <span style={{ color: "#86EFAC" }}>deque + range(len(q))</span>
    </>
  ),
  triggerBullets: [
    "Always use `collections.deque` + `popleft()` for O(1) pops — never `list.pop(0)`.",
    "Exact same level-snapshot loop powers Binary Tree Right Side View and Rotting Oranges.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
