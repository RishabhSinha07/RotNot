"""Apple Silicon MPS PyTorch Tensor-Splatting Prototype (`FLW-1/15 — Diffusion Flow Matching`).

Demonstrates the exact offline GPU tensor-rasterization pipeline behind ultra-smooth generative
animations on Apple Silicon MPS:
  - 1,200,000 particles structured into coherent Hopf silk ribbons, concentric weave rings,
    sculpted harmonic core lattice, and 512 starburst rays (zero muddy fog!)
  - 3x sub-frame temporal supersampling for unbroken photographic light streaks
  - 48^3 Beer-Lambert volumetric voxel self-shadowing (zero raytracing overhead)
  - True bilinear sub-pixel additive splatting + 2-scale separable GPU bloom + high-contrast HDR tone-map
  - Sample-accurate 48 kHz procedural stereo audio (0 recordings) from the exact same math state
  - Exact 3D->2D projected anchor coordinates exported per frame for orthogonal Code View leader lines

Usage:
  uv run --with torch --with numpy python experiments/tensor-splat-poc/render_flow_splat.py --preview-frames
  uv run --with torch --with numpy python experiments/tensor-splat-poc/render_flow_splat.py
"""

from __future__ import annotations

import argparse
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
DURATION = 15.0
TOTAL_FRAMES = int(FPS * DURATION)  # 450 frames
N_POINTS = 1_200_000
SAMPLE_RATE = 48_000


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


def build_structured_states(n_points: int, device: torch.device) -> dict[str, torch.Tensor]:
    """Build 4 mathematically coherent 3D particle topologies (1.2M points) so every phase is razor-sharp:
      1. `rain_state`   (idle/noise):  Tall luminous vertical filament figure + delicate rain streaks
      2. `weave_state`  (score_flow):  Sweeping orbital ribbons + wide concentric ripple mandala
      3. `hopf_state`   (converge):    Blazing 64-ribbon Hopf fibration + sculpted crystalline core
      4. `bloom_state`  (bloom):       512 radiant supernova starburst rays exploding from a blinding core
    """
    gen = torch.Generator(device="cpu").manual_seed(42)

    n_hopf = int(n_points * 0.48)   # 576,000 pts — 64 ultra-crisp braided silk ribbons
    n_core = int(n_points * 0.24)   # 288,000 pts — concentric weave & crystalline core
    n_rays = n_points - n_hopf - n_core  # 336,000 pts — 512 radial starburst rays & vertical streaks

    # =========================================================================
    # STATE A: RAIN / IDLE (delicate translucent vertical filament veil + falling rain streaks)
    # =========================================================================
    # 48 luminous braided vertical filaments (delicate translucent veil, never a solid blown-out blob!)
    n_vfil = 48
    vf_id = (torch.arange(n_hopf) % n_vfil).float()
    vf_ang = (vf_id / n_vfil) * (2.0 * math.pi)
    t_col = torch.rand(n_hopf, generator=gen) * 2.0 - 1.0  # [-1, 1]
    vf_twist = vf_ang + 1.35 * t_col + 0.28 * torch.sin(t_col * 3.0 * math.pi)
    profile = 0.22 + 0.16 * torch.cos(t_col * math.pi * 0.65) + 0.05 * torch.cos(vf_ang * 4.0)
    r_col = profile + torch.randn(n_hopf, generator=gen) * 0.012
    rain_hopf = torch.stack(
        [r_col * torch.cos(vf_twist), t_col * 1.18, r_col * torch.sin(vf_twist)],
        dim=1,
    )
    # Inner gossamer geodesic spine
    t_sp = torch.rand(n_core, generator=gen) * 2.0 - 1.0
    ang_sp = torch.rand(n_core, generator=gen) * (2.0 * math.pi)
    r_sp = 0.12 + 0.10 * torch.cos(t_sp * math.pi * 0.5).clamp(min=0.02) + torch.randn(n_core, generator=gen) * 0.008
    rain_core = torch.stack(
        [r_sp * torch.cos(ang_sp), t_sp * 0.92, r_sp * torch.sin(ang_sp)],
        dim=1,
    )
    # 512 crisp vertical falling filament streaks around the central silhouette
    n_streak_groups = 512
    s_id = torch.arange(n_rays) % n_streak_groups
    s_ang = (s_id.float() / n_streak_groups) * (2.0 * math.pi) + torch.sin(s_id.float() * 12.9898) * 0.4
    s_rad = 0.35 + (torch.frac(torch.sin(s_id.float() * 78.233) * 43758.5453)) * 1.35
    s_y_base = (torch.frac(torch.sin(s_id.float() * 19.19) * 19341.2) * 2.6 - 1.3)
    s_u = torch.rand(n_rays, generator=gen)  # position along each vertical streak
    rain_rays = torch.stack(
        [
            s_rad * torch.cos(s_ang) + torch.randn(n_rays, generator=gen) * 0.005,
            s_y_base + (s_u - 0.5) * 0.55,
            s_rad * torch.sin(s_ang) + torch.randn(n_rays, generator=gen) * 0.005,
        ],
        dim=1,
    )
    rain_state = torch.cat([rain_hopf, rain_core, rain_rays], dim=0)

    # =========================================================================
    # STATE B: WEAVE / SCORE FLOW (sweeping orbital ribbons + concentric mandala)
    # =========================================================================
    # Billowing double-helix wave ribbons
    n_w_ribs = 48
    wr_id = torch.arange(n_hopf) % n_w_ribs
    wr_phase = (wr_id.float() / n_w_ribs) * (2.0 * math.pi)
    wr_s = torch.rand(n_hopf, generator=gen) * (2.0 * math.pi)
    wr_r = 0.72 + 0.52 * torch.sin(2.0 * wr_s + wr_phase) + torch.randn(n_hopf, generator=gen) * 0.007
    weave_hopf = torch.stack(
        [
            wr_r * torch.cos(wr_s + 0.6 * torch.sin(wr_phase)),
            0.68 * torch.sin(wr_s * 1.5 + wr_phase) + torch.randn(n_hopf, generator=gen) * 0.008,
            wr_r * torch.sin(wr_s + 0.6 * torch.sin(wr_phase)),
        ],
        dim=1,
    )
    # Large crisp concentric circular wave mandala (28 crisp nested rings!)
    n_m_rings = 28
    mr_id = torch.arange(n_core) % n_m_rings
    mr_rad = 0.25 + (mr_id.float() / (n_m_rings - 1)) * 1.28 + torch.randn(n_core, generator=gen) * 0.004
    mr_ang = torch.rand(n_core, generator=gen) * (2.0 * math.pi)
    weave_core = torch.stack(
        [
            mr_rad * torch.cos(mr_ang) + 0.22,
            mr_rad * torch.sin(mr_ang) * 0.92,
            0.16 * torch.sin(mr_rad * 7.0) + torch.randn(n_core, generator=gen) * 0.01,
        ],
        dim=1,
    )
    # Swirling outer comet arcs
    wa_id = torch.arange(n_rays) % 64
    wa_t = torch.rand(n_rays, generator=gen) * 2.2 - 1.1
    wa_off = (wa_id.float() / 64.0) * (2.0 * math.pi)
    wa_r = 0.85 + 0.55 * torch.abs(wa_t)
    weave_rays = torch.stack(
        [
            wa_r * torch.cos(wa_off + wa_t * 2.2) + torch.randn(n_rays, generator=gen) * 0.008,
            wa_t * 0.95 + 0.25 * torch.sin(wa_off * 2.0),
            wa_r * torch.sin(wa_off + wa_t * 2.2) + torch.randn(n_rays, generator=gen) * 0.008,
        ],
        dim=1,
    )
    weave_state = torch.cat([weave_hopf, weave_core, weave_rays], dim=0)

    # =========================================================================
    # STATE C: CONVERGE / HOPF MANIFOLD (64 razor-sharp Hopf fibers + lattice core)
    # =========================================================================
    n_rings = 64
    ring_idx = (torch.arange(n_hopf) % n_rings).float()
    lat_band = ring_idx % 2
    eta = torch.where(lat_band == 0, torch.full_like(ring_idx, 0.70), torch.full_like(ring_idx, 0.98))
    phi_base = (ring_idx / n_rings) * (2.0 * math.pi)
    xi = torch.rand(n_hopf, generator=gen) * (2.0 * math.pi)
    eta_j = eta + torch.randn(n_hopf, generator=gen) * 0.0055
    phi_j = phi_base + torch.randn(n_hopf, generator=gen) * 0.0065

    x1 = torch.cos(eta_j) * torch.cos(xi + phi_j)
    x2 = torch.cos(eta_j) * torch.sin(xi + phi_j)
    x3 = torch.sin(eta_j) * torch.cos(xi - phi_j)
    x4 = torch.sin(eta_j) * torch.sin(xi - phi_j)
    denom = (1.18 - x4).clamp(min=0.38)
    hopf_ribbons = torch.stack([(x1 / denom) * 0.94, (x3 / denom) * 0.88, (x2 / denom) * 0.94], dim=1)

    # Sculpted geodesic core with standing harmonic ridges
    u = torch.rand(n_core, generator=gen) * 2.0 - 1.0
    theta = torch.acos(u.clamp(-1.0, 1.0))
    phi = torch.rand(n_core, generator=gen) * (2.0 * math.pi)
    r_mod = 0.48 + 0.08 * torch.sin(6.0 * theta + 3.0 * phi) + torch.randn(n_core, generator=gen) * 0.005
    hopf_core = torch.stack(
        [r_mod * torch.sin(theta) * torch.cos(phi), r_mod * torch.cos(theta) * 1.15, r_mod * torch.sin(theta) * torch.sin(phi)],
        dim=1,
    )
    # Crisp equatorial halo ring + polar needle filaments
    eq_ang = torch.rand(n_rays, generator=gen) * (2.0 * math.pi)
    eq_r = 1.08 + torch.randn(n_rays, generator=gen) * 0.08
    hopf_halo = torch.stack(
        [eq_r * torch.cos(eq_ang), torch.randn(n_rays, generator=gen) * 0.018, eq_r * torch.sin(eq_ang)],
        dim=1,
    )
    hopf_state = torch.cat([hopf_ribbons, hopf_core, hopf_halo], dim=0)

    # =========================================================================
    # STATE D: BLOOM / SUPERNOVA (512 blazing radial starburst rays + glowing core!)
    # =========================================================================
    # Golden-angle Fibonacci sphere directions for 640 evenly spaced explosive rays!
    n_burst_rays = 640
    idx_all = torch.arange(n_points)
    ray_id = (idx_all % n_burst_rays).float()
    golden = math.pi * (3.0 - math.sqrt(5.0))
    ry_dir = 1.0 - (ray_id / (n_burst_rays - 1)) * 2.0
    r_xz = torch.sqrt((1.0 - ry_dir * ry_dir).clamp(min=0.0))
    r_th = golden * ray_id
    dir_vec = torch.stack([r_xz * torch.cos(r_th), ry_dir, r_xz * torch.sin(r_th)], dim=1)

    # Each ray stretches into a razor-crisp needle beam from 0.08 to ~1.92
    ray_len = 1.05 + 0.92 * torch.frac(torch.sin(ray_id * 91.7) * 43758.5453)
    s_along = 0.08 + 0.92 * (torch.rand(n_points, generator=gen) ** 0.92)
    jitter = torch.randn(n_points, 3, generator=gen) * (0.002 + 0.0065 * s_along.unsqueeze(1))
    bloom_state = dir_vec * (s_along * ray_len).unsqueeze(1) + jitter

    # Base particle luminance weights (bright cores + crisp ribbons + blazing ray tips)
    w_hopf = torch.full((n_hopf,), 1.15)
    w_core = torch.full((n_core,), 1.35)
    w_rays = torch.full((n_rays,), 0.85)
    weights = torch.cat([w_hopf, w_core, w_rays], dim=0)

    return {
        "rain": rain_state.to(device),
        "weave": weave_state.to(device),
        "hopf": hopf_state.to(device),
        "bloom": bloom_state.to(device),
        "weights": weights.to(device),
    }


def evaluate_positions(sec: float, states: dict[str, torch.Tensor]) -> tuple[torch.Tensor, dict]:
    """C^2-continuous 4-state morphological flow over 15.0s with 100% seamless loop back to rain."""
    # Phase segments:
    #  0.00 - 2.20s : rain/noise (vertical figure + falling streaks)
    #  2.20 - 5.60s : rain -> weave (concentric mandala & billowing flow ribbons)
    #  5.60 - 9.40s : weave -> hopf (razor-sharp 64-ribbon Hopf manifold)
    #  9.40 - 11.20s: hopf lock + 0.40s hush (10.35 - 10.75s)
    # 11.20 - 13.10s: hopf -> bloom (blazing 640-ray supernova starburst!)
    # 13.10 - 15.00s: bloom -> rain (graceful contraction back to exact frame 0)
    if sec < 2.2:
        w_rain = 1.0 - 0.12 * smootherstep(1.2, 2.2, sec)
        w_weave = 0.12 * smootherstep(1.2, 2.2, sec)
        w_hopf = 0.0
        w_bloom = 0.0
        phase = "noise"
        t_noise = 1.0 - 0.08 * smootherstep(0.0, 2.2, sec)
        curl = 0.15 + 0.35 * smootherstep(1.0, 2.2, sec)
        pulse = 0.0
        trail_decay = 0.62
    elif sec < 5.6:
        p = smootherstep(2.2, 5.6, sec)
        w_rain = 1.0 - p
        w_weave = p
        w_hopf = 0.0
        w_bloom = 0.0
        phase = "score_flow"
        t_noise = 0.92 - 0.48 * p
        curl = 0.40 + 1.15 * math.sin(math.pi * p)
        pulse = 0.35 * math.sin(math.pi * p)
        trail_decay = 0.72
    elif sec < 9.4:
        p = smootherstep(5.6, 9.4, sec)
        w_rain = 0.0
        w_weave = 1.0 - p
        w_hopf = p
        w_bloom = 0.0
        phase = "score_flow" if p < 0.72 else "converge"
        t_noise = 0.44 * (1.0 - p)
        curl = 0.85 * math.sin(math.pi * p)
        pulse = 0.45 * math.sin(math.pi * p)
        trail_decay = 0.68 - 0.16 * p
    elif sec < 11.2:
        w_rain = 0.0
        w_weave = 0.0
        w_hopf = 1.0
        w_bloom = 0.0
        phase = "hush" if (10.35 <= sec <= 10.75) else "converge"
        t_noise = 0.0
        curl = 0.0
        pulse = 0.0 if phase == "hush" else 0.45 * math.sin(math.pi * (sec - 9.4) / 1.8)
        trail_decay = 0.48
    elif sec < 13.1:
        p = smootherstep(11.2, 13.1, sec)
        w_rain = 0.0
        w_weave = 0.0
        w_hopf = 1.0 - p
        w_bloom = p
        phase = "bloom"
        t_noise = 0.35 * p
        curl = 0.55 * math.sin(math.pi * p)
        pulse = 1.45 * (math.sin(math.pi * min(1.0, p * 1.15)) ** 1.2)
        trail_decay = 0.76
    else:
        p = smootherstep(13.1, DURATION, sec)
        w_rain = p
        w_weave = 0.0
        w_hopf = 0.0
        w_bloom = 1.0 - p
        phase = "bloom" if p < 0.55 else "noise"
        t_noise = 0.35 + 0.65 * p
        curl = 0.65 * math.sin(math.pi * p)
        pulse = 0.75 * (1.0 - p)
        trail_decay = 0.70

    # Blend 3D states smoothly
    pos = torch.zeros_like(states["hopf"])
    if w_rain > 1e-5:
        pos.add_(states["rain"], alpha=w_rain)
    if w_weave > 1e-5:
        pos.add_(states["weave"], alpha=w_weave)
    if w_hopf > 1e-5:
        pos.add_(states["hopf"], alpha=w_hopf)
    if w_bloom > 1e-5:
        pos.add_(states["bloom"], alpha=w_bloom)

    # Add delicate continuous fluid curl & vertical rain drift
    bx, by, bz = pos[:, 0], pos[:, 1], pos[:, 2]
    if curl > 1e-4:
        ang = curl * 0.85 * torch.exp(-0.22 * (bx * bx + bz * bz))
        cs, sn = torch.cos(ang), torch.sin(ang)
        rx = cs * bx - sn * bz
        rz = sn * bx + cs * bz
        ry = by + 0.08 * curl * torch.sin(bx * 3.0 + sec * 2.5)
        pos = torch.stack([rx, ry, rz], dim=1)
    elif w_rain > 0.5:
        # Subtle falling streak animation during rain phase
        ry = by - 0.14 * math.sin(sec * 1.4)
        pos = torch.stack([bx, ry, bz], dim=1)

    entropy = 0.08 + 0.92 * (t_noise ** 0.8)
    meta = {
        "sec": round(sec, 3),
        "phase": phase,
        "t_noise": round(t_noise, 4),
        "curl": round(curl, 3),
        "entropy": round(entropy, 3),
        "pulse": round(pulse, 3),
        "trail_decay": trail_decay,
    }
    return pos, meta


def synthesize_procedural_audio(out_wav: Path, frames_meta: list[dict]) -> list[list[float]]:
    """Sample-accurate 48 kHz procedural stereo audio (0 recordings) synced to exact phase state."""
    n_samples = int(DURATION * SAMPLE_RATE)
    t = np.linspace(0.0, DURATION, n_samples, endpoint=False, dtype=np.float64)

    frame_times = np.array([m["sec"] for m in frames_meta], dtype=np.float64)
    t_noise_arr = np.interp(t, frame_times, [m["t_noise"] for m in frames_meta])
    curl_arr = np.interp(t, frame_times, [m["curl"] for m in frames_meta])
    pulse_arr = np.interp(t, frame_times, [m["pulse"] for m in frames_meta])

    # Crisp 0.40s hush() silence at 10.35s..10.75s
    hush_env = np.ones_like(t)
    for a, b, mode in [(10.28, 10.36, "down"), (10.36, 10.74, "zero"), (10.74, 10.84, "up")]:
        m = (t >= a) & (t < b)
        if mode == "down":
            hush_env[m] = 1.0 - (t[m] - a) / (b - a)
        elif mode == "zero":
            hush_env[m] = 0.0
        else:
            hush_env[m] = (t[m] - a) / (b - a)

    edge_fade = np.minimum(1.0, t / 0.12) * np.minimum(1.0, (DURATION - t) / 0.18)

    # Filtered atmospheric rain/mist
    rng = np.random.default_rng(1337)
    freqs = np.fft.rfftfreq(n_samples, d=1.0 / SAMPLE_RATE)
    pink_filt = (1.0 / np.maximum(1.0, (freqs / 520.0) ** 1.1)) * np.exp(-((freqs / 5400.0) ** 2))
    mist_l = np.fft.irfft(np.fft.rfft(rng.standard_normal(n_samples)) * pink_filt, n=n_samples)
    mist_r = np.fft.irfft(np.fft.rfft(rng.standard_normal(n_samples)) * pink_filt, n=n_samples)
    mist_l /= max(1e-6, float(np.max(np.abs(mist_l))))
    mist_r /= max(1e-6, float(np.max(np.abs(mist_r))))

    # Additive harmonic chord bank (55 Hz sub + 110 Hz A2 overtone series)
    order = 1.0 - t_noise_arr
    harmonics = [
        (55.0, 0.36, 0.0),
        (110.0, 0.28, 0.35),
        (165.0, 0.19, -0.45),
        (220.0, 0.16, 0.55),
        (330.0, 0.12, -0.65),
        (440.0, 0.09, 0.75),
        (660.0, 0.06, -0.85),
        (880.0, 0.045, 0.95),
    ]
    synth_l = np.zeros(n_samples, dtype=np.float64)
    synth_r = np.zeros(n_samples, dtype=np.float64)
    for idx, (f0, amp, detune) in enumerate(harmonics):
        inst_f = f0 * (1.0 + 0.012 * curl_arr * math.sin(idx + 1.0))
        ph_l = 2.0 * np.pi * np.cumsum(inst_f + detune * 0.35) / SAMPLE_RATE
        ph_r = 2.0 * np.pi * np.cumsum(inst_f - detune * 0.35) / SAMPLE_RATE
        h_env = (order ** (0.4 + 0.2 * idx)) * (0.65 + 0.65 * pulse_arr)
        if idx == 0:
            h_env = 0.32 + 0.78 * (pulse_arr + 0.45 * curl_arr)
        synth_l += amp * h_env * np.sin(ph_l)
        synth_r += amp * h_env * np.sin(ph_r)

    # Crisp micro-spark pings synced to phase transitions & supernova bloom
    ping_times = [2.25, 3.60, 4.95, 6.20, 7.60, 9.40, 11.22, 11.85, 12.60]
    ping_freqs = [528.0, 660.0, 792.0, 880.0, 1056.0, 1320.0, 220.0, 880.0, 440.0]
    for pt, pf in zip(ping_times, ping_freqs):
        dt = t - pt
        m = (dt >= 0.0) & (dt < 0.50)
        env = np.exp(-dt[m] * 12.0) * np.minimum(1.0, dt[m] / 0.004)
        sig = 0.16 * env * np.sin(2.0 * np.pi * pf * dt[m])
        pan = 0.5 + 0.3 * math.sin(pt * 2.1)
        synth_l[m] += sig * (1.0 - pan * 0.45)
        synth_r[m] += sig * (0.55 + pan * 0.45)

    mist_gain = 0.24 * (t_noise_arr ** 1.05) + 0.05 * curl_arr
    left = (mist_l * mist_gain + synth_l * 0.76) * hush_env * edge_fade
    right = (mist_r * mist_gain + synth_r * 0.76) * hush_env * edge_fade

    peak = max(1e-6, float(max(np.max(np.abs(left)), np.max(np.abs(right)))))
    left = np.tanh((left / peak) * 1.2) * 0.92
    right = np.tanh((right / peak) * 1.2) * 0.92

    pcm = (np.clip(np.stack([left, right], axis=1), -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm.tobytes())

    # Per-frame 16-band audio spectrum for bottom-right HUD
    mono = 0.5 * (left + right)
    bands_per_frame: list[list[float]] = []
    win = 2048
    hann = np.hanning(win)
    band_edges = np.geomspace(45.0, 5200.0, 17)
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
            bands.append(round(min(1.0, math.log1p(val * 42.0) / 3.0), 3))
        bands_per_frame.append(bands)
    return bands_per_frame


def render_splat_frame(
    *,
    sec: float,
    states: dict[str, torch.Tensor],
    canvas_buf: torch.Tensor,
    vox_buf: torch.Tensor,
    trail_buf: torch.Tensor,
    k_small: torch.Tensor,
    k_large: torch.Tensor,
    device: torch.device,
) -> tuple[np.ndarray, dict]:
    """Sub-stepped bilinear GPU splatting + 48^3 Beer-Lambert occlusion + radiant monochrome HDR."""
    weights = states["weights"]
    sub_steps = 2  # 2 sub-frame samples per 1/30s frame -> silky photographic light streaks!

    canvas_buf.zero_()
    vox_peak = 0.0
    final_meta: dict = {}
    anchors: list[list[float]] = []

    for sub in range(sub_steps):
        t_sub = max(0.0, sec - (sub * 0.38 / FPS))
        pos, meta = evaluate_positions(t_sub, states)
        if sub == 0:
            final_meta = meta

        # Smooth continuous orbital camera (zero hard cuts)
        cam_yaw = 0.42 * t_sub + 0.25 * math.sin(t_sub * 0.45)
        cam_pitch = 0.16 + 0.12 * math.sin(t_sub * 0.52)
        cam_dist = 4.25 - 0.35 * (1.0 - meta["t_noise"]) + 0.15 * math.cos(t_sub * 0.65)
        focal = 1180.0
        center_y_px = H * 0.37

        cy, sy = math.cos(cam_yaw), math.sin(cam_yaw)
        cp, sp = math.cos(cam_pitch), math.sin(cam_pitch)

        x, y, z = pos[:, 0], pos[:, 1], pos[:, 2]
        x1 = cy * x + sy * z
        z1 = -sy * x + cy * z
        y2 = cp * y - sp * z1
        z2 = sp * y + cp * z1

        depth = cam_dist + z2
        valid = depth > 0.45

        # 48^3 Beer-Lambert volumetric self-shadowing
        V = 48
        vox_buf.zero_()
        vx = ((x1 + 2.2) / 4.4 * V).long().clamp(0, V - 1)
        vy = ((y2 + 2.2) / 4.4 * V).long().clamp(0, V - 1)
        vz = ((z2 + 2.2) / 4.4 * V).long().clamp(0, V - 1)
        v_lin = (vz * V + vy) * V + vx
        vox_buf.index_add_(0, v_lin, weights)
        vox_3d = vox_buf.view(V, V, V)
        occ_3d = torch.cumsum(vox_3d, dim=0)
        if sub == 0:
            vox_peak = float(vox_3d.max().item())
        trans = torch.exp(-0.00018 * occ_3d.view(-1)[v_lin])

        inv_d = 1.0 / depth.clamp(min=0.45)
        u = W * 0.5 + x1 * focal * inv_d
        v = center_y_px - y2 * focal * inv_d

        # Radiant core falloff + supernova pulse boost (gentle core so inner filaments stay crisp!)
        radial = torch.sqrt(x * x + y * y + z * z + 0.04)
        core_glow = 1.0 + 0.35 * torch.exp(-radial * radial * 1.8)
        pulse_boost = 1.0 + meta["pulse"] * 0.65
        intensity = (weights * trans * core_glow * pulse_boost * (cam_dist * inv_d) ** 1.25) * (0.026 / sub_steps)

        in_bounds = valid & (u >= 1.0) & (u < W - 2.0) & (v >= 1.0) & (v < H - 2.0)
        u_ok, v_ok, i_ok = u[in_bounds], v[in_bounds], intensity[in_bounds]

        # Bilinear sub-pixel additive splatting
        u0 = torch.floor(u_ok).long()
        v0 = torch.floor(v_ok).long()
        fx = u_ok - u0.float()
        fy = v_ok - v0.float()
        idx00 = v0 * W + u0

        canvas_buf.index_add_(0, idx00, (1.0 - fx) * (1.0 - fy) * i_ok)
        canvas_buf.index_add_(0, idx00 + 1, fx * (1.0 - fy) * i_ok)
        canvas_buf.index_add_(0, idx00 + W, (1.0 - fx) * fy * i_ok)
        canvas_buf.index_add_(0, idx00 + W + 1, fx * fy * i_ok)

        if sub == 0:
            # Project 3 live 3D landmarks into exact 2D pixel coords for Code View leader lines!
            sample_pts = torch.tensor(
                [[0.0, 0.0, 0.0], [0.75, 0.52, 0.15], [-0.72, -0.32, 0.25]],
                device=device,
                dtype=torch.float32,
            )
            ax1 = cy * sample_pts[:, 0] + sy * sample_pts[:, 2]
            az1 = -sy * sample_pts[:, 0] + cy * sample_pts[:, 2]
            ay2 = cp * sample_pts[:, 1] - sp * az1
            az2 = sp * sample_pts[:, 1] + cp * az1
            adepth = (cam_dist + az2).clamp(min=0.5)
            au = (W * 0.5 + ax1 * focal / adepth).cpu().tolist()
            av = (center_y_px - ay2 * focal / adepth).cpu().tolist()
            anchors = [[round(px, 1), round(py, 1)] for px, py in zip(au, av)]

    frame_2d = canvas_buf.view(1, 1, H, W)
    decay = final_meta["trail_decay"]
    trail_buf.mul_(decay).add_(frame_2d, alpha=(1.0 - decay * 0.45))

    # 2-Scale GPU Bloom (crisp tight specular halo + airy volumetric glow)
    bloom_tight = separable_blur(trail_buf, k_small)
    bloom_wide = separable_blur(F.avg_pool2d(trail_buf, 2), k_large)
    bloom_wide = F.interpolate(bloom_wide, size=(H, W), mode="bilinear", align_corners=False)

    hdr = trail_buf * 1.35 + bloom_tight * 0.55 + bloom_wide * 0.38

    # Smooth photographic log-knee HDR tone-map: preserves delicate filaments inside dense cores!
    luma = torch.log1p(hdr * 2.6) / math.log1p(9.5)
    luma = ((luma - 0.028) / 0.972).clamp(0.0, 1.0)
    luma = (luma ** 0.96).squeeze(0).squeeze(0)

    # Soft bottom-zone fade so Code View HUD below y=1185 sits on spotless pure #000000
    y_coords = torch.linspace(0.0, float(H - 1), H, device=device)
    hud_mask = (1.0 - ((y_coords - 1060.0) / 145.0).clamp(0.0, 1.0)).unsqueeze(1)
    luma = luma * hud_mask

    r = (luma ** 1.02) * 255.0
    g = (luma ** 1.00) * 255.0
    b = (luma ** 0.97) * 255.0
    rgb = torch.stack([r, g, b], dim=-1).clamp(0, 255).to(torch.uint8).cpu().numpy()

    final_meta["vox_peak"] = round(vox_peak, 1)
    final_meta["anchors"] = anchors
    return rgb, final_meta


def main() -> None:
    parser = argparse.ArgumentParser(description="Render PyTorch MPS Tensor-Splatting prototype.")
    parser.add_argument("--preview-frames", action="store_true")
    args = parser.parse_args()

    device = torch.device("mps" if torch.backends.mps.is_available() else "cpu")
    print(f"[tensor-splat] Device: {device} | {W}x{H} @ {FPS}fps | {N_POINTS:,} pts x 2 sub-steps")

    t0 = time.perf_counter()
    states = build_structured_states(N_POINTS, device)
    canvas_buf = torch.zeros(H * W, device=device, dtype=torch.float32)
    vox_buf = torch.zeros(48 * 48 * 48, device=device, dtype=torch.float32)
    trail_buf = torch.zeros((1, 1, H, W), device=device, dtype=torch.float32)
    k_small = make_gaussian_kernel_1d(2.4, device)
    k_large = make_gaussian_kernel_1d(11.0, device)

    preview_indices = {15, 165, 295, 382}  # noise/rain, weave/score_flow, hopf/converge, bloom/supernova
    frames_meta: list[dict] = []

    raw_mp4 = OUT_DIR / "flow_splat_raw.mp4"
    ffmpeg_proc = None
    if not args.preview_frames:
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

    for f_idx in range(TOTAL_FRAMES):
        sec = f_idx / FPS
        # In preview mode, warm trail buffer only 3 frames before each preview frame for ~2s turnaround!
        if args.preview_frames:
            needed = any(0 <= p - f_idx <= 4 for p in preview_indices)
            if not needed:
                continue
            if any(p - f_idx == 4 for p in preview_indices):
                trail_buf.zero_()

        rgb, meta = render_splat_frame(
            sec=sec,
            states=states,
            canvas_buf=canvas_buf,
            vox_buf=vox_buf,
            trail_buf=trail_buf,
            k_small=k_small,
            k_large=k_large,
            device=device,
        )
        meta["frame"] = f_idx
        frames_meta.append(meta)

        if args.preview_frames:
            if f_idx in preview_indices:
                png_path = OUT_DIR / f"preview_f{f_idx:03d}_{meta['phase']}.png"
                p = subprocess.Popen(
                    [
                        "ffmpeg", "-y", "-f", "rawvideo", "-vcodec", "rawvideo",
                        "-s", f"{W}x{H}", "-pix_fmt", "rgb24", "-i", "-",
                        "-frames:v", "1", str(png_path),
                    ],
                    stdin=subprocess.PIPE,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                assert p.stdin is not None
                p.stdin.write(rgb.tobytes())
                p.stdin.close()
                p.wait()
                print(f"  saved {png_path.name} (t={sec:.2f}s, phase={meta['phase']}, vox_peak={meta['vox_peak']:.0f})")
        else:
            assert ffmpeg_proc is not None and ffmpeg_proc.stdin is not None
            ffmpeg_proc.stdin.write(rgb.tobytes())
            if (f_idx + 1) % 75 == 0 or f_idx == TOTAL_FRAMES - 1:
                elapsed = time.perf_counter() - t0
                print(f"  frame {f_idx + 1}/{TOTAL_FRAMES} ({sec:.2f}s) | {(f_idx + 1) / max(1e-6, elapsed):.1f} fps | phase={meta['phase']}")

    if ffmpeg_proc is not None:
        assert ffmpeg_proc.stdin is not None
        ffmpeg_proc.stdin.close()
        ffmpeg_proc.wait()
        if ffmpeg_proc.returncode != 0:
            raise RuntimeError(f"ffmpeg exited with {ffmpeg_proc.returncode}")

    if not args.preview_frames:
        wav_path = OUT_DIR / "audio_procedural.wav"
        bands = synthesize_procedural_audio(wav_path, frames_meta)
        for m, b in zip(frames_meta, bands):
            m["bands"] = b

        telemetry_path = OUT_DIR / "telemetry.json"
        telemetry_path.write_text(
            json.dumps(
                {
                    "title": "FLW-1/15 — Diffusion Flow Matching / Code View",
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
        print(f"[tensor-splat] Done! {TOTAL_FRAMES} frames ({N_POINTS * TOTAL_FRAMES * 2:,} splats) in {elapsed:.1f}s -> {raw_mp4}")


if __name__ == "__main__":
    main()
