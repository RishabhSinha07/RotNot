import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def reverse_list(head: ListNode | None) -> ListNode | None:",
  "    prev, curr = None, head",
  "    while curr:",
  "        nxt = curr.next     # 1. save rest of list",
  "        curr.next = prev    # 2. flip arrow backward",
  "        prev = curr         # 3. advance prev",
  "        curr = nxt          # 4. advance curr",
  "    return prev",
];

const CONFIG: DsaReelConfig = {
  title: "Reverse Linked List",
  lcNumber: "206",
  patternTag: "3-POINTER REWIRE",
  creditFallback: "LeetCode #206 · Reverse Linked List",
  problemText: (
    <>
      Given the <code style={{ color: "#FCD34D" }}>head</code> of a singly linked list,{" "}
      <strong>reverse all next pointers in place</strong> and return the new head.
    </>
  ),
  exampleHeader: "EXAMPLE · 1 → 2 → 3 → 4 → None",
  exampleItems: ["1→", "2→", "3→", "4→", "None"],
  exampleHighlightIndices: [3],
  exampleResultText: "Reversed: 4 → 3 → 2 → 1 → None",
  constraints: ["Singly linked (no prev ptr)", "Do it in O(1) extra space"],
  intuitionBadge: "SAVE NEXT · FLIP · STEP FORWARD",
  bruteTitle: "COPY VALUES INTO AN ARRAY",
  bruteComplexity: "O(n) space",
  bruteDesc: "Extracting nodes into a list or recursing O(n) deep wastes linear memory.",
  insightEyebrow: "THE 4-LINE POINTER DANCE (NEVER LOSE THE TAIL)",
  insightFormula: "nxt = curr.next → curr.next = prev",
  insightDesc: (
    <>
      Always <strong>save curr.next first</strong> before flipping the link backward, then slide both pointers right.
    </>
  ),
  insightCallout: "When curr reaches None, prev IS the new head!",
  optimalTitle: "ITERATIVE 3-POINTER IN-PLACE",
  optimalComplexity: "O(n) / O(1)",
  optimalDesc: (
    <>
      Reverses every link in a single pass with zero recursion stack overhead.
    </>
  ),
  arrayLabel: "nodes (1 → 2 → 3 → 4)",
  traceItems: ["1", "2", "3", "4"],
  codeLines: CODE_LINES,
  trace: [
    { line: 1, p1: 0, p1Label: "curr", formulaText: "prev = None", storeLabel: "links =", storeItems: [{ text: "1→2→3→4", highlight: "cyan" }], status: "Init prev=None, curr=1" },
    { line: 4, p1: 0, p1Label: "curr", p2: 1, p2Label: "nxt", hitIndices: [0], formulaText: "1.next = None", storeLabel: "reversed =", storeItems: [{ text: "None←1", highlight: "green" }], status: "Save nxt=2, flip 1→None, step prev=1, curr=2" },
    { line: 4, anchor: 0, anchorLabel: "prev", p1: 1, p1Label: "curr", p2: 2, p2Label: "nxt", hitIndices: [0, 1], formulaText: "2.next = 1", storeLabel: "reversed =", storeItems: [{ text: "None←1←2", highlight: "green" }], status: "Save nxt=3, flip 2→1, step prev=2, curr=3" },
    { line: 4, anchor: 1, anchorLabel: "prev", p1: 2, p1Label: "curr", p2: 3, p2Label: "nxt", hitIndices: [0, 1, 2], formulaText: "3.next = 2", storeLabel: "reversed =", storeItems: [{ text: "1←2←3", highlight: "green" }], status: "Save nxt=4, flip 3→2, step prev=3, curr=4" },
    { line: 4, anchor: 2, anchorLabel: "prev", p1: 3, p1Label: "curr", hitIndices: [0, 1, 2, 3], formulaText: "4.next = 3, curr=None", storeLabel: "reversed =", storeItems: [{ text: "4→3→2→1", highlight: "green" }], status: "Flip 4→3, step prev=4, curr=None → loop stops!" },
    { line: 7, hitIndices: [3], formulaText: "new head = 4", storeLabel: "return =", storeItems: [{ text: "Node(4)", highlight: "green" }], status: "Return prev (4) in O(n) time, O(1) space!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "One pass over all nodes",
  spaceComplexity: "O(1)",
  spaceSub: "Three pointer variables",
  triggerHeadline: (
    <>
      In-place linked list reversal? → <span style={{ color: "#86EFAC" }}>Save nxt, Flip, Advance</span>
    </>
  ),
  triggerBullets: [
    "Strict order prevents dangling pointers: save `curr.next`, then rewire `curr.next = prev`.",
    "Building block for Reverse Between, Palindrome Linked List, and Reverse Nodes in k-Group.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
