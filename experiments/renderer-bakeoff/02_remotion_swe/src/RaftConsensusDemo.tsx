import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const NODES = {
  A: { x: 540, y: 500, label: "Node A" },
  B: { x: 240, y: 860, label: "Node B" },
  C: { x: 840, y: 860, label: "Node C" },
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));

export const RaftConsensusDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Timeline phases (330 frames = 11s @ 30fps)
  const isCandidate = frame >= 30 && frame < 105;
  const isLeader = frame >= 105;
  const voteReqT = interpolate(frame, [42, 75], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const voteAckT = interpolate(frame, [78, 108], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const showLog = frame >= 125;
  const appendT = interpolate(frame, [155, 195], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const commitAckT = interpolate(frame, [200, 232], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const isCommitted = frame >= 235;
  const showTakeaway = frame >= 255;

  const headerSpring = spring({ frame, fps, config: { damping: 16 } });
  const logSpring = spring({ frame: Math.max(0, frame - 125), fps, config: { damping: 16 } });
  const takeawaySpring = spring({ frame: Math.max(0, frame - 255), fps, config: { damping: 16 } });

  const roleA = isLeader ? "LEADER · TERM 2" : isCandidate ? "CANDIDATE" : "FOLLOWER";
  const colorA = isLeader ? "#3FB950" : isCandidate ? "#F5B841" : "#64748B";
  const phaseTitle = !isLeader
    ? "Phase 1 · Leader Election (RequestVote)"
    : !isCommitted
    ? "Phase 2 · Log Replication (AppendEntries)"
    : "Phase 3 · Majority Quorum Committed (3/3)";

  const renderNode = (
    key: "A" | "B" | "C",
    role: string,
    accent: string,
    hasEntry: boolean
  ) => {
    const pos = NODES[key];
    return (
      <div
        key={key}
        style={{
          position: "absolute",
          left: pos.x - 135,
          top: pos.y - 82,
          width: 270,
          height: 164,
          borderRadius: 22,
          background: "linear-gradient(180deg, #181A22 0%, #11131A 100%)",
          border: `3px solid ${accent}`,
          boxShadow: `0 16px 40px rgba(0,0,0,0.55), 0 0 28px ${accent}25`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        <div style={{ fontSize: 30, fontWeight: 750, color: "#F8FAFC" }}>{pos.label}</div>
        <div
          style={{
            fontSize: 17,
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontWeight: 700,
            color: accent,
            letterSpacing: "0.04em",
          }}
        >
          {role}
        </div>
        <div
          style={{
            marginTop: 4,
            fontSize: 16,
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            padding: "4px 12px",
            borderRadius: 8,
            background: hasEntry ? "rgba(63,185,80,0.16)" : "rgba(255,255,255,0.05)",
            border: `1px solid ${hasEntry ? "#3FB950" : "rgba(255,255,255,0.1)"}`,
            color: hasEntry ? "#86EFAC" : "#64748B",
          }}
        >
          {hasEntry ? (isCommitted ? "log[1]: COMMIT ✓" : "log[1]: UNCOMMIT") : "log: empty"}
        </div>
      </div>
    );
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0B0D14",
        backgroundImage:
          "radial-gradient(circle at 50% 0%, rgba(88,166,255,0.10), transparent 55%), radial-gradient(rgba(255,255,255,0.06) 1.5px, transparent 1.5px)",
        backgroundSize: "100% 100%, 44px 44px",
        fontFamily: '-apple-system, BlinkMacSystemFont, "Helvetica Neue", Inter, sans-serif',
        color: "#F8FAFC",
      }}
    >
      {/* Top Header */}
      <div
        style={{
          position: "absolute",
          top: 76,
          left: 64,
          right: 64,
          textAlign: "center",
          opacity: headerSpring,
          transform: `translateY(${(1 - headerSpring) * -24}px)`,
        }}
      >
        <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: "-0.025em" }}>
          Raft Consensus
        </div>
        <div
          style={{
            display: "inline-block",
            marginTop: 14,
            padding: "8px 22px",
            borderRadius: 999,
            background: "rgba(88,166,255,0.14)",
            border: "1.5px solid rgba(88,166,255,0.5)",
            color: "#58A6FF",
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: "0.06em",
          }}
        >
          REMOTION · SOFTWARE ENGINEERING
        </div>
        <div
          style={{
            marginTop: 26,
            fontSize: 26,
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            color: "#D6B88A",
            fontWeight: 600,
          }}
        >
          {phaseTitle}
        </div>
      </div>

      {/* SVG Network Edges & Animated Packets */}
      <svg
        width={1080}
        height={1920}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <line x1={NODES.A.x} y1={NODES.A.y} x2={NODES.B.x} y2={NODES.B.y} stroke="#26324A" strokeWidth={4} strokeDasharray="10 8" />
        <line x1={NODES.A.x} y1={NODES.A.y} x2={NODES.C.x} y2={NODES.C.y} stroke="#26324A" strokeWidth={4} strokeDasharray="10 8" />
        <line x1={NODES.B.x} y1={NODES.B.y} x2={NODES.C.x} y2={NODES.C.y} stroke="#1B2336" strokeWidth={3} strokeDasharray="8 8" />

        {/* Phase 1 Vote Requests */}
        {voteReqT > 0 && voteReqT < 1 && (
          <>
            <circle cx={lerp(NODES.A.x, NODES.B.x, voteReqT)} cy={lerp(NODES.A.y, NODES.B.y, voteReqT)} r={16} fill="#F5B841" />
            <circle cx={lerp(NODES.A.x, NODES.C.x, voteReqT)} cy={lerp(NODES.A.y, NODES.C.y, voteReqT)} r={16} fill="#F5B841" />
          </>
        )}
        {/* Phase 1 Vote Grants */}
        {voteAckT > 0 && voteAckT < 1 && (
          <>
            <circle cx={lerp(NODES.B.x, NODES.A.x, voteAckT)} cy={lerp(NODES.B.y, NODES.A.y, voteAckT)} r={16} fill="#3FB950" />
            <circle cx={lerp(NODES.C.x, NODES.A.x, voteAckT)} cy={lerp(NODES.C.y, NODES.A.y, voteAckT)} r={16} fill="#3FB950" />
          </>
        )}
        {/* Phase 2 AppendEntries */}
        {appendT > 0 && appendT < 1 && (
          <>
            <circle cx={lerp(NODES.A.x, NODES.B.x, appendT)} cy={lerp(NODES.A.y, NODES.B.y, appendT)} r={18} fill="#58A6FF" />
            <circle cx={lerp(NODES.A.x, NODES.C.x, appendT)} cy={lerp(NODES.A.y, NODES.C.y, appendT)} r={18} fill="#58A6FF" />
          </>
        )}
        {/* Phase 2 Commit Acks */}
        {commitAckT > 0 && commitAckT < 1 && (
          <>
            <circle cx={lerp(NODES.B.x, NODES.A.x, commitAckT)} cy={lerp(NODES.B.y, NODES.A.y, commitAckT)} r={16} fill="#3FB950" />
            <circle cx={lerp(NODES.C.x, NODES.A.x, commitAckT)} cy={lerp(NODES.C.y, NODES.A.y, commitAckT)} r={16} fill="#3FB950" />
          </>
        )}
      </svg>

      {/* Cluster Nodes */}
      {renderNode("A", roleA, colorA, frame >= 135)}
      {renderNode("B", "FOLLOWER", frame >= 195 ? "#58A6FF" : "#334155", frame >= 195)}
      {renderNode("C", "FOLLOWER", frame >= 195 ? "#58A6FF" : "#334155", frame >= 195)}

      {/* Real Code / RPC Panel (Remotion's superpower for Software Engineering!) */}
      {showLog && (
        <div
          style={{
            position: "absolute",
            left: 72,
            right: 72,
            top: 1030,
            borderRadius: 24,
            background: "#111520",
            border: "2px solid #26324A",
            padding: "28px 34px",
            opacity: logSpring,
            transform: `translateY(${(1 - logSpring) * 30}px)`,
            boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 18,
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontSize: 20,
              color: "#94A3B8",
            }}
          >
            <span>raft_leader.ts</span>
            <span style={{ color: isCommitted ? "#3FB950" : "#58A6FF", fontWeight: 700 }}>
              {isCommitted ? "QUORUM 3/3 COMMITTED" : "REPLICATING..."}
            </span>
          </div>
          <pre
            style={{
              margin: 0,
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontSize: 24,
              lineHeight: 1.55,
              color: "#E2E8F0",
            }}
          >
            <span style={{ color: "#A371F7" }}>const</span> entry = {"{"} term: <span style={{ color: "#F5B841" }}>2</span>, cmd: <span style={{ color: "#7EE787" }}>"SET k=42"</span> {"}"};{"\n"}
            <span style={{ color: "#A371F7" }}>const</span> acks = <span style={{ color: "#A371F7" }}>await</span> <span style={{ color: "#58A6FF" }}>broadcastAppend</span>(entry);{"\n"}
            <span style={{ color: "#A371F7" }}>if</span> (acks &gt;= majority) <span style={{ color: "#3FB950" }}>commitIndex++</span>;
          </pre>
        </div>
      )}

      {/* Takeaway Banner */}
      {showTakeaway && (
        <div
          style={{
            position: "absolute",
            left: 72,
            right: 72,
            top: 1410,
            borderRadius: 24,
            background: "linear-gradient(135deg, rgba(16,35,63,0.95), rgba(14,36,28,0.95))",
            border: "2.5px solid #3FB950",
            padding: "28px 34px",
            textAlign: "center",
            opacity: takeawaySpring,
            transform: `translateY(${(1 - takeawaySpring) * 24}px)`,
          }}
        >
          <div style={{ fontSize: 30, fontWeight: 750, color: "#7EE787", marginBottom: 10 }}>
            Majority Quorum = Fault-Tolerant State
          </div>
          <div style={{ fontSize: 24, color: "#E2E8F0", lineHeight: 1.4 }}>
            React + CSS + syntax-highlighted code rendered natively at 1080×1920
          </div>
        </div>
      )}

      {/* Footer Credit */}
      <div
        style={{
          position: "absolute",
          left: 64,
          right: 64,
          bottom: 62,
          padding: "16px 24px",
          borderRadius: 18,
          background: "#111520",
          border: "1.5px solid #1E293B",
          textAlign: "center",
          fontSize: 22,
          color: "#94A3B8",
        }}
      >
        Engine 2/4: Remotion (React + TypeScript)  ·  Sector: Software Engineering
      </div>
    </AbsoluteFill>
  );
};
