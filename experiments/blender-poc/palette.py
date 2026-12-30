"""RotNot Universal 3D Semantic Color System (`palette.py`).

A strict 6-layer luminance + hue hierarchy designed for ANY programmatic 3D technical explainer
(autonomous cars, drones, robotics, GPUs, physics, aerospace, distributed systems).

Rules:
  - L0 Void & Ground:   Deep slate navy (never pure #000) + matte-satin mid-dark floor so silhouettes pop.
  - L1 Environment:     Recessed muted steel-blue wireframes (low emission <= 0.7) — depth without noise.
  - L2 Hero Subject:    High-luminance Ceramic White (#F1F5F9) + crisp cyan accent trim — 10:1 contrast vs floor.
  - L3 Primary Signal:  Mint Emerald (#34D399) — baseline, ground truth, nominal flow, Day 1.
  - L4 Conflict/Error:  Signal Coral (#F43F5E) — drift, anomaly, collision, Day 2 (high contrast vs L3).
  - L5 Active Accent:   Warm Amber Gold (#FBBF24) — active ray pulse, bounce spark, force vector, focus.
"""

from __future__ import annotations


def hex_to_linear_rgba(hex_color: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    h = hex_color.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))

    def srgb_to_lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), alpha)


PALETTE = {
    # L0: Void & Ground (low luminance, subtle cool slate)
    "void_bg": "#090D16",
    "ground_road": "#1A2233",
    "ground_shoulder": "#121826",
    "ground_lane": "#475569",
    # L1: Recessed Architectural Environment (quiet steel blue — NEVER overpowers hero/signals)
    "env_core": "#0E1422",
    "env_wire": "#3B5278",
    "env_fixture": "#64748B",
    # L2: High-Visibility Hero Subject (Ceramic White + Cyan edge accents)
    "hero_body": "#F1F5F9",
    "hero_trim": "#CBD5E1",
    "hero_glass": "#1E293B",
    "hero_edge": "#38BDF8",
    "hero_wheel": "#0F172A",
    # Supporting neutral actor (traffic / secondary hardware)
    "npc_body": "#475569",
    "npc_glass": "#1E293B",
    # L3: Primary Signal / Nominal / Ground Truth
    "signal_primary": "#34D399",  # Mint Emerald
    # L4: Secondary / Conflict / Error / Drift
    "signal_error": "#F43F5E",    # Signal Coral
    # L5: Active Interaction / Energy / Focus
    "accent_energy": "#FBBF24",   # Warm Amber Gold
    "accent_beam": "#38BDF8",     # Sky Cyan
}


EMISSION = {
    "env_wire": 0.80,       # Quiet architectural depth (visible steel-blue grid without noise)
    "env_fixture": 0.90,    # Subtle lamp posts
    "ground_lane": 0.75,    # Subtle road dashes (does NOT compete with signals!)
    "hero_body": 0.35,      # Subtle self-illumination so hero car pops even in shadow/top-down!
    "hero_edge": 2.4,       # Crisp cyan outline/headlight strip
    "signal_primary": 2.6,  # Vivid emerald Day 1 / truth
    "signal_error": 3.0,    # Vivid coral Day 2 / drift
    "accent_energy": 4.2,   # Bright amber pulse / bounce spark
    "accent_beam": 2.4,     # Clean cyan multipath ray
}
