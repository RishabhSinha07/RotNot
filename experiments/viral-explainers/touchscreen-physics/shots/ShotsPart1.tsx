import React, { useEffect, useRef } from "react";
import { interpolate, spring } from "remotion";
import { KV_PALETTE } from "../../../../tools/web-renderer/KineticPrimitives";

export interface ShotProps {
  localSec: number;
  dur: number;
  fps: number;
}

/**
 * SHOT 01: 3D-tilted smartphone — feather-light finger tap blooms glowing ripple, then plastic pen slams down with ZERO reaction
 */
export const Shot01_HookTap: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const penPhase = interpolate(localSec, [dur * 0.48, dur * 0.62], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const enter = spring({ frame: Math.round(localSec * fps), fps, config: { damping: 14, stiffness: 120 } });
  const rippleT = Math.min(1, localSec / (dur * 0.45));
  const penDrop = spring({
    frame: Math.max(0, Math.round((localSec - dur * 0.5) * fps)),
    fps,
    config: { damping: 12, stiffness: 200 },
  });

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        paddingTop: 210,
        perspective: 1100,
      }}
    >
      {/* 3D Sleek Matte Smartphone */}
      <div
        style={{
          position: "relative",
          width: 470,
          height: 920,
          borderRadius: 64,
          background: "linear-gradient(155deg, #1B1E28 0%, #0D0E14 60%, #151722 100%)",
          border: "4px solid rgba(255,255,255,0.22)",
          boxShadow: "0 50px 120px rgba(0,0,0,0.9), inset 0 0 40px rgba(56,189,248,0.08)",
          transform: `scale(${0.86 + 0.14 * enter}) rotateX(18deg) rotateY(${interpolate(
            localSec,
            [0, dur],
            [-14, 12]
          )}deg)`,
          overflow: "hidden",
        }}
      >
        {/* Dynamic Island */}
        <div
          style={{
            position: "absolute",
            top: 24,
            left: "50%",
            transform: "translateX(-50%)",
            width: 132,
            height: 32,
            borderRadius: 16,
            backgroundColor: "#040406",
          }}
        />

        {/* Phase 1: Glowing Finger Ripple */}
        <svg width={470} height={920} style={{ position: "absolute", inset: 0 }}>
          {penPhase < 0.9 && (
            <g opacity={1 - penPhase}>
              <circle
                cx={235}
                cy={440}
                r={36 + rippleT * 185}
                fill="none"
                stroke="#38BDF8"
                strokeWidth={4}
                opacity={Math.max(0, 1 - rippleT)}
              />
              <circle
                cx={235}
                cy={440}
                r={24 + rippleT * 115}
                fill="none"
                stroke="#60A5FA"
                strokeWidth={3}
                opacity={Math.max(0, 0.9 - rippleT * 0.8)}
              />
              <circle cx={235} cy={440} r={34} fill="#38BDF8" opacity={0.35} />
              <circle cx={235} cy={440} r={14} fill="#FFFFFF" />
              <text
                x={235}
                y={585}
                textAnchor="middle"
                fill="#38BDF8"
                fontFamily="Menlo, monospace"
                fontSize={22}
                fontWeight={800}
                letterSpacing="0.1em"
              >
                TOUCH DETECTED
              </text>
            </g>
          )}

          {/* Phase 2: Plastic Pen Impact — Dead Zero Reaction */}
          {penPhase > 0.05 && (
            <g opacity={penPhase}>
              {/* Pen tip descending at angle */}
              <g
                transform={`translate(${235 + (1 - penDrop) * 140}, ${420 - (1 - penDrop) * 240}) rotate(-32)`}
              >
                <rect x={-16} y={-340} width={32} height={275} rx={6} fill="#E2E8F0" />
                <rect x={-16} y={-200} width={32} height={70} fill="#334155" />
                <polygon points="-16,-65 16,-65 5,0 -5,0" fill="#94A3B8" />
                <circle cx={0} cy={4} r={5} fill="#0F172A" />
              </g>
              <text
                x={235}
                y={585}
                textAnchor="middle"
                fill={KV_PALETTE.red}
                fontFamily="Menlo, monospace"
                fontSize={24}
                fontWeight={900}
                letterSpacing="0.08em"
              >
                × IGNORED · 0.00 pF
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};

/**
 * SHOT 02: 3D Isometric Exploded Smartphone Glass Stack (4 translucent floating layers separating in Z-depth!)
 */
export const Shot02_ExplodedLayers: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const spread = spring({ frame: Math.round(localSec * fps), fps, config: { damping: 14, stiffness: 90 } });
  const rotZ = interpolate(localSec, [0, dur], [-34, -22]);

  const layers = [
    { name: "COVER GLASS", color: "#E2E8F0", border: "rgba(255,255,255,0.45)", fill: "rgba(255,255,255,0.07)", pattern: "glass" },
    { name: "TX ELECTRODES (ROWS)", color: "#F59E0B", border: "rgba(245,158,11,0.7)", fill: "rgba(245,158,11,0.09)", pattern: "rows" },
    { name: "RX ELECTRODES (COLS)", color: "#38BDF8", border: "rgba(56,189,248,0.7)", fill: "rgba(56,189,248,0.09)", pattern: "cols" },
    { name: "OLED DISPLAY", color: "#64748B", border: "rgba(148,163,184,0.35)", fill: "rgba(15,23,42,0.85)", pattern: "oled" },
  ];

  return (
    <div style={{ position: "absolute", inset: 0, perspective: 1200 }}>
      {layers.map((l, idx) => {
        const yBase = 620 + idx * interpolate(spread, [0, 1], [35, 195]);
        return (
          <div
            key={l.name}
            style={{
              position: "absolute",
              left: 240,
              top: yBase,
              width: 580,
              height: 360,
              borderRadius: 34,
              backgroundColor: l.fill,
              border: `2.5px solid ${l.border}`,
              transform: `rotateX(56deg) rotateZ(${rotZ}deg)`,
              boxShadow: "0 24px 60px rgba(0,0,0,0.65)",
              zIndex: 10 - idx,
              overflow: "hidden",
            }}
          >
            {l.pattern === "rows" && (
              <svg width={580} height={360}>
                {Array.from({ length: 8 }, (_, r) => (
                  <line
                    key={r}
                    x1={24}
                    y1={30 + r * 42}
                    x2={556}
                    y2={30 + r * 42}
                    stroke="#F59E0B"
                    strokeWidth={4}
                    strokeDasharray="18 14"
                    strokeOpacity={0.85}
                  />
                ))}
              </svg>
            )}
            {l.pattern === "cols" && (
              <svg width={580} height={360}>
                {Array.from({ length: 12 }, (_, c) => (
                  <line
                    key={c}
                    x1={32 + c * 46}
                    y1={20}
                    x2={32 + c * 46}
                    y2={340}
                    stroke="#38BDF8"
                    strokeWidth={4}
                    strokeDasharray="18 14"
                    strokeOpacity={0.85}
                  />
                ))}
              </svg>
            )}
          </div>
        );
      })}

      {/* Crisp floating side labels synced to the separated layers */}
      {layers.map((l, idx) => {
        const yLabel = 775 + idx * interpolate(spread, [0, 1], [35, 195]);
        return (
          <div
            key={`lbl-${l.name}`}
            style={{
              position: "absolute",
              right: 68,
              top: yLabel,
              fontFamily: "Menlo, Monaco, monospace",
              fontSize: 21,
              fontWeight: 800,
              color: l.color,
              letterSpacing: "0.08em",
              opacity: spread,
              textShadow: "0 4px 16px rgba(0,0,0,0.95)",
              zIndex: 20,
            }}
          >
            {l.name}
          </div>
        );
      })}
    </div>
  );
};

/**
 * SHOT 03: Real HTML5 <canvas> Diamond ITO Electrode Lattice zooming smoothly with flowing charges
 */
export const Shot03_ItoGrid: React.FC<ShotProps> = ({ localSec, dur }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zoom = interpolate(localSec, [0, dur], [0.92, 1.16]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const step = 112;
    const dSize = 40;

    // Draw interlocking amber TX row diamonds & cyan RX column diamonds
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 10; col++) {
        const cx = 75 + col * step;
        const cy = 75 + row * step;
        const isTx = (row + col) % 2 === 0;
        const pulse = 0.55 + 0.45 * Math.sin(localSec * 4.5 - (isTx ? col : row) * 0.6);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        ctx.moveTo(0, -dSize);
        ctx.lineTo(dSize, 0);
        ctx.lineTo(0, dSize);
        ctx.lineTo(-dSize, 0);
        ctx.closePath();

        if (isTx) {
          ctx.fillStyle = `rgba(245, 158, 11, ${0.14 + pulse * 0.22})`;
          ctx.strokeStyle = `rgba(245, 158, 11, ${0.55 + pulse * 0.4})`;
        } else {
          ctx.fillStyle = `rgba(56, 189, 248, ${0.14 + pulse * 0.22})`;
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.55 + pulse * 0.4})`;
        }
        ctx.lineWidth = 2.4;
        ctx.fill();
        ctx.stroke();

        // Tiny glowing bridge dot between matching diamonds
        ctx.fillStyle = isTx ? "#FDE047" : "#7DD3FC";
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }, [localSec]);

  return (
    <div
      style={{
        position: "absolute",
        top: 460,
        left: 0,
        right: 0,
        bottom: 0,
        overflow: "hidden",
        perspective: 900,
        maskImage: "radial-gradient(ellipse 85% 75% at 50% 50%, black 45%, transparent 100%)",
        WebkitMaskImage: "radial-gradient(ellipse 85% 75% at 50% 50%, black 45%, transparent 100%)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          transform: `rotateX(26deg) scale(${zoom})`,
          transformOrigin: "50% 45%",
        }}
      >
        <canvas ref={canvasRef} width={1080} height={1120} />
      </div>
    </div>
  );
};

/**
 * Shared Live Dipole Electric Field Cross-Section Simulator (<canvas>)
 * Used across Shot 04 (resting field), Shot 05 (plastic pen — undisturbed), and Shot 06 (finger — steals field lines!)
 */
const ElectricFieldCrossSection: React.FC<{
  mode: "clean" | "pen" | "finger";
  sec: number;
  progress: number;
}> = ({ mode, sec, progress }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const glassTop = 580;
    const glassBot = 760;
    const txX = 320;
    const rxX = 760;
    const elecY = 748;

    // 1. Glass dielectric slab
    const glassGrad = ctx.createLinearGradient(0, glassTop, 0, glassBot);
    glassGrad.addColorStop(0, "rgba(148, 163, 184, 0.22)");
    glassGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.08)");
    glassGrad.addColorStop(1, "rgba(148, 163, 184, 0.16)");
    ctx.fillStyle = glassGrad;
    ctx.fillRect(70, glassTop, W - 140, glassBot - glassTop);
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(70, glassTop, W - 140, glassBot - glassTop);

    ctx.font = "700 20px Menlo, monospace";
    ctx.fillStyle = "rgba(226,232,240,0.45)";
    ctx.fillText("COVER GLASS", 96, glassTop + 38);

    // 2. TX (+) and RX (-) transparent electrodes embedded beneath glass
    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.roundRect(txX - 90, elecY, 180, 32, 8);
    ctx.fill();
    ctx.fillStyle = "#08080A";
    ctx.font = "900 20px Menlo, monospace";
    ctx.textAlign = "center";
    ctx.fillText("TX (+)", txX, elecY + 23);

    ctx.fillStyle = "#38BDF8";
    ctx.beginPath();
    ctx.roundRect(rxX - 90, elecY, 180, 32, 8);
    ctx.fill();
    ctx.fillStyle = "#08080A";
    ctx.fillText("RX (−)", rxX, elecY + 23);

    // 3. Fringing Electric Field Lines arching through glass into air!
    const fingerSteal = mode === "finger" ? Math.max(0, Math.min(1, progress)) : 0;
    const fingerTipY = interpolate(fingerSteal, [0, 1], [110, glassTop - 32]);
    const arcHeights = [140, 235, 330, 425, 515];

    arcHeights.forEach((h, i) => {
      const stolen = fingerSteal > 0.35 && i >= 2;
      ctx.beginPath();
      if (stolen) {
        // Field line bends and SNAPS upward into the grounded conductive finger!
        const bend = Math.min(1, (fingerSteal - 0.35) / 0.65);
        const targetX = 540 + (i - 3) * 32;
        const targetY = fingerTipY - 12;
        ctx.moveTo(txX, elecY);
        ctx.quadraticCurveTo(txX + 40, glassTop - h * 0.45, targetX * bend + rxX * (1 - bend), targetY * bend + elecY * (1 - bend));
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.88})`;
        ctx.lineWidth = 4;
        ctx.shadowColor = "#F59E0B";
        ctx.shadowBlur = 16;
      } else {
        ctx.moveTo(txX, elecY);
        ctx.bezierCurveTo(txX, elecY - h, rxX, elecY - h, rxX, elecY);
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.38 + (i === 2 ? 0.32 : 0.14)})`;
        ctx.lineWidth = 3.2;
        ctx.shadowColor = "#38BDF8";
        ctx.shadowBlur = 12;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Flowing charge photons gliding along each field line
      const t = ((sec * 0.55 + i * 0.19) % 1 + 1) % 1;
      if (!stolen) {
        const u = 1 - t;
        const px = u * u * u * txX + 3 * u * u * t * txX + 3 * u * t * t * rxX + t * t * t * rxX;
        const py =
          u * u * u * elecY +
          3 * u * u * t * (elecY - h) +
          3 * u * t * t * (elecY - h) +
          t * t * t * elecY;
        ctx.fillStyle = "#E0F2FE";
        ctx.beginPath();
        ctx.arc(px, py, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // 4. Mode-specific object entering the field
    if (mode === "pen") {
      const penY = interpolate(progress, [0, 1], [120, glassTop - 6]);
      ctx.save();
      ctx.translate(540, penY);
      ctx.rotate(0.24);
      ctx.fillStyle = "#CBD5E1";
      ctx.beginPath();
      ctx.roundRect(-24, -420, 48, 340, 10);
      ctx.fill();
      ctx.fillStyle = "#475569";
      ctx.fillRect(-24, -220, 48, 86);
      ctx.fillStyle = "#94A3B8";
      ctx.beginPath();
      ctx.moveTo(-24, -80);
      ctx.lineTo(24, -80);
      ctx.lineTo(6, 0);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (mode === "finger") {
      // Sleek semi-translucent conductive finger silhouette filled with shimmering blue ions
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(455, fingerTipY - 420, 170, 420, [20, 20, 85, 85]);
      const fGrad = ctx.createLinearGradient(455, fingerTipY - 350, 625, fingerTipY);
      fGrad.addColorStop(0, "rgba(59, 130, 246, 0.25)");
      fGrad.addColorStop(1, "rgba(56, 189, 248, 0.45)");
      ctx.fillStyle = fGrad;
      ctx.fill();
      ctx.strokeStyle = "#38BDF8";
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Shimmering conductive ion labels inside finger
      ctx.fillStyle = "#E0F2FE";
      ctx.font = "800 22px Menlo, monospace";
      ctx.textAlign = "center";
      ctx.fillText("70% H₂O", 540, fingerTipY - 125);
      ctx.fillStyle = "#FDE047";
      ctx.font = "800 20px Menlo, monospace";
      ctx.fillText("Na⁺  Cl⁻  → GND", 540, fingerTipY - 82);
      ctx.restore();
    }
  }, [mode, sec, progress]);

  return <canvas ref={canvasRef} width={1080} height={920} style={{ display: "block" }} />;
};

export const Shot04_ElectricField: React.FC<ShotProps> = ({ localSec, dur }) => {
  const zoom = interpolate(localSec, [0, dur], [0.95, 1.05]);
  return (
    <div style={{ position: "absolute", top: 470, left: 0, right: 0, transform: `scale(${zoom})` }}>
      <ElectricFieldCrossSection mode="clean" sec={localSec} progress={0} />
    </div>
  );
};

export const Shot05_PlasticPen: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const prog = spring({ frame: Math.round(localSec * fps), fps, config: { damping: 14, stiffness: 100 } });
  return (
    <div style={{ position: "absolute", top: 450, left: 0, right: 0 }}>
      <ElectricFieldCrossSection mode="pen" sec={localSec} progress={prog} />
      <div
        style={{
          marginTop: 12,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            padding: "16px 38px",
            borderRadius: 999,
            backgroundColor: "rgba(255,255,255,0.05)",
            border: "1.8px solid rgba(148,163,184,0.35)",
            fontFamily: "Menlo, monospace",
            fontSize: 27,
            fontWeight: 800,
            color: "#CBD5E1",
          }}
        >
          INSULATOR · <span style={{ color: KV_PALETTE.cyan }}>ΔC = 0.00 pF</span>
        </div>
      </div>
    </div>
  );
};

export const Shot06_FingerSteal: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const prog = spring({ frame: Math.round(localSec * fps), fps, config: { damping: 13, stiffness: 90 } });
  return (
    <div style={{ position: "absolute", top: 450, left: 0, right: 0 }}>
      <ElectricFieldCrossSection mode="finger" sec={localSec} progress={prog} />
      <div style={{ marginTop: 12, display: "flex", justifyContent: "center" }}>
        <div
          style={{
            padding: "16px 38px",
            borderRadius: 999,
            backgroundColor: "rgba(245,158,11,0.14)",
            border: "2px solid rgba(245,158,11,0.75)",
            fontFamily: "Menlo, monospace",
            fontSize: 27,
            fontWeight: 900,
            color: KV_PALETTE.amber,
          }}
        >
          FIELD SHUNTED TO GROUND · −1.42 pF
        </div>
      </div>
    </div>
  );
};
