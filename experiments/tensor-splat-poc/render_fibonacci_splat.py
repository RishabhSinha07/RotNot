"""Apple Silicon MPS PyTorch Tensor-Splatting Prototype (`FIB-137/5 — Fibonacci & The Golden Angle`).

Visualizes why Nature chooses the Golden Angle (137.507764° = 360° / φ²) using 1,200,000
GPU-splatted micro-particles on Apple Silicon MPS:
  - Phase 1 (0.0-3.2s): Rational angle 135.0° -> sweeping toward 137.508° (rigid gappy spokes curve into spirals)
  - Phase 2 (3.2-7.6s): Exact Golden Angle 137.507764° lock — razor-sharp phyllotaxis + glowing 21 CW & 34 CCW Fibonacci parastichy spirals
  - Phase 3 (7.6-11.4s): 2D sunflower lifts smoothly into a 3D Fibonacci Dome / Golden Torus Vortex with 48^3 Beer-Lambert depth + 0.40s hush()
  - Phase 4 (11.4-15.0s): Logarithmic Golden Spiral ribbon bloom -> seamless loop back to 135.0°

Audio: 100% procedural 48 kHz stereo Fibonacci harmonic synthesis (0 recordings).

Usage:
  uv run --with torch --with numpy python experiments/tensor-splat-poc/render_fibonacci_splat.py
"""

from __future__ import annotations

import json
import math
import subprocess
import time
import wave
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

ROOT = Path("/Users/home/Documents/RotNot")
OUT_DIR = ROOT / "experiments" / "tensor-splat-poc" / "out"
OUT_DIR.mkdir(parents=True, exist_ok=True)

W, H = 1080, 1920
FPS = 30
TS_PATH = OUT_DIR / "fibonacci_timestamps.json"
_TS_DATA = json.loads(TS_PATH.read_text(encoding="utf-8")) if TS_PATH.exists() else {}
DURATION = float(_TS_DATA.get("total_duration_sec", 48.95))
TOTAL_FRAMES = int(math.ceil(FPS * DURATION))
N_POINTS = 1_200_000
SAMPLE_RATE = 48_000

PHI = (1.0 + math.sqrt(5.0)) / 2.0
GOLDEN_ANGLE_DEG = 360.0 / (PHI * PHI)  # 137.50776405003785°
FIB_SEQ = [1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233]


def smootherstep(edge0: float, edge1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - edge0) / max(1e-6, edge1 - edge0)))
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)


def make_gaussian_kernel_1d(sigma: float, device: torch.device) -> torch.Tensor:
    radius = max(1, int(math.ceil(sigma * 3.0)))
    coords = torch.arange(-radius, radius + 1, device=device, dtype=torch.float32)
    k = torch.exp(-0.5 * (coords / sigma) ** 2)
    return k / k.sum()


def separable_blur(img: torch.Tensor, k1d: torch.Tensor) -> torch.Tensor:
    pad = k1d.numel() // 2
    kh = k1d.view(1, 1, 1, -1)
    kv = k1d.view(1, 1, -1, 1)
    return F.conv2d(F.conv2d(img, kh, padding=(0, pad)), kv, padding=(pad, 0))


def build_fibonacci_particles(n_points: int, device: torch.device) -> dict[str, torch.Tensor]:
    """Structure 1,200,000 points into crisp Fibonacci phyllotaxis seeds + 21/34 glowing spiral filaments:
      - 600,000 pts: 2,400 crisp phyllotaxis seed florets (250 micro-grains per floret -> bright crisp seeds!)
      - 360,000 pts: 21 clockwise + 34 counter-clockwise continuous Fibonacci parastichy silk ribbons
      - 240,000 pts: 8 logarithmic golden-spiral arms (r = a * e^(b*theta)) + delicate golden dust halo
    """
    gen = torch.Generator(device="cpu").manual_seed(137)

    n_seeds_pts = 600_000
    n_florets = 2_400
    pts_per_floret = n_seeds_pts // n_florets  # 250 micro-grains per glowing floret

    # Group 0: Floret index n = 1..2400 with delicate micro-petal halo around each seed center
    floret_idx = torch.arange(n_florets).repeat_interleave(pts_per_floret).float() + 1.0
    # Radial micro-offset around each seed (tight bright core + soft petal edge)
    local_r = (torch.rand(n_seeds_pts, generator=gen) ** 1.6) * 0.022
    local_a = torch.rand(n_seeds_pts, generator=gen) * (2.0 * math.pi)
    floret_dx = local_r * torch.cos(local_a)
    floret_dy = local_r * torch.sin(local_a)
    floret_dz = torch.randn(n_seeds_pts, generator=gen) * 0.008
    # Base normalized radius sqrt(n / N)
    floret_rn = torch.sqrt(floret_idx / n_florets)

    # Group 1: Continuous 21 CW + 34 CCW Fibonacci parastichy silk curves!
    n_para_pts = 360_000
    n_cw = 180_000   # 21 clockwise spirals
    n_ccw = 180_000  # 34 counter-clockwise spirals

    cw_arm = (torch.arange(n_cw) % 21).float()
    cw_s = torch.rand(n_cw, generator=gen)  # [0, 1] along each spiral arm
    cw_j = torch.randn(n_cw, generator=gen) * 0.0055

    ccw_arm = (torch.arange(n_ccw) % 34).float()
    ccw_s = torch.rand(n_ccw, generator=gen)
    ccw_j = torch.randn(n_ccw, generator=gen) * 0.0055

    # Group 2: 8 Logarithmic Golden-Ratio Spiral Ribbons (r = 0.06 * phi^(2*theta/pi))
    n_gold_pts = n_points - n_seeds_pts - n_para_pts  # 240,000 pts
    g_arm = (torch.arange(n_gold_pts) % 8).float()
    g_s = torch.rand(n_gold_pts, generator=gen)  # [0, 1]
    g_j = torch.randn(n_gold_pts, generator=gen) * 0.009

    # Warm gold accent mask: 0.0 = pure silver-white, 1.0 = subtle champagne-gold highlight on 21/34 spirals
    gold_tint = torch.cat(
        [
            torch.full((n_seeds_pts,), 0.08),
            torch.full((n_cw,), 0.85),       # 21 CW Fibonacci spirals glow soft warm gold-white!
            torch.full((n_ccw,), 0.20),      # 34 CCW Fibonacci spirals glow crisp silver-white!
            torch.full((n_gold_pts,), 0.55), # Logarithmic golden ribbon
        ],
        dim=0,
    )

    weights = torch.cat(
        [
            torch.full((n_seeds_pts,), 1.05),
            torch.full((n_cw,), 1.25),
            torch.full((n_ccw,), 1.15),
            torch.full((n_gold_pts,), 0.90),
        ],
        dim=0,
    )

    return {
        "floret_idx": floret_idx.to(device),
        "floret_rn": floret_rn.to(device),
        "floret_dx": floret_dx.to(device),
        "floret_dy": floret_dy.to(device),
        "floret_dz": floret_dz.to(device),
        "cw_arm": cw_arm.to(device),
        "cw_s": cw_s.to(device),
        "cw_j": cw_j.to(device),
        "ccw_arm": ccw_arm.to(device),
        "ccw_s": ccw_s.to(device),
        "ccw_j": ccw_j.to(device),
        "g_arm": g_arm.to(device),
        "g_s": g_s.to(device),
        "g_j": g_j.to(device),
        "gold_tint": gold_tint.to(device),
        "weights": weights.to(device),
    }


def evaluate_fibonacci_state(sec: float, pdata: dict[str, torch.Tensor]) -> tuple[torch.Tensor, torch.Tensor, dict]:
    """Compute C^2-continuous 3D Fibonacci geometry synced to exact Chris narration word timestamps:
      0.00 -  4.65s : hook        (brief golden teaser smoothly dissolving down to rational angle)
      4.65 - 16.21s : rational    (135.000° — 8 rigid radial spokes with huge obvious dark gaps!)
     16.21 - 26.48s : sweep       (smooth continuous sweep 135.000° -> 137.507764°!)
     26.48 - 35.15s : golden_lock (exact 137.508° lock -> gaps vanish -> 21 CW gold & 34 CCW silver spirals!)
     35.15 - 48.95s : dome_3d     (lifts into sculptural 3D Fibonacci Dome + logarithmic golden spiral bloom!)
    """
    if sec < 4.65:
        p = smootherstep(2.4, 4.65, sec)
        phase = "hook"
        theta_deg = GOLDEN_ANGLE_DEG + (135.0 - GOLDEN_ANGLE_DEG) * p
        para_vis = 0.75 * (1.0 - p)
        dome_lift = 0.25 * (1.0 - p)
        ribbon_bloom = 0.15 * (1.0 - p)
        pulse = 0.25 * math.sin(sec * 1.4)
        trail_decay = 0.56
    elif sec < 16.21:
        phase = "rational"
        theta_deg = 135.0
        para_vis = 0.0  # Keep spokes pure & stark so the 8 empty gaps are unmistakable!
        dome_lift = 0.0
        ribbon_bloom = 0.0
        pulse = 0.20 * math.sin(max(0.0, sec - 8.2) * 1.8) if sec > 8.2 else 0.0
        trail_decay = 0.50
    elif sec < 26.48:
        p = smootherstep(16.45, 26.48, sec)
        phase = "sweep"
        theta_deg = 135.0 + (GOLDEN_ANGLE_DEG - 135.0) * p
        para_vis = 0.18 * (p ** 3)
        dome_lift = 0.0
        ribbon_bloom = 0.0
        pulse = 0.35 * (p ** 2)
        trail_decay = 0.66
    elif sec < 35.15:
        p_lock = smootherstep(26.48, 28.8, sec)
        p_arms = smootherstep(28.9, 31.8, sec)  # "twenty-one clockwise and thirty-four counter-clockwise"
        phase = "golden_lock"
        theta_deg = GOLDEN_ANGLE_DEG
        para_vis = 0.18 + 0.82 * p_arms
        dome_lift = 0.0
        ribbon_bloom = 0.12 * p_arms
        pulse = 0.55 * math.sin(math.pi * p_lock) + 0.30 * p_arms
        trail_decay = 0.52
    else:
        p_lift = smootherstep(35.15, 41.5, sec)
        p_bloom = smootherstep(41.5, DURATION - 0.5, sec)
        phase = "phi_bloom" if sec > 43.2 else "dome_3d"
        theta_deg = GOLDEN_ANGLE_DEG
        para_vis = 1.0
        dome_lift = p_lift
        ribbon_bloom = 0.12 + 0.65 * math.sin(math.pi * min(1.0, p_bloom * 0.85))
        pulse = 0.45 * math.sin((sec - 35.15) * 0.85) ** 2
        trail_decay = 0.58

    theta_rad = math.radians(theta_deg)
    spin = sec * 0.32

    # --- 1. 600K Phyllotaxis Seed Florets (exact Vogel model: r = c*sqrt(n), ang = n * theta) ---
    rn = pdata["floret_rn"]
    ang = pdata["floret_idx"] * theta_rad + spin
    r_base = rn * 1.48 * (1.0 + 0.10 * ribbon_bloom)

    # 3D Dome / Fibonacci Pinecone & Vortex Lift!
    # When dome_lift=0 -> crisp flat botanical sunflower; when dome_lift=1 -> sculptural 3D golden dome/cup!
    z_dome = dome_lift * (0.95 * torch.cos(rn * math.pi * 0.82) - 0.18 + 0.16 * torch.sin(rn * 9.0 - sec * 3.0) * pulse)
    r_3d = r_base * (1.0 - 0.24 * dome_lift * (rn ** 2))
    sx = r_3d * torch.cos(ang) + pdata["floret_dx"]
    sy = r_3d * torch.sin(ang) + pdata["floret_dy"]
    sz = z_dome + pdata["floret_dz"]
    pos_seeds = torch.stack([sx, sy, sz], dim=1)

    # --- 2. 21 CW + 34 CCW Continuous Fibonacci Parastichy Silk Ribbons ---
    # Exact geometric spirals connecting every 21st and 34th seed in the Vogel lattice!
    cw_s = pdata["cw_s"]
    cw_r = (0.06 + 1.42 * torch.sqrt(cw_s)) * (1.0 - 0.24 * dome_lift * cw_s)
    # Winding proportional to 21-arm parastichy curvature; warps when theta != golden angle
    skew = (theta_deg - GOLDEN_ANGLE_DEG) * 0.45
    cw_ang = (pdata["cw_arm"] / 21.0) * (2.0 * math.pi) - (2.45 + skew) * cw_s * math.pi + spin
    cw_z = dome_lift * (0.95 * torch.cos(torch.sqrt(cw_s) * math.pi * 0.82) - 0.16) + 0.03 * para_vis
    pos_cw = torch.stack(
        [
            (cw_r + pdata["cw_j"]) * torch.cos(cw_ang),
            (cw_r + pdata["cw_j"]) * torch.sin(cw_ang),
            cw_z + pdata["cw_j"] * 0.5,
        ],
        dim=1,
    )

    ccw_s = pdata["ccw_s"]
    ccw_r = (0.06 + 1.42 * torch.sqrt(ccw_s)) * (1.0 - 0.24 * dome_lift * ccw_s)
    ccw_ang = (pdata["ccw_arm"] / 34.0) * (2.0 * math.pi) + (1.52 - skew * 0.7) * ccw_s * math.pi + spin
    ccw_z = dome_lift * (0.95 * torch.cos(torch.sqrt(ccw_s) * math.pi * 0.82) - 0.20) - 0.02 * para_vis
    pos_ccw = torch.stack(
        [
            (ccw_r + pdata["ccw_j"]) * torch.cos(ccw_ang),
            (ccw_r + pdata["ccw_j"]) * torch.sin(ccw_ang),
            ccw_z + pdata["ccw_j"] * 0.5,
        ],
        dim=1,
    )

    # --- 3. 8 Logarithmic Golden-Ratio Spiral Ribbons (r = 0.08 * phi^(2.4 * s)) ---
    g_s = pdata["g_s"]
    g_r = 0.09 * torch.pow(torch.full_like(g_s, PHI), g_s * (5.2 + 1.1 * ribbon_bloom))
    g_r = g_r.clamp(max=1.95)
    g_ang = (pdata["g_arm"] / 8.0) * (2.0 * math.pi) + g_s * (3.6 * math.pi) - spin * 1.4
    g_z = (0.55 * dome_lift + 0.75 * ribbon_bloom) * torch.sin(g_s * math.pi * 2.0 - sec * 1.6) * (0.35 + 0.65 * g_s)
    pos_gold = torch.stack(
        [
            (g_r + pdata["g_j"]) * torch.cos(g_ang),
            (g_r + pdata["g_j"]) * torch.sin(g_ang),
            g_z + pdata["g_j"],
        ],
        dim=1,
    )

    pos = torch.cat([pos_seeds, pos_cw, pos_ccw, pos_gold], dim=0)

    # Dynamic per-group visibility multiplier: zero spirals during 135° rational spokes so 8 gaps pop!
    n_s = 600_000
    n_c = 180_000
    n_g = N_POINTS - n_s - 2 * n_c
    vis_mult = torch.cat(
        [
            torch.full((n_s,), 1.25 - 0.15 * ribbon_bloom, device=pos.device),
            torch.full((n_c,), 1.25 * para_vis, device=pos.device),
            torch.full((n_c,), 1.05 * para_vis, device=pos.device),
            torch.full((n_g,), 1.20 * max(ribbon_bloom, 0.30 * dome_lift), device=pos.device),
        ],
        dim=0,
    )
    eff_weights = pdata["weights"] * vis_mult

    # Live Fibonacci ratio convergence step for HUD
    fib_idx = min(len(FIB_SEQ) - 2, max(1, int((sec / 32.0) * (len(FIB_SEQ) - 2)) + 1))
    ratio_est = FIB_SEQ[fib_idx + 1] / FIB_SEQ[fib_idx]

    meta = {
        "sec": round(sec, 3),
        "phase": phase,
        "theta_deg": round(theta_deg, 4),
        "phi_est": round(ratio_est, 6),
        "fib_pair": f"{FIB_SEQ[fib_idx + 1]}/{FIB_SEQ[fib_idx]}",
        "dome_lift": round(dome_lift, 3),
        "para_vis": round(para_vis, 3),
        "pulse": round(pulse, 3),
        "trail_decay": trail_decay,
    }
    return pos, eff_weights, meta


def synthesize_fibonacci_audio(out_wav: Path, frames_meta: list[dict]) -> list[list[float]]:
    """Sample-accurate 48 kHz Fibonacci harmonic audio (0 recordings).

    Harmonics follow exact Fibonacci multipliers (1, 2, 3, 5, 8, 13 -> 55, 110, 165, 275, 440, 715 Hz)
    with crisp seed-packing clicks that lock into pure consonance right at 137.508°!
    """
    n_samples = int(DURATION * SAMPLE_RATE)
    t = np.linspace(0.0, DURATION, n_samples, endpoint=False, dtype=np.float64)

    ft = np.array([m["sec"] for m in frames_meta], dtype=np.float64)
    theta_arr = np.interp(t, ft, [m["theta_deg"] for m in frames_meta])
    para_arr = np.interp(t, ft, [m["para_vis"] for m in frames_meta])
    dome_arr = np.interp(t, ft, [m["dome_lift"] for m in frames_meta])
    pulse_arr = np.interp(t, ft, [m["pulse"] for m in frames_meta])

    # Crisp 0.35s hush dip right before "Instantly," lock at 26.48s!
    hush_env = np.ones_like(t)
    for a, b, mode in [(26.05, 26.15, "down"), (26.15, 26.42, "zero"), (26.42, 26.52, "up")]:
        m = (t >= a) & (t < b)
        if mode == "down":
            hush_env[m] = 1.0 - (t[m] - a) / (b - a)
        elif mode == "zero":
            hush_env[m] = 0.0
        else:
            hush_env[m] = (t[m] - a) / (b - a)

    edge_fade = np.minimum(1.0, t / 0.25) * np.minimum(1.0, (DURATION - t) / 0.45)

    # Detuning smoothly drops to 0.0 as theta approaches exact Golden Angle 137.508°!
    detune_err = np.abs(theta_arr - GOLDEN_ANGLE_DEG) / 2.5  # 1.0 at 135°, 0.0 at 137.508°

    # Fibonacci harmonic series: 55 Hz * [1, 2, 3, 5, 8, 13]
    fib_harmonics = [
        (55.0, 0.34, 0.0),
        (110.0, 0.26, 0.25),
        (165.0, 0.18, -0.35),
        (275.0, 0.14, 0.45),
        (440.0, 0.10, -0.55),
        (715.0, 0.06, 0.65),
    ]
    left = np.zeros(n_samples, dtype=np.float64)
    right = np.zeros(n_samples, dtype=np.float64)
    for idx, (f0, amp, stereo_d) in enumerate(fib_harmonics):
        beating = 1.0 + detune_err * 0.028 * math.sin(idx * 1.9 + 0.5)
        inst_f = f0 * beating
        ph_l = 2.0 * np.pi * np.cumsum(inst_f + stereo_d * 0.30) / SAMPLE_RATE
        ph_r = 2.0 * np.pi * np.cumsum(inst_f - stereo_d * 0.30) / SAMPLE_RATE
        h_env = 0.35 + 0.65 * para_arr if idx > 1 else (0.50 + 0.50 * (dome_arr + 0.4 * pulse_arr))
        left += amp * h_env * np.sin(ph_l)
        right += amp * h_env * np.sin(ph_r)

    # Subtle crystalline chimes right on educational cues (135° spokes, sweep, Golden Lock, 21/34 spirals, 3D Lift)
    click_times = [4.66, 8.28, 11.42, 16.45, 19.96, 26.48, 29.11, 35.16, 43.20]
    click_freqs = [330, 396, 440, 528, 660, 880, 1100, 715, 880]
    for ct, cf in zip(click_times, click_freqs):
        dt = t - ct
        m = (dt >= 0.0) & (dt < 0.38)
        env = np.exp(-dt[m] * 16.0) * np.minimum(1.0, dt[m] / 0.003)
        sig = 0.16 * env * (np.sin(2.0 * np.pi * cf * dt[m]) + 0.35 * np.sin(2.0 * np.pi * cf * PHI * dt[m]))
        pan = 0.5 + 0.32 * math.sin(ct * 2.6)
        left[m] += sig * (1.0 - pan * 0.45)
        right[m] += sig * (0.55 + pan * 0.45)

    left = left * hush_env * edge_fade
    right = right * hush_env * edge_fade
    peak = max(1e-6, float(max(np.max(np.abs(left)), np.max(np.abs(right)))))
    left = np.tanh((left / peak) * 1.18) * 0.91
    right = np.tanh((right / peak) * 1.18) * 0.91

    pcm = (np.clip(np.stack([left, right], axis=1), -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm.tobytes())

    # Per-frame 16-band audio spectrum
    mono = 0.5 * (left + right)
    bands_per_frame: list[list[float]] = []
    win = 2048
    hann = np.hanning(win)
    band_edges = np.geomspace(45.0, 4800.0, 17)
    fft_freqs = np.fft.rfftfreq(win, d=1.0 / SAMPLE_RATE)
    for f_idx in range(TOTAL_FRAMES):
        center = int((f_idx / FPS) * SAMPLE_RATE)
        s0 = max(0, center - win // 2)
        chunk = mono[s0 : s0 + win]
        if len(chunk) < win:
            chunk = np.pad(chunk, (0, win - len(chunk)))
        mag = np.abs(np.fft.rfft(chunk * hann)) / (win * 0.25)
        bands = []
        for b in range(16):
            mm = (fft_freqs >= band_edges[b]) & (fft_freqs < band_edges[b + 1])
            val = float(np.sqrt(np.mean(mag[mm] ** 2))) if np.any(mm) else 0.0
            bands.append(round(min(1.0, math.log1p(val * 44.0) / 3.0), 3))
        bands_per_frame.append(bands)
    return bands_per_frame


def render_frame(
    *,
    sec: float,
    pdata: dict[str, torch.Tensor],
    canvas_w: torch.Tensor,
    canvas_g: torch.Tensor,
    vox_buf: torch.Tensor,
    trail_w: torch.Tensor,
    trail_g: torch.Tensor,
    k_small: torch.Tensor,
    k_large: torch.Tensor,
    y_mask: torch.Tensor,
    device: torch.device,
) -> tuple[np.ndarray, dict]:
    """Dual-channel (silver-white + champagne-gold Fibonacci ridge) bilinear MPS splatting."""
    sub_steps = 2
    canvas_w.zero_()
    canvas_g.zero_()
    vox_peak = 0.0
    final_meta: dict = {}
    anchors: list[list[float]] = []

    gold_tint = pdata["gold_tint"]

    for sub in range(sub_steps):
        t_sub = max(0.0, sec - (sub * 0.36 / FPS))
        pos, eff_w, meta = evaluate_fibonacci_state(t_sub, pdata)
        if sub == 0:
            final_meta = meta

        # Camera starts facing the 2D phyllotaxis disc dead-on, then tilts gracefully into 3D orbit as dome lifts!
        dome = meta["dome_lift"]
        cam_pitch = 0.08 + 0.62 * dome + 0.10 * math.sin(t_sub * 0.55)
        cam_yaw = 0.30 * dome * math.sin(t_sub * 0.62) + 0.06 * math.sin(t_sub * 0.4)
        cam_dist = 4.15 - 0.25 * dome + 0.12 * math.cos(t_sub * 0.6)
        focal = 1140.0
        center_y_px = H * 0.375

        cy, sy = math.cos(cam_yaw), math.sin(cam_yaw)
        cp, sp = math.cos(cam_pitch), math.sin(cam_pitch)

        x, y, z = pos[:, 0], pos[:, 1], pos[:, 2]
        # World: sunflower lies in XY plane, dome lifts along +Z; rotate so XY faces camera at pitch=0
        x1 = cy * x + sy * z
        z1 = -sy * x + cy * z
        y2 = cp * y - sp * z1
        z2 = sp * y + cp * z1

        depth = cam_dist - z2  # +Z is toward camera!
        valid = depth > 0.50

        # 48^3 Beer-Lambert volumetric self-shadowing
        V = 48
        vox_buf.zero_()
        vx = ((x1 + 2.1) / 4.2 * V).long().clamp(0, V - 1)
        vy = ((y2 + 2.1) / 4.2 * V).long().clamp(0, V - 1)
        vz = ((2.1 - z2) / 4.2 * V).long().clamp(0, V - 1)  # front-to-back along view ray
        v_lin = (vz * V + vy) * V + vx
        vox_buf.index_add_(0, v_lin, eff_w)
        vox_3d = vox_buf.view(V, V, V)
        occ_3d = torch.cumsum(vox_3d, dim=0)
        if sub == 0:
            vox_peak = float(vox_3d.max().item())
        trans = torch.exp(-0.00016 * occ_3d.view(-1)[v_lin])

        inv_d = 1.0 / depth.clamp(min=0.50)
        u = W * 0.5 + x1 * focal * inv_d
        v = center_y_px - y2 * focal * inv_d

        pulse_boost = 1.0 + meta["pulse"] * 0.50
        intensity = (eff_w * trans * pulse_boost * (cam_dist * inv_d) ** 1.2) * (0.024 / sub_steps)

        in_bounds = valid & (u >= 1.0) & (u < W - 2.0) & (v >= 1.0) & (v < H - 2.0)
        u_ok, v_ok = u[in_bounds], v[in_bounds]
        i_ok = intensity[in_bounds]
        g_ok = gold_tint[in_bounds]

        i_white = i_ok * (1.0 - g_ok * 0.45)
        i_gold = i_ok * g_ok

        u0 = torch.floor(u_ok).long()
        v0 = torch.floor(v_ok).long()
        fx = u_ok - u0.float()
        fy = v_ok - v0.float()
        idx00 = v0 * W + u0

        w00, w10, w01, w11 = (1.0 - fx) * (1.0 - fy), fx * (1.0 - fy), (1.0 - fx) * fy, fx * fy

        canvas_w.index_add_(0, idx00, w00 * i_white)
        canvas_w.index_add_(0, idx00 + 1, w10 * i_white)
        canvas_w.index_add_(0, idx00 + W, w01 * i_white)
        canvas_w.index_add_(0, idx00 + W + 1, w11 * i_white)

        canvas_g.index_add_(0, idx00, w00 * i_gold)
        canvas_g.index_add_(0, idx00 + 1, w10 * i_gold)
        canvas_g.index_add_(0, idx00 + W, w01 * i_gold)
        canvas_g.index_add_(0, idx00 + W + 1, w11 * i_gold)

        if sub == 0:
            # Project 3 live 3D Fibonacci landmarks into exact 2D pixel anchors for Code View leader lines!
            spin = t_sub * 0.32
            a_pts = torch.tensor(
                [
                    [0.0, 0.0, dome * 0.77],                                             # Apex / seed origin
                    [0.82 * math.cos(spin + 0.5), 0.82 * math.sin(spin + 0.5), dome * 0.32],  # 21-spiral CW ridge
                    [-1.08 * math.cos(spin - 0.3), -1.08 * math.sin(spin - 0.3), -dome * 0.12],  # 34-spiral CCW rim
                ],
                device=device,
                dtype=torch.float32,
            )
            ax1 = cy * a_pts[:, 0] + sy * a_pts[:, 2]
            az1 = -sy * a_pts[:, 0] + cy * a_pts[:, 2]
            ay2 = cp * a_pts[:, 1] - sp * az1
            az2 = sp * a_pts[:, 1] + cp * az1
            adepth = (cam_dist - az2).clamp(min=0.5)
            au = (W * 0.5 + ax1 * focal / adepth).cpu().tolist()
            av = (center_y_px - ay2 * focal / adepth).cpu().tolist()
            anchors = [[round(px, 1), round(py, 1)] for px, py in zip(au, av)]

    decay = final_meta["trail_decay"]
    fw = canvas_w.view(1, 1, H, W)
    fg = canvas_g.view(1, 1, H, W)
    trail_w.mul_(decay).add_(fw, alpha=(1.0 - decay * 0.45))
    trail_g.mul_(decay).add_(fg, alpha=(1.0 - decay * 0.45))

    # 2-Scale GPU Bloom on combined luminance + warm champagne-gold ridge channel
    tot = trail_w + trail_g
    bt = separable_blur(tot, k_small)
    bw = separable_blur(F.avg_pool2d(tot, 2), k_large)
    bw = F.interpolate(bw, size=(H, W), mode="bilinear", align_corners=False)

    hdr_w = trail_w * 1.35 + bt * 0.50 + bw * 0.34
    hdr_g = trail_g * 1.55 + separable_blur(trail_g, k_small) * 0.45

    # Log-knee HDR tone-map -> crisp silver-white seeds + subtle refined champagne-gold 21-spiral filaments!
    lw = (torch.log1p(hdr_w * 2.8) / math.log1p(9.5))
    lg = (torch.log1p(hdr_g * 3.1) / math.log1p(9.5))

    lw = ((lw - 0.025) / 0.975).clamp(0.0, 1.0).squeeze(0).squeeze(0) * y_mask
    lg = ((lg - 0.022) / 0.978).clamp(0.0, 1.0).squeeze(0).squeeze(0) * y_mask

    # Refined editorial palette: pure black void, crisp silver-white core, delicate warm champagne-gold (#FDE68A) spirals
    r = (lw * 0.97 + lg * 1.02).clamp(0.0, 1.0) * 255.0
    g = (lw * 0.98 + lg * 0.88).clamp(0.0, 1.0) * 255.0
    b = (lw * 1.00 + lg * 0.56).clamp(0.0, 1.0) * 255.0

    rgb = torch.stack([r, g, b], dim=-1).clamp(0, 255).to(torch.uint8).cpu().numpy()
    final_meta["vox_peak"] = round(vox_peak, 1)
    final_meta["anchors"] = anchors
    return rgb, final_meta


def main() -> None:
    device = torch.device("mps" if torch.backends.mps.is_available() else "cpu")
    print(f"[fibonacci-splat] Device: {device} | {W}x{H} @ {FPS}fps | {N_POINTS:,} pts x 2 sub-steps")

    t0 = time.perf_counter()
    pdata = build_fibonacci_particles(N_POINTS, device)
    canvas_w = torch.zeros(H * W, device=device, dtype=torch.float32)
    canvas_g = torch.zeros(H * W, device=device, dtype=torch.float32)
    vox_buf = torch.zeros(48 * 48 * 48, device=device, dtype=torch.float32)
    trail_w = torch.zeros((1, 1, H, W), device=device, dtype=torch.float32)
    trail_g = torch.zeros((1, 1, H, W), device=device, dtype=torch.float32)
    k_small = make_gaussian_kernel_1d(2.3, device)
    k_large = make_gaussian_kernel_1d(10.0, device)

    # Clean fade mask below y=1080 so bottom Code View sits on spotless pure #000000
    y_coords = torch.linspace(0.0, float(H - 1), H, device=device)
    y_mask = (1.0 - ((y_coords - 1070.0) / 140.0).clamp(0.0, 1.0)).unsqueeze(1)

    raw_mp4 = OUT_DIR / "fibonacci_splat_raw.mp4"
    ffmpeg_proc = subprocess.Popen(
        [
            "ffmpeg", "-y", "-f", "rawvideo", "-vcodec", "rawvideo",
            "-s", f"{W}x{H}", "-pix_fmt", "rgb24", "-r", str(FPS), "-i", "-",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", "-preset", "fast",
            str(raw_mp4),
        ],
        stdin=subprocess.PIPE,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    frames_meta: list[dict] = []
    for f_idx in range(TOTAL_FRAMES):
        sec = f_idx / FPS
        rgb, meta = render_frame(
            sec=sec,
            pdata=pdata,
            canvas_w=canvas_w,
            canvas_g=canvas_g,
            vox_buf=vox_buf,
            trail_w=trail_w,
            trail_g=trail_g,
            k_small=k_small,
            k_large=k_large,
            y_mask=y_mask,
            device=device,
        )
        meta["frame"] = f_idx
        frames_meta.append(meta)
        assert ffmpeg_proc.stdin is not None
        ffmpeg_proc.stdin.write(rgb.tobytes())
        if (f_idx + 1) % 90 == 0 or f_idx == TOTAL_FRAMES - 1:
            elapsed = time.perf_counter() - t0
            print(
                f"  frame {f_idx + 1}/{TOTAL_FRAMES} ({sec:.2f}s) | {(f_idx + 1) / max(1e-6, elapsed):.1f} fps "
                f"| phase={meta['phase']} | theta={meta['theta_deg']:.3f}°"
            )

    assert ffmpeg_proc.stdin is not None
    ffmpeg_proc.stdin.close()
    ffmpeg_proc.wait()
    if ffmpeg_proc.returncode != 0:
        raise RuntimeError(f"ffmpeg failed with exit {ffmpeg_proc.returncode}")

    wav_path = OUT_DIR / "fibonacci_audio.wav"
    bands = synthesize_fibonacci_audio(wav_path, frames_meta)
    for m, b in zip(frames_meta, bands):
        m["bands"] = b

    telemetry_path = OUT_DIR / "fibonacci_telemetry.json"
    telemetry_path.write_text(
        json.dumps(
            {
                "title": "FIB-137/5 — Golden Angle Phyllotaxis",
                "width": W,
                "height": H,
                "fps": FPS,
                "duration_sec": DURATION,
                "total_frames": TOTAL_FRAMES,
                "n_particles": N_POINTS,
                "total_splats": N_POINTS * TOTAL_FRAMES * 2,
                "device": str(device),
                "frames": frames_meta,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    elapsed = time.perf_counter() - t0
    print(f"[fibonacci-splat] Done! {TOTAL_FRAMES} frames ({N_POINTS * TOTAL_FRAMES * 2:,} splats) in {elapsed:.1f}s -> {raw_mp4}")


if __name__ == "__main__":
    main()
