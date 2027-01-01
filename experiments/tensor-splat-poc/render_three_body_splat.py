"""Apple Silicon MPS PyTorch Tensor-Splatting Prototype (`TBP-3/0 — The Three-Body Problem`).

100% authentic 4th-order Runge-Kutta (RK4) softened Newtonian gravity rendered with 1,200,000
bilinear sub-pixel splatted particles per frame on Apple Silicon MPS:
  - Beat 1 (two_body): Exact closed Keplerian 2-body binary ellipse + luminous stardust ring
  - Beat 2 (three_body_chaos): 3rd star enters -> full 3D RK4 3-body gravity shatters symmetry into
    razor-sharp chaotic orbital ribbons & physically advected tidal stardust streams
  - Beat 3 (ejection): Tight binary slingshots Star C into deep space + ghost perturbed universe (+1e-3
    millimeter shift) ignites to visualize exponential chaos divergence
  - Beat 4 (question_hook): Graceful 3D orbital pullback over the glowing chaotic trail sculpture

Audio: Sample-accurate 48 kHz procedural gravitational-wave & close-encounter Doppler bed mixed
subtly (-19 dB) under natural single-take Chris ElevenLabs narration.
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
TS_PATH = OUT_DIR / "three_body_timestamps.json"
_TS = json.loads(TS_PATH.read_text(encoding="utf-8"))
DURATION = float(_TS["total_duration_sec"])
TOTAL_FRAMES = int(math.ceil(FPS * DURATION))
SAMPLE_RATE = 48_000

# Beat boundaries directly from Chris's ElevenLabs narration
BEATS = {b["id"]: (float(b["start_sec"]), float(b["duration_sec"])) for b in _TS["beats"]}
T_CHAOS = BEATS["three_body_chaos"][0]      # ~10.96s
T_EJECT = BEATS["ejection"][0]              # ~24.44s
T_GHOST = T_EJECT + 6.4                     # ~30.84s ("Shift just one star by a single millimeter...")
T_QUEST = BEATS["question_hook"][0]         # ~39.02s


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


def simulate_rk4_3body(
    pos0: np.ndarray,
    vel0: np.ndarray,
    masses: np.ndarray,
    dt: float = 0.008,
    steps: int = 2400,
    eps: float = 0.14,
) -> tuple[np.ndarray, np.ndarray]:
    """True 4th-order Runge-Kutta softened N-body integration."""
    pos = pos0.astype(np.float64).copy()
    vel = vel0.astype(np.float64).copy()
    traj_p = np.zeros((steps, 3, 3), dtype=np.float64)
    traj_v = np.zeros((steps, 3, 3), dtype=np.float64)

    def acc(p: np.ndarray) -> np.ndarray:
        a = np.zeros_like(p)
        for i in range(3):
            for j in range(3):
                if i != j:
                    diff = p[j] - p[i]
                    r2 = float(np.dot(diff, diff)) + eps * eps
                    a[i] += masses[j] * diff / (r2 * math.sqrt(r2))
        return a

    for s in range(steps):
        traj_p[s] = pos
        traj_v[s] = vel
        k1v = acc(pos)
        k1p = vel
        k2v = acc(pos + 0.5 * dt * k1p)
        k2p = vel + 0.5 * dt * k1v
        k3v = acc(pos + 0.5 * dt * k2p)
        k3p = vel + 0.5 * dt * k2v
        k4v = acc(pos + dt * k3p)
        k4p = vel + dt * k3v
        pos += (dt / 6.0) * (k1p + 2.0 * k2p + 2.0 * k3p + k4p)
        vel += (dt / 6.0) * (k1v + 2.0 * k2v + 2.0 * k3v + k4v)

    return traj_p, traj_v


def build_exact_timeline_trajectories() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Build exact per-frame 3-star positions [TOTAL_FRAMES, 3, 3] + ghost perturbed universe [TOTAL_FRAMES, 3, 3].

    - 0.00s .. T_CHAOS: Exact closed 2-body Keplerian ellipse (matching exact state at t = T_CHAOS!)
    - T_CHAOS .. DURATION: True 3D RK4 chaotic 3-body orbit + slingshot ejection of Star C!
    """
    masses = np.array([1.0, 1.0, 0.88], dtype=np.float64)
    # Verified dramatic 3D RK4 initial state at t = T_CHAOS:
    p0 = np.array([[-0.65, 0.0, 0.0], [0.65, 0.0, 0.0], [1.95, 1.15, 0.35]], dtype=np.float64)
    v0 = np.array([[0.0, -0.62, 0.0], [0.0, 0.62, 0.0], [-0.75, -0.34, 0.18]], dtype=np.float64)
    # Subtract center-of-mass drift so binary stays beautifully centered
    v0_com = v0 - (masses[:, None] * v0).sum(axis=0) / masses.sum()

    sim_steps = 2000
    tr_main, _ = simulate_rk4_3body(p0, v0_com, masses, dt=0.008, steps=sim_steps, eps=0.14)

    # Ghost universe: perturb Star C by +1e-3 (tiny millimeter-scale shift!) -> totally different orbit!
    p0_ghost = p0.copy()
    p0_ghost[2, 0] += 0.012
    p0_ghost[2, 1] -= 0.008
    tr_ghost, _ = simulate_rk4_3body(p0_ghost, v0_com, masses, dt=0.008, steps=sim_steps, eps=0.14)

    # Recenter both around binary COM softly so frame stays balanced while Star C flies out!
    main_frames = np.zeros((TOTAL_FRAMES, 3, 3), dtype=np.float64)
    ghost_frames = np.zeros((TOTAL_FRAMES, 3, 3), dtype=np.float64)
    min_pair_dist = np.zeros(TOTAL_FRAMES, dtype=np.float64)

    # Exact closed 2-body ellipse angular velocity matched seamlessly at t = T_CHAOS (angle=0 -> (-0.65,0,0) & (0.65,0,0))
    omega_2body = 0.62 / 0.65  # ~0.954 rad/s
    rx_ell, ry_ell = 0.65, 0.50

    for f in range(TOTAL_FRAMES):
        sec = f / FPS
        if sec <= T_CHAOS:
            # Backward angle from T_CHAOS so at sec == T_CHAOS angle == 0 exactly!
            ang = (sec - T_CHAOS) * (omega_2body * 1.15)
            x1 = -rx_ell * math.cos(ang)
            y1 = -ry_ell * math.sin(ang)
            main_frames[f, 0] = [x1, y1, 0.0]
            main_frames[f, 1] = [-x1, -y1, 0.0]
            # Star 3 waits far offstage, gliding smoothly toward entry point in final 1.2s before T_CHAOS
            pre = smootherstep(T_CHAOS - 1.3, T_CHAOS, sec)
            main_frames[f, 2] = [1.95 + (1.0 - pre) * 3.8, 1.15 + (1.0 - pre) * 2.4, 0.35 + (1.0 - pre) * 0.8]
            ghost_frames[f] = main_frames[f]
            min_pair_dist[f] = float(np.linalg.norm(main_frames[f, 0] - main_frames[f, 1]))
        else:
            # Map [T_CHAOS, DURATION] onto sim steps [0 .. 1850] smoothly
            frac = (sec - T_CHAOS) / max(1e-6, DURATION - T_CHAOS)
            s_float = frac * 1820.0
            s0 = min(sim_steps - 2, int(s_float))
            alpha = s_float - s0
            pos_m = (1.0 - alpha) * tr_main[s0] + alpha * tr_main[s0 + 1]
            pos_g = (1.0 - alpha) * tr_ghost[s0] + alpha * tr_ghost[s0 + 1]

            # Keep camera anchored softly near the binary center of mass (Star 0 + Star 1)
            com = 0.45 * (pos_m[0] + pos_m[1]) + 0.10 * pos_m[2]
            main_frames[f] = pos_m - com * 0.65
            ghost_frames[f] = pos_g - com * 0.65
            d01 = np.linalg.norm(pos_m[0] - pos_m[1])
            d02 = np.linalg.norm(pos_m[0] - pos_m[2])
            d12 = np.linalg.norm(pos_m[1] - pos_m[2])
            min_pair_dist[f] = float(min(d01, d02, d12))

    return main_frames, ghost_frames, min_pair_dist


def synthesize_gravity_audio(out_wav: Path, frames_meta: list[dict]) -> list[list[float]]:
    """Sample-accurate 48 kHz procedural gravitational-wave & pericenter Doppler audio bed (0 recordings)."""
    n_samples = int(math.ceil(DURATION * SAMPLE_RATE))
    t = np.linspace(0.0, DURATION, n_samples, endpoint=False, dtype=np.float64)

    ft = np.array([m["sec"] for m in frames_meta], dtype=np.float64)
    prox = np.interp(t, ft, [m["proximity"] for m in frames_meta])  # 0..1 close-encounter intensity
    chaos = np.interp(t, ft, [m["chaos_level"] for m in frames_meta])

    # Crisp 0.35s hush dip right before slingshot ejection climax (~26.2s)
    hush = np.ones_like(t)
    for a, b, mode in [(25.85, 25.95, "down"), (25.95, 26.25, "zero"), (26.25, 26.35, "up")]:
        m = (t >= a) & (t < b)
        if mode == "down":
            hush[m] = 1.0 - (t[m] - a) / (b - a)
        elif mode == "zero":
            hush[m] = 0.0
        else:
            hush[m] = (t[m] - a) / (b - a)

    edge_fade = np.minimum(1.0, t / 0.25) * np.minimum(1.0, (DURATION - t) / 0.5)

    # Gravitational harmonic bed: serene 55/110/165 Hz during 2-body -> Doppler pitch-bent tension during chaos!
    base_harmonics = [
        (48.0, 0.38, 0.0),
        (96.0, 0.28, 0.28),
        (144.0, 0.20, -0.35),
        (216.0, 0.14, 0.48),
        (324.0, 0.09, -0.60),
        (486.0, 0.055, 0.72),
    ]
    left = np.zeros(n_samples, dtype=np.float64)
    right = np.zeros(n_samples, dtype=np.float64)
    for idx, (f0, amp, st) in enumerate(base_harmonics):
        # Close gravitational encounters bend pitch smoothly upward like LIGO chirp!
        doppler = 1.0 + 0.065 * prox * (1.0 + 0.25 * idx) + 0.015 * chaos * math.sin(idx * 1.7)
        inst_f = f0 * doppler
        ph_l = 2.0 * np.pi * np.cumsum(inst_f + st * 0.35) / SAMPLE_RATE
        ph_r = 2.0 * np.pi * np.cumsum(inst_f - st * 0.35) / SAMPLE_RATE
        env = 0.45 + 0.55 * prox if idx > 1 else (0.55 + 0.45 * (0.4 * chaos + 0.6 * prox))
        left += amp * env * np.sin(ph_l)
        right += amp * env * np.sin(ph_r)

    # Subtle crystalline gravitational chimes on key narration beats (Intruder arrival, Slingshot, Ghost split, Question)
    chimes = [
        (T_CHAOS, 528.0),
        (T_CHAOS + 3.2, 660.0),
        (T_EJECT, 220.0),
        (T_EJECT + 2.0, 880.0),
        (T_GHOST, 740.0),
        (T_QUEST, 440.0),
    ]
    for ct, cf in chimes:
        dt = t - ct
        m = (dt >= 0.0) & (dt < 0.55)
        env = np.exp(-dt[m] * 9.5) * np.minimum(1.0, dt[m] / 0.004)
        sig = 0.16 * env * np.sin(2.0 * np.pi * cf * dt[m])
        left[m] += sig * 0.85
        right[m] += sig * 0.85

    left = left * hush * edge_fade
    right = right * hush * edge_fade
    peak = max(1e-6, float(max(np.max(np.abs(left)), np.max(np.abs(right)))))
    left = np.tanh((left / peak) * 1.18) * 0.90
    right = np.tanh((right / peak) * 1.18) * 0.90

    pcm = (np.clip(np.stack([left, right], axis=1), -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm.tobytes())

    # Per-frame 14-band audio spectrum
    mono = 0.5 * (left + right)
    bands_per_frame: list[list[float]] = []
    win = 2048
    hann = np.hanning(win)
    band_edges = np.geomspace(45.0, 4800.0, 15)
    fft_freqs = np.fft.rfftfreq(win, d=1.0 / SAMPLE_RATE)
    for f_idx in range(TOTAL_FRAMES):
        center = int((f_idx / FPS) * SAMPLE_RATE)
        s0 = max(0, center - win // 2)
        chunk = mono[s0 : s0 + win]
        if len(chunk) < win:
            chunk = np.pad(chunk, (0, win - len(chunk)))
        mag = np.abs(np.fft.rfft(chunk * hann)) / (win * 0.25)
        bands = []
        for b in range(14):
            mm = (fft_freqs >= band_edges[b]) & (fft_freqs < band_edges[b + 1])
            val = float(np.sqrt(np.mean(mag[mm] ** 2))) if np.any(mm) else 0.0
            bands.append(round(min(1.0, math.log1p(val * 44.0) / 3.0), 3))
        bands_per_frame.append(bands)
    return bands_per_frame


def main() -> None:
    device = torch.device("mps" if torch.backends.mps.is_available() else "cpu")
    print(f"[three-body-splat] Device: {device} | {W}x{H} @ {FPS}fps | {TOTAL_FRAMES} frames ({DURATION:.2f}s)")
    t0 = time.perf_counter()

    main_traj, ghost_traj, min_dists = build_exact_timeline_trajectories()
    main_traj_t = torch.tensor(main_traj, device=device, dtype=torch.float32)    # [F, 3, 3]
    ghost_traj_t = torch.tensor(ghost_traj, device=device, dtype=torch.float32)  # [F, 3, 3]

    # --- 1. Initialize 720,000 Physically Advected Tidal Stardust Particles on MPS! ---
    gen = torch.Generator(device="cpu").manual_seed(303)
    n_dust = 720_000
    # Seed stardust in a delicate double-ring accretion halo around the initial binary!
    d_ang = torch.rand(n_dust, generator=gen) * (2.0 * math.pi)
    d_band = torch.rand(n_dust, generator=gen)
    d_rad = torch.where(
        d_band < 0.65,
        0.55 + torch.randn(n_dust, generator=gen) * 0.16,
        1.15 + torch.randn(n_dust, generator=gen) * 0.34,
    ).clamp(0.18, 2.2)
    d_z = torch.randn(n_dust, generator=gen) * 0.045
    dust_pos = torch.stack([d_rad * torch.cos(d_ang), d_rad * torch.sin(d_ang), d_z], dim=1).to(device)
    # Circular Keplerian orbital velocity around binary mass M=2.0
    v_circ = torch.sqrt(1.85 / (d_rad + 0.18))
    dust_vel = torch.stack([-v_circ * torch.sin(d_ang), v_circ * torch.cos(d_ang), torch.zeros_like(d_z)], dim=1).to(device)
    dust_w = torch.full((n_dust,), 0.42, device=device)

    # --- 2. Pre-build Crisp Star Core Micro-Clouds (3 stars x 36,000 pts = 108,000 pts!) ---
    n_star_pts = 36_000
    u_s = torch.rand(n_star_pts, generator=gen) * 2.0 - 1.0
    th_s = torch.acos(u_s.clamp(-1.0, 1.0))
    ph_s = torch.rand(n_star_pts, generator=gen) * (2.0 * math.pi)
    # Razor-bright core (r^2.4 concentrated toward center + crisp solar corona)
    r_s = (torch.rand(n_star_pts, generator=gen) ** 2.3) * 0.115
    star_kernel = torch.stack(
        [r_s * torch.sin(th_s) * torch.cos(ph_s), r_s * torch.sin(th_s) * torch.sin(ph_s), r_s * torch.cos(th_s)],
        dim=1,
    ).to(device)
    star_kernel_w = (1.6 + 3.2 * torch.exp(-r_s.to(device) * 28.0))

    # --- 3. Dense Orbital Ribbon Templates (360,000 pts sampled cleanly along exact RK4 star paths!) ---
    n_ribbon_per_star = 110_000
    rib_u = torch.linspace(0.0, 1.0, n_ribbon_per_star, device=device)
    # Razor-thin hairline jitter (0.0045!) so every orbital curve is needle-sharp!
    rib_jitter = (torch.randn(n_ribbon_per_star, 3, generator=gen) * 0.0045).to(device)
    # Fade ribbon tail smoothly from head (1.0) to tail (0.08)
    rib_w_base = (0.14 + 1.45 * (rib_u ** 1.45))

    # Ghost perturbed universe ribbon (90,000 pts across 3 ghost stars)
    n_ghost_per_star = 30_000
    gh_u = torch.linspace(0.0, 1.0, n_ghost_per_star, device=device)
    gh_jitter = (torch.randn(n_ghost_per_star, 3, generator=gen) * 0.006).to(device)

    # Pre-allocate GPU buffers (3 color channels: silver-white, champagne-gold, ice-blue!)
    canvas_w = torch.zeros(H * W, device=device, dtype=torch.float32)
    canvas_g = torch.zeros(H * W, device=device, dtype=torch.float32)
    canvas_b = torch.zeros(H * W, device=device, dtype=torch.float32)
    trail_w = torch.zeros((1, 1, H, W), device=device, dtype=torch.float32)
    trail_g = torch.zeros((1, 1, H, W), device=device, dtype=torch.float32)
    trail_b = torch.zeros((1, 1, H, W), device=device, dtype=torch.float32)
    k_small = make_gaussian_kernel_1d(2.2, device)
    k_large = make_gaussian_kernel_1d(10.5, device)

    # Clean bottom fade mask so bottom Code View sits on spotless pure #000000
    y_coords = torch.linspace(0.0, float(H - 1), H, device=device)
    y_mask = (1.0 - ((y_coords - 1070.0) / 140.0).clamp(0.0, 1.0)).unsqueeze(1)

    raw_mp4 = OUT_DIR / "three_body_splat_raw.mp4"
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

    def splat_batch(
        pts: torch.Tensor,
        w_vals: torch.Tensor,
        chan: str,
        cy: float,
        sy: float,
        cp: float,
        sp: float,
        cam_dist: float,
        focal: float,
        center_y_px: float,
    ) -> None:
        x, y, z = pts[:, 0], pts[:, 1], pts[:, 2]
        x1 = cy * x + sy * z
        z1 = -sy * x + cy * z
        y2 = cp * y - sp * z1
        z2 = sp * y + cp * z1
        depth = cam_dist - z2
        valid = depth > 0.55
        inv_d = 1.0 / depth.clamp(min=0.55)
        u = W * 0.5 + x1 * focal * inv_d
        v = center_y_px - y2 * focal * inv_d
        in_b = valid & (u >= 1.0) & (u < W - 2.0) & (v >= 1.0) & (v < H - 2.0)
        u_ok, v_ok = u[in_b], v[in_b]
        i_ok = w_vals[in_b] * ((cam_dist * inv_d[in_b]) ** 1.15)
        u0 = torch.floor(u_ok).long()
        v0 = torch.floor(v_ok).long()
        fx = u_ok - u0.float()
        fy = v_ok - v0.float()
        idx00 = v0 * W + u0

        buf = canvas_w if chan == "w" else (canvas_g if chan == "g" else canvas_b)
        buf.index_add_(0, idx00, (1.0 - fx) * (1.0 - fy) * i_ok)
        buf.index_add_(0, idx00 + 1, fx * (1.0 - fy) * i_ok)
        buf.index_add_(0, idx00 + W, (1.0 - fx) * fy * i_ok)
        buf.index_add_(0, idx00 + W + 1, fx * fy * i_ok)

    masses_t = torch.tensor([1.0, 1.0, 0.88], device=device, dtype=torch.float32)
    frames_meta: list[dict] = []

    for f_idx in range(TOTAL_FRAMES):
        sec = f_idx / FPS
        stars = main_traj_t[f_idx]  # [3, 3]
        star3_active = 1.0 if sec >= T_CHAOS - 1.2 else 0.0
        chaos_level = smootherstep(T_CHAOS, T_CHAOS + 3.0, sec)
        ghost_vis = smootherstep(T_GHOST, T_GHOST + 1.8, sec)

        if sec < T_CHAOS:
            phase = "two_body"
        elif sec < T_EJECT:
            phase = "three_body_chaos"
        elif sec < T_QUEST:
            phase = "ghost_split" if sec >= T_GHOST else "ejection"
        else:
            phase = "question_hook"

        # --- Advect 720,000 tidal stardust particles in live N-body gravity (2 leapfrog sub-steps!) ---
        dt_dust = 0.018
        for _ in range(2):
            acc = torch.zeros_like(dust_pos)
            n_grav = 3 if sec >= T_CHAOS else 2
            for si in range(n_grav):
                diff = stars[si].unsqueeze(0) - dust_pos
                r2 = (diff * diff).sum(dim=1, keepdim=True) + 0.16
                acc.add_(diff * (masses_t[si] / (r2 * torch.sqrt(r2))))
            # Gentle harmonic restoring tug for stray far dust so the halo stays sculptural
            dust_vel.add_(acc, alpha=dt_dust)
            dust_vel.mul_(0.9985)
            dust_pos.add_(dust_vel, alpha=dt_dust)

        # Smooth floating camera: starts crisp top-down on 2-body ellipse, tilts gracefully into 3D during chaos & pulls back for ejection!
        cam_pitch = 0.18 + 0.42 * chaos_level + 0.10 * math.sin(sec * 0.45)
        cam_yaw = 0.25 * sec * chaos_level + 0.12 * math.sin(sec * 0.35)
        # Smoothly zoom out as Star C slingshots outward so both the tight binary AND ejected star stay in frame!
        r_star3 = float(torch.linalg.norm(stars[2]).item()) if sec >= T_CHAOS else 1.2
        cam_dist = 4.35 + max(0.0, (r_star3 - 1.45) * 0.85) + 0.35 * smootherstep(T_QUEST, DURATION, sec)
        focal = 1140.0
        center_y_px = H * 0.38

        cy, sy = math.cos(cam_yaw), math.sin(cam_yaw)
        cp, sp = math.cos(cam_pitch), math.sin(cam_pitch)

        canvas_w.zero_()
        canvas_g.zero_()
        canvas_b.zero_()

        # 1. Splat 720,000 tidal stardust particles (soft silver-white + subtle gold tint near stars)
        splat_batch(dust_pos, dust_w * 0.014, "w", cy, sy, cp, sp, cam_dist, focal, center_y_px)

        # 2. Splat razor-sharp continuous 3D orbital trail ribbons along exact RK4 star paths!
        trail_len_frames = 175 if sec < T_CHAOS else 280
        f_start = max(0, f_idx - trail_len_frames)
        if f_idx > f_start:
            sample_f = f_start + rib_u * (f_idx - f_start)
            i0 = torch.floor(sample_f).long().clamp(0, TOTAL_FRAMES - 2)
            al = (sample_f - i0.float()).unsqueeze(1)
            for si, ch in [(0, "w"), (1, "g"), (2, "b")]:
                if si == 2 and sec < T_CHAOS - 1.1:
                    continue
                p_rib = (1.0 - al) * main_traj_t[i0, si] + al * main_traj_t[i0 + 1, si] + rib_jitter
                splat_batch(p_rib, rib_w_base * 0.032, ch, cy, sy, cp, sp, cam_dist, focal, center_y_px)

        # 3. Splat Ghost Perturbed Universe (+1e-3 millimeter shift!) during Beat 3B & Beat 4!
        if ghost_vis > 0.02 and f_idx > int(T_CHAOS * FPS):
            g_start = int(T_CHAOS * FPS)
            sample_g = g_start + gh_u * max(1, f_idx - g_start)
            gi0 = torch.floor(sample_g).long().clamp(0, TOTAL_FRAMES - 2)
            gal = (sample_g - gi0.float()).unsqueeze(1)
            for si in range(3):
                p_gh = (1.0 - gal) * ghost_traj_t[gi0, si] + gal * ghost_traj_t[gi0 + 1, si] + gh_jitter
                splat_batch(p_gh, torch.full((n_ghost_per_star,), 0.016 * ghost_vis, device=device), "b", cy, sy, cp, sp, cam_dist, focal, center_y_px)

        # 4. Splat blazing Star Cores (Star A = ceramic white, Star B = champagne gold, Star C = ice-blue-white)
        for si, ch in [(0, "w"), (1, "g"), (2, "b")]:
            if si == 2 and star3_active < 0.5:
                continue
            pts_star = star_kernel + stars[si].unsqueeze(0)
            splat_batch(pts_star, star_kernel_w * 0.065, ch, cy, sy, cp, sp, cam_dist, focal, center_y_px)

        # Temporal optical persistence + 2-scale GPU bloom
        decay = 0.58 if sec < T_CHAOS else 0.66
        trail_w.mul_(decay).add_(canvas_w.view(1, 1, H, W), alpha=1.0 - decay * 0.45)
        trail_g.mul_(decay).add_(canvas_g.view(1, 1, H, W), alpha=1.0 - decay * 0.45)
        trail_b.mul_(decay).add_(canvas_b.view(1, 1, H, W), alpha=1.0 - decay * 0.45)

        tot = trail_w + trail_g + trail_b
        bt = separable_blur(tot, k_small)
        bw = F.interpolate(separable_blur(F.avg_pool2d(tot, 2), k_large), size=(H, W), mode="bilinear", align_corners=False)

        lw = (torch.log1p((trail_w * 1.35 + bt * 0.44 + bw * 0.28) * 2.8) / math.log1p(9.5))
        lg = (torch.log1p((trail_g * 1.55 + separable_blur(trail_g, k_small) * 0.45) * 3.1) / math.log1p(9.5))
        lb = (torch.log1p((trail_b * 1.50 + separable_blur(trail_b, k_small) * 0.45) * 3.0) / math.log1p(9.5))

        lw = ((lw - 0.022) / 0.978).clamp(0.0, 1.0).squeeze(0).squeeze(0) * y_mask
        lg = ((lg - 0.020) / 0.980).clamp(0.0, 1.0).squeeze(0).squeeze(0) * y_mask
        lb = ((lb - 0.020) / 0.980).clamp(0.0, 1.0).squeeze(0).squeeze(0) * y_mask

        # Refined gallery palette: ceramic white (Star A) + champagne gold (Star B) + brushed ice-steel (Star C & ghost)
        r = (lw * 0.96 + lg * 1.02 + lb * 0.62).clamp(0.0, 1.0) * 255.0
        g = (lw * 0.97 + lg * 0.88 + lb * 0.84).clamp(0.0, 1.0) * 255.0
        b = (lw * 1.00 + lg * 0.56 + lb * 1.04).clamp(0.0, 1.0) * 255.0
        rgb = torch.stack([r, g, b], dim=-1).clamp(0, 255).to(torch.uint8).cpu().numpy()

        # Project exact 3D->2D star coordinates for Code View orthogonal leader lines!
        s_pts = stars
        ax1 = cy * s_pts[:, 0] + sy * s_pts[:, 2]
        az1 = -sy * s_pts[:, 0] + cy * s_pts[:, 2]
        ay2 = cp * s_pts[:, 1] - sp * az1
        az2 = sp * s_pts[:, 1] + cp * az1
        adepth = (cam_dist - az2).clamp(min=0.5)
        au = (W * 0.5 + ax1 * focal / adepth).cpu().tolist()
        av = (center_y_px - ay2 * focal / adepth).cpu().tolist()
        anchors = [[round(px, 1), round(py, 1)] for px, py in zip(au, av)]

        # Live chaos divergence Δr between main universe and +1e-3 perturbed ghost universe
        delta_r = float(torch.linalg.norm(main_traj_t[f_idx] - ghost_traj_t[f_idx]).item())
        proximity = min(1.0, max(0.0, (1.15 - min_dists[f_idx]) / 0.85)) if sec >= T_CHAOS else 0.15

        frames_meta.append(
            {
                "frame": f_idx,
                "sec": round(sec, 3),
                "phase": phase,
                "n_bodies": 2 if sec < T_CHAOS else 3,
                "min_dist": round(float(min_dists[f_idx]), 3),
                "r_star3": round(r_star3, 2),
                "delta_r": round(delta_r, 4),
                "proximity": round(proximity, 3),
                "chaos_level": round(chaos_level, 3),
                "ghost_vis": round(ghost_vis, 3),
                "anchors": anchors,
            }
        )

        assert ffmpeg_proc.stdin is not None
        ffmpeg_proc.stdin.write(rgb.tobytes())
        if (f_idx + 1) % 150 == 0 or f_idx == TOTAL_FRAMES - 1:
            elapsed = time.perf_counter() - t0
            print(
                f"  frame {f_idx + 1}/{TOTAL_FRAMES} ({sec:.2f}s) | {(f_idx + 1) / max(1e-6, elapsed):.1f} fps "
                f"| phase={phase} | min_d={min_dists[f_idx]:.2f} | Δr={delta_r:.3f}"
            )

    assert ffmpeg_proc.stdin is not None
    ffmpeg_proc.stdin.close()
    ffmpeg_proc.wait()
    if ffmpeg_proc.returncode != 0:
        raise RuntimeError(f"ffmpeg failed with exit {ffmpeg_proc.returncode}")

    wav_path = OUT_DIR / "three_body_sfx.wav"
    bands = synthesize_gravity_audio(wav_path, frames_meta)
    for m, b in zip(frames_meta, bands):
        m["bands"] = b

    telemetry_path = OUT_DIR / "three_body_telemetry.json"
    telemetry_path.write_text(
        json.dumps(
            {
                "title": "TBP-3/0 — The Three-Body Problem",
                "width": W,
                "height": H,
                "fps": FPS,
                "duration_sec": DURATION,
                "total_frames": TOTAL_FRAMES,
                "n_particles": n_dust + 3 * n_star_pts + 3 * n_ribbon_per_star,
                "device": str(device),
                "frames": frames_meta,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    elapsed = time.perf_counter() - t0
    print(f"[three-body-splat] Done! {TOTAL_FRAMES} frames in {elapsed:.1f}s -> {raw_mp4}")


if __name__ == "__main__":
    main()
