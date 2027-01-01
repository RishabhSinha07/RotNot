"""Procedural 48 kHz Motion-Graphics Foley SFX Generator for RotNot `kinetic-visual` reels.

Generates subtle, crisp, frame-accurate motion SFX (`whoosh`, `pop`, `click`, `slam`, `sparkle`, `chime`)
synced directly to shot transitions and visual impact moments, mixed cleanly under ElevenLabs voiceover
so every cut, stamp slam, and cursor explosion feels tactile and alive.

Usage:
  uv run python tools/web-renderer/synth_motion_sfx.py \
    --cues path/to/sfx_cues.json \
    --duration 55.0 \
    --out path/to/sfx.wav
"""

from __future__ import annotations

import argparse
import json
import math
import wave
from pathlib import Path

import numpy as np

SR = 48000


def _rng(seed: int) -> np.random.Generator:
    return np.random.default_rng(seed)


def make_whoosh(dur: float = 0.28, amp: float = 0.24, seed: int = 1) -> np.ndarray:
    """Airy bandpass-swept transition whoosh."""
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    noise = _rng(seed).standard_normal(n)
    # Soft bell envelope
    env = np.sin(np.pi * (t / dur)) ** 1.6
    # Simple resonant sweep via modulated sine + smoothed noise
    freq = 220.0 + 780.0 * (t / dur)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    tone = 0.28 * np.sin(phase)
    # Moving average low-pass on noise to soften harshness
    kernel = np.ones(18) / 18.0
    soft_noise = np.convolve(noise, kernel, mode="same")
    return (soft_noise * 0.85 + tone) * env * amp


def make_pop(dur: float = 0.085, f0: float = 340.0, f1: float = 760.0, amp: float = 0.28) -> np.ndarray:
    """Clean tactile UI pop tick."""
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    freq = f0 + (f1 - f0) * np.exp(-t * 36.0)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    env = np.exp(-t * 42.0) * (1.0 - np.exp(-t * 400.0))
    return np.sin(phase) * env * amp


def make_click(dur: float = 0.045, amp: float = 0.22, seed: int = 7) -> np.ndarray:
    """Crisp mechanical key / card click."""
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    noise = _rng(seed).standard_normal(n)
    env = np.exp(-t * 110.0)
    tone = np.sin(2.0 * np.pi * 1450.0 * t) * 0.45
    return (noise * 0.55 + tone) * env * amp


def make_slam(dur: float = 0.42, amp: float = 0.48, seed: int = 9) -> np.ndarray:
    """Heavy low-end thud + subtle crimson buzzer for `× rejected` impact."""
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    # Sub drop 150 Hz -> 42 Hz
    freq = 42.0 + 115.0 * np.exp(-t * 22.0)
    phase = 2.0 * np.pi * np.cumsum(freq) / SR
    sub = np.sin(phase) * np.exp(-t * 8.5)
    # Crisp transient slap
    slap = _rng(seed).standard_normal(n) * np.exp(-t * 65.0) * 0.45
    # Subtle dissonant reject overtone
    buzz = (np.sin(2.0 * np.pi * 195.0 * t) + 0.5 * np.sin(2.0 * np.pi * 276.0 * t)) * np.exp(-t * 12.0) * 0.22
    return (sub + slap + buzz) * amp


def make_sparkle(dur: float = 0.48, amp: float = 0.22) -> np.ndarray:
    """Shimmering major-9th chime burst (GitHub Star explosion / pass)."""
    n = int(SR * dur)
    t = np.linspace(0.0, dur, n, endpoint=False)
    freqs = [880.0, 1108.7, 1318.5, 1760.0]
    out = np.zeros(n, dtype=np.float64)
    for i, f in enumerate(freqs):
        delay = i * 0.032
        mask = t >= delay
        dt = np.maximum(0.0, t - delay)
        env = np.where(mask, np.exp(-dt * 9.5) * (1.0 - np.exp(-dt * 240.0)), 0.0)
        out += np.sin(2.0 * np.pi * f * dt) * env * (0.35 / (1.0 + i * 0.2))
    return out * amp


def synthesize_sfx_track(cues: list[dict], duration_sec: float, out_wav: Path) -> None:
    total_samples = int(math.ceil((duration_sec + 0.5) * SR))
    buf = np.zeros(total_samples, dtype=np.float64)

    for idx, cue in enumerate(cues):
        kind = str(cue.get("type", "whoosh")).lower()
        t_sec = float(cue.get("time_sec", 0.0))
        gain = float(cue.get("gain", 1.0))

        if kind == "whoosh":
            clip = make_whoosh(seed=idx + 11)
        elif kind == "pop":
            clip = make_pop(f0=float(cue.get("f0", 360.0)), f1=float(cue.get("f1", 780.0)))
        elif kind == "click":
            clip = make_click(seed=idx + 31)
        elif kind == "slam":
            clip = make_slam(seed=idx + 51)
        elif kind == "sparkle":
            clip = make_sparkle()
        else:
            clip = make_pop()

        start = max(0, int(round(t_sec * SR)))
        end = min(total_samples, start + len(clip))
        if end > start:
            buf[start:end] += clip[: end - start] * gain

    # Gentle soft limiter
    buf = np.tanh(buf * 1.15) * 0.85
    pcm = np.clip(buf * 32767.0, -32768, 32767).astype(np.int16)

    out_wav.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def main() -> None:
    parser = argparse.ArgumentParser(description="Synthesize procedural motion-graphics SFX track.")
    parser.add_argument("--cues", type=Path, required=True)
    parser.add_argument("--duration", type=float, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()

    cues = json.loads(args.cues.read_text(encoding="utf-8"))
    synthesize_sfx_track(cues, args.duration, args.out)
    print(f"Synthesized {len(cues)} motion SFX cues -> {args.out} ({args.duration:.2f}s @ {SR} Hz)")


if __name__ == "__main__":
    main()
