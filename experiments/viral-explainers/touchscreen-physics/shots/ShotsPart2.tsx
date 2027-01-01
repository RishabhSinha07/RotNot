import React, { useEffect, useRef } from "react";
import { interpolate, spring } from "remotion";
import { KV_PALETTE } from "../../../../tools/web-renderer/KineticPrimitives";
import type { ShotProps } from "./ShotsPart1";

/**
 * SHOT 07: Live High-Speed Oscilloscope Capacitance Drop (-1.42 pF V-plunge!)
 */
export const Shot07_CapDrop: React.FC<ShotProps> = ({ localSec, dur }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const triggerT = interpolate(localSec, [dur * 0.25, dur * 0.65], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Subtle oscilloscope grid
    ctx.strokeStyle = "rgba(148,163,184,0.12)";
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= W; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 90) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Threshold dashed line
    const threshY = 390;
    ctx.setLineDash([12, 10]);
    ctx.strokeStyle = "rgba(239, 68, 68, 0.55)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, threshY);
    ctx.lineTo(W, threshY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = "800 20px Menlo, monospace";
    ctx.fillStyle = "rgba(239, 68, 68, 0.85)";
    ctx.fillText("TOUCH THRESHOLD", 24, threshY - 12);

    // Waveform trace: steady baseline -> sudden deep capacitive plunge!
    ctx.beginPath();
    const dipCenter = W * 0.56;
    const dipDepth = 290 * triggerT;
    for (let x = 0; x <= W; x += 4) {
      const dist = (x - dipCenter) / 85;
      const dip = Math.exp(-dist * dist) * dipDepth;
      const ripple = Math.sin(x * 0.06 + localSec * 14) * 5;
      const y = 175 + dip + ripple;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = triggerT > 0.5 ? "#F59E0B" : "#22C55E";
    ctx.lineWidth = 5.5;
    ctx.shadowColor = triggerT > 0.5 ? "#F59E0B" : "#22C55E";
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Reticle locking onto the plunge nadir
    if (triggerT > 0.55) {
      const nx = dipCenter;
      const ny = 175 + dipDepth;
      ctx.strokeStyle = "#EF4444";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(nx, ny, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(nx, ny, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [localSec, triggerT]);

  return (
    <div
      style={{
        position: "absolute",
        top: 520,
        left: 72,
        right: 72,
        display: "flex",
        flexDirection: "column",
        gap: 36,
      }}
    >
      <div
        style={{
          borderRadius: 24,
          overflow: "hidden",
          backgroundColor: "#0D1017",
          border: `2px solid ${triggerT > 0.5 ? "rgba(245,158,11,0.65)" : "rgba(34,197,94,0.4)"}`,
          boxShadow: "0 30px 90px rgba(0,0,0,0.8)",
        }}
      >
        <canvas ref={canvasRef} width={936} height={560} style={{ display: "block" }} />
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontFamily: "Menlo, Monaco, monospace",
          fontSize: 28,
          fontWeight: 900,
          padding: "0 16px",
        }}
      >
        <span style={{ color: KV_PALETTE.textMuted }}>NODE (X:14, Y:28)</span>
        <span style={{ color: triggerT > 0.5 ? KV_PALETTE.red : KV_PALETTE.green }}>
          {triggerT > 0.5 ? "−1.42 pF · 42 µs" : "BASELINE · 2.10 pF"}
        </span>
      </div>
    </div>
  );
};

/**
 * SHOT 08: 240 Hz Matrix Laser Scanner Sweep across a 3D-tilted 10×14 Capacitive Sensor Grid
 */
export const Shot08_240HzScan: React.FC<ShotProps> = ({ localSec }) => {
  const cols = 10;
  const rows = 14;
  const activeCol = Math.floor(localSec * 22) % cols;
  const activeRow = Math.floor(localSec * 16) % rows;

  return (
    <div style={{ position: "absolute", top: 470, left: 0, right: 0, bottom: 140, perspective: 1000 }}>
      <div
        style={{
          position: "relative",
          width: 820,
          height: 1020,
          margin: "0 auto",
          transform: "rotateX(22deg) rotateY(-8deg)",
          backgroundColor: "#0D1018",
          borderRadius: 34,
          border: "2.5px solid rgba(56,189,248,0.45)",
          boxShadow: "0 36px 90px rgba(0,0,0,0.85), 0 0 60px rgba(56,189,248,0.16)",
          overflow: "hidden",
        }}
      >
        <svg width={820} height={1020}>
          {/* Glowing active column pulse */}
          <rect
            x={42 + activeCol * 76 - 16}
            y={0}
            width={32}
            height={1020}
            fill="rgba(245, 158, 11, 0.22)"
          />
          {/* Glowing active row read beam */}
          <rect
            x={0}
            y={50 + activeRow * 68 - 14}
            width={820}
            height={28}
            fill="rgba(56, 189, 248, 0.22)"
          />

          {/* Grid intersections */}
          {Array.from({ length: rows }, (_, r) =>
            Array.from({ length: cols }, (_, c) => {
              const cx = 42 + c * 76;
              const cy = 50 + r * 68;
              const hit = c === activeCol && r === activeRow;
              const near = c === activeCol || r === activeRow;
              return (
                <circle
                  key={`${r}-${c}`}
                  cx={cx}
                  cy={cy}
                  r={hit ? 13 : near ? 6 : 3.5}
                  fill={hit ? "#FFFFFF" : c === activeCol ? "#F59E0B" : r === activeRow ? "#38BDF8" : "rgba(148,163,184,0.28)"}
                />
              );
            })
          )}
        </svg>

        {/* Crisp 240 Hz live readout floating cleanly */}
        <div
          style={{
            position: "absolute",
            bottom: 28,
            left: 36,
            right: 36,
            display: "flex",
            justifyContent: "space-between",
            fontFamily: "Menlo, Monaco, monospace",
            fontSize: 24,
            fontWeight: 900,
          }}
        >
          <span style={{ color: KV_PALETTE.amber }}>SCAN: 240 Hz</span>
          <span style={{ color: KV_PALETTE.cyan }}>4.1 ms / FRAME</span>
        </div>
      </div>
    </div>
  );
};

/**
 * SHOT 09: Real-Time HTML5 <canvas> 2D Capacitive Multi-Touch Heatmap tracking 3 simultaneous fingers!
 */
export const Shot09_Heatmap: React.FC<ShotProps> = ({ localSec }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const fingers = [
    {
      x: 310 + Math.sin(localSec * 1.9) * 90,
      y: 340 + Math.cos(localSec * 1.4) * 70,
      label: "F1",
    },
    {
      x: 620 + Math.cos(localSec * 1.6) * 85,
      y: 480 + Math.sin(localSec * 2.1) * 75,
      label: "F2",
    },
    {
      x: 440 + Math.sin(localSec * 2.3 + 1.5) * 95,
      y: 740 + Math.cos(localSec * 1.5) * 60,
      label: "F3",
    },
  ];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;

    ctx.fillStyle = "#080A10";
    ctx.fillRect(0, 0, W, H);

    // Cell-by-cell real Gaussian capacitive heatmap grid (crisp high-tech matrix pixels!)
    const cell = 24;
    for (let y = 0; y < H; y += cell) {
      for (let x = 0; x < W; x += cell) {
        let energy = 0;
        for (const f of fingers) {
          const dx = x + cell / 2 - f.x;
          const dy = y + cell / 2 - f.y;
          energy += Math.exp(-(dx * dx + dy * dy) / (2 * 92 * 92));
        }
        energy = Math.min(1, energy);
        if (energy > 0.03) {
          // Thermal colormap: deep blue -> cyan -> amber -> white-hot core
          let r = 0, g = 0, b = 0;
          if (energy < 0.35) {
            const t = energy / 0.35;
            r = Math.round(14 * t);
            g = Math.round(90 * t);
            b = Math.round(220 * t);
          } else if (energy < 0.72) {
            const t = (energy - 0.35) / 0.37;
            r = Math.round(14 + 231 * t);
            g = Math.round(90 + 100 * t);
            b = Math.round(220 * (1 - t * 0.85));
          } else {
            const t = (energy - 0.72) / 0.28;
            r = 255;
            g = Math.round(190 + 65 * t);
            b = Math.round(35 + 220 * t);
          }
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
        } else {
          ctx.fillStyle = "rgba(148,163,184,0.06)";
          ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
        }
      }
    }

    // Sub-millimeter centroid reticles & live coordinates
    fingers.forEach((f) => {
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(f.x - 38, f.y);
      ctx.lineTo(f.x + 38, f.y);
      ctx.moveTo(f.x, f.y - 38);
      ctx.lineTo(f.x, f.y + 38);
      ctx.stroke();

      ctx.fillStyle = "rgba(8,8,10,0.86)";
      ctx.beginPath();
      ctx.roundRect(f.x + 34, f.y - 20, 178, 38, 8);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 18px Menlo, monospace";
      ctx.fillText(`${f.label} (${f.x.toFixed(0)},${f.y.toFixed(0)})`, f.x + 44, f.y + 5);
    });
  }, [localSec]);

  return (
    <div style={{ position: "absolute", top: 470, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
      <div
        style={{
          borderRadius: 32,
          overflow: "hidden",
          border: "2.5px solid rgba(56,189,248,0.45)",
          boxShadow: "0 36px 90px rgba(0,0,0,0.9)",
        }}
      >
        <canvas ref={canvasRef} width={912} height={1056} style={{ display: "block" }} />
      </div>
    </div>
  );
};

/**
 * SHOT 10: Raindrops splashing on glass — firing chaotic red `GHOST TAP` reticles across the grid!
 */
export const Shot10_RainGhosts: React.FC<ShotProps> = ({ localSec }) => {
  const drops = [
    { x: 240, y: 690, t0: 0.15 },
    { x: 740, y: 780, t0: 0.55 },
    { x: 480, y: 980, t0: 0.95 },
    { x: 290, y: 1210, t0: 1.35 },
    { x: 780, y: 1140, t0: 1.70 },
    { x: 560, y: 680, t0: 2.05 },
    { x: 640, y: 1320, t0: 2.35 },
  ];

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {/* Glass bezel */}
        <rect
          x={96}
          y={490}
          width={888}
          height={1040}
          rx={44}
          fill="#0C1018"
          stroke="rgba(56,189,248,0.35)"
          strokeWidth={2.5}
        />

        {drops.map((d, idx) => {
          const dt = localSec - d.t0;
          if (dt < 0) return null;
          const p = Math.min(1, dt / 0.8);
          return (
            <g key={idx}>
              {/* Translucent water droplet */}
              <circle cx={d.x} cy={d.y} r={34} fill="rgba(56, 189, 248, 0.28)" stroke="#7DD3FC" strokeWidth={2.5} />
              <ellipse cx={d.x - 10} cy={d.y - 10} rx={9} ry={5} fill="rgba(255,255,255,0.65)" transform={`rotate(-30 ${d.x - 10} ${d.y - 10})`} />
              {/* Expanding chaotic red ghost-tap ring */}
              <circle
                cx={d.x}
                cy={d.y}
                r={34 + p * 88}
                fill="none"
                stroke={KV_PALETTE.red}
                strokeWidth={3.5}
                opacity={Math.max(0, 1 - p * 0.75)}
              />
              {/* Red GHOST TAP pill */}
              <rect
                x={d.x - 74}
                y={d.y + 42}
                width={148}
                height={32}
                rx={6}
                fill="#DC2626"
              />
              <text
                x={d.x}
                y={d.y + 64}
                textAnchor="middle"
                fill="#FFFFFF"
                fontFamily="Menlo, monospace"
                fontSize={16}
                fontWeight={900}
              >
                GHOST TAP
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

/**
 * SHOT 11: Split visual — Thick Wool Glove (BLOCKED) vs. Silver-Thread Conductive Glove (CONNECTED!)
 */
export const Shot11_GlovesFix: React.FC<ShotProps> = ({ localSec, fps }) => {
  const enter = spring({ frame: Math.round(localSec * fps), fps, config: { damping: 14, stiffness: 120 } });

  return (
    <div
      style={{
        position: "absolute",
        top: 520,
        left: 72,
        right: 72,
        display: "flex",
        gap: 28,
        transform: `scale(${0.92 + 0.08 * enter})`,
      }}
    >
      {/* Left: Wool Glove (Insulator) */}
      <div
        style={{
          flex: 1,
          height: 860,
          borderRadius: 30,
          backgroundColor: "#13141B",
          border: `2.5px solid rgba(239,68,68,0.55)`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "56px 28px",
        }}
      >
        <div style={{ fontFamily: "Menlo, monospace", fontSize: 23, fontWeight: 800, color: KV_PALETTE.red }}>
          WOOL GLOVE
        </div>
        <svg width={260} height={420} viewBox="0 0 260 420">
          {/* Thick wool fingertip */}
          <rect x={60} y={20} width={140} height={220} rx={70} fill="#475569" stroke="#94A3B8" strokeWidth={5} strokeDasharray="10 8" />
          {/* Air gap & blocked red X */}
          <line x1={30} y1={310} x2={230} y2={310} stroke="#38BDF8" strokeWidth={6} />
          <path d="M 60 365 Q 130 275 200 365" fill="none" stroke="#38BDF8" strokeWidth={4} strokeOpacity={0.7} />
          <text x={130} y={290} textAnchor="middle" fill={KV_PALETTE.red} fontSize={44} fontWeight={900}>
            ×
          </text>
        </svg>
        <div
          style={{
            padding: "14px 28px",
            borderRadius: 999,
            backgroundColor: "rgba(239,68,68,0.16)",
            fontFamily: "Menlo, monospace",
            fontSize: 22,
            fontWeight: 900,
            color: KV_PALETTE.red,
          }}
        >
          FIELD BLOCKED
        </div>
      </div>

      {/* Right: Silver-Thread Conductive Glove */}
      <div
        style={{
          flex: 1,
          height: 860,
          borderRadius: 30,
          backgroundColor: "#11181C",
          border: `2.5px solid rgba(34,197,94,0.65)`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "56px 28px",
          boxShadow: "0 0 60px rgba(34,197,94,0.16)",
        }}
      >
        <div style={{ fontFamily: "Menlo, monospace", fontSize: 23, fontWeight: 800, color: KV_PALETTE.green }}>
          SILVER THREAD
        </div>
        <svg width={260} height={420} viewBox="0 0 260 420">
          {/* Glove with shimmering metallic silver threads */}
          <rect x={60} y={20} width={140} height={220} rx={70} fill="#1E293B" stroke="#E2E8F0" strokeWidth={4} />
          {/* Glowing silver thread weave */}
          {[95, 130, 165].map((x) => (
            <line key={x} x1={x} y1={45} x2={x} y2={235} stroke="#E2E8F0" strokeWidth={4} strokeDasharray="6 6" />
          ))}
          {/* Field lines snapping right into the silver tip! */}
          <line x1={30} y1={310} x2={230} y2={310} stroke="#22C55E" strokeWidth={6} />
          <path d="M 60 365 Q 110 260 130 230" fill="none" stroke="#22C55E" strokeWidth={5} />
          <path d="M 200 365 Q 150 260 130 230" fill="none" stroke="#22C55E" strokeWidth={5} />
          <circle cx={130} cy={232} r={14} fill="#22C55E" />
        </svg>
        <div
          style={{
            padding: "14px 28px",
            borderRadius: 999,
            backgroundColor: "rgba(34,197,94,0.16)",
            fontFamily: "Menlo, monospace",
            fontSize: 22,
            fontWeight: 900,
            color: KV_PALETTE.green,
          }}
        >
          ✓ CONDUCTS TO GND
        </div>
      </div>
    </div>
  );
};

/**
 * SHOT 12: Glowing fingertip electric-field ripples expanding in pitch black + crisp comment hook
 */
export const Shot12_CommentHook: React.FC<ShotProps> = ({ localSec, fps }) => {
  const enter = spring({ frame: Math.round(localSec * fps), fps, config: { damping: 14, stiffness: 110 } });

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {[0, 1, 2, 3].map((i) => {
          const t = ((localSec * 0.55 + i * 0.25) % 1 + 1) % 1;
          return (
            <circle
              key={i}
              cx={540}
              cy={880}
              r={60 + t * 340}
              fill="none"
              stroke={i % 2 === 0 ? "#38BDF8" : "#F59E0B"}
              strokeWidth={3.5}
              opacity={Math.max(0, (1 - t) * 0.72)}
            />
          );
        })}
        <circle cx={540} cy={880} r={42} fill="#38BDF8" opacity={0.3} />
        <circle cx={540} cy={880} r={16} fill="#FFFFFF" />
      </svg>

      <div
        style={{
          position: "absolute",
          top: 1280,
          left: 84,
          right: 84,
          textAlign: "center",
          transform: `scale(${0.92 + 0.08 * enter})`,
          opacity: enter,
        }}
      >
        <div
          style={{
            display: "inline-block",
            padding: "22px 42px",
            borderRadius: 999,
            backgroundColor: "rgba(56,189,248,0.10)",
            border: "2px solid rgba(56,189,248,0.5)",
            fontSize: 34,
            fontWeight: 800,
            color: "#FFFFFF",
          }}
        >
          Weirdest thing you&apos;ve tapped your phone with? ↓
        </div>
      </div>
    </div>
  );
};
