import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "def is_valid(s: str) -> bool:",
  "    pairs = {')': '(', ']': '[', '}': '{'}",
  "    stack: list[str] = []",
  "    for ch in s:",
  "        if ch in pairs:",
  "            if not stack or stack[-1] != pairs[ch]:",
  "                return False",
  "            stack.pop()",
  "        else:",
  "            stack.append(ch)",
  "    return not stack",
];

const CONFIG: DsaReelConfig = {
  title: "Valid Parentheses",
  lcNumber: "20",
  patternTag: "LIFO STACK",
  creditFallback: "LeetCode #20 · Valid Parentheses (LIFO Stack)",
  problemText: (
    <>
      Given bracket string <code style={{ color: "#FCD34D" }}>s</code> containing{" "}
      <code style={{ color: "#7DD3FC" }}>()[]&#123;&#125;</code>, return <code style={{ color: "#86EFAC" }}>True</code> if every opener closes in exact nested order.
    </>
  ),
  exampleHeader: 'EXAMPLE · s = "([])"',
  exampleItems: ["(", "[", "]", ")"],
  exampleHighlightIndices: [0, 1, 2, 3],
  exampleResultText: '"([])" → True   |   "([)]" → False',
  constraints: ["Same type must match", "Must close inner before outer"],
  intuitionBadge: "LAST OPENED MUST CLOSE FIRST",
  bruteTitle: "REPEATED STRING REPLACE",
  bruteComplexity: "O(n²)",
  bruteDesc: 'Repeatedly deleting "()", "[]", "{}" rescans the entire string on every pass.',
  insightEyebrow: "NESTING ORDER = LIFO STACK",
  insightFormula: "opener → push   |   closer → must match top",
  insightDesc: (
    <>
      The <strong>most recent unclosed bracket</strong> always sits on top of the stack, ready to match in O(1).
    </>
  ),
  insightCallout: "At the end, stack MUST be empty",
  optimalTitle: "SINGLE-PASS STACK + PAIR MAP",
  optimalComplexity: "O(n) / O(n)",
  optimalDesc: (
    <>
      Each bracket is pushed once and popped once — clean <strong>O(n)</strong> validation with zero rescans.
    </>
  ),
  arrayLabel: 's = "([])"',
  traceItems: ["(", "[", "]", ")"],
  codeLines: CODE_LINES,
  trace: [
    { line: 9, p1: 0, p1Label: "ch", formulaText: "opener '('", storeLabel: "stack =", storeItems: [{ text: "(", highlight: "cyan" }], status: "Index 0 '(': opener → push onto stack" },
    { line: 9, p1: 1, p1Label: "ch", formulaText: "opener '['", storeLabel: "stack =", storeItems: [{ text: "(" }, { text: "[", highlight: "cyan" }], status: "Index 1 '[': opener → push onto stack" },
    { line: 5, p1: 2, p1Label: "ch", formulaText: "top '[' == pairs[']']", storeLabel: "stack =", storeItems: [{ text: "(" }, { text: "[", highlight: "green" }], status: "Index 2 ']': matches top '[' ✓" },
    { line: 7, p1: 2, p1Label: "ch", hitIndices: [1, 2], formulaText: "pop '['", storeLabel: "stack =", storeItems: [{ text: "(" }], status: "Pop '[' — inner pair resolved!" },
    { line: 5, p1: 3, p1Label: "ch", formulaText: "top '(' == pairs[')']", storeLabel: "stack =", storeItems: [{ text: "(", highlight: "green" }], status: "Index 3 ')': matches top '(' ✓" },
    { line: 7, p1: 3, p1Label: "ch", hitIndices: [0, 1, 2, 3], formulaText: "pop '('", storeLabel: "stack =", storeItems: [], status: "Pop '(' — stack is now empty!" },
    { line: 10, hitIndices: [0, 1, 2, 3], formulaText: "not stack → True", storeLabel: "return =", storeItems: [{ text: "True", highlight: "green" }], status: "Stack empty at end → return True!", done: true },
  ],
  timeComplexity: "O(n)",
  timeSub: "One push/pop per bracket",
  spaceComplexity: "O(n)",
  spaceSub: "Worst-case all openers",
  triggerHeadline: (
    <>
      Nested matching scopes or pairs? → <span style={{ color: "#86EFAC" }}>LIFO Stack</span>
    </>
  ),
  triggerBullets: [
    "Map closing brackets to openers so every check is a clean 1-line top comparison.",
    "Don't forget edge cases: closer on empty stack (return False) and leftover openers at end (return not stack).",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
