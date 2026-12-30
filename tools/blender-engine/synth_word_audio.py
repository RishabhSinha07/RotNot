"""Reusable single-take conversational ElevenLabs synthesizer with word-level timestamps.

Synthesizes all beats of a `narration.json` in ONE continuous `/with-timestamps` request so cadence,
breath, and inflection sound natural (never choppy clip-by-clip TTS) and emits exact word-level
timestamps for 1–2 word kinetic captions in `tools/blender-engine/composite_hud.mjs`.

Usage:
  uv run python tools/blender-engine/synth_word_audio.py \
    --narration data/reels/<reel-id>/narration.json \
    --out-audio .cache/renders/<reel-id>/audio.mp3 \
    --out-timestamps .cache/renders/<reel-id>/timestamps.json \
    [--voice-id iP95p4xoKVk53GoZ742B]
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import subprocess
from pathlib import Path

import httpx
from dotenv import load_dotenv

# Chris — Charming, Down-to-Earth American Conversational voice (natural human cadence)
DEFAULT_VOICE_ID = "iP95p4xoKVk53GoZ742B"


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
    w_start: float | None = None
    w_end: float | None = None
    for ch, st, en in zip(chars, starts, ends):
        if ch.isspace():
            if buf and w_start is not None and w_end is not None:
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


def synthesize_continuous(
    *,
    narration_path: Path,
    audio_out: Path,
    timestamps_out: Path,
    voice_id: str = DEFAULT_VOICE_ID,
    model_id: str = "eleven_multilingual_v2",
) -> dict:
    load_dotenv()
    api_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("Missing ELEVENLABS_API_KEY in environment or .env")

    narration = json.loads(narration_path.read_text(encoding="utf-8"))
    beats = narration.get("beats", [])
    if not beats:
        raise ValueError(f"No beats found in {narration_path}")

    full_text = "\n\n".join(b["text"].strip() for b in beats)
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps"
    resp = httpx.post(
        url,
        headers={"xi-api-key": api_key, "Content-Type": "application/json"},
        json={
            "text": full_text,
            "model_id": model_id,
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

    audio_out.parent.mkdir(parents=True, exist_ok=True)
    timestamps_out.parent.mkdir(parents=True, exist_ok=True)
    audio_out.write_bytes(base64.b64decode(payload["audio_base64"]))
    total_dur = probe_duration(audio_out)

    alignment = payload.get("alignment") or payload.get("normalized_alignment") or {}
    all_words = extract_words(alignment)

    beat_timings: list[dict] = []
    word_cursor = 0
    for idx, b in enumerate(beats):
        text = b["text"].strip()
        n_words = len(text.split())
        start_idx = min(word_cursor, max(0, len(all_words) - 1))
        start_sec = 0.0 if idx == 0 else (all_words[start_idx]["start"] if all_words else 0.0)
        beat_timings.append({"id": b["id"], "start_sec": round(start_sec, 3), "text": text})
        word_cursor += n_words

    for i, bt in enumerate(beat_timings):
        next_start = beat_timings[i + 1]["start_sec"] if i + 1 < len(beat_timings) else total_dur
        dur = round(max(1.0, next_start - bt["start_sec"]), 3)
        bt["duration_sec"] = dur
        bt["audio_duration_sec"] = dur

    result = {
        "voice_id": voice_id,
        "voice_mode": "single_continuous_take",
        "total_duration_sec": round(total_dur, 3),
        "beats": beat_timings,
        "words": all_words,
    }
    timestamps_out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description="Synthesize single-take conversational ElevenLabs narration with word timestamps.")
    parser.add_argument("--narration", type=Path, required=True)
    parser.add_argument("--out-audio", type=Path, required=True)
    parser.add_argument("--out-timestamps", type=Path, required=True)
    parser.add_argument("--voice-id", default=DEFAULT_VOICE_ID)
    args = parser.parse_args()

    res = synthesize_continuous(
        narration_path=args.narration,
        audio_out=args.out_audio,
        timestamps_out=args.out_timestamps,
        voice_id=args.voice_id,
    )
    print(f"Synthesized {res['total_duration_sec']:.2f}s continuous narration ({len(res['words'])} words).")


if __name__ == "__main__":
    main()
