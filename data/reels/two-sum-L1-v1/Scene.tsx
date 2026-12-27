import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

type Beat = {
  id: string;
  start_sec: number;
  duration_sec: number;
  audio_duration_sec?: number;
  text: string;
};

type Props = {
  timings: { total_duration_sec?: number; beats?: Beat[] };
  manifest: { credits?: Array<{ display_text: string; url: string }> };
};

const NUMS = [2, 11, 7, 15];
const TARGET = 9;

const CODE_LINES = [
  "def two_sum(nums: list[int], target: int) -> list[int]:",
  "    seen: dict[int, int] = {}",
  "    for i, num in enumerate(nums):",
  "        need = target - num",
  "        if need in seen:",
  "            return [seen[need], i]",
  "        seen[num] = i",
];

type TraceStep = {
  line: number;
  i: number;
  num: number | null;
  need: number | null;
  seen: Array<[number, number]>;
  status: string;
  hitKey: number | null;
  done: boolean;
};

const TRACE: TraceStep[] = [
  { line: 1, i: -1, num: null, need: null, seen: [], status: "Initialize empty HashMap: seen = {}", hitKey: null, done: false },
  { line: 2, i: 0, num: 2, need: null, seen: [], status: "i = 0, num = 2", hitKey: null, done: false },
  { line: 3, i: 0, num: 2, need: 7, seen: [], status: "need = 9 - 2 = 7", hitKey: null, done: false },
  { line: 4, i: 0, num: 2, need: 7, seen: [], status: "Is 7 in seen? No", hitKey: null, done: false },
  { line: 6, i: 0, num: 2, need: 7, seen: [[2, 0]], status: "Store seen[2] = 0", hitKey: null, done: false },
  { line: 2, i: 1, num: 11, need: null, seen: [[2, 0]], status: "i = 1, num = 11", hitKey: null, done: false },
  { line: 3, i: 1, num: 11, need: -2, seen: [[2, 0]], status: "need = 9 - 11 = -2", hitKey: null, done: false },
  { line: 4, i: 1, num: 11, need: -2, seen: [[2, 0]], status: "Is -2 in seen? No", hitKey: null, done: false },
  { line: 6, i: 1, num: 11, need: -2, seen: [[2, 0], [11, 1]], status: "Store seen[11] = 1", hitKey: null, done: false },
  { line: 2, i: 2, num: 7, need: null, seen: [[2, 0], [11, 1]], status: "i = 2, num = 7", hitKey: null, done: false },
  { line: 3, i: 2, num: 7, need: 2, seen: [[2, 0], [11, 1]], status: "need = 9 - 7 = 2", hitKey: null, done: false },
  { line: 4, i: 2, num: 7, need: 2, seen: [[2, 0], [11, 1]], status: "Is 2 in seen? YES! (at index 0)", hitKey: 2, done: false },
  { line: 5, i: 2, num: 7, need: 2, seen: [[2, 0], [11, 1]], status: "Return [0, 2] — Done in O(n)!", hitKey: 2, done: true },
];

const highlightLine = (line: string) => {
  const kw = /\b(def|for|in|if|return|enumerate|list|dict|int)\b/g;
  const parts: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = kw.exec(line)) !== null) {
    if (m.index > last) parts.push(line.slice(last, m.index));
    const word = m[0];
    const color = ["list", "dict", "int", "enumerate"].includes(word) ? "#7DD3FC" : "#F5B841";
    parts.push(
      <span key={m.index} style={{ color, fontWeight: 700 }}>
        {word}
      </span>
    );
    last = m.index + word.length;
  }
  if (last < line.length) parts.push(line.slice(last));
  return parts;
};

export default function TwoSumScene({ timings, manifest }: Props) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const getBeat = (id: string, fallbackStart: number, fallbackDur: number) =>
    beats.find((b) => b.id === id) || { id, start_sec: fallbackStart, duration_sec: fallbackDur, text: "" };

  const bProb = getBeat("problem", 0, 15);
  const bInt = getBeat("intuition", 15, 22);
  const bCode = getBeat("code_walkthrough", 37, 34);
  const bTrig = getBeat("trigger", 71, 16);

  const creditText =
    manifest?.credits?.[0]?.display_text || "LeetCode #1 · Two Sum (Hashing Pattern)";

  const isPhase2 = sec >= bCode.start_sec && sec < bTrig.start_sec;
  const isTrigger = sec >= bTrig.start_sec;
  const isIntuition = sec >= bInt.start_sec && sec < bCode.start_sec;

  // Map Beat 3 time cleanly across all 13 execution trace steps
  const codeElapsed = Math.max(0, sec - bCode.start_sec);
  const codeSpan = Math.max(1, bCode.duration_sec - 1.2);
  const stepIdx = isTrigger
    ? TRACE.length - 1
    : Math.min(TRACE.length - 1, Math.floor((codeElapsed / codeSpan) * TRACE.length));
  const step = TRACE[stepIdx];

  const headerSpring = spring({ frame, fps, config: { damping: 16 } });

  // Clean viewer-facing section badges (no curriculum/phase jargon)
  let phaseLabel = "PROBLEM STATEMENT";
  let phaseColor = "#7DD3FC";
  let phaseBg = "rgba(56, 189, 248, 0.14)";
  let phaseBorder = "rgba(56, 189, 248, 0.45)";
  if (isIntuition) {
    phaseLabel = "COMPLEMENT INTUITION";
    phaseColor = "#F5B841";
    phaseBg = "rgba(245, 184, 65, 0.14)";
    phaseBorder = "rgba(245, 184, 65, 0.45)";
  } else if (isPhase2) {
    phaseLabel = "LIVE PYTHON TRACE";
    phaseColor = "#86EFAC";
    phaseBg = "rgba(63, 185, 80, 0.16)";
    phaseBorder = "rgba(63, 185, 80, 0.5)";
  } else if (isTrigger) {
    phaseLabel = "COMPLEXITY & TRIGGER";
    phaseColor = "#E5C07B";
    phaseBg = "rgba(229, 192, 123, 0.16)";
    phaseBorder = "rgba(229, 192, 123, 0.5)";
  }

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0D0F14",
        backgroundImage:
          "radial-gradient(circle at 50% 18%, rgba(56,189,248,0.08), transparent 55%), linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 72px 72px, 72px 72px",
        color: "#F3F4F6",
        fontFamily: '-apple-system, BlinkMacSystemFont, "Helvetica Neue", Inter, sans-serif',
        padding: "68px 54px 136px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {/* TOP HEADER */}
      <div
        style={{
          textAlign: "center",
          transform: `translateY(${interpolate(headerSpring, [0, 1], [-18, 0])}px)`,
          opacity: headerSpring,
        }}
      >
        <div style={{ fontSize: 56, fontWeight: 800, letterSpacing: "-0.025em", color: "#F8FAFC" }}>
          Two Sum <span style={{ color: "#94A3B8", fontWeight: 600 }}>#1</span>
        </div>
        <div
          style={{
            display: "inline-block",
            marginTop: 14,
            padding: "8px 22px",
            borderRadius: 999,
            background: phaseBg,
            border: `1.5px solid ${phaseBorder}`,
            color: phaseColor,
            fontSize: 20,
            fontFamily: "ui-monospace, Menlo, monospace",
            fontWeight: 700,
            letterSpacing: "0.06em",
          }}
        >
          {phaseLabel}
        </div>
      </div>

      {/* MAIN BODY — SWITCHES CLEANLY BETWEEN PHASE 1 (INTUITION), PHASE 2 (LIVE CODE), AND TRIGGER */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 26, marginTop: 22 }}>
        {/* PROBLEM STATEMENT + VISUAL EXAMPLE */}
        {!isIntuition && !isPhase2 && !isTrigger && (
          <>
            {/* Readable Problem Statement Card */}
            <div
              style={{
                background: "rgba(20, 24, 34, 0.94)",
                border: "1.5px solid rgba(56, 189, 248, 0.42)",
                borderRadius: 22,
                padding: "24px 28px",
                textAlign: "left",
              }}
            >
              <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 18, fontWeight: 700, color: "#7DD3FC", letterSpacing: "0.08em" }}>
                PROBLEM
              </div>
              <div style={{ marginTop: 10, fontSize: 27, fontWeight: 600, color: "#F8FAFC", lineHeight: 1.42 }}>
                Given an integer array <code style={{ color: "#FCD34D", fontFamily: "ui-monospace, Menlo, monospace" }}>nums</code> and an integer{" "}
                <code style={{ color: "#FCD34D", fontFamily: "ui-monospace, Menlo, monospace" }}>target</code>, return the indices of the two numbers that add up to{" "}
                <code style={{ color: "#FCD34D", fontFamily: "ui-monospace, Menlo, monospace" }}>target</code>.
              </div>
            </div>

            <div
              style={{
                background: "rgba(20, 24, 34, 0.92)",
                border: "1.5px solid rgba(255,255,255,0.12)",
                borderRadius: 24,
                padding: "26px 28px",
                textAlign: "center",
              }}
            >
              <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 19, color: "#94A3B8", letterSpacing: "0.08em" }}>
                EXAMPLE · target = {TARGET}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 18, marginTop: 24 }}>
                {NUMS.map((val, idx) => {
                  const isAnswer = sec > bProb.start_sec + 5.5 && (idx === 0 || idx === 2);
                  return (
                    <div
                      key={idx}
                      style={{
                        padding: "22px 12px",
                        borderRadius: 20,
                        background: isAnswer ? "rgba(63, 185, 80, 0.18)" : "rgba(30, 36, 50, 0.9)",
                        border: isAnswer ? "2.5px solid #3FB950" : "1.5px solid rgba(255,255,255,0.14)",
                        transform: isAnswer ? "translateY(-6px)" : "none",
                      }}
                    >
                      <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 18, color: "#94A3B8" }}>
                        i = {idx}
                      </div>
                      <div style={{ fontSize: 48, fontWeight: 800, marginTop: 6, color: isAnswer ? "#86EFAC" : "#F8FAFC" }}>
                        {val}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  marginTop: 26,
                  padding: "16px 20px",
                  borderRadius: 16,
                  background: "rgba(63, 185, 80, 0.12)",
                  border: "1.5px solid rgba(63, 185, 80, 0.45)",
                  fontFamily: "ui-monospace, Menlo, monospace",
                  fontSize: 27,
                  fontWeight: 800,
                  color: "#86EFAC",
                  opacity: interpolate(sec, [bProb.start_sec + 5.0, bProb.start_sec + 6.5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
                }}
              >
                nums[0] + nums[2] = 2 + 7 = 9  →  return [0, 2]
              </div>
            </div>

            <div
              style={{
                background: "rgba(20, 24, 34, 0.88)",
                border: "1.5px solid rgba(255,255,255,0.1)",
                borderRadius: 20,
                padding: "20px 24px",
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 16,
                textAlign: "center",
              }}
            >
              <div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 17, color: "#94A3B8" }}>CONSTRAINT 1</div>
                <div style={{ fontSize: 23, fontWeight: 700, marginTop: 6, color: "#E2E8F0" }}>No reusing same index</div>
              </div>
              <div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 17, color: "#94A3B8" }}>CONSTRAINT 2</div>
                <div style={{ fontSize: 23, fontWeight: 700, marginTop: 6, color: "#E2E8F0" }}>Exactly 1 valid pair</div>
              </div>
            </div>
          </>
        )}

        {/* PHASE 1B: INTUITION (ZERO CODE!) */}
        {isIntuition && (
          <>
            {/* Slow Brute Force Card */}
            <div
              style={{
                background: "rgba(38, 18, 24, 0.72)",
                border: "1.5px solid rgba(244, 63, 94, 0.48)",
                borderRadius: 22,
                padding: "24px 28px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 21, fontWeight: 700, color: "#FDA4AF" }}>
                  BRUTE FORCE (NESTED LOOPS)
                </span>
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 26, fontWeight: 800, color: "#F43F5E" }}>
                  O(n²)
                </span>
              </div>
              <div style={{ marginTop: 14, fontSize: 24, color: "#E2E8F0", lineHeight: 1.4 }}>
                Test every pair (i, j) against every remaining element — re-scanning the same array repeatedly.
              </div>
            </div>

            {/* Key Insight Formula Card */}
            <div
              style={{
                background: "rgba(20, 24, 34, 0.94)",
                border: "2px solid rgba(245, 184, 65, 0.65)",
                borderRadius: 24,
                padding: "30px 28px",
                textAlign: "center",
              }}
            >
              <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 20, fontWeight: 700, color: "#F5B841", letterSpacing: "0.08em" }}>
                FLIP THE QUESTION · COMPLEMENT INSIGHT
              </div>
              <div
                style={{
                  marginTop: 20,
                  fontFamily: "ui-monospace, Menlo, monospace",
                  fontSize: 44,
                  fontWeight: 800,
                  color: "#FCD34D",
                }}
              >
                need = target − x
              </div>
              <div style={{ marginTop: 16, fontSize: 25, color: "#CBD5E1", lineHeight: 1.4 }}>
                Standing at <strong>x = 7</strong> with <strong>target = 9</strong>, you don't scan—you ask one exact question:
              </div>
              <div
                style={{
                  marginTop: 22,
                  padding: "16px 24px",
                  borderRadius: 16,
                  background: "rgba(56, 189, 248, 0.14)",
                  border: "1.5px solid rgba(56, 189, 248, 0.5)",
                  fontFamily: "ui-monospace, Menlo, monospace",
                  fontSize: 28,
                  fontWeight: 800,
                  color: "#7DD3FC",
                }}
              >
                "Have I already seen 2?"
              </div>
            </div>

            {/* O(1) HashMap Card */}
            <div
              style={{
                background: "rgba(18, 34, 26, 0.78)",
                border: "1.5px solid rgba(63, 185, 80, 0.55)",
                borderRadius: 22,
                padding: "24px 28px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 21, fontWeight: 700, color: "#86EFAC" }}>
                  HASHMAP LOOKUP: value → index
                </span>
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 26, fontWeight: 800, color: "#3FB950" }}>
                  O(1) / step
                </span>
              </div>
              <div style={{ marginTop: 12, fontSize: 24, color: "#E2E8F0", lineHeight: 1.4 }}>
                Save each visited value &amp; index once. Total time collapses from <strong>O(n²)</strong> to <strong>O(n)</strong>.
              </div>
            </div>
          </>
        )}

        {/* PHASE 2: LIVE POINTER-SYNCED PYTHON CODE WALKTHROUGH */}
        {isPhase2 && (
          <>
            {/* Live Array + Pointer + Seen HashMap */}
            <div
              style={{
                background: "rgba(20, 24, 34, 0.94)",
                border: "1.5px solid rgba(255,255,255,0.13)",
                borderRadius: 22,
                padding: "22px 24px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 19, color: "#94A3B8", fontWeight: 700 }}>
                  nums  (target = {TARGET})
                </span>
                <span
                  style={{
                    fontFamily: "ui-monospace, Menlo, monospace",
                    fontSize: 21,
                    fontWeight: 800,
                    color: step.hitKey !== null ? "#86EFAC" : "#FCD34D",
                  }}
                >
                  {step.need !== null ? `need = ${TARGET} - ${step.num} = ${step.need}` : "ready"}
                </span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
                {NUMS.map((val, idx) => {
                  const isCurr = step.i === idx;
                  const isHit = step.hitKey === val && idx < step.i;
                  return (
                    <div
                      key={idx}
                      style={{
                        padding: "16px 8px",
                        borderRadius: 16,
                        textAlign: "center",
                        background: isHit
                          ? "rgba(63, 185, 80, 0.22)"
                          : isCurr
                          ? "rgba(245, 184, 65, 0.18)"
                          : "rgba(30, 36, 50, 0.85)",
                        border: isHit
                          ? "2.5px solid #3FB950"
                          : isCurr
                          ? "2.5px solid #F5B841"
                          : "1.5px solid rgba(255,255,255,0.12)",
                      }}
                    >
                      <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 16, color: isCurr ? "#FCD34D" : "#94A3B8" }}>
                        {isCurr ? `i = ${idx}` : `[${idx}]`}
                      </div>
                      <div style={{ fontSize: 38, fontWeight: 800, marginTop: 4, color: isHit ? "#86EFAC" : "#F8FAFC" }}>
                        {val}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Live HashMap Box */}
              <div
                style={{
                  marginTop: 18,
                  padding: "14px 18px",
                  borderRadius: 14,
                  background: "rgba(13, 16, 24, 0.9)",
                  border: "1.5px solid rgba(56, 189, 248, 0.35)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 20, fontWeight: 700, color: "#7DD3FC" }}>
                  seen =
                </span>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "flex-end" }}>
                  {step.seen.length === 0 ? (
                    <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 21, color: "#64748B" }}>
                      {"{ }"}
                    </span>
                  ) : (
                    step.seen.map(([k, v]) => {
                      const matched = step.hitKey === k;
                      return (
                        <span
                          key={k}
                          style={{
                            padding: "6px 14px",
                            borderRadius: 10,
                            fontFamily: "ui-monospace, Menlo, monospace",
                            fontSize: 21,
                            fontWeight: 800,
                            background: matched ? "rgba(63, 185, 80, 0.25)" : "rgba(56, 189, 248, 0.14)",
                            border: matched ? "2px solid #3FB950" : "1.5px solid rgba(56, 189, 248, 0.45)",
                            color: matched ? "#86EFAC" : "#E0F2FE",
                          }}
                        >
                          {k}: {v}
                        </span>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Live Status Pill */}
            <div
              style={{
                padding: "14px 22px",
                borderRadius: 14,
                background: step.done ? "rgba(63, 185, 80, 0.2)" : "rgba(245, 184, 65, 0.14)",
                border: step.done ? "1.5px solid #3FB950" : "1.5px solid rgba(245, 184, 65, 0.48)",
                textAlign: "center",
                fontFamily: "ui-monospace, Menlo, monospace",
                fontSize: 23,
                fontWeight: 800,
                color: step.done ? "#86EFAC" : "#FCD34D",
              }}
            >
              {step.status}
            </div>

            {/* Syntax-Highlighted Python Code Card */}
            <div
              style={{
                background: "#11141D",
                border: "1.5px solid rgba(255,255,255,0.14)",
                borderRadius: 22,
                padding: "22px 18px",
                fontFamily: "ui-monospace, Menlo, monospace",
                fontSize: 23,
                lineHeight: 1.68,
              }}
            >
              {CODE_LINES.map((line, idx) => {
                const active = step.line === idx;
                return (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 14,
                      padding: "4px 12px",
                      borderRadius: 10,
                      background: active
                        ? step.done
                          ? "rgba(63, 185, 80, 0.22)"
                          : "rgba(56, 189, 248, 0.18)"
                        : "transparent",
                      borderLeft: active
                        ? step.done
                          ? "4px solid #3FB950"
                          : "4px solid #38BDF8"
                        : "4px solid transparent",
                    }}
                  >
                    <span style={{ color: "#475569", width: 22, textAlign: "right", flexShrink: 0, fontSize: 18 }}>
                      {idx + 1}
                    </span>
                    <span style={{ whiteSpace: "pre", color: active ? "#FFFFFF" : "#CBD5E1" }}>
                      {highlightLine(line)}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* PHASE 3: COMPLEXITY & INTERVIEW TRIGGER */}
        {isTrigger && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
              <div
                style={{
                  background: "rgba(20, 24, 34, 0.94)",
                  border: "1.5px solid rgba(63, 185, 80, 0.5)",
                  borderRadius: 22,
                  padding: "28px 20px",
                  textAlign: "center",
                }}
              >
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 18, color: "#94A3B8" }}>TIME</div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 52, fontWeight: 800, color: "#86EFAC", marginTop: 8 }}>
                  O(n)
                </div>
                <div style={{ fontSize: 21, color: "#CBD5E1", marginTop: 8 }}>Single linear pass</div>
              </div>
              <div
                style={{
                  background: "rgba(20, 24, 34, 0.94)",
                  border: "1.5px solid rgba(56, 189, 248, 0.5)",
                  borderRadius: 22,
                  padding: "28px 20px",
                  textAlign: "center",
                }}
              >
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 18, color: "#94A3B8" }}>SPACE</div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 52, fontWeight: 800, color: "#7DD3FC", marginTop: 8 }}>
                  O(n)
                </div>
                <div style={{ fontSize: 21, color: "#CBD5E1", marginTop: 8 }}>Visited HashMap</div>
              </div>
            </div>

            <div
              style={{
                background: "rgba(20, 24, 34, 0.94)",
                border: "2px solid rgba(229, 192, 123, 0.55)",
                borderRadius: 24,
                padding: "30px 28px",
              }}
            >
              <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 20, fontWeight: 800, color: "#E5C07B", letterSpacing: "0.08em" }}>
                INTERVIEW PATTERN TRIGGER · HASHING
              </div>
              <div style={{ fontSize: 30, fontWeight: 700, color: "#F8FAFC", marginTop: 14, lineHeight: 1.35 }}>
                Unsorted array + exact partner lookup → <span style={{ color: "#86EFAC" }}>HashMap</span>
              </div>
              <div style={{ fontSize: 24, color: "#94A3B8", marginTop: 18, lineHeight: 1.45 }}>
                • Need O(1) complement or membership? Store seen values in a dict / set.<br />
                • Extra space forbidden? Sort in O(n log n) + use Two Pointers.
              </div>
            </div>
          </>
        )}
      </div>

      {/* MANDATORY CREDIT FOOTER */}
      <div
        style={{
          position: "absolute",
          left: 54,
          right: 54,
          bottom: 58,
          padding: "14px 20px",
          borderRadius: 14,
          background: "rgba(17, 20, 29, 0.94)",
          border: "1.5px solid rgba(255,255,255,0.11)",
          textAlign: "center",
          fontFamily: "ui-monospace, Menlo, monospace",
          fontSize: 20,
          color: "#94A3B8",
        }}
      >
        {creditText}
      </div>
    </AbsoluteFill>
  );
}
