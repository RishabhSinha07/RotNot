import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def merge_two_lists(l1: ListNode | None, l2: ListNode | None):",
  "    dummy = tail = ListNode()",
  "    while l1 and l2:",
  "        if l1.val <= l2.val:",
  "            tail.next, l1 = l1, l1.next",
  "        else:",
  "            tail.next, l2 = l2, l2.next",
  "        tail = tail.next",
  "    tail.next = l1 or l2",
  "    return dummy.next",
];

const CONFIG: DsaReelConfig = {
  title: "Merge Two Sorted Lists",
  lcNumber: "21",
  patternTag: "DUMMY HEAD + SPLICE",
  creditFallback: "LeetCode #21 · Merge Two Sorted Lists",
  problemText: (
    <>
      Given two sorted linked lists <code style={{ color: "#FCD34D" }}>l1</code> and{" "}
      <code style={{ color: "#7DD3FC" }}>l2</code>, splice their existing nodes into{" "}
      <strong>one sorted linked list</strong> and return its head.
    </>
  ),
  exampleHeader: "EXAMPLE · l1 = [1, 3, 5],  l2 = [2, 4]",
  exampleItems: ["1", "2", "3", "4", "5"],
  exampleHighlightIndices: [0, 1, 2, 3, 4],
  exampleResultText: "Merged: 1 → 2 → 3 → 4 → 5",
  constraints: ["Reuse existing nodes (O(1) space)", "Either list may start empty"],
  intuitionBadge: "DUMMY HEAD KILLS ALL HEAD EDGE CASES",
  bruteTitle: "SPECIAL-CASE FIRST NODE + EMPTY INPUTS",
  bruteComplexity: "Bug-prone",
  bruteDesc: "Checking empty l1/l2 and initializing head separately duplicates logic and invites null bugs.",
  insightEyebrow: "ONE FAKE ANCHOR + ONE TAIL POINTER",
  insightFormula: "dummy = tail = ListNode()  →  return dummy.next",
  insightDesc: (
    <>
      Always compare <code style={{ color: "#FCD34D" }}>l1.val</code> vs <code style={{ color: "#7DD3FC" }}>l2.val</code>, attach the smaller node to <code style={{ color: "#86EFAC" }}>tail.next</code>, and advance.
    </>
  ),
  insightCallout: "Leftover sorted tail attaches in O(1): tail.next = l1 or l2",
  optimalTitle: "IN-PLACE DUMMY-HEAD MERGE",
  optimalComplexity: "O(n + m)",
  optimalDesc: (
    <>
      Zero extra nodes allocated (besides 1 dummy) and handles empty inputs automatically.
    </>
  ),
  arrayLabel: "l1 = [1, 3, 5]   |   l2 = [2, 4]",
  traceItems: ["L1:1", "L1:3", "L1:5", "L2:2", "L2:4"],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: 0, p1Label: "l1", p2: 3, p2Label: "l2", formulaText: "dummy → ?", storeLabel: "merged =", storeItems: [{ text: "dummy" }], status: "Create dummy anchor; compare l1=1 vs l2=2" },
    { line: 4, p1: 1, p1Label: "l1", p2: 3, p2Label: "l2", hitIndices: [0], formulaText: "1 ≤ 2 → take 1", storeLabel: "merged =", storeItems: [{ text: "1", highlight: "green" }], status: "Attach 1, advance l1→3 and tail→1" },
    { line: 6, p1: 1, p1Label: "l1", p2: 4, p2Label: "l2", hitIndices: [0, 3], formulaText: "2 < 3 → take 2", storeLabel: "merged =", storeItems: [{ text: "1" }, { text: "2", highlight: "green" }], status: "Attach 2, advance l2→4 and tail→2" },
    { line: 4, p1: 2, p1Label: "l1", p2: 4, p2Label: "l2", hitIndices: [0, 3, 1], formulaText: "3 ≤ 4 → take 3", storeLabel: "merged =", storeItems: [{ text: "1→2" }, { text: "3", highlight: "green" }], status: "Attach 3, advance l1→5 and tail→3" },
    { line: 6, p1: 2, p1Label: "l1", hitIndices: [0, 3, 1, 4], formulaText: "4 < 5 → take 4", storeLabel: "merged =", storeItems: [{ text: "1→2→3" }, { text: "4", highlight: "green" }], status: "Attach 4, l2 becomes None → loop exits!" },
    { line: 8, hitIndices: [0, 1, 2, 3, 4], formulaText: "tail.next = l1 (5)", storeLabel: "merged =", storeItems: [{ text: "1→2→3→4→5", highlight: "green" }], status: "Attach remaining l1 tail (5) in O(1)!" },
    { line: 9, hitIndices: [0, 1, 2, 3, 4], formulaText: "return dummy.next", storeLabel: "return =", storeItems: [{ text: "1→2→3→4→5", highlight: "green" }], status: "Return dummy.next in O(n+m) time, O(1) space!", done: true },
  ],
  timeComplexity: "O(n + m)",
  timeSub: "Each node linked at most once",
  spaceComplexity: "O(1)",
  spaceSub: "In-place pointer splicing",
  triggerHeadline: (
    <>
      Building or modifying a list's head? → <span style={{ color: "#86EFAC" }}>Dummy Head Node</span>
    </>
  ),
  triggerBullets: [
    "A dummy sentinel removes all `if head is None` branches cleanly.",
    "At loop exit, splice the non-empty remainder in one line: `tail.next = l1 or l2`.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
