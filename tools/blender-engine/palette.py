"""RotNot Universal 3D Semantic Color System & Blender 5.x Helper Kit (`tools/blender-engine/palette.py`).

A strict 6-layer luminance + hue hierarchy reusable across ANY programmatic 3D technical explainer
(autonomous vehicles, drones, robotics, GPUs, aerospace, networking, physics).

Layers:
  - L0 Void & Ground:   Deep slate navy (never pure #000) + matte-satin mid-dark floor so silhouettes pop.
  - L1 Environment:     Recessed muted steel-blue wireframes (low emission <= 0.8) — depth without visual noise.
  - L2 Hero Subject:    High-luminance Ceramic White (#F1F5F9) + clearcoat + cyan trim — 10:1 contrast vs floor.
  - L3 Primary Signal:  Mint Emerald (#34D399) — baseline, ground truth, nominal flow, Day 1.
  - L4 Conflict/Error:  Signal Coral (#F43F5E) — drift, obstacle, anomaly, Day 2 (color-blind safe vs L3).
  - L5 Active Energy:   Warm Amber Gold (#FBBF24) + Sky Cyan (#38BDF8) — moving pulses, sparks, focus, quiz key.
"""

from __future__ import annotations


def hex_to_linear_rgba(hex_color: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    h = hex_color.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))

    def srgb_to_lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), alpha)


PALETTE: dict[str, str] = {
    # L0: Void & Ground
    "void_bg": "#090D16",
    "ground_road": "#1A2233",
    "ground_shoulder": "#121826",
    "ground_lane": "#475569",
    # L1: Recessed Architectural Environment
    "env_core": "#0E1422",
    "env_wire": "#3B5278",
    "env_fixture": "#64748B",
    # L2: High-Visibility Hero Subject
    "hero_body": "#F1F5F9",
    "hero_trim": "#CBD5E1",
    "hero_glass": "#1E293B",
    "hero_edge": "#38BDF8",
    "hero_wheel": "#0F172A",
    # Neutral supporting actors
    "npc_body": "#475569",
    "npc_glass": "#1E293B",
    # L3: Primary Signal / Nominal / Ground Truth
    "signal_primary": "#34D399",
    # L4: Secondary / Conflict / Error / Drift
    "signal_error": "#F43F5E",
    # L5: Active Interaction / Energy / Focus
    "accent_energy": "#FBBF24",
    "accent_beam": "#38BDF8",
}

EMISSION: dict[str, float] = {
    "env_wire": 0.80,
    "env_fixture": 0.90,
    "ground_lane": 0.80,
    "hero_body": 0.32,
    "hero_edge": 2.6,
    "signal_primary": 2.8,
    "signal_error": 3.2,
    "accent_energy": 4.2,
    "accent_beam": 2.8,
}

# Optional modular visual features (toggled per-scene by topic)
DEFAULT_SCENE_OPTIONS: dict[str, object] = {
    "motion_blur": True,
    "motion_blur_shutter": 0.32,
    "bloom_glare": True,
    "color_transform": "AgX",
    "color_look": "AgX - Punchy",
    # Topic-specific opt-in shaders:
    "erosion_noise_terrain": False,   # Terrain/drone elevation maps
    "wave_shader": False,             # Ocean/fluid/RF electromagnetic waves
    "volumetric_haze": False,         # Aerospace/rocket/light-shaft atmosphere
}
