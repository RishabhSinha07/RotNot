import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const HEIGHTS = [0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1];
const FINAL_WATER = [0, 0, 1, 0, 1, 2, 1, 0, 0, 1, 0, 0];

// Precompute exact two-pointer execution trace so code highlight + pointers + water stay 100% synced
interface TraceStep {
  l: number;
  r: number;
  leftMax: number;
  rightMax: number;
  water: number;
  filled: number[];
  activeLine: number; // 1-indexed line in CODE_LINES
  note: string;
}

function buildTrace(): TraceStep[] {
  const steps: TraceStep[] = [];
  let l = 0;
  let r = HEIGHTS.length - 1;
  let leftMax = HEIGHTS[l];
  let rightMax = HEIGHTS[r];
  let water = 0;
  const filled = new Array(HEIGHTS.length).fill(0);

  steps.push({
    l,
    r,
    leftMax,
    rightMax,
    water,
    filled: [...filled],
    activeLine: 2,
    note: "Init L=0, R=11, track max walls on both ends",
  });

  while (l < r) {
    if (leftMax < rightMax) {
      l += 1;
      leftMax = Math.max(leftMax, HEIGHTS[l]);
      const add = Math.max(0, leftMax - HEIGHTS[l]);
      filled[l] = add;
      water += add;
      steps.push({
        l,
        r,
        leftMax,
        rightMax,
        water,
        filled: [...filled],
        activeLine: add > 0 ? 7 : 6,
        note:
          add > 0
            ? `L→${l}: trapped +${add} (leftMax ${leftMax} − h[${l}] ${HEIGHTS[l]})`
            : `L→${l}: new left wall max = ${leftMax}`,
      });
    } else {
      r -= 1;
      rightMax = Math.max(rightMax, HEIGHTS[r]);
      const add = Math.max(0, rightMax - HEIGHTS[r]);
      filled[r] = add;
      water += add;
      steps.push({
        l,
        r,
        leftMax,
        rightMax,
        water,
        filled: [...filled],
        activeLine: add > 0 ? 11 : 10,
        note:
          add > 0
            ? `R→${r}: trapped +${add} (rightMax ${rightMax} − h[${r}] ${HEIGHTS[r]})`
            : `R→${r}: new right wall max = ${rightMax}`,
      });
    }
  }
  return steps;
}

const TRACE = buildTrace();

const CODE_LINES = [
  { num: 1, text: "def trap(h: list[int]) -> int:" },
  { num: 2, text: "    l, r = 0, len(h) - 1" },
  { num: 3, text: "    left_max, right_max, water = h[l], h[r], 0" },
  { num: 4, text: "    while l < r:" },
  { num: 5, text: "        if left_max < right_max:" },
  { num: 6, text: "            l += 1; left_max = max(left_max, h[l])" },
  { num: 7, text: "            water += left_max - h[l]" },
  { num: 8, text: "        else:" },
  { num: 9, text: "            r -= 1; right_max = max(right_max, h[r])" },
  { num: 10, text: "            water += right_max - h[r]" },
  { num: 11, text: "    return water" },
];

export const LeetCodeTwoPhaseDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // 540 frames = 18s @ 30fps
  // Phase 1 (0..225, 7.5s): Problem & Visual Intuition (zero code!)
  // Phase 2 (225..540, 10.5s): Live Synced Code Walkthrough + Complexity
  const isPhase2 = frame >= 225;
  const headerSpring = spring({ frame, fps, config: { damping: 16 } });

  // Phase 1 water reveal (frames 45..115) & formula reveal (120..220)
  const p1WaterFill = interpolate(frame, [45, 110], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const p1IntuitionOpacity = interpolate(frame, [118, 140], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Phase 2 trace index stepping smoothly from frame 245 to 475
  const traceIdx = isPhase2
    ? Math.min(
        TRACE.length - 1,
        Math.max(0, Math.floor(interpolate(frame, [245, 475], [0, TRACE.length - 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })))
      )
    : 0;
  const curStep = TRACE[traceIdx];
  const isFinished = frame >= 480;
  const activeCodeLine = isFinished ? 11 : curStep.activeLine === 11 ? 10 : curStep.activeLine === 10 ? 9 : curStep.activeLine;

  const phase2Spring = spring({ frame: Math.max(0, frame - 225), fps, config: { damping: 16 } });
  const doneSpring = spring({ frame: Math.max(0, frame - 480), fps, config: { damping: 15 } });

  // Chart dimensions
  const barW = 64;
  const barGap = 12;
  const unitH = 92;
  const chartW = HEIGHTS.length * barW + (HEIGHTS.length - 1) * barGap;
  const chartLeft = (1080 - chartW) / 2;
  const chartBaseY = isPhase2 ? 730 : 880;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0C0C0E",
        backgroundImage:
          "radial-gradient(ellipse 80% 45% at 50% 0%, rgba(214,184,138,0.08), transparent 60%), radial-gradient(rgba(255,255,255,0.05) 1.2px, transparent 1.2px)",
        backgroundSize: "100% 100%, 40px 40px",
        fontFamily: '-apple-system, BlinkMacSystemFont, "Helvetica Neue", Inter, sans-serif',
        color: "#F3F3F4",
      }}
    >
      {/* Top Header */}
      <div
        style={{
          position: "absolute",
          top: 70,
          left: 60,
          right: 60,
          textAlign: "center",
          opacity: headerSpring,
          transform: `translateY(${(1 - headerSpring) * -20}px)`,
        }}
      >
        <div style={{ fontSize: 58, fontWeight: 800, letterSpacing: "-0.025em" }}>
          Trapping Rain Water
        </div>
        <div style={{ marginTop: 14, display: "flex", justifyContent: "center", gap: 12 }}>
          <span
            style={{
              padding: "7px 18px",
              borderRadius: 999,
              background: isPhase2 ? "rgba(123,196,148,0.14)" : "rgba(214,184,138,0.14)",
              border: `1.5px solid ${isPhase2 ? "#7BC494" : "#D6B88A"}`,
              color: isPhase2 ? "#7BC494" : "#D6B88A",
              fontSize: 20,
              fontFamily: "ui-monospace, Menlo, monospace",
              fontWeight: 700,
              letterSpacing: "0.05em",
            }}
          >
            {isPhase2 ? "PHASE 2 · LIVE CODE WALKTHROUGH" : "PHASE 1 · PROBLEM & INTUITION"}
          </span>
          <span
            style={{
              padding: "7px 16px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.05)",
              border: "1.5px solid rgba(255,255,255,0.12)",
              color: "#A1A1AA",
              fontSize: 20,
              fontFamily: "ui-monospace, Menlo, monospace",
              fontWeight: 600,
            }}
          >
            LC #42 · HARD
          </span>
        </div>
      </div>

      {/* Live State Pills in Phase 2 */}
      {isPhase2 && (
        <div
          style={{
            position: "absolute",
            top: 268,
            left: 68,
            right: 68,
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 14,
            opacity: phase2Spring,
          }}
        >
          {[
            { k: "L / leftMax", v: `${curStep.l} · ${curStep.leftMax}`, c: "#F5B841" },
            { k: "R / rightMax", v: `${curStep.r} · ${curStep.rightMax}`, c: "#58A6FF" },
            { k: "Water", v: `${curStep.water}`, c: "#38BDF8" },
            { k: "Step", v: `${traceIdx}/${TRACE.length - 1}`, c: "#A1A1AA" },
          ].map((item) => (
            <div
              key={item.k}
              style={{
                background: "#151519",
                border: `1.5px solid ${item.c}55`,
                borderRadius: 16,
                padding: "14px 16px",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 16, fontFamily: "ui-monospace, Menlo, monospace", color: "#8B8B96" }}>
                {item.k}
              </div>
              <div style={{ marginTop: 4, fontSize: 30, fontFamily: "ui-monospace, Menlo, monospace", fontWeight: 800, color: item.c }}>
                {item.v}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Elevation Map + Water Fill Visualizer */}
      <div
        style={{
          position: "absolute",
          left: chartLeft,
          top: chartBaseY - 3 * unitH - 40,
          width: chartW,
          height: 3 * unitH + 100,
        }}
      >
        {/* Baseline */}
        <div
          style={{
            position: "absolute",
            left: -14,
            right: -14,
            top: 3 * unitH + 40,
            height: 3,
            background: "#2E3342",
          }}
        />
        {HEIGHTS.map((h, i) => {
          const x = i * (barW + barGap);
          const waterUnits = isPhase2 ? curStep.filled[i] : FINAL_WATER[i] * p1WaterFill;
          const isL = isPhase2 && curStep.l === i;
          const isR = isPhase2 && curStep.r === i;
          const barHeight = h * unitH;
          const waterHeight = waterUnits * unitH;

          return (
            <React.Fragment key={i}>
              {/* Trapped Water Block */}
              {waterHeight > 1 && (
                <div
                  style={{
                    position: "absolute",
                    left: x + 2,
                    top: 3 * unitH + 40 - barHeight - waterHeight,
                    width: barW - 4,
                    height: waterHeight,
                    background: "linear-gradient(180deg, rgba(56,189,248,0.68), rgba(14,165,233,0.42))",
                    borderTop: "2.5px solid #7DD3FC",
                    borderRadius: "6px 6px 0 0",
                  }}
                />
              )}
              {/* Solid Terrain Wall */}
              {barHeight > 0 && (
                <div
                  style={{
                    position: "absolute",
                    left: x,
                    top: 3 * unitH + 40 - barHeight,
                    width: barW,
                    height: barHeight,
                    background: isL
                      ? "linear-gradient(180deg, #F5B841, #B47A18)"
                      : isR
                      ? "linear-gradient(180deg, #58A6FF, #1D4ED8)"
                      : "linear-gradient(180deg, #323646, #1E202B)",
                    border: `2px solid ${isL ? "#FDE68A" : isR ? "#93C5FD" : "#474D61"}`,
                    borderRadius: "8px 8px 0 0",
                  }}
                />
              )}
              {/* Index / Pointer Label below baseline */}
              <div
                style={{
                  position: "absolute",
                  left: x,
                  top: 3 * unitH + 52,
                  width: barW,
                  textAlign: "center",
                  fontFamily: "ui-monospace, Menlo, monospace",
                  fontSize: 20,
                  fontWeight: isL || isR ? 800 : 500,
                  color: isL ? "#F5B841" : isR ? "#58A6FF" : "#64748B",
                }}
              >
                {isL && isR ? "L/R" : isL ? "L" : isR ? "R" : h}
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* PHASE 1 CARDS: Problem Statement + Visual Intuition */}
      {!isPhase2 && (
        <>
          <div
            style={{
              position: "absolute",
              top: 295,
              left: 68,
              right: 68,
              background: "#151519",
              border: "1.5px solid rgba(255,255,255,0.1)",
              borderRadius: 22,
              padding: "26px 32px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 29, fontWeight: 700, color: "#F3F3F4" }}>
              How much rain water gets trapped between bars?
            </div>
            <div style={{ marginTop: 10, fontSize: 24, color: "#38BDF8", fontFamily: "ui-monospace, Menlo, monospace", fontWeight: 700 }}>
              Total trapped water = {Math.round(6 * p1WaterFill)} units
            </div>
          </div>

          <div
            style={{
              position: "absolute",
              top: 1030,
              left: 68,
              right: 68,
              background: "linear-gradient(180deg, #161822 0%, #12131A 100%)",
              border: "2px solid #D6B88A",
              borderRadius: 24,
              padding: "34px 36px",
              opacity: p1IntuitionOpacity,
              transform: `translateY(${(1 - p1IntuitionOpacity) * 24}px)`,
            }}
          >
            <div style={{ fontSize: 22, fontFamily: "ui-monospace, Menlo, monospace", fontWeight: 700, color: "#D6B88A", letterSpacing: "0.06em" }}>
              CORE INTUITION
            </div>
            <div style={{ marginTop: 14, fontSize: 30, fontWeight: 750, color: "#F8FAFC", lineHeight: 1.35 }}>
              Water at bar i = min(leftMax, rightMax) − h[i]
            </div>
            <div style={{ marginTop: 16, fontSize: 25, color: "#C4C4CC", lineHeight: 1.5 }}>
              Walk two pointers <span style={{ color: "#F5B841", fontWeight: 700 }}>L</span> and{" "}
              <span style={{ color: "#58A6FF", fontWeight: 700 }}>R</span> inward—always move the{" "}
              <span style={{ color: "#7BC494", fontWeight: 700 }}>shorter wall</span>, because it bottlenecks the water level!
            </div>
          </div>
        </>
      )}

      {/* PHASE 2: Live Trace Caption + Syntax-Highlighted Code Block */}
      {isPhase2 && (
        <>
          <div
            style={{
              position: "absolute",
              top: 825,
              left: 68,
              right: 68,
              padding: "14px 22px",
              borderRadius: 14,
              background: "rgba(56,189,248,0.1)",
              border: "1.5px solid rgba(56,189,248,0.35)",
              fontFamily: "ui-monospace, Menlo, monospace",
              fontSize: 22,
              color: "#7DD3FC",
              textAlign: "center",
              opacity: phase2Spring,
            }}
          >
            {isFinished ? "Done! Returned water = 6 in one single pass." : curStep.note}
          </div>

          <div
            style={{
              position: "absolute",
              top: 912,
              left: 56,
              right: 56,
              background: "#121318",
              border: "2px solid rgba(255,255,255,0.12)",
              borderRadius: 24,
              padding: "22px 24px",
              opacity: phase2Spring,
              transform: `translateY(${(1 - phase2Spring) * 28}px)`,
              boxShadow: "0 22px 50px rgba(0,0,0,0.55)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginBottom: 14,
                fontFamily: "ui-monospace, Menlo, monospace",
                fontSize: 18,
                color: "#8B8B96",
              }}
            >
              <span>trapping_rain_water.py</span>
              <span style={{ color: "#7BC494" }}>Python · Two Pointers</span>
            </div>
            {CODE_LINES.map((line) => {
              const isAct = line.num === activeCodeLine;
              return (
                <div
                  key={line.num}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 16,
                    padding: "7px 14px",
                    borderRadius: 10,
                    background: isAct ? "rgba(214,184,138,0.16)" : "transparent",
                    borderLeft: isAct ? "4px solid #D6B88A" : "4px solid transparent",
                    fontFamily: "ui-monospace, Menlo, monospace",
                    fontSize: 22,
                    lineHeight: 1.4,
                    color: isAct ? "#FFFFFF" : "#A1A1AA",
                    fontWeight: isAct ? 700 : 400,
                    whiteSpace: "pre",
                  }}
                >
                  <span style={{ width: 28, color: isAct ? "#D6B88A" : "#52525B", textAlign: "right" }}>
                    {line.num}
                  </span>
                  <span>{line.text}</span>
                </div>
              );
            })}
          </div>

          {isFinished && (
            <div
              style={{
                position: "absolute",
                top: 1525,
                left: 68,
                right: 68,
                padding: "22px 30px",
                borderRadius: 20,
                background: "rgba(123,196,148,0.14)",
                border: "2px solid #7BC494",
                display: "flex",
                justifyContent: "space-around",
                alignItems: "center",
                opacity: doneSpring,
                transform: `translateY(${(1 - doneSpring) * 18}px)`,
              }}
            >
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: 18, color: "#A1A1AA", fontFamily: "ui-monospace, Menlo, monospace" }}>TIME</div>
                <div style={{ fontSize: 34, fontWeight: 800, color: "#7BC494" }}>O(N)</div>
              </div>
              <div style={{ width: 1.5, height: 48, background: "rgba(255,255,255,0.14)" }} />
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: 18, color: "#A1A1AA", fontFamily: "ui-monospace, Menlo, monospace" }}>SPACE</div>
                <div style={{ fontSize: 34, fontWeight: 800, color: "#7BC494" }}>O(1)</div>
              </div>
              <div style={{ width: 1.5, height: 48, background: "rgba(255,255,255,0.14)" }} />
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: 18, color: "#A1A1AA", fontFamily: "ui-monospace, Menlo, monospace" }}>RESULT</div>
                <div style={{ fontSize: 34, fontWeight: 800, color: "#38BDF8" }}>6 units</div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Footer */}
      <div
        style={{
          position: "absolute",
          left: 60,
          right: 60,
          bottom: 58,
          padding: "15px 22px",
          borderRadius: 16,
          background: "#141418",
          border: "1.5px solid rgba(255,255,255,0.08)",
          textAlign: "center",
          fontSize: 21,
          color: "#8B8B96",
        }}
      >
        Two-Phase LeetCode Format (Intuition → Live Code)  ·  Remotion
      </div>
    </AbsoluteFill>
  );
};
