"""Synthesize ONE continuous, natural conversational ElevenLabs voiceover WITH exact word-level timestamps.

Uses Chris (iP95p4xoKVk53GoZ742B — warm, down-to-earth American conversational voice) in a SINGLE continuous
API request (instead of choppy separate beat clips!) so cadence, breath, and inflection sound 100% human.
"""

from __future__ import annotations

import base64
import json
import os
import subprocess
from pathlib import Path

import httpx
from dotenv import load_dotenv

ROOT = Path("/Users/home/Documents/RotNot")
OUT_DIR = ROOT / "experiments" / "blender-poc" / "out"
OUT_DIR.mkdir(parents=True, exist_ok=True)

# Chris — Charming, Down-to-Earth American Conversational voice (natural human cadence!)
VOICE_ID = "iP95p4xoKVk53GoZ742B"

# Single continuous conversational script — beat boundaries are anchored cleanly on marker words!
BEATS_SPEC = [
    (
        "hook",
        "Waymo and Tesla love asking this robotics interview question. Imagine you drive the exact same city street twice... yet your two 3D maps just won't line up. Why?",
    ),
    (
        "multipath",
        "In a dense urban canyon, GPS signals don't drop straight down. They bounce off glass skyscrapers first. That extra detour adds fake travel distance, pushing your car's estimated position off the road.",
    ),
    (
        "nonrigid",
        "And here's the catch — that reflection error isn't constant. It shifts differently at every single block, bending Day Two's coral scan away from Day One's green scan.",
    ),
    (
        "quiz",
        "So how do you actually merge both maps? A: shift Day Two by one global offset. B: run piecewise pose-graph SLAM with local anchors. C: average the raw GPS. Or D: throw out LiDAR. Take a second... the answer is B, piecewise pose-graph SLAM.",
    ),
]


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def extract_words(alignment: dict) -> list[dict]:
    chars = alignment.get("characters", [])
    starts = alignment.get("character_start_times_seconds", [])
    ends = alignment.get("character_end_times_seconds", [])
    words: list[dict] = []
    buf: list[str] = []
    w_start = None
    w_end = None
    for ch, st, en in zip(chars, starts, ends):
        if ch.isspace():
            if buf:
                words.append({"word": "".join(buf), "start": round(w_start, 3), "end": round(w_end, 3)})
                buf = []
                w_start = None
                w_end = None
        else:
            if w_start is None:
                w_start = st
            w_end = en
            buf.append(ch)
    if buf and w_start is not None and w_end is not None:
        words.append({"word": "".join(buf), "start": round(w_start, 3), "end": round(w_end, 3)})
    return words


def main() -> None:
    load_dotenv(ROOT / ".env")
    api_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("Missing ELEVENLABS_API_KEY in .env")

    audio_out = OUT_DIR / "audio_v3.mp3"
    ts_out = OUT_DIR / "timestamps_v3.json"

    full_text = "\n\n".join(text for _, text in BEATS_SPEC)
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE_ID}/with-timestamps"
    resp = httpx.post(
        url,
        headers={"xi-api-key": api_key, "Content-Type": "application/json"},
        json={
            "text": full_text,
            "model_id": "eleven_multilingual_v2",
            "voice_settings": {
                "stability": 0.34,
                "similarity_boost": 0.78,
                "style": 0.28,
                "use_speaker_boost": True,
            },
        },
        timeout=90,
    )
    resp.raise_for_status()
    payload = resp.json()

    audio_out.write_bytes(base64.b64decode(payload["audio_base64"]))
    total_dur = probe_duration(audio_out)

    alignment = payload.get("alignment") or payload.get("normalized_alignment") or {}
    all_words = extract_words(alignment)

    # Derive exact beat start/duration from word counts of each paragraph!
    beat_timings = []
    word_cursor = 0
    for idx, (bid, text) in enumerate(BEATS_SPEC):
        n_words = len(text.split())
        start_idx = min(word_cursor, max(0, len(all_words) - 1))
        end_idx = min(word_cursor + n_words - 1, max(0, len(all_words) - 1))
        start_sec = 0.0 if idx == 0 else all_words[start_idx]["start"]
        beat_timings.append({"id": bid, "start_sec": round(start_sec, 3), "text": text, "_end_idx": end_idx})
        word_cursor += n_words

    for i, bt in enumerate(beat_timings):
        next_start = beat_timings[i + 1]["start_sec"] if i + 1 < len(beat_timings) else total_dur
        bt["duration_sec"] = round(max(1.0, next_start - bt["start_sec"]), 3)
        bt["audio_duration_sec"] = bt["duration_sec"]
        bt.pop("_end_idx", None)

    ts_out.write_text(
        json.dumps(
            {
                "voice": "Chris (conversational, single continuous take)",
                "total_duration_sec": round(total_dur, 3),
                "beats": beat_timings,
                "words": all_words,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"Synthesized {total_dur:.2f}s natural continuous narration with Chris ({len(all_words)} words)!")
    for bt in beat_timings:
        print(f"  - {bt['id']}: {bt['start_sec']:.2f}s -> +{bt['duration_sec']:.2f}s")


if __name__ == "__main__":
    main()
