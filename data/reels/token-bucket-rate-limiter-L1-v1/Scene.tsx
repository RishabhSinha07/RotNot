import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

type Beat = { id: string; start_sec: number; duration_sec: number; text: string };

const CODE_LINES = [
  "class TokenBucket:",
  "    def __init__(self, cap: float, rate: float):",
  "        self.cap, self.rate = cap, rate",
  "        self.tokens, self.last = cap, time.monotonic()",
  "    def allow(self) -> bool:",
  "        now = time.monotonic()",
  "        self.tokens = min(self.cap, self.tokens + (now - self.last) * self.rate)",
  "        self.last = now",
  "        if self.tokens >= 1:",
  "            self.tokens -= 1",
  "            return True   # 200 OK",
  "        return False      # 429 Too Many Requests",
];

const TRACE = [
  { line: 3, tokens: 4, req: "idle", code: "INIT", ok: true, status: "Bucket starts full: capacity = 4 tokens, refill = 1/sec" },
  { line: 9, tokens: 3, req: "GET /api #1", code: "200 OK", ok: true, status: "Request #1 takes 1 token → 3 left (200 OK)" },
  { line: 9, tokens: 1, req: "Burst #2,#3", code: "200 OK", ok: true, status: "Sudden burst absorbs 2 more tokens smoothly → 1 left" },
  { line: 9, tokens: 0, req: "Burst #4", code: "200 OK", ok: true, status: "Request #4 takes final token → bucket is now EMPTY (0)" },
  { line: 11, tokens: 0, req: "Flood #5", code: "429 BLOCKED", ok: false, status: "tokens < 1 → instant HTTP 429! Backend stays safe!" },
  { line: 6, tokens: 1, req: "+1s elapsed", code: "REFILL +1", ok: true, status: "1 second passes → lazy math refills +1 token (no cron job!)" },
];

export default function Scene(props: { timings: { beats?: Beat[] }; manifest: any }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sec = frame / fps;

  const beats = props.timings?.beats || [];
  const beat = (id: string, fbStart: number, fbDur: number) =>
    beats.find((b) => b.id === id) || { id, start_sec: fbStart, duration_sec: fbDur, text: "" };

  const bSpike = beat("spike", 0, 11);
  const bBucket = beat("bucket", 11, 13);
  const bCode = beat("code", 24, 15);
  const bScale = beat("scale", 39, 11);

  const isBucket = sec >= bBucket.start_sec && sec < bCode.start_sec;
  const isCode = sec >= bCode.start_sec && sec < bScale.start_sec;
  const isScale = sec >= bScale.start_sec;

  const credit =
    props.manifest?.credits?.[0]?.display_text || "System Design · Token Bucket Rate Limiter (Stripe · AWS · NGINX)";

  const headerSpring = spring({ frame, fps, config: { damping: 16 } });

  let badge = "THE TRAFFIC SPIKE PROBLEM";
  let bColor = "#FDA4AF";
  let bBg = "rgba(244, 63, 94, 0.16)";
  let bBorder = "rgba(244, 63, 94, 0.5)";
  if (isBucket) {
    badge = "HOW TOKEN BUCKET WORKS";
    bColor = "#F5B841";
    bBg = "rgba(245, 184, 65, 0.16)";
    bBorder = "rgba(245, 184, 65, 0.5)";
  } else if (isCode) {
    badge = "12-LINE O(1) IMPLEMENTATION";
    bColor = "#86EFAC";
    bBg = "rgba(63, 185, 80, 0.16)";
    bBorder = "rgba(63, 185, 80, 0.5)";
  } else if (isScale) {
    badge = "PRODUCTION SCALE & TRADE-OFFS";
    bColor = "#7DD3FC";
    bBg = "rgba(56, 189, 248, 0.16)";
    bBorder = "rgba(56, 189, 248, 0.5)";
  }

  // Animated bucket token count during Beat 2
  const b2Progress = Math.max(0, Math.min(1, (sec - bBucket.start_sec) / Math.max(1, bBucket.duration_sec)));
  const animTokens = b2Progress < 0.28 ? 4 : b2Progress < 0.52 ? 2 : b2Progress < 0.78 ? 0 : 1;
  const animBlocked = b2Progress >= 0.58 && b2Progress < 0.82;

  // Code trace step during Beat 3
  const cElapsed = Math.max(0, sec - bCode.start_sec);
  const stepIdx = Math.min(TRACE.length - 1, Math.floor((cElapsed / Math.max(1, bCode.duration_sec - 0.8)) * TRACE.length));
  const step = TRACE[stepIdx];

  // Spike CPU load bar in Beat 1
  const cpuPct = Math.round(
    interpolate(sec, [bSpike.start_sec + 1.0, bSpike.start_sec + 5.5], [22, 100], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );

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
      <div style={{ textAlign: "center", transform: `translateY(${interpolate(headerSpring, [0, 1], [-16, 0])}px)`, opacity: headerSpring }}>
        <div style={{ fontSize: 48, fontWeight: 800, letterSpacing: "-0.025em", color: "#F8FAFC" }}>
          Token Bucket <span style={{ color: "#94A3B8", fontWeight: 600 }}>Rate Limiter</span>
        </div>
        <div
          style={{
            display: "inline-block",
            marginTop: 14,
            padding: "8px 22px",
            borderRadius: 999,
            background: bBg,
            border: `1.5px solid ${bBorder}`,
            color: bColor,
            fontSize: 19,
            fontFamily: "ui-monospace, Menlo, monospace",
            fontWeight: 700,
            letterSpacing: "0.06em",
          }}
        >
          {badge}
        </div>
      </div>

      {/* BODY */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 22 }}>
        {/* BEAT 1: TRAFFIC SPIKE */}
        {!isBucket && !isCode && !isScale && (
          <>
            <div style={{ background: "rgba(20,24,34,0.94)", border: "1.5px solid rgba(244,63,94,0.45)", borderRadius: 22, padding: "26px 28px" }}>
              <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 18, fontWeight: 700, color: "#FDA4AF", letterSpacing: "0.08em" }}>
                WHY APIS CRASH WITHOUT A GATEKEEPER
              </div>
              <div style={{ marginTop: 12, fontSize: 27, fontWeight: 600, color: "#F8FAFC", lineHeight: 1.4 }}>
                One buggy retry loop or bot flood sends <span style={{ color: "#F43F5E" }}>10,000 req/sec</span> — starving every healthy user.
              </div>
            </div>

            <div style={{ background: "rgba(20,24,34,0.92)", border: "1.5px solid rgba(255,255,255,0.12)", borderRadius: 24, padding: "26px 28px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "ui-monospace, Menlo, monospace", fontSize: 20, fontWeight: 700 }}>
                <span style={{ color: "#94A3B8" }}>API SERVER CPU</span>
                <span style={{ color: cpuPct > 85 ? "#F43F5E" : "#F5B841" }}>{cpuPct}% {cpuPct >= 98 ? "· 503 OVERLOAD" : ""}</span>
              </div>
              <div style={{ marginTop: 16, height: 34, borderRadius: 17, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
                <div style={{ width: `${cpuPct}%`, height: "100%", borderRadius: 17, background: cpuPct > 85 ? "#F43F5E" : "#F5B841" }} />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 26, textAlign: "center" }}>
                <div style={{ padding: "18px 14px", borderRadius: 16, background: "rgba(63,185,80,0.14)", border: "1.5px solid rgba(63,185,80,0.45)" }}>
                  <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 17, color: "#86EFAC" }}>ALLOWED BURST</div>
                  <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6, color: "#F8FAFC" }}>200 OK</div>
                </div>
                <div style={{ padding: "18px 14px", borderRadius: 16, background: "rgba(244,63,94,0.14)", border: "1.5px solid rgba(244,63,94,0.45)" }}>
                  <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 17, color: "#FDA4AF" }}>FLOOD DROPPED</div>
                  <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6, color: "#F8FAFC" }}>429 Too Many</div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* BEAT 2: TOKEN BUCKET VISUALIZER */}
        {isBucket && (
          <>
            <div style={{ background: "rgba(20,24,34,0.94)", border: "2px solid rgba(245,184,65,0.55)", borderRadius: 24, padding: "26px 28px", textAlign: "center" }}>
              <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 19, fontWeight: 700, color: "#F5B841", letterSpacing: "0.08em" }}>
                REFILL RATE: +1 TOKEN / SEC  ·  BURST CAP: 4
              </div>

              {/* Visual Bucket */}
              <div style={{ margin: "24px auto 0", width: 420, padding: "22px 24px", borderRadius: "10px 10px 28px 28px", borderLeft: "4px solid #38BDF8", borderRight: "4px solid #38BDF8", borderBottom: "4px solid #38BDF8", background: "rgba(13,17,26,0.9)" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14 }}>
                  {[0, 1, 2, 3].map((i) => {
                    const filled = i < animTokens;
                    return (
                      <div
                        key={i}
                        style={{
                          height: 76,
                          borderRadius: 16,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontFamily: "ui-monospace, Menlo, monospace",
                          fontSize: 26,
                          fontWeight: 800,
                          background: filled ? "rgba(245,184,65,0.22)" : "rgba(255,255,255,0.04)",
                          border: filled ? "2.5px solid #F5B841" : "1.5px dashed rgba(255,255,255,0.14)",
                          color: filled ? "#FCD34D" : "#475569",
                        }}
                      >
                        {filled ? "T" : "·"}
                      </div>
                    );
                  })}
                </div>
                <div style={{ marginTop: 14, fontFamily: "ui-monospace, Menlo, monospace", fontSize: 20, fontWeight: 700, color: animTokens === 0 ? "#FDA4AF" : "#7DD3FC" }}>
                  tokens = {animTokens} / 4
                </div>
              </div>

              <div
                style={{
                  marginTop: 22,
                  padding: "14px 20px",
                  borderRadius: 14,
                  background: animBlocked ? "rgba(244,63,94,0.18)" : "rgba(63,185,80,0.16)",
                  border: animBlocked ? "1.5px solid #F43F5E" : "1.5px solid #3FB950",
                  fontFamily: "ui-monospace, Menlo, monospace",
                  fontSize: 22,
                  fontWeight: 800,
                  color: animBlocked ? "#FDA4AF" : "#86EFAC",
                }}
              >
                {animBlocked ? "Bucket Empty → Instant 429 Rejection!" : "Has Token → Consume 1 → Forward 200 OK"}
              </div>
            </div>

            <div style={{ background: "rgba(20,24,34,0.9)", border: "1.5px solid rgba(56,189,248,0.4)", borderRadius: 20, padding: "20px 26px", textAlign: "center", fontSize: 23, color: "#E2E8F0", lineHeight: 1.4 }}>
              <strong>Key Secret:</strong> You never run a background refill timer — compute earned tokens lazily from <code style={{ color: "#7DD3FC" }}>(now − last) × rate</code>!
            </div>
          </>
        )}

        {/* BEAT 3: LIVE PYTHON CODE */}
        {isCode && (
          <>
            <div style={{ background: "rgba(20,24,34,0.94)", border: "1.5px solid rgba(255,255,255,0.13)", borderRadius: 20, padding: "18px 22px", display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, textAlign: "center" }}>
              <div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 15, color: "#94A3B8" }}>INCOMING</div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 22, fontWeight: 800, color: "#7DD3FC", marginTop: 4 }}>{step.req}</div>
              </div>
              <div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 15, color: "#94A3B8" }}>TOKENS LEFT</div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 26, fontWeight: 800, color: "#FCD34D", marginTop: 4 }}>{step.tokens} / 4</div>
              </div>
              <div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 15, color: "#94A3B8" }}>DECISION</div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 22, fontWeight: 800, color: step.ok ? "#86EFAC" : "#FDA4AF", marginTop: 4 }}>{step.code}</div>
              </div>
            </div>

            <div style={{ padding: "13px 18px", borderRadius: 14, background: step.ok ? "rgba(63,185,80,0.16)" : "rgba(244,63,94,0.18)", border: step.ok ? "1.5px solid #3FB950" : "1.5px solid #F43F5E", textAlign: "center", fontFamily: "ui-monospace, Menlo, monospace", fontSize: 20, fontWeight: 800, color: step.ok ? "#86EFAC" : "#FDA4AF" }}>
              {step.status}
            </div>

            <div style={{ background: "#11141D", border: "1.5px solid rgba(255,255,255,0.14)", borderRadius: 20, padding: "18px 16px", fontFamily: "ui-monospace, Menlo, monospace", fontSize: 18.5, lineHeight: 1.52 }}>
              {CODE_LINES.map((line, idx) => {
                const active = step.line === idx;
                return (
                  <div key={idx} style={{ display: "flex", gap: 12, padding: "3px 10px", borderRadius: 8, background: active ? (step.ok ? "rgba(56,189,248,0.2)" : "rgba(244,63,94,0.22)") : "transparent", borderLeft: active ? (step.ok ? "4px solid #38BDF8" : "4px solid #F43F5E") : "4px solid transparent" }}>
                    <span style={{ color: "#475569", width: 22, textAlign: "right", fontSize: 15 }}>{idx + 1}</span>
                    <span style={{ whiteSpace: "pre", color: active ? "#FFFFFF" : "#CBD5E1" }}>{line}</span>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* BEAT 4: SCALE & PRODUCTION */}
        {isScale && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
              <div style={{ background: "rgba(20,24,34,0.94)", border: "1.5px solid rgba(63,185,80,0.5)", borderRadius: 22, padding: "26px 20px", textAlign: "center" }}>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 18, color: "#94A3B8" }}>TIME PER REQUEST</div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 48, fontWeight: 800, color: "#86EFAC", marginTop: 8 }}>O(1)</div>
                <div style={{ fontSize: 20, color: "#CBD5E1", marginTop: 8 }}>2 float ops · zero timers</div>
              </div>
              <div style={{ background: "rgba(20,24,34,0.94)", border: "1.5px solid rgba(56,189,248,0.5)", borderRadius: 22, padding: "26px 20px", textAlign: "center" }}>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 18, color: "#94A3B8" }}>MEMORY PER USER</div>
                <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 48, fontWeight: 800, color: "#7DD3FC", marginTop: 8 }}>16 B</div>
                <div style={{ fontSize: 20, color: "#CBD5E1", marginTop: 8 }}>Just (tokens, last_ts)</div>
              </div>
            </div>

            <div style={{ background: "rgba(20,24,34,0.94)", border: "2px solid rgba(229,192,123,0.55)", borderRadius: 24, padding: "28px 28px" }}>
              <div style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 19, fontWeight: 800, color: "#E5C07B", letterSpacing: "0.08em" }}>
                REAL-WORLD PRODUCTION PATTERN
              </div>
              <div style={{ fontSize: 28, fontWeight: 700, color: "#F8FAFC", marginTop: 14, lineHeight: 1.35 }}>
                Used by <span style={{ color: "#86EFAC" }}>Stripe, AWS API Gateway &amp; NGINX</span>
              </div>
              <div style={{ fontSize: 22, color: "#94A3B8", marginTop: 16, lineHeight: 1.5 }}>
                • Allows healthy short bursts up to capacity while capping sustained load.
                <br />• Across multiple servers, run the 6-line update atomically in a Redis Lua script.
              </div>
            </div>
          </>
        )}
      </div>

      {/* FOOTER */}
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
          fontSize: 19,
          color: "#94A3B8",
        }}
      >
        {credit}
      </div>
    </AbsoluteFill>
  );
}
