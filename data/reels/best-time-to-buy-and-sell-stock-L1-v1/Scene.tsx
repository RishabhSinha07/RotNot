import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def max_profit(prices: list[int]) -> int:",
  "    min_price = float('inf')",
  "    best = 0",
  "    for p in prices:",
  "        if p < min_price:",
  "            min_price = p",
  "        else:",
  "            best = max(best, p - min_price)",
  "    return best",
];

const CONFIG: DsaReelConfig = {
  title: "Buy & Sell Stock",
  lcNumber: "121",
  patternTag: "SLIDING WINDOW / RUNNING MIN",
  creditFallback: "LeetCode #121 · Best Time to Buy & Sell Stock",
  problemText: (
    <>
      Given daily prices <code style={{ color: "#FCD34D" }}>prices[i]</code>, choose one day to <strong>buy</strong> and a{" "}
      <strong>later</strong> day to <strong>sell</strong> for maximum profit (or <code style={{ color: "#86EFAC" }}>0</code> if none).
    </>
  ),
  exampleHeader: "EXAMPLE · prices = [7, 1, 5, 3, 6, 4]",
  exampleItems: [7, 1, 5, 3, 6, 4],
  exampleHighlightIndices: [1, 4],
  exampleResultText: "Buy at 1, Sell at 6  →  profit = 5",
  constraints: ["Must buy strictly before selling", "At most 1 transaction allowed"],
  intuitionBadge: "TRACK LOWEST VALLEY SEEN SO FAR",
  bruteTitle: "CHECK EVERY (BUY, SELL) PAIR",
  bruteComplexity: "O(n²)",
  bruteDesc: "Nested loops test every later day against every earlier day — unnecessary repeated scans.",
  insightEyebrow: "BEST SELL TODAY = TODAY − CHEAPEST PAST DAY",
  insightFormula: "profit = price − min_so_far",
  insightDesc: (
    <>
      When a <strong>new low</strong> arrives, snap your buy pointer there immediately; otherwise test today's sell spread.
    </>
  ),
  insightCallout: "p < min_price → reset buy   |   else → update best",
  optimalTitle: "SINGLE-PASS RUNNING MINIMUM",
  optimalComplexity: "O(n) / O(1)",
  optimalDesc: (
    <>
      Maintain just two scalars (<code style={{ color: "#7DD3FC" }}>min_price</code> and <code style={{ color: "#86EFAC" }}>best</code>) in one clean sweep.
    </>
  ),
  arrayLabel: "prices[]",
  traceItems: [7, 1, 5, 3, 6, 4],
  codeLines: CODE_LINES,
  trace: [
    { line: 5, p1: 0, p1Label: "p", formulaText: "7 < inf → min=7", storeLabel: "state =", storeItems: [{ text: "min:7", highlight: "cyan" }, { text: "best:0" }], status: "Day 0 (price 7): set initial min_price = 7" },
    { line: 5, p1: 1, p1Label: "p", formulaText: "1 < 7 → min=1", storeLabel: "state =", storeItems: [{ text: "min:1", highlight: "gold" }, { text: "best:0" }], status: "Day 1 (price 1): cheaper valley! Reset min_price = 1" },
    { line: 7, anchor: 1, anchorLabel: "buy", p1: 2, p1Label: "p", formulaText: "5 − 1 = 4", storeLabel: "state =", storeItems: [{ text: "min:1" }, { text: "best:4", highlight: "green" }], status: "Day 2 (price 5): profit 5 − 1 = 4 → best = 4" },
    { line: 7, anchor: 1, anchorLabel: "buy", p1: 3, p1Label: "p", formulaText: "3 − 1 = 2", storeLabel: "state =", storeItems: [{ text: "min:1" }, { text: "best:4" }], status: "Day 3 (price 3): profit 2, best stays 4" },
    { line: 7, anchor: 1, anchorLabel: "buy", p1: 4, p1Label: "p", hitIndices: [1, 4], formulaText: "6 − 1 = 5!", storeLabel: "state =", storeItems: [{ text: "min:1" }, { text: "best:5", highlight: "green" }], status: "Day 4 (price 6): profit 6 − 1 = 5 → new best!" },
    { line: 7, anchor: 1, anchorLabel: "buy", p1: 5, p1Label: "p", formulaText: "4 − 1 = 3", storeLabel: "state =", storeItems: [{ text: "min:1" }, { text: "best:5", highlight: "green" }], status: "Day 5 (price 4): profit 3, best stays 5" },
    { line: 8, hitIndices: [1, 4], formulaText: "max profit = 5", storeLabel: "return =", storeItems: [{ text: "5", highlight: "green" }], status: "Return 5 in O(n) time and O(1) space!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "One pass over prices",
  spaceComplexity: "O(1)",
  spaceSub: "Two running variables",
  triggerHeadline: (
    <>
      Max (later − earlier) in one pass? → <span style={{ color: "#86EFAC" }}>Running Prefix Min</span>
    </>
  ),
  triggerBullets: [
    "Whenever a lower buy point appears, any earlier buy day can never beat it for future sells.",
    "This is the simplest sliding window: left jumps to right on any new minimum.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
