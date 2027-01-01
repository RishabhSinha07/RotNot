import React from "react";
import { interpolate, spring } from "remotion";
import {
  AsciiMosaicLogo,
  KV_PALETTE,
  LangLogoKind,
  MacFolderGraphic,
} from "../../../../tools/web-renderer/KineticPrimitives";

export interface ShotProps {
  localSec: number;
  dur: number;
  fps: number;
}

/**
 * SHOT 01: Huge 3D-tilted, slowly orbiting Python logo rendered out of real multi-color ASCII code
 */
export const Shot01_PythonAscii3D: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const f = Math.round(localSec * fps);
  const pop = spring({ frame: f, fps, config: { damping: 14, stiffness: 120 } });
  const rotY = interpolate(localSec, [0, dur], [-24, 18]);
  const rotX = interpolate(localSec, [0, dur], [16, 6]);
  const zoom = interpolate(localSec, [0, dur], [0.92, 1.08]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        paddingTop: 220,
        perspective: 1100,
      }}
    >
      <div
        style={{
          transform: `scale(${pop * zoom}) rotateY(${rotY}deg) rotateX(${rotX}deg)`,
          transformStyle: "preserve-3d",
          filter: "drop-shadow(0 40px 80px rgba(55, 118, 171, 0.35))",
        }}
      >
        <AsciiMosaicLogo kind="python" size={700} cellPx={13} scrollTick={localSec * 12} />
      </div>
    </div>
  );
};

/**
 * SHOT 02: Grid of 6 syntax-colored ASCII-code-mosaic language logos popping with 3D sway
 */
export const Shot02_SixAsciiLogos: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const items: { kind: LangLogoKind; x: number; y: number; delay: number }[] = [
    { kind: "python", x: 105, y: 500, delay: 0 },
    { kind: "rust", x: 545, y: 485, delay: 4 },
    { kind: "js", x: 115, y: 925, delay: 8 },
    { kind: "c", x: 545, y: 910, delay: 12 },
    { kind: "go", x: 110, y: 1335, delay: 16 },
    { kind: "ts", x: 550, y: 1335, delay: 20 },
  ];
  const camScale = interpolate(localSec, [0, dur], [0.94, 1.05]);
  const camRotX = interpolate(localSec, [0, dur], [10, 2]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        perspective: 1200,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `scale(${camScale}) rotateX(${camRotX}deg)`,
          transformOrigin: "50% 62%",
        }}
      >
        {items.map((it) => {
          const s = spring({
            frame: Math.max(0, Math.round(localSec * fps) - it.delay),
            fps,
            config: { damping: 14, stiffness: 150 },
          });
          const floatY = Math.sin(localSec * 2.8 + it.delay) * 8;
          return (
            <div
              key={it.kind}
              style={{
                position: "absolute",
                left: it.x,
                top: it.y + floatY,
                transform: `scale(${s})`,
                opacity: s,
              }}
            >
              <AsciiMosaicLogo kind={it.kind} size={390} cellPx={10} scrollTick={localSec * 8} />
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * SHOT 03: Deep 3D perspective cascade of 14 tilted AI agent terminal windows fanning toward camera
 */
export const Shot03_TerminalCascade3D: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const diffs = [
    { file: "Update(mesh.rs)", time: "20:39", add: "+42", del: "-18" },
    { file: "Patch(camera.rs)", time: "20:41", add: "+19", del: "-7" },
    { file: "Update(render.rs)", time: "20:44", add: "+84", del: "-31" },
    { file: "Fix(ecs_query.rs)", time: "20:46", add: "+12", del: "-9" },
    { file: "Update(shader.wgsl)", time: "20:49", add: "+56", del: "-22" },
    { file: "Patch(pipeline.rs)", time: "20:52", add: "+27", del: "-11" },
    { file: "Update(physics.rs)", time: "20:55", add: "+63", del: "-14" },
    { file: "Fix(borrows.rs)", time: "20:59", add: "+31", del: "-29" },
    { file: "Update(scene.rs)", time: "21:04", add: "+48", del: "-16" },
    { file: "Patch(assets.rs)", time: "21:09", add: "+15", del: "-4" },
    { file: "Fix(lifetime.rs)", time: "21:14", add: "+72", del: "-45" },
    { file: "Update(world.rs)", time: "21:22", add: "+39", del: "-12" },
  ];

  const scrollProgress = interpolate(localSec, [0, dur], [0, 1]);

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        perspective: 1050,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `rotateX(16deg) rotateY(-10deg) translateY(${interpolate(
            scrollProgress,
            [0, 1],
            [180, -240]
          )}px)`,
          transformStyle: "preserve-3d",
        }}
      >
        {diffs.map((d, i) => {
          const enter = spring({
            frame: Math.max(0, Math.round(localSec * fps) - i * 3),
            fps,
            config: { damping: 16, stiffness: 160 },
          });
          const top = 430 + i * 118;
          const z = (i - 6) * 24;
          const isFront = i >= 9;

          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: 88,
                width: 904,
                top,
                height: 150,
                backgroundColor: isFront ? "#181A22" : "#12141B",
                borderRadius: 16,
                border: `1.5px solid ${
                  isFront ? "rgba(245,158,11,0.45)" : "rgba(255,255,255,0.12)"
                }`,
                padding: "20px 28px",
                boxShadow: "0 22px 48px rgba(0,0,0,0.72)",
                transform: `translateZ(${z}px) scale(${0.86 + 0.14 * enter})`,
                opacity: enter,
                fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 14,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: "#EF4444" }} />
                  <span style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: "#F59E0B" }} />
                  <span style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: "#22C55E" }} />
                  <span style={{ color: KV_PALETTE.textMuted, fontSize: 19, marginLeft: 8 }}>
                    agent ~/bevy · loop #{(i + 1) * 8}
                  </span>
                </div>
                <span style={{ color: KV_PALETTE.textMuted, fontSize: 18 }}>{d.time}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ color: "#FFFFFF", fontSize: 27, fontWeight: 700 }}>
                  <span style={{ color: KV_PALETTE.amber }}>●</span> {d.file}
                </span>
                <div style={{ display: "flex", gap: 16, fontSize: 22, fontWeight: 700 }}>
                  <span style={{ color: KV_PALETTE.green }}>{d.add}</span>
                  <span style={{ color: KV_PALETTE.red }}>{d.del}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * SHOT 04: Full-bleed 3D tilted code floor receding to horizon + warm amber glow + floating `> cargo check 6.70 s`
 */
const FLOOR_LINES = [
  "pub fn check_world_state(mut q: Query<(&mut Transform, &Velocity)>, time: Res<Time>) {",
  "    let mut heap = BinaryHeap::with_capacity(1024);",
  "    for (mut tf, vel) in q.iter_mut() { tf.translation += vel.0 * time.delta_secs(); }",
  "    if let Some(node) = graph.resolve_dependencies(&crate_root)? { kills += 1; }",
  "    impl<'a, T: Component + Send + Sync + 'static> SystemParam for QueryState<'a, T> {",
  "    match compiler.typecheck_crate(&workspace, Incremental::Full) {",
  "        Ok(artifacts) => link_llvm_ir(artifacts, OptLevel::Release),",
  "        Err(diag) => emit_borrow_checker_error(diag.span, &'a lifetime),",
  "    }",
  "    const MAX_FILES: usize = 1_572; // rebuilding full dependency graph...",
];

export const Shot04_CodeFloorCargo: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const scrollY = localSec * 220;
  const elapsed = interpolate(localSec, [0, dur * 0.92], [0.85, 6.77], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const barPct = Math.min(100, (elapsed / 6.77) * 100);
  const cardSpring = spring({ frame: Math.round(localSec * fps), fps, config: { damping: 15, stiffness: 120 } });
  const spinnerDeg = localSec * 420;

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      {/* Warm amber horizon glow */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse 95% 45% at 50% 62%, rgba(245, 158, 11, 0.28) 0%, rgba(180, 83, 9, 0.08) 45%, rgba(8,8,10,0) 75%)",
        }}
      />

      {/* Full-bleed 3D perspective receding code floor (strictly below upper caption, receding into horizon!) */}
      <div
        style={{
          position: "absolute",
          top: 640,
          left: -260,
          right: -260,
          height: 1380,
          perspective: 680,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            transform: "rotateX(54deg)",
            transformOrigin: "50% 92%",
            fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
            fontSize: 30,
            lineHeight: 1.95,
            whiteSpace: "nowrap",
            maskImage: "linear-gradient(to bottom, transparent 0%, black 28%, black 92%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent 0%, black 28%, black 92%, transparent 100%)",
          }}
        >
          <div style={{ transform: `translateY(${(scrollY % 540) - 540}px)` }}>
            {Array.from({ length: 42 }, (_, idx) => {
              const line = FLOOR_LINES[idx % FLOOR_LINES.length];
              const isWarm = idx % 3 === 0;
              return (
                <div
                  key={idx}
                  style={{
                    color: isWarm ? "rgba(251, 191, 36, 0.80)" : "rgba(226, 232, 240, 0.46)",
                    paddingLeft: (idx % 4) * 32,
                  }}
                >
                  <span style={{ color: "rgba(245,158,11,0.45)", marginRight: 24 }}>
                    {String(1040 + idx).padStart(4, "0")}
                  </span>
                  {line}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Floating dark Rust card hovering sharply above the 3D code floor */}
      <div
        style={{
          position: "absolute",
          top: 840,
          left: 110,
          right: 110,
          backgroundColor: "rgba(18, 19, 25, 0.94)",
          borderRadius: 24,
          border: "2px solid rgba(245, 158, 11, 0.55)",
          padding: "36px 42px",
          boxShadow: "0 36px 90px rgba(0, 0, 0, 0.88), 0 0 60px rgba(245, 158, 11, 0.18)",
          transform: `scale(${0.85 + 0.15 * cardSpring})`,
          fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* Spinning amber loader */}
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                border: "4px solid rgba(245,158,11,0.22)",
                borderTopColor: KV_PALETTE.amber,
                transform: `rotate(${spinnerDeg}deg)`,
              }}
            />
            <span style={{ color: "#FFFFFF", fontSize: 38, fontWeight: 800 }}>
              <span style={{ color: KV_PALETTE.amber }}>&gt;</span> cargo check
            </span>
          </div>
          <span style={{ color: KV_PALETTE.amber, fontSize: 44, fontWeight: 900 }}>
            {elapsed.toFixed(2)} s
          </span>
        </div>

        <div
          style={{
            marginTop: 28,
            height: 12,
            borderRadius: 6,
            backgroundColor: "rgba(255,255,255,0.08)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${barPct}%`,
              height: "100%",
              backgroundColor: KV_PALETTE.amber,
              borderRadius: 6,
            }}
          />
        </div>

        <div
          style={{
            marginTop: 18,
            display: "flex",
            justifyContent: "space-between",
            fontSize: 21,
            color: KV_PALETTE.textMuted,
          }}
        >
          <span>Checking bevy_ecs (1,572 files)...</span>
          <span style={{ color: KV_PALETTE.red, fontWeight: 700 }}>FULL CRATE REBUILD</span>
        </div>
      </div>
    </div>
  );
};

/**
 * SHOT 05: 3D Extruded crimson/obsidian BLOOD monolith + flying code-pixel particles
 */
export const Shot05_BloodMonolith3D: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const enter = spring({ frame: Math.round(localSec * fps), fps, config: { damping: 12, stiffness: 110 } });
  const rotY = interpolate(localSec, [0, dur], [-22, 16]);
  const rotX = interpolate(localSec, [0, dur], [18, 8]);

  const particles = Array.from({ length: 28 }, (_, i) => {
    const ang = (i / 28) * Math.PI * 2 + 0.3;
    const dist = 210 + ((i * 73) % 240) + localSec * 65;
    const size = 10 + (i % 4) * 5;
    return {
      x: 540 + Math.cos(ang) * dist,
      y: 980 + Math.sin(ang) * dist * 0.72,
      size,
      color: i % 3 === 0 ? "#EF4444" : i % 3 === 1 ? "#F87171" : "#FFFFFF",
      opacity: Math.max(0.15, 0.9 - localSec * 0.14),
    };
  });

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", perspective: 1100 }}>
      {/* Flying pixel shards */}
      {particles.map((p, idx) => (
        <div
          key={idx}
          style={{
            position: "absolute",
            left: p.x,
            top: p.y,
            width: p.size,
            height: p.size,
            borderRadius: 2,
            backgroundColor: p.color,
            opacity: p.opacity * enter,
            boxShadow: `0 0 14px ${p.color}`,
          }}
        />
      ))}

      {/* 3D Extruded Stacked BLOOD Icon Block */}
      <div
        style={{
          position: "absolute",
          top: 660,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          transform: `scale(${0.65 + 0.35 * enter}) rotateY(${rotY}deg) rotateX(${rotX}deg)`,
          transformStyle: "preserve-3d",
        }}
      >
        {/* Layered 3D extrusion plates */}
        <div style={{ position: "relative", width: 390, height: 390, transformStyle: "preserve-3d" }}>
          {[0, 1, 2, 3, 4, 5, 6].map((layer) => (
            <div
              key={layer}
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: 56,
                backgroundColor: layer === 6 ? "#181216" : `rgba(220, 38, 38, ${0.18 + layer * 0.1})`,
                border:
                  layer === 6
                    ? "4px solid #EF4444"
                    : "2px solid rgba(239, 68, 68, 0.35)",
                transform: `translateZ(${layer * 11}px)`,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: layer === 6 ? "0 0 90px rgba(239,68,68,0.45)" : undefined,
              }}
            >
              {layer === 6 && (
                <>
                  {/* Bold geometric drop/B emblem */}
                  <svg width={150} height={165} viewBox="0 0 120 135">
                    <path
                      d="M 60 8 C 60 8 106 60 106 88 C 106 113 85 130 60 130 C 35 130 14 113 14 88 C 14 60 60 8 60 8 Z"
                      fill="#EF4444"
                    />
                    <path
                      d="M 46 86 C 46 98 54 106 65 106"
                      fill="none"
                      stroke="rgba(255,255,255,0.65)"
                      strokeWidth={7}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div
                    style={{
                      fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
                      fontSize: 44,
                      fontWeight: 900,
                      letterSpacing: "0.14em",
                      color: "#FFFFFF",
                      marginTop: 12,
                    }}
                  >
                    BLOOD
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        <div
          style={{
            marginTop: 72,
            fontFamily: "Menlo, Monaco, 'SF Mono', monospace",
            fontSize: 27,
            fontWeight: 700,
            color: KV_PALETTE.textMuted,
            letterSpacing: "0.06em",
          }}
        >
          github.com/<span style={{ color: "#FFFFFF" }}>anomalyco/blood</span>
        </div>
      </div>
    </div>
  );
};

/**
 * SHOT 06: 12 `.blood` file cards linked by glowing green curves + bright golden highlight trace on single checked node
 */
export const Shot06_BloodDepWeb: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const nodes = [
    { id: "crowd.blood", x: 185, y: 540, active: false },
    { id: "paths.blood", x: 540, y: 500, active: true },
    { id: "view.blood", x: 895, y: 540, active: false },
    { id: "arms.blood", x: 160, y: 785, active: false },
    { id: "score.blood", x: 540, y: 785, active: true },
    { id: "order.blood", x: 920, y: 785, active: false },
    { id: "num.blood", x: 175, y: 1045, active: false },
    { id: "root.blood", x: 540, y: 1045, active: true },
    { id: "town.blood", x: 905, y: 1045, active: false },
    { id: "lots.blood", x: 255, y: 1295, active: false },
    { id: "high.blood", x: 540, y: 1320, active: false },
    { id: "things.blood", x: 825, y: 1295, active: false },
  ];

  const traceProg = interpolate(localSec, [dur * 0.28, dur * 0.72], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const camZoom = interpolate(localSec, [0, dur], [0.95, 1.07]);

  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      <svg
        width={1080}
        height={1920}
        style={{
          position: "absolute",
          inset: 0,
          transform: `scale(${camZoom})`,
          transformOrigin: "540px 900px",
        }}
      >
        <defs>
          <filter id="goldGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="8" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Subtle green mesh curves linking all 12 .blood files */}
        {[
          [0, 1], [1, 2], [0, 3], [3, 4], [4, 5], [2, 5],
          [3, 6], [6, 7], [7, 8], [5, 8], [6, 9], [9, 10], [10, 11], [8, 11],
          [0, 4], [2, 4], [4, 9], [4, 11],
        ].map(([a, b], idx) => {
          const na = nodes[a];
          const nb = nodes[b];
          const mx = (na.x + nb.x) / 2;
          const my = (na.y + nb.y) / 2 - 24;
          return (
            <path
              key={idx}
              d={`M ${na.x} ${na.y} Q ${mx} ${my} ${nb.x} ${nb.y}`}
              fill="none"
              stroke={KV_PALETTE.green}
              strokeOpacity={0.26}
              strokeWidth={2.2}
            />
          );
        })}

        {/* Bright golden trace path hitting ONLY the single edited definition chain */}
        <path
          d="M 540 500 C 440 620 640 665 540 785 C 440 905 640 930 540 1045"
          fill="none"
          stroke={KV_PALETTE.amber}
          strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray="680"
          strokeDashoffset={680 * (1 - traceProg)}
          filter="url(#goldGlow)"
        />

        {/* 12 crisp .blood source cards with green checkmarks */}
        {nodes.map((n, i) => {
          const s = spring({
            frame: Math.max(0, Math.round(localSec * fps) - i * 2),
            fps,
            config: { damping: 16, stiffness: 150 },
          });
          const isHot = n.id === "score.blood" && traceProg > 0.35;
          const w = 228;
          const h = 76;
          return (
            <g
              key={n.id}
              transform={`translate(${n.x}, ${n.y}) scale(${s * (isHot ? 1.12 : 1)})`}
            >
              <rect
                x={-w / 2}
                y={-h / 2}
                width={w}
                height={h}
                rx={14}
                fill={isHot ? "#1E1A12" : "#14161D"}
                stroke={isHot ? KV_PALETTE.amber : n.active ? KV_PALETTE.green : "rgba(255,255,255,0.14)"}
                strokeWidth={isHot ? 3 : 1.5}
              />
              {/* Green checkmark badge */}
              <circle
                cx={-w / 2 + 28}
                cy={0}
                r={12}
                fill={isHot ? KV_PALETTE.amber : KV_PALETTE.green}
                fillOpacity={isHot ? 1 : 0.22}
              />
              <text
                x={-w / 2 + 28}
                y={5}
                textAnchor="middle"
                fill={isHot ? "#08080A" : KV_PALETTE.green}
                fontFamily="Menlo, monospace"
                fontSize={16}
                fontWeight={900}
              >
                ✓
              </text>
              <text
                x={-w / 2 + 52}
                y={6}
                fill={isHot ? "#FFFFFF" : "#CBD5E1"}
                fontFamily="Menlo, Monaco, monospace"
                fontSize={21}
                fontWeight={700}
              >
                {n.id}
              </text>
            </g>
          );
        })}

        {/* Floating crisp 8 ms speed pill */}
        {traceProg > 0.5 && (
          <g transform="translate(540, 1480)">
            <rect
              x={-175}
              y={-34}
              width={350}
              height={68}
              rx={34}
              fill="rgba(34,197,94,0.14)"
              stroke={KV_PALETTE.green}
              strokeWidth={2}
            />
            <text
              y={10}
              textAnchor="middle"
              fill={KV_PALETTE.green}
              fontFamily="Menlo, Monaco, monospace"
              fontSize={30}
              fontWeight={900}
            >
              1 definition · 8 ms
            </text>
          </g>
        )}
      </svg>
    </div>
  );
};

/**
 * SHOT 07: Glossy gradient-blue macOS Documents folder + score.txt file card physically rising out + curved white arrow to score.blood
 */
export const Shot07_MacFolderRise: React.FC<ShotProps> = ({ localSec, dur, fps }) => {
  const rise = spring({
    frame: Math.max(0, Math.round((localSec - dur * 0.18) * fps)),
    fps,
    config: { damping: 14, stiffness: 100 },
  });
  const arrowDraw = interpolate(localSec, [dur * 0.42, dur * 0.72], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {/* Rising score.txt white document card peeking out of the folder */}
      <div
        style={{
          position: "absolute",
          left: 345,
          top: interpolate(rise, [0, 1], [720, 495]),
          width: 390,
          height: 220,
          backgroundColor: "#F8FAFC",
          borderRadius: 18,
          padding: "24px 28px",
          boxShadow: "0 20px 50px rgba(0,0,0,0.65)",
          transform: `rotate(${interpolate(rise, [0, 1], [0, -3])}deg)`,
          fontFamily: "Menlo, Monaco, monospace",
        }}
      >
        <div style={{ fontSize: 22, fontWeight: 800, color: "#0F172A" }}>score.txt</div>
        <div style={{ height: 2, backgroundColor: "#E2E8F0", margin: "12px 0" }} />
        <div style={{ fontSize: 24, fontWeight: 700, color: "#334155" }}>
          Best: <span style={{ color: "#2563EB" }}>11,787</span>
        </div>
      </div>

      {/* Glossy macOS Documents folder sitting cleanly over the card bottom */}
      <div
        style={{
          position: "absolute",
          left: 345,
          top: 635,
          filter: "drop-shadow(0 30px 60px rgba(37, 99, 235, 0.35))",
        }}
      >
        <MacFolderGraphic width={390} label="Documents" />
      </div>

      {/* Animated curved white vector arrow linking score.txt down into score.blood */}
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <path
          d="M 755 615 C 940 655 965 980 860 1120"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={4.5}
          strokeLinecap="round"
          strokeDasharray="620"
          strokeDashoffset={620 * (1 - arrowDraw)}
        />
        {arrowDraw > 0.85 && (
          <polygon points="845,1135 876,1126 856,1098" fill="#FFFFFF" />
        )}
      </svg>

      {/* Dark score.blood IDE card at bottom */}
      <div
        style={{
          position: "absolute",
          top: 1090,
          left: 88,
          right: 88,
          backgroundColor: "#14161E",
          borderRadius: 22,
          border: "1.8px solid rgba(255,255,255,0.14)",
          padding: "28px 34px",
          boxShadow: "0 30px 70px rgba(0,0,0,0.8)",
          fontFamily: "Menlo, Monaco, monospace",
        }}
      >
        <div style={{ color: KV_PALETTE.textMuted, fontSize: 20, marginBottom: 18 }}>
          score.blood
        </div>
        <div style={{ fontSize: 27, lineHeight: 1.7, color: "#E2E8F0" }}>
          <div>
            <span style={{ color: "#60A5FA" }}>fn</span>{" "}
            <span style={{ color: "#FACC15", fontWeight: 700 }}>save_score</span>(n:{" "}
            <span style={{ color: "#4ADE80" }}>u64</span>)
          </div>
          <div style={{ paddingLeft: 28 }}>
            <span style={{ color: "#60A5FA" }}>fails</span> {"{"}{" "}
            <span style={{ color: "#F59E0B" }}>std.sys.IoError</span> {"}"}
          </div>
          <div>{"{"}</div>
          <div style={{ paddingLeft: 28, color: "#FFFFFF" }}>
            std.sys.<span style={{ color: "#60A5FA" }}>write_text</span>(
            <span style={{ color: "#4ADE80" }}>"score.txt"</span>, n)?
          </div>
          <div>{"}"}</div>
        </div>
      </div>
    </div>
  );
};
