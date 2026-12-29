import React from "react";
import { DsaReelLayout, DsaReelConfig } from "../../../tools/web-renderer/DsaReelLayout";

const CODE_LINES = [
  "class LRUCache:",
  "    def __init__(self, cap: int):",
  "        self.cap, self.cache = cap, {}",
  "        self.L, self.R = Node(0,0), Node(0,0)  # LRU .. MRU",
  "        self.L.next, self.R.prev = self.R, self.L",
  "    def _remove(self, n): n.prev.next, n.next.prev = n.next, n.prev",
  "    def _insert(self, n):",
  "        p = self.R.prev; p.next = self.R.prev = n; n.prev, n.next = p, self.R",
  "    def get(self, k: int) -> int:",
  "        if k not in self.cache: return -1",
  "        self._remove(self.cache[k]); self._insert(self.cache[k])",
  "        return self.cache[k].val",
  "    def put(self, k: int, v: int) -> None:",
  "        if k in self.cache: self._remove(self.cache[k])",
  "        self.cache[k] = Node(k, v); self._insert(self.cache[k])",
  "        if len(self.cache) > self.cap:",
  "            lru = self.L.next; self._remove(lru); del self.cache[lru.key]",
];

const CONFIG: DsaReelConfig = {
  title: "LRU Cache",
  lcNumber: "146",
  patternTag: "HASHMAP + DOUBLY LINKED LIST",
  creditFallback: "LeetCode #146 · LRU Cache",
  problemText: (
    <>
      Design a cache with capacity <code style={{ color: "#FCD34D" }}>cap</code> supporting{" "}
      <code style={{ color: "#7DD3FC" }}>get(key)</code> and <code style={{ color: "#86EFAC" }}>put(key, val)</code> in{" "}
      <strong>O(1) time</strong>, evicting the <strong>least recently used</strong> key when full.
    </>
  ),
  exampleHeader: "EXAMPLE · cap = 2: put(1), put(2), get(1), put(3)",
  exampleItems: ["put(1)", "put(2)", "get(1)", "put(3)"],
  exampleHighlightIndices: [2, 3],
  exampleResultText: "get(1) refreshes 1  →  put(3) evicts 2!",
  constraints: ["O(1) average for get AND put", "Both get and put refresh recency"],
  intuitionBadge: "COMPOSE TWO O(1) DATA STRUCTURES",
  bruteTitle: "ARRAY / SINGLE LIST",
  bruteComplexity: "O(n) reorder",
  bruteDesc: "Shifting an accessed element to the front of an array takes O(n) time.",
  insightEyebrow: "MAP FINDS THE NODE · DLL MOVES IT IN O(1)",
  insightFormula: "dict[key → Node]  +  L ⇄ [LRU … MRU] ⇄ R",
  insightDesc: (
    <>
      Sentinel <code style={{ color: "#FDA4AF" }}>L</code> (oldest) and <code style={{ color: "#86EFAC" }}>R</code> (newest) let <code style={{ color: "#7DD3FC" }}>_remove</code> and <code style={{ color: "#FCD34D" }}>_insert</code> run with zero null checks!
    </>
  ),
  insightCallout: "Overflow? Evict self.L.next in O(1)!",
  optimalTitle: "HASHMAP + SENTINEL DLL",
  optimalComplexity: "O(1) / O(cap)",
  optimalDesc: (
    <>
      Two tiny helpers (<code style={{ color: "#7DD3FC" }}>_remove</code>, <code style={{ color: "#86EFAC" }}>_insert</code>) power both get and put cleanly.
    </>
  ),
  arrayLabel: "operations (cap = 2)",
  traceItems: ["put(1)", "put(2)", "get(1)", "put(3)"],
  codeLines: CODE_LINES,
  trace: [
    { line: 14, p1: 0, p1Label: "op", formulaText: "insert Node(1)", storeLabel: "L..R =", storeItems: [{ text: "1", highlight: "cyan" }], status: "put(1): cache={1}, DLL: L ⇄ 1 ⇄ R" },
    { line: 14, p1: 1, p1Label: "op", formulaText: "insert Node(2) at R", storeLabel: "L..R =", storeItems: [{ text: "1 (LRU)" }, { text: "2 (MRU)", highlight: "cyan" }], status: "put(2): cache={1,2}, DLL: L ⇄ 1 ⇄ 2 ⇄ R" },
    { line: 10, p1: 2, p1Label: "op", hitIndices: [2], formulaText: "get(1) → move 1 to R", storeLabel: "L..R =", storeItems: [{ text: "2 (LRU)", highlight: "gold" }, { text: "1 (MRU)", highlight: "green" }], status: "get(1): _remove(1) + _insert(1) → 2 is now LRU!" },
    { line: 14, p1: 3, p1Label: "op", formulaText: "insert 3 → len=3 > 2!", storeLabel: "L..R =", storeItems: [{ text: "2 (evict!)", highlight: "red" }, { text: "1" }, { text: "3", highlight: "cyan" }], status: "put(3): size 3 > cap 2 → must evict L.next (2)!" },
    { line: 16, p1: 3, p1Label: "op", hitIndices: [3], formulaText: "evict 2, del cache[2]", storeLabel: "L..R =", storeItems: [{ text: "1 (LRU)" }, { text: "3 (MRU)", highlight: "green" }], status: "Evict Node(2) & delete key 2 from dict → O(1)!", done: true },
  ],
  timeComplexity: "O(1)",
  timeSub: "Both get() and put() are O(1)",
  spaceComplexity: "O(cap)",
  spaceSub: "Bounded by cache capacity",
  triggerHeadline: (
    <>
      O(1) lookup + O(1) recency eviction? → <span style={{ color: "#86EFAC" }}>Dict + Doubly Linked List</span>
    </>
  ),
  triggerBullets: [
    "Store `key` inside every Node so when evicting `L.next`, you know which key to delete from `cache`.",
    "Dummy sentinels `L` and `R` eliminate every null-pointer corner case in `_remove` and `_insert`.",
  ],
};

export default function Scene(props: { timings: any; manifest: any }) {
  return <DsaReelLayout timings={props.timings} manifest={props.manifest} config={CONFIG} />;
}
