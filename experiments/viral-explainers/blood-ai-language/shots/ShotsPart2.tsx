import React from "react";
import { interpolate, spring } from "remotion";
import {
  KV_PALETTE,
  RetroRacerCanvas,
} from "../../../../tools/web-renderer/KineticPrimitives";
import type { ShotProps } from "./ShotsPart1";

/**
 * SHOT 08: Punch-in on score.blood with dashed missing effect slot + violent skewed red `× rejected` stamp slam
 */
export const Shot08_RejectSlam: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const slamDelayFrames = Math.round(dur * 0.28 * fps);
  const slam = spring({
    frame: Math.max(0, Math.round(localSec * fps) - slamDelayFrames),
    fps,
    config: { damping: 11, stiffness: 220, mass: 0.7 },
  });
  const slammed = localSec >= dur * 0.28;
  const zoom = interpolate(localSec, [0, dur], [1.0, 1.07]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        paddingTop: 140,
      }}
    >
      <div
        style={{
          position: "relative",
          width: 920,
          backgroundColor: "#14161E",
          borderRadius: 26,
          border: `2.5px solid ${slammed ? KV_PALETTE.red : "rgba(255,255,255,0.16)"}`,
          padding: "42px 44px",
          boxShadow: slammed
            ? "0 30px 90px rgba(239, 68, 68, 0.30)"
            : "0 30px 80px rgba(0, 0, 0, 0.8)",
          transform: `scale(${zoom})`,
          fontFamily: "Menlo, Monaco, monospace",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 28,
            fontSize: 22,
            color: KV_PALETTE.textMuted,
          }}
        >
          <span>score.blood</span>
          <span style={{ color: slammed ? KV_PALETTE.red : KV_PALETTE.textMuted, fontWeight: 800 }}>
            $ blood check
          </span>
        </div>

        <div style={{ fontSize: 31, lineHeight: 1.85, color: "#E2E8F0" }}>
          <div>
            <span style={{ color: "#60A5FA" }}>fn</span>{" "}
            <span style={{ color: "#FACC15", fontWeight: 800 }}>save_score</span>(n:{" "}
            <span style={{ color: "#4ADE80" }}>u64</span>)
          </div>

          {/* Dashed empty effect declaration slot */}
          <div
            style={{
              margin: "12px 0 12px 24px",
              padding: "10px 20px",
              borderRadius: 12,
              border: `2.5px dashed ${slammed ? KV_PALETTE.red : "rgba(255,255,255,0.28)"}`,
              color: slammed ? KV_PALETTE.red : KV_PALETTE.textMuted,
              fontSize: 24,
              backgroundColor: slammed ? "rgba(239,68,68,0.10)" : "transparent",
            }}
          >
            needs {"{"} /* missing FileSystem! */ {"}"}
          </div>

          <div style={{ paddingLeft: 28 }}>
            <span style={{ color: "#60A5FA" }}>fails</span> {"{"}{" "}
            <span style={{ color: "#F59E0B" }}>IoError</span> {"}"}
          </div>
          <div>{"{"}</div>
          <div
            style={{
              marginLeft: 20,
              padding: "8px 18px",
              borderRadius: 10,
              backgroundColor: slammed ? "rgba(239, 68, 68, 0.22)" : "rgba(255,255,255,0.04)",
              borderLeft: `5px solid ${slammed ? KV_PALETTE.red : "#60A5FA"}`,
            }}
          >
            std.sys.<span style={{ color: slammed ? "#FCA5A5" : "#60A5FA", fontWeight: 800 }}>write_text</span>
            (<span style={{ color: "#4ADE80" }}>"score.txt"</span>, n)?
          </div>
          <div>{"}"}</div>
        </div>

        {/* Heavy Skewed Red `× rejected` Stamp Slamming Over the Code */}
        {slammed && (
          <div
            style={{
              position: "absolute",
              top: "40%",
              left: "50%",
              transform: `translate(-50%, -50%) rotate(-9deg) scale(${interpolate(
                slam,
                [0, 1],
                [2.1, 1.0]
              )})`,
              opacity: Math.min(1, slam * 1.4),
              backgroundColor: "#DC2626",
              color: "#FFFFFF",
              padding: "24px 56px",
              borderRadius: 18,
              border: "4px solid #FCA5A5",
              fontSize: 64,
              fontWeight: 900,
              letterSpacing: "0.04em",
              boxShadow: "0 24px 70px rgba(220, 38, 38, 0.65)",
              whiteSpace: "nowrap",
            }}
          >
            × rejected
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * SHOT 09: Thick 3D cascading deck of 18 realistic Order UI cards physically shrinking/collapsing down to 1
 */
const NAMES = [
  "Sofia Cruz", "Liam Patel", "Maya Lin", "Noah Brooks", "Ava Kim", "Ethan Park",
  "Chloe Ross", "Lucas Reed", "Zoe Vance", "Owen Diaz", "Aria Chen", "Leo Walsh",
  "Nora Bell", "Eli Ford", "Ruby Shaw", "Jude Hart", "Mila Webb", "Ezra Cole",
];

export const Shot09_ShrinkingDeck: React.FC<ShotProps> = ({ localSec, dur }) => {
  const shrink = interpolate(localSec, [dur * 0.14, dur * 0.88], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const visibleCount = Math.max(1, Math.round(interpolate(shrink, [0, 1], [16, 1])));
  const displayRows = Math.max(
    1,
    Math.round(Math.pow(10, interpolate(shrink, [0, 0.96], [4, 0], { extrapolateRight: "clamp" })))
  );

  return (
    <div style={{ position: "absolute", inset: 0, perspective: 1100 }}>
      {/* Collapsing stack of Order cards */}
      <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d" }}>
        {Array.from({ length: 16 }, (_, i) => {
          const alive = i < visibleCount;
          if (!alive) return null;
          const depth = visibleCount - 1 - i; // 0 is front-most Order #1
          const top = 560 + i * interpolate(shrink, [0, 1], [44, 18]);
          const scale = 1 - depth * 0.022;
          const isFront = i === 0;

          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: 110,
                width: 860,
                top,
                height: 122,
                backgroundColor: isFront ? "#1A1D27" : "#12141C",
                borderRadius: 20,
                border: `1.6px solid ${
                  isFront ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.10)"
                }`,
                padding: "24px 32px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                boxShadow: "0 18px 40px rgba(0,0,0,0.65)",
                transform: `scale(${scale}) rotateX(10deg)`,
                zIndex: 30 - i,
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: "Menlo, monospace",
                    fontSize: 19,
                    color: KV_PALETTE.textMuted,
                    fontWeight: 700,
                  }}
                >
                  Order #{i + 1}
                </div>
                <div style={{ fontSize: 32, fontWeight: 800, color: "#FFFFFF", marginTop: 4 }}>
                  {NAMES[i % NAMES.length]}
                </div>
              </div>
              <div
                style={{
                  fontFamily: "Menlo, monospace",
                  fontSize: 32,
                  fontWeight: 800,
                  color: isFront ? KV_PALETTE.green : "#94A3B8",
                }}
              >
                ${(156.74 + i * 23.15).toFixed(2)}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live shrinking counter pill anchored cleanly below */}
      <div
        style={{
          position: "absolute",
          bottom: 245,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            backgroundColor: "#181216",
            border: `2px solid ${KV_PALETTE.red}`,
            borderRadius: 999,
            padding: "20px 44px",
            fontFamily: "Menlo, Monaco, monospace",
            fontSize: 34,
            fontWeight: 900,
            color: "#FFFFFF",
            boxShadow: "0 20px 60px rgba(239,68,68,0.28)",
          }}
        >
          <span style={{ color: KV_PALETTE.red }}>×</span> rows ={" "}
          <span style={{ color: KV_PALETTE.amber }}>{displayRows.toLocaleString()}</span> breaks
        </div>
      </div>
    </div>
  );
};

/**
 * SHOT 10: Single Order #1 card hovering over `pages.blood` (`rows / 25` red wavy underline + beetle bug + `1 / 25 = 0 pages`)
 */
export const Shot10_PagesBugSquiggle: React.FC<ShotProps> = ({ localSec, fps }) => {
  const enter = spring({ frame: Math.round(localSec * fps), fps, config: { damping: 14, stiffness: 130 } });
  const bugWiggle = Math.sin(localSec * 14) * 7;

  return (
    <div
      style={{
        position: "absolute",
        top: 500,
        left: 88,
        right: 88,
        display: "flex",
        flexDirection: "column",
        gap: 38,
        transform: `scale(${0.92 + 0.08 * enter})`,
      }}
    >
      {/* Single isolated failing card */}
      <div
        style={{
          backgroundColor: "#1A1D27",
          borderRadius: 22,
          border: "2px solid rgba(255,255,255,0.24)",
          padding: "26px 34px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          boxShadow: "0 24px 60px rgba(0,0,0,0.7)",
        }}
      >
        <div>
          <div style={{ fontFamily: "Menlo, monospace", fontSize: 20, color: KV_PALETTE.amber, fontWeight: 700 }}>
            Order #1 · MINIMAL FAILING CASE
          </div>
          <div style={{ fontSize: 34, fontWeight: 800, color: "#FFFFFF", marginTop: 4 }}>
            Sofia Cruz
          </div>
        </div>
        <div style={{ fontFamily: "Menlo, monospace", fontSize: 34, fontWeight: 800, color: KV_PALETTE.green }}>
          $156.74
        </div>
      </div>

      {/* pages.blood with animated crimson wavy underline + tactile bug icon */}
      <div
        style={{
          position: "relative",
          backgroundColor: "#13151D",
          borderRadius: 24,
          border: `2px solid ${KV_PALETTE.red}`,
          padding: "36px 38px",
          fontFamily: "Menlo, Monaco, monospace",
          boxShadow: "0 28px 80px rgba(239,68,68,0.22)",
        }}
      >
        <div style={{ fontSize: 21, color: KV_PALETTE.textMuted, marginBottom: 20 }}>pages.blood</div>
        <div style={{ fontSize: 30, lineHeight: 1.8, color: "#E2E8F0" }}>
          <div>
            <span style={{ color: "#60A5FA" }}>fn</span>{" "}
            <span style={{ color: "#FACC15", fontWeight: 800 }}>page_count</span>(rows:{" "}
            <span style={{ color: "#4ADE80" }}>u64</span>) -&gt;{" "}
            <span style={{ color: "#4ADE80" }}>u64</span> {"{"}
          </div>
          <div style={{ paddingLeft: 32, position: "relative", display: "inline-block" }}>
            <span style={{ color: "#FFFFFF", fontWeight: 800 }}>rows / 25</span>
            {/* Crisp red wavy error squiggle */}
            <svg width={180} height={14} style={{ position: "absolute", left: 32, bottom: -2 }}>
              <path
                d="M 0 7 Q 8 1 16 7 T 32 7 T 48 7 T 64 7 T 80 7 T 96 7 T 112 7 T 128 7 T 144 7 T 160 7"
                fill="none"
                stroke={KV_PALETTE.red}
                strokeWidth={4}
              />
            </svg>
          </div>
          <div>{"}"}</div>
        </div>

        {/* Tactile Crimson Beetle/Bug Vector Graphic */}
        <svg
          width={96}
          height={96}
          viewBox="0 0 96 96"
          style={{
            position: "absolute",
            right: 34,
            top: 86,
            transform: `rotate(${bugWiggle}deg)`,
          }}
        >
          <circle cx={48} cy={54} r={24} fill="#EF4444" />
          <circle cx={48} cy={28} r={13} fill="#991B1B" />
          <line x1={48} y1={32} x2={48} y2={78} stroke="#14161E" strokeWidth={3} />
          <path d="M 24 44 L 10 38 M 22 56 L 8 56 M 24 68 L 12 76" stroke="#FCA5A5" strokeWidth={3.5} strokeLinecap="round" />
          <path d="M 72 44 L 86 38 M 74 56 L 88 56 M 72 68 L 84 76" stroke="#FCA5A5" strokeWidth={3.5} strokeLinecap="round" />
        </svg>

        {/* Glowing Integer Division Bug Readout */}
        <div
          style={{
            marginTop: 34,
            padding: "20px 26px",
            borderRadius: 14,
            backgroundColor: "rgba(239, 68, 68, 0.14)",
            border: "1.5px solid rgba(239,68,68,0.45)",
            fontSize: 34,
            fontWeight: 900,
            color: "#FFFFFF",
            textAlign: "center",
          }}
        >
          <span style={{ color: KV_PALETTE.amber }}>1 / 25</span> ={" "}
          <span style={{ color: KV_PALETTE.red }}>0 pages</span>
        </div>
      </div>
    </div>
  );
};

/**
 * SHOT 11: Live 60 FPS Retro Pixel Highway Racer (<canvas>) framed cleanly with LLVM speed badge
 */
export const Shot11_RetroRacer60FPS: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const enter = spring({ frame: Math.round(localSec * fps), fps, config: { damping: 14, stiffness: 130 } });
  const zoom = interpolate(localSec, [0, dur], [0.95, 1.06]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        paddingTop: 180,
        gap: 32,
      }}
    >
      <div
        style={{
          borderRadius: 28,
          overflow: "hidden",
          border: "3px solid rgba(255,255,255,0.22)",
          boxShadow: "0 36px 90px rgba(0,0,0,0.85), 0 0 70px rgba(249,115,22,0.22)",
          transform: `scale(${enter * zoom})`,
        }}
      >
        <RetroRacerCanvas width={880} height={660} sec={localSec} />
      </div>

      {/* Minimal native LLVM pill strip */}
      <div style={{ display: "flex", gap: 18, opacity: enter }}>
        {["NO GC", "NO 'a LIFETIMES", "NATIVE LLVM"].map((tag) => (
          <div
            key={tag}
            style={{
              padding: "12px 24px",
              borderRadius: 999,
              backgroundColor: "rgba(255,255,255,0.06)",
              border: "1.5px solid rgba(255,255,255,0.16)",
              fontFamily: "Menlo, monospace",
              fontSize: 21,
              fontWeight: 800,
              color: "#E2E8F0",
            }}
          >
            {tag}
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * SHOT 12: Massive 3D-tilted, camera-zooming wall of 56 tiled `doom.wasm (54,880 bytes)` cards
 */
export const Shot12_DoomWasmWall: React.FC<ShotProps> = ({ localSec, dur }) => {
  const zoom = interpolate(localSec, [0, dur], [0.88, 1.18]);
  const panY = interpolate(localSec, [0, dur], [40, -140]);
  const cols = 7;
  const rows = 8;

  return (
    <div
      style={{
        position: "absolute",
        top: 470,
        left: 0,
        right: 0,
        bottom: 0,
        overflow: "hidden",
        perspective: 1100,
        maskImage: "linear-gradient(to bottom, transparent 0%, black 14%, black 100%)",
        WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 14%, black 100%)",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${cols}, 168px)`,
          gap: 14,
          justifyContent: "center",
          transform: `rotateX(14deg) scale(${zoom}) translateY(${panY}px)`,
          transformOrigin: "50% 35%",
        }}
      >
        {Array.from({ length: cols * rows }, (_, idx) => {
          const highlight = idx === 17 || idx === 24;
          return (
            <div
              key={idx}
              style={{
                width: 168,
                height: 196,
                backgroundColor: "#E2E8F0",
                borderRadius: 10,
                padding: 8,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                boxShadow: highlight
                  ? "0 0 36px rgba(59, 130, 246, 0.85)"
                  : "0 8px 20px rgba(0,0,0,0.6)",
                border: highlight ? "3px solid #3B82F6" : "1px solid rgba(255,255,255,0.4)",
              }}
            >
              <div
                style={{
                  fontFamily: "Menlo, monospace",
                  fontSize: 13,
                  fontWeight: 800,
                  color: "#0F172A",
                  textAlign: "center",
                }}
              >
                doom.wasm
              </div>
              <div
                style={{
                  flex: 1,
                  margin: "5px 0",
                  borderRadius: 6,
                  background: "linear-gradient(135deg, #2563EB 0%, #3B82F6 50%, #1D4ED8 100%)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: "Menlo, monospace",
                  fontSize: 16,
                  fontWeight: 900,
                  color: "rgba(255,255,255,0.85)",
                }}
              >
                WASM
              </div>
              <div
                style={{
                  fontFamily: "Menlo, monospace",
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: "#334155",
                  textAlign: "center",
                }}
              >
                54,880 bytes
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * SHOT 13: GitHub Star pill exploding with 14 crisp white cursor arrows + golden sparkles + Pre-Alpha Reality Check
 */
export const Shot13_StarBurstQuestion: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const burst = spring({
    frame: Math.round(localSec * fps),
    fps,
    config: { damping: 14, stiffness: 120 },
  });
  const stars = Math.round(
    interpolate(localSec, [0, dur * 0.45], [1800, 2340], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    })
  );
  const showQuestion = interpolate(localSec, [dur * 0.42, dur * 0.58], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const cursors = Array.from({ length: 14 }, (_, i) => {
    const ang = (i / 14) * Math.PI * 2;
    const radius = interpolate(burst, [0, 1], [60, 245 + (i % 3) * 35]);
    return {
      x: 540 + Math.cos(ang) * radius,
      y: 745 + Math.sin(ang) * radius * 0.56,
      rot: (ang * 180) / Math.PI + 90,
    };
  });

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {/* Radial burst of crisp white pointer cursors + golden sparkles */}
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {cursors.map((c, idx) => (
          <g
            key={idx}
            transform={`translate(${c.x}, ${c.y}) rotate(${c.rot}) scale(${0.72 + 0.28 * burst})`}
            opacity={Math.max(0.35, 1 - showQuestion * 0.35)}
          >
            <polygon
              points="0,0 16,32 5,26 -6,36"
              fill="#FFFFFF"
              stroke="#08080A"
              strokeWidth={2}
            />
            {idx % 2 === 0 && (
              <circle cx={26} cy={-10} r={5} fill={KV_PALETTE.amber} />
            )}
          </g>
        ))}
      </svg>

      {/* Center GitHub Star Pill */}
      <div
        style={{
          position: "absolute",
          top: 685,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            backgroundColor: "#161820",
            borderRadius: 24,
            border: "2.5px solid rgba(245, 158, 11, 0.72)",
            boxShadow: "0 24px 80px rgba(245, 158, 11, 0.25)",
            overflow: "hidden",
            transform: `scale(${0.8 + 0.2 * burst})`,
          }}
        >
          <div
            style={{
              padding: "26px 40px",
              display: "flex",
              alignItems: "center",
              gap: 16,
              fontSize: 42,
              fontWeight: 800,
              color: "#FFFFFF",
              borderRight: "1.5px solid rgba(255,255,255,0.14)",
            }}
          >
            <span style={{ color: KV_PALETTE.amber, fontSize: 46 }}>★</span> Star
          </div>
          <div
            style={{
              padding: "26px 44px",
              fontFamily: "Menlo, Monaco, monospace",
              fontSize: 42,
              fontWeight: 900,
              color: KV_PALETTE.amber,
            }}
          >
            {(stars / 1000).toFixed(1)}k
          </div>
        </div>
      </div>

      {/* Honest Pre-Alpha Pill + Clean Debate Question cleanly below burst */}
      <div
        style={{
          position: "absolute",
          top: 1125,
          left: 64,
          right: 64,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 28,
          opacity: showQuestion,
          transform: `translateY(${(1 - showQuestion) * 24}px)`,
        }}
      >
        <div
          style={{
            padding: "14px 32px",
            borderRadius: 999,
            backgroundColor: "rgba(245,158,11,0.12)",
            border: "1.5px solid rgba(245,158,11,0.5)",
            fontFamily: "Menlo, monospace",
            fontSize: 23,
            fontWeight: 800,
            color: KV_PALETTE.amber,
            letterSpacing: "0.1em",
          }}
        >
          PRE-ALPHA · NOT PRODUCTION-READY YET
        </div>
        <div
          style={{
            fontSize: 44,
            fontWeight: 800,
            color: "#FFFFFF",
            textAlign: "center",
            letterSpacing: "-0.02em",
          }}
        >
          Rust · Python · or AI-Native?
        </div>
      </div>
    </div>
  );
};
