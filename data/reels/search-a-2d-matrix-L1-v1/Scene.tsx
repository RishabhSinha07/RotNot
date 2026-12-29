import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def search_matrix(matrix: list[list[int]], target: int) -> bool:",
  "    rows, cols = len(matrix), len(matrix[0])",
  "    lo, hi = 0, rows * cols - 1",
  "    while lo <= hi:",
  "        mid = (lo + hi) // 2",
  "        r, c = mid // cols, mid % cols",
  "        val = matrix[r][c]",
  "        if val == target: return True",
  "        elif val < target: lo = mid + 1",
  "        else: hi = mid - 1",
  "    return False",
];

const CONFIG: DsaReelConfig = {
  title: "Search a 2D Matrix",
  lcNumber: "74",
  patternTag: "VIRTUAL 1D BINARY SEARCH",
  creditFallback: "LeetCode #74 · Search a 2D Matrix",
  problemText: (
    <>
      Given an <code style={{ color: "#FCD34D" }}>m × n</code> matrix where rows are sorted and each row starts{" "}
      <strong>greater than</strong> the previous row's end, find <code style={{ color: "#7DD3FC" }}>target</code> in{" "}
      <code style={{ color: "#86EFAC" }}>O(log(m·n))</code>.
    </>
  ),
  exampleHeader: "2×3 MATRIX FLATTENED · [[1,3,5], [7,10,11]], target = 3",
  exampleItems: [1, 3, 5, 7, 10, 11],
  exampleHighlightIndices: [1],
  exampleResultText: "mid=1 → (r=0, c=1) == 3  →  True",
  constraints: ["Row-major globally sorted", "Do not allocate a flattened copy"],
  intuitionBadge: "VIRTUAL 1D ARRAY · ZERO EXTRA MEMORY",
  bruteTitle: "FLATTEN INTO NEW LIST",
  bruteComplexity: "O(m·n)",
  bruteDesc: "Copying all cells into a 1D list destroys the O(log(m·n)) target before search even starts.",
  insightEyebrow: "ONE FORMULA MAPS 1D INDEX → 2D CELL",
  insightFormula: "r = mid // cols   |   c = mid % cols",
  insightDesc: (
    <>
      Run standard binary search over <code style={{ color: "#7DD3FC" }}>[0, rows × cols − 1]</code> and translate only the midpoint!
    </>
  ),
  insightCallout: "Always divide & mod by COLS (never rows!)",
  optimalTitle: "SINGLE VIRTUAL BINARY SEARCH",
  optimalComplexity: "O(log(m·n))",
  optimalDesc: (
    <>
      Reuses the exact closed-interval binary search template with <strong>O(1)</strong> memory and zero row-edge bugs.
    </>
  ),
  arrayLabel: "virtual 1D view (cols = 3, target = 3)",
  traceItems: [1, 3, 5, 7, 10, 11],
  codeLines: CODE_LINES,
  trace: [
    { line: 2, p1: 0, p1Label: "lo", p2: 5, p2Label: "hi", formulaText: "rows=2, cols=3", storeLabel: "range =", storeItems: [{ text: "[0..5]", highlight: "cyan" }], status: "Map 2×3 matrix to virtual indices [0..5]" },
    { line: 5, p1: 0, p1Label: "lo", anchor: 2, anchorLabel: "mid", p2: 5, p2Label: "hi", formulaText: "mid=2 → (0,2)=5", storeLabel: "cell =", storeItems: [{ text: "matrix[0][2]=5", highlight: "gold" }], status: "mid=2: 2//3=0, 2%3=2 → value 5 (> 3)" },
    { line: 9, p1: 0, p1Label: "lo", p2: 1, p2Label: "hi", badIndices: [2, 3, 4, 5], formulaText: "5 > 3 → hi = 1", storeLabel: "range =", storeItems: [{ text: "[0..1]", highlight: "cyan" }], status: "Discard [2..5] → narrow to [0..1]" },
    { line: 8, p1: 0, p1Label: "lo", anchor: 0, anchorLabel: "mid", p2: 1, p2Label: "hi", formulaText: "mid=0 → (0,0)=1", storeLabel: "cell =", storeItems: [{ text: "1 < 3 → lo=1", highlight: "gold" }], status: "mid=0: matrix[0][0]=1 < 3 → lo = mid + 1 = 1" },
    { line: 7, p1: 1, p1Label: "lo", anchor: 1, anchorLabel: "mid", p2: 1, p2Label: "hi", hitIndices: [1], formulaText: "mid=1 → (0,1)=3 ✓", storeLabel: "return =", storeItems: [{ text: "True", highlight: "green" }], status: "mid=1: 1//3=0, 1%3=1 → matrix[0][1]==3! Return True", done: true },
  ],
  timeComplexity: "O(log(m·n))",
  timeSub: "Single binary search pass",
  spaceComplexity: "O(1)",
  spaceSub: "No flattened array allocated",
  triggerHeadline: (
    <>
      Globally sorted 2D grid? → <span style={{ color: "#86EFAC" }}>divmod(mid, cols)</span>
    </>
  ),
  triggerBullets: [
    "Always divide and modulo by `cols` (width of each row), never `rows`.",
    "One binary search avoids boundary bugs between separate row and column searches.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
