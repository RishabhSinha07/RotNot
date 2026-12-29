import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def has_cycle(head: ListNode | None) -> bool:",
  "    slow = fast = head",
  "    while fast and fast.next:",
  "        slow = slow.next",
  "        fast = fast.next.next",
  "        if slow is fast:",
  "            return True",
  "    return False",
];

const CONFIG: DsaReelConfig = {
  title: "Linked List Cycle",
  lcNumber: "141",
  patternTag: "FLOYD'S TORTOISE & HARE",
  creditFallback: "LeetCode #141 · Linked List Cycle",
  problemText: (
    <>
      Given <code style={{ color: "#FCD34D" }}>head</code> of a linked list, return{" "}
      <code style={{ color: "#86EFAC" }}>True</code> if any node's <code style={{ color: "#7DD3FC" }}>next</code> pointer loops back to a previous node, using{" "}
      <strong>O(1) extra space</strong>.
    </>
  ),
  exampleHeader: "EXAMPLE · 3 → 2 → 0 → -4 ↺ (back to 2)",
  exampleItems: ["3", "2", "0", "-4↺"],
  exampleHighlightIndices: [1, 2, 3],
  exampleResultText: "Cycle 2 → 0 → -4 → 2  →  return True",
  constraints: ["Do NOT modify node values", "Required space: O(1)"],
  intuitionBadge: "RELATIVE SPEED = 1 · GUARANTEED COLLISION",
  bruteTitle: "VISITED NODE HASHSET",
  bruteComplexity: "O(n) space",
  bruteDesc: "Storing every node reference works in O(n) time, but fails the O(1) memory follow-up.",
  insightEyebrow: "WHY FAST NEVER SKIPS OVER SLOW",
  insightFormula: "slow += 1 step   |   fast += 2 steps",
  insightDesc: (
    <>
      Inside a loop, <code style={{ color: "#7DD3FC" }}>fast</code> shrinks the distance to <code style={{ color: "#FCD34D" }}>slow</code> by <strong>exactly 1 node per tick</strong> — collision is inevitable!
    </>
  ),
  insightCallout: "No cycle → fast hits None first → return False",
  optimalTitle: "FAST & SLOW POINTERS",
  optimalComplexity: "O(n) / O(1)",
  optimalDesc: (
    <>
      Just two references (<code style={{ color: "#FCD34D" }}>slow</code> and <code style={{ color: "#7DD3FC" }}>fast</code>) detect any cycle cleanly in linear time.
    </>
  ),
  arrayLabel: "3 → 2 → 0 → -4 (loops back to 2)",
  traceItems: ["3", "2", "0", "-4↺"],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: 0, p1Label: "S", p2: 0, p2Label: "F", formulaText: "S=3, F=3", storeLabel: "step =", storeItems: [{ text: "init at head" }], status: "Start both slow (S) and fast (F) at head (3)" },
    { line: 4, p1: 1, p1Label: "S", p2: 2, p2Label: "F", formulaText: "S→2, F→0", storeLabel: "step =", storeItems: [{ text: "tick 1", highlight: "cyan" }], status: "Tick 1: slow +1 → node 2, fast +2 → node 0" },
    { line: 4, p1: 2, p1Label: "S", p2: 1, p2Label: "F", formulaText: "S→0, F loops→2", storeLabel: "step =", storeItems: [{ text: "tick 2 (gap=1)", highlight: "gold" }], status: "Tick 2: slow→0, fast wraps -4→2 (gap now 1!)" },
    { line: 5, p1: 3, p1Label: "S", p2: 3, p2Label: "F", hitIndices: [3], formulaText: "S == F at -4!", storeLabel: "match =", storeItems: [{ text: "COLLISION!", highlight: "green" }], status: "Tick 3: slow→-4, fast 2→0→-4 → exact collision!" },
    { line: 6, hitIndices: [1, 2, 3], formulaText: "cycle confirmed", storeLabel: "return =", storeItems: [{ text: "True", highlight: "green" }], status: "Return True in O(n) time and O(1) space!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "Collides within 1 cycle pass",
  spaceComplexity: "O(1)",
  spaceSub: "Only slow & fast pointers",
  triggerHeadline: (
    <>
      Cycle or midpoint in O(1) space? → <span style={{ color: "#86EFAC" }}>Fast & Slow Pointers</span>
    </>
  ),
  triggerBullets: [
    "Always guard the loop with `while fast and fast.next:` before calling `fast.next.next`.",
    "Compare object identity (`slow is fast`), never `.val` (duplicate values can exist without a cycle).",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
