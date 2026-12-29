import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export type Beat = {
  id: string;
  start_sec: number;
  duration_sec: number;
  audio_duration_sec?: number;
  text: string;
};

export type TraceStep = {
  line: number;
  /** Primary pointer index (-1 if none) */
  p1?: number;
  p1Label?: string;
  /** Secondary pointer index (-1 if none) */
  p2?: number;
  p2Label?: string;
  /** Anchor pointer index (e.g. 3Sum fixed 'a') */
  anchor?: number;
  anchorLabel?: string;
  /** Highlighted indices in green (matched / completed) */
  hitIndices?: number[];
  /** Highlighted indices in red (duplicate / mismatch / skip) */
  badIndices?: number[];
  /** Optional mutated array values (e.g. Product Except Self output array) */
  overrideValues?: Array<string | number>;
  /** Right-aligned formula/status next to array label */
  formulaText?: string;
  /** Live state store label (e.g. "seen =", "counts =", "buckets =", "res =") */
  storeLabel: string;
  /** Live state store chips */
  storeItems: Array<{ text: string; highlight?: "green" | "gold" | "red" | "cyan" }>;
  /** Status banner text above code */
  status: string;
  done?: boolean;
};

export type DsaReelConfig = {
  title: string;
  lcNumber: string;
  patternTag: string;
  creditFallback: string;
  /** Beat 1: Readable Problem Card + Example */
  problemText: React.ReactNode;
  exampleHeader: string;
  exampleItems: Array<string | number>;
  exampleHighlightIndices: number[];
  exampleResultText: string;
  constraints: [string, string];
  /** Beat 2: Intuition (Zero Code) */
  intuitionBadge?: string;
  bruteTitle: string;
  bruteComplexity: string;
  bruteDesc: string;
  insightEyebrow: string;
  insightFormula: string;
  insightDesc: React.ReactNode;
  insightCallout: string;
  optimalTitle: string;
  optimalComplexity: string;
  optimalDesc: React.ReactNode;
  /** Beat 3: Live Synced Python Trace */
  arrayLabel: string;
  traceItems: Array<string | number>;
  codeLines: string[];
  trace: TraceStep[];
  /** Beat 4: Complexity & Interview Trigger */
  timeComplexity: string;
  timeSub: string;
  spaceComplexity: string;
  spaceSub: string;
  triggerHeadline: React.ReactNode;
  triggerBullets: [string, string];
};

type Props = {
  timings: { total_duration_sec?: number; beats?: Beat[] };
  manifest: { credits?: Array<{ display_text: string; url: string }> };
  config: DsaReelConfig;
};

const highlightPython = (line: string) => {
  const kw = /\b(def|class|for|while|in|not|if|elif|else|return|continue|break|and|or|is|None|True|False|nonlocal|self|enumerate|range|len|set|dict|list|int|str|bool|tuple|ord|max|min|abs|float|defaultdict|Counter|deque|isalnum|lower|sort|ceil)\b/g;
  const parts: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = kw.exec(line)) !== null) {
    if (m.index > last) parts.push(line.slice(last, m.index));
    const word = m[0];
    const isBuiltin = ["enumerate", "range", "len", "set", "dict", "list", "int", "str", "bool", "tuple", "ord", "max", "min", "abs", "float", "defaultdict", "Counter", "deque", "isalnum", "lower", "sort", "ceil", "self"].includes(word);
    parts.push(
      <span key={m.index} style={{ color: isBuiltin ? "#7DD3FC" : "#F5B841", fontWeight: 700 }}>
        {word}
      </span>
    );
    last = m.index + word.length;
  }
  if (last < line.length) parts.push(line.slice(last));
  return parts;
};

export const DsaReelLayout: React.FC<Props> = ({ timings, manifest, config }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = timings?.beats || [];
  const getBeat = (id: string, fallbackStart: number, fallbackDur: number) =>
    beats.find((b) => b.id === id) || { id, start_sec: fallbackStart, duration_sec: fallbackDur, text: "" };

  const bProb = getBeat("problem", 0, 15);
  const bInt = getBeat("intuition", 15, 22);
  const bCode = getBeat("code_walkthrough", 37, 32);
  const bTrig = getBeat("trigger", 69, 15);

  const creditText = manifest?.credits?.[0]?.display_text || config.creditFallback;

  const isIntuition = sec >= bInt.start_sec && sec < bCode.start_sec;
  const isCode = sec >= bCode.start_sec && sec < bTrig.start_sec;
  const isTrigger = sec >= bTrig.start_sec;

  const codeElapsed = Math.max(0, sec - bCode.start_sec);
  const codeSpan = Math.max(1, bCode.duration_sec - 1.0);
  const stepIdx = isTrigger
    ? config.trace.length - 1
    : Math.min(config.trace.length - 1, Math.floor((codeElapsed / codeSpan) * config.trace.length));
  const step = config.trace[stepIdx];

  const headerSpring = spring({ frame, fps, config: { damping: 16 } });

  let badgeLabel = "PROBLEM STATEMENT";
  let badgeColor = "#7DD3FC";
  let badgeBg = "rgba(56, 189, 248, 0.14)";
  let badgeBorder = "rgba(56, 189, 248, 0.45)";
  if (isIntuition) {
    badgeLabel = config.intuitionBadge || "CORE INTUITION";
    badgeColor = "#F5B841";
    badgeBg = "rgba(245, 184, 65, 0.14)";
    badgeBorder = "rgba(245, 184, 65, 0.45)";
  } else if (isCode) {
    badgeLabel = "LIVE PYTHON TRACE";
    badgeColor = "#86EFAC";
    badgeBg = "rgba(63, 185, 80, 0.16)";
    badgeBorder = "rgba(63, 185, 80, 0.5)";
  } else if (isTrigger) {
    badgeLabel = "COMPLEXITY & TRIGGER";
    badgeColor = "#E5C07B";
    badgeBg = "rgba(229, 192, 123, 0.16)";
    badgeBorder = "rgba(229, 192, 123, 0.5)";
  }

  const tileItems = step.overrideValues || config.traceItems;
  const itemCount = tileItems.length;
  const tileFontSize = itemCount >= 7 ? 28 : itemCount >= 6 ? 32 : 38;
  const codeFontSize =
    config.codeLines.length >= 14 ? 17 : config.codeLines.length >= 12 ? 18.5 : config.codeLines.length >= 10 ? 20.5 : 22.5;
  const codeLineHeight =
    config.codeLines.length >= 14 ? 1.42 : config.codeLines.length >= 12 ? 1.5 : 1.62;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0D0F14",
        backgroundImage:
          "radial-gradient(circle at 50% 18%, rgba(56,189,248,0.08), transparent 55%), linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 72px 72px, 72px 72px",
        color: "#F3F4F6",
        fontFamily: '-apple-system, BlinkMacSystemFont, "Helvetica Neue", Inter, sans-serif',
        padding: "64px 52px 132px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {/* HEADER */}
      <div
        style={{
          textAlign: "center",
          transform: `translateY(${interpolate(headerSpring, [0, 1], [-16, 0])}px)`,
          opacity: headerSpring,
        }}
      >
        <div style={{ fontSize: config.title.length > 34 ? 36 : config.title.length > 22 ? 42 : 52, fontWeight: 800, letterSpacing: "-0.025em", color: "#F8FAFC", lineHeight: 1.12 }}>
          {config.title} <span style={{ color: "#94A3B8", fontWeight: 600 }}>#{config.lcNumber}</span>
        </div>
        <div
          style={{
            display: "inline-block",
            marginTop: 14,
            padding: "8px 22px",
            borderRadius: 999,
            background: badgeBg,
            border: `1.5px solid ${badgeBorder}`,
            color: badgeColor,
            fontSize: 20,
            fontFamily: "ui-monospace, Menlo, monospace",
            fontWeight: 700,
            letterSpacing: "0.06em",
          }}
        >
          {badgeLabel}
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 22, marginTop: 16 }}>
        {/* BEAT 1: PROBLEM STATEMENT + EXAMPLE */}
        {!isIntuition && !isCode && !isTrigger && (
          <>
            <div
              style={{
                background: "rgba(20, 24, 34, 0.94)",
                border: "1.5px solid rgba(56, 189, 248, 0.42)",
                borderRadius: 22,
                padding: "24px 28px",
              }}
            >
              <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 18, fontWeight: 700, color: "#7DD3FC", letterSpacing: "0.08em" }}>
                PROBLEM
              </div>
              <div style={{ marginTop: 10, fontSize: 26, fontWeight: 600, color: "#F8FAFC", lineHeight: 1.42 }}>
                {config.problemText}
              </div>
            </div>

            <div
              style={{
                background: "rgba(20, 24, 34, 0.92)",
                border: "1.5px solid rgba(255,255,255,0.12)",
                borderRadius: 24,
                padding: "24px 24px",
                textAlign: "center",
              }}
            >
              <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 19, color: "#94A3B8", letterSpacing: "0.06em" }}>
                {config.exampleHeader}
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(${config.exampleItems.length}, 1fr)`,
                  gap: config.exampleItems.length >= 6 ? 10 : 16,
                  marginTop: 22,
                }}
              >
                {config.exampleItems.map((val, idx) => {
                  const isHi = sec > bProb.start_sec + 4.5 && config.exampleHighlightIndices.includes(idx);
                  return (
                    <div
                      key={idx}
                      style={{
                        padding: config.exampleItems.length >= 6 ? "16px 6px" : "20px 10px",
                        borderRadius: 18,
                        background: isHi ? "rgba(63, 185, 80, 0.18)" : "rgba(30, 36, 50, 0.9)",
                        border: isHi ? "2.5px solid #3FB950" : "1.5px solid rgba(255,255,255,0.14)",
                        transform: isHi ? "translateY(-5px)" : "none",
                      }}
                    >
                      <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 16, color: "#94A3B8" }}>
                        [{idx}]
                      </div>
                      <div
                        style={{
                          fontSize: config.exampleItems.length >= 6 ? 30 : String(val).length > 3 ? 28 : 44,
                          fontWeight: 800,
                          marginTop: 6,
                          color: isHi ? "#86EFAC" : "#F8FAFC",
                          fontFamily: String(val).length > 3 ? "ui-monospace, Menlo, monospace" : "inherit",
                        }}
                      >
                        {val}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  marginTop: 24,
                  padding: "15px 20px",
                  borderRadius: 16,
                  background: "rgba(63, 185, 80, 0.12)",
                  border: "1.5px solid rgba(63, 185, 80, 0.45)",
                  fontFamily: "ui-monospace, Menlo, monospace",
                  fontSize: config.exampleResultText.length > 42 ? 22 : 26,
                  fontWeight: 800,
                  color: "#86EFAC",
                  opacity: interpolate(sec, [bProb.start_sec + 4.2, bProb.start_sec + 5.6], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                  }),
                }}
              >
                {config.exampleResultText}
              </div>
            </div>

            <div
              style={{
                background: "rgba(20, 24, 34, 0.88)",
                border: "1.5px solid rgba(255,255,255,0.1)",
                borderRadius: 20,
                padding: "18px 22px",
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 16,
                textAlign: "center",
              }}
            >
              <div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 16, color: "#94A3B8" }}>KEY RULE 1</div>
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6, color: "#E2E8F0" }}>{config.constraints[0]}</div>
              </div>
              <div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 16, color: "#94A3B8" }}>KEY RULE 2</div>
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6, color: "#E2E8F0" }}>{config.constraints[1]}</div>
              </div>
            </div>
          </>
        )}

        {/* BEAT 2: INTUITION (ZERO CODE) */}
        {isIntuition && (
          <>
            <div
              style={{
                background: "rgba(38, 18, 24, 0.72)",
                border: "1.5px solid rgba(244, 63, 94, 0.48)",
                borderRadius: 22,
                padding: "22px 26px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 20, fontWeight: 700, color: "#FDA4AF" }}>
                  {config.bruteTitle}
                </span>
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 25, fontWeight: 800, color: "#F43F5E", flexShrink: 0 }}>
                  {config.bruteComplexity}
                </span>
              </div>
              <div style={{ marginTop: 12, fontSize: 23, color: "#E2E8F0", lineHeight: 1.4 }}>
                {config.bruteDesc}
              </div>
            </div>

            <div
              style={{
                background: "rgba(20, 24, 34, 0.94)",
                border: "2px solid rgba(245, 184, 65, 0.65)",
                borderRadius: 24,
                padding: "26px 26px",
                textAlign: "center",
              }}
            >
              <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 19, fontWeight: 700, color: "#F5B841", letterSpacing: "0.08em" }}>
                {config.insightEyebrow}
              </div>
              <div
                style={{
                  marginTop: 18,
                  fontFamily: "ui-monospace, Menlo, monospace",
                  fontSize: config.insightFormula.length > 26 ? 32 : 40,
                  fontWeight: 800,
                  color: "#FCD34D",
                }}
              >
                {config.insightFormula}
              </div>
              <div style={{ marginTop: 14, fontSize: 24, color: "#CBD5E1", lineHeight: 1.4 }}>
                {config.insightDesc}
              </div>
              <div
                style={{
                  marginTop: 20,
                  padding: "14px 22px",
                  borderRadius: 16,
                  background: "rgba(56, 189, 248, 0.14)",
                  border: "1.5px solid rgba(56, 189, 248, 0.5)",
                  fontFamily: "ui-monospace, Menlo, monospace",
                  fontSize: 24,
                  fontWeight: 800,
                  color: "#7DD3FC",
                }}
              >
                {config.insightCallout}
              </div>
            </div>

            <div
              style={{
                background: "rgba(18, 34, 26, 0.78)",
                border: "1.5px solid rgba(63, 185, 80, 0.55)",
                borderRadius: 22,
                padding: "22px 26px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 20, fontWeight: 700, color: "#86EFAC" }}>
                  {config.optimalTitle}
                </span>
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 25, fontWeight: 800, color: "#3FB950", flexShrink: 0 }}>
                  {config.optimalComplexity}
                </span>
              </div>
              <div style={{ marginTop: 12, fontSize: 23, color: "#E2E8F0", lineHeight: 1.4 }}>
                {config.optimalDesc}
              </div>
            </div>
          </>
        )}

        {/* BEAT 3: LIVE POINTER-SYNCED PYTHON TRACE */}
        {isCode && (
          <>
            <div
              style={{
                background: "rgba(20, 24, 34, 0.94)",
                border: "1.5px solid rgba(255,255,255,0.13)",
                borderRadius: 22,
                padding: "20px 22px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 18, color: "#94A3B8", fontWeight: 700 }}>
                  {config.arrayLabel}
                </span>
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 19, fontWeight: 800, color: step.done ? "#86EFAC" : "#FCD34D" }}>
                  {step.formulaText || "tracing..."}
                </span>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(${itemCount}, 1fr)`,
                  gap: itemCount >= 6 ? 8 : 12,
                }}
              >
                {tileItems.map((val, idx) => {
                  const isAnchor = step.anchor === idx;
                  const isP1 = step.p1 === idx;
                  const isP2 = step.p2 === idx;
                  const isHit = (step.hitIndices || []).includes(idx);
                  const isBad = (step.badIndices || []).includes(idx);

                  let bg = "rgba(30, 36, 50, 0.85)";
                  let border = "1.5px solid rgba(255,255,255,0.12)";
                  let topText = `[${idx}]`;
                  let topColor = "#94A3B8";

                  if (isHit) {
                    bg = "rgba(63, 185, 80, 0.22)";
                    border = "2.5px solid #3FB950";
                    topColor = "#86EFAC";
                  } else if (isBad) {
                    bg = "rgba(244, 63, 94, 0.22)";
                    border = "2.5px solid #F43F5E";
                    topColor = "#FDA4AF";
                  } else if (isAnchor) {
                    bg = "rgba(192, 132, 252, 0.22)";
                    border = "2.5px solid #C084FC";
                    topColor = "#D8B4FE";
                  } else if (isP1) {
                    bg = "rgba(245, 184, 65, 0.18)";
                    border = "2.5px solid #F5B841";
                    topColor = "#FCD34D";
                  } else if (isP2) {
                    bg = "rgba(56, 189, 248, 0.18)";
                    border = "2.5px solid #38BDF8";
                    topColor = "#7DD3FC";
                  }

                  const labels: string[] = [];
                  if (isAnchor) labels.push(step.anchorLabel || "a");
                  if (isP1) labels.push(step.p1Label || "i");
                  if (isP2) labels.push(step.p2Label || "R");
                  if (labels.length > 0) topText = labels.join("/");

                  return (
                    <div
                      key={idx}
                      style={{
                        padding: itemCount >= 6 ? "12px 4px" : "14px 8px",
                        borderRadius: 14,
                        textAlign: "center",
                        background: bg,
                        border,
                      }}
                    >
                      <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 15, fontWeight: 700, color: topColor }}>
                        {topText}
                      </div>
                      <div
                        style={{
                          fontSize: String(val).length > 3 ? 22 : tileFontSize,
                          fontWeight: 800,
                          marginTop: 4,
                          color: isHit ? "#86EFAC" : isBad ? "#FDA4AF" : "#F8FAFC",
                          fontFamily: String(val).length > 3 ? "ui-monospace, Menlo, monospace" : "inherit",
                        }}
                      >
                        {val}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Live Data Store Box */}
              <div
                style={{
                  marginTop: 14,
                  padding: "12px 16px",
                  borderRadius: 14,
                  background: "rgba(13, 16, 24, 0.9)",
                  border: "1.5px solid rgba(56, 189, 248, 0.35)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 18, fontWeight: 700, color: "#7DD3FC", flexShrink: 0 }}>
                  {step.storeLabel}
                </span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
                  {step.storeItems.length === 0 ? (
                    <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 19, color: "#64748B" }}>empty</span>
                  ) : (
                    step.storeItems.map((it, idx) => {
                      const styles = {
                        green: { bg: "rgba(63,185,80,0.22)", border: "2px solid #3FB950", color: "#86EFAC" },
                        gold: { bg: "rgba(245,184,65,0.2)", border: "2px solid #F5B841", color: "#FCD34D" },
                        red: { bg: "rgba(244,63,94,0.22)", border: "2px solid #F43F5E", color: "#FDA4AF" },
                        cyan: { bg: "rgba(56,189,248,0.14)", border: "1.5px solid rgba(56,189,248,0.45)", color: "#E0F2FE" },
                      }[it.highlight || "cyan"];
                      return (
                        <span
                          key={idx}
                          style={{
                            padding: "5px 12px",
                            borderRadius: 9,
                            fontFamily: "ui-monospace, Menlo, monospace",
                            fontSize: 18,
                            fontWeight: 800,
                            background: styles.bg,
                            border: styles.border,
                            color: styles.color,
                          }}
                        >
                          {it.text}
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
                padding: "13px 18px",
                borderRadius: 14,
                background: step.done ? "rgba(63, 185, 80, 0.2)" : "rgba(245, 184, 65, 0.14)",
                border: step.done ? "1.5px solid #3FB950" : "1.5px solid rgba(245, 184, 65, 0.48)",
                textAlign: "center",
                fontFamily: "ui-monospace, Menlo, monospace",
                fontSize: 21,
                fontWeight: 800,
                color: step.done ? "#86EFAC" : "#FCD34D",
              }}
            >
              {step.status}
            </div>

            {/* Syntax-Highlighted Python Card */}
            <div
              style={{
                background: "#11141D",
                border: "1.5px solid rgba(255,255,255,0.14)",
                borderRadius: 20,
                padding: "18px 16px",
                fontFamily: "ui-monospace, Menlo, monospace",
                fontSize: codeFontSize,
                lineHeight: codeLineHeight,
              }}
            >
              {config.codeLines.map((line, idx) => {
                const active = step.line === idx;
                return (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "3px 10px",
                      borderRadius: 8,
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
                    <span style={{ color: "#475569", width: 22, textAlign: "right", flexShrink: 0, fontSize: 16 }}>
                      {idx + 1}
                    </span>
                    <span style={{ whiteSpace: "pre", color: active ? "#FFFFFF" : "#CBD5E1" }}>
                      {highlightPython(line)}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* BEAT 4: COMPLEXITY & INTERVIEW TRIGGER */}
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
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 48, fontWeight: 800, color: "#86EFAC", marginTop: 8 }}>
                  {config.timeComplexity}
                </div>
                <div style={{ fontSize: 21, color: "#CBD5E1", marginTop: 8 }}>{config.timeSub}</div>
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
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 48, fontWeight: 800, color: "#7DD3FC", marginTop: 8 }}>
                  {config.spaceComplexity}
                </div>
                <div style={{ fontSize: 21, color: "#CBD5E1", marginTop: 8 }}>{config.spaceSub}</div>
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
              <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 19, fontWeight: 800, color: "#E5C07B", letterSpacing: "0.08em" }}>
                INTERVIEW PATTERN TRIGGER · {config.patternTag}
              </div>
              <div style={{ fontSize: 29, fontWeight: 700, color: "#F8FAFC", marginTop: 14, lineHeight: 1.35 }}>
                {config.triggerHeadline}
              </div>
              <div style={{ fontSize: 23, color: "#94A3B8", marginTop: 18, lineHeight: 1.5 }}>
                • {config.triggerBullets[0]}
                <br />• {config.triggerBullets[1]}
              </div>
            </div>
          </>
        )}
      </div>

      {/* CREDIT FOOTER */}
      <div
        style={{
          position: "absolute",
          left: 52,
          right: 52,
          bottom: 54,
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
};
