"""TTS synthesis (ElevenLabs, edge-tts dev fallback, or offline silent timing)."""

from __future__ import annotations

import asyncio
import base64
import json
import os
import subprocess
from dataclasses import dataclass
from pathlib import Path

import httpx
from dotenv import load_dotenv

from rotnot.paths import find_repo_root
from rotnot.schemas import Narration, VoiceConfig

DEFAULT_ELEVENLABS_VOICE_ID = "JBFqnCBsd6RMkjVDRZzb"  # George (clear warm narrator)

# Curated pool of distinct ElevenLabs premade narrator voices for rotating across papers
ELEVENLABS_VOICE_ALIASES: dict[str, str] = {
    "default_narrator": "JBFqnCBsd6RMkjVDRZzb",  # George — warm British storyteller
    "narrator_chris": "iP95p4xoKVk53GoZ742B",    # Chris — warm, conversational American explainer
    "narrator_george": "JBFqnCBsd6RMkjVDRZzb",   # George — warm British storyteller
    "narrator_sarah": "EXAVITQu4vr4xnSDxMaL",    # Sarah — crisp, articulate female narrator
    "narrator_liam": "TX3LPaxmHKxFdv7VOQHJ",     # Liam — energetic modern tech explainer
    "narrator_alice": "Xb7hH8MSUJpSbSDYk0k2",    # Alice — confident British educator
    "narrator_charlie": "IKne3meq5aSn9XLyUdCD",  # Charlie — conversational Australian explainer
    "narrator_matilda": "XrExE9yKIg1WjnnlVkGX",  # Matilda — warm academic narrator
}


def _load_env() -> None:
    env_file = find_repo_root() / ".env"
    if env_file.exists():
        load_dotenv(env_file, override=False)


def _resolve_elevenlabs_voice_id(voice_id: str) -> str:
    env_voice = os.environ.get("ELEVENLABS_VOICE_ID")
    if env_voice:
        return env_voice
    if voice_id in ELEVENLABS_VOICE_ALIASES:
        return ELEVENLABS_VOICE_ALIASES[voice_id]
    # If manifest uses an edge-tts voice name (e.g. en-US-AndrewNeural) or empty string, use default
    if not voice_id or "-" in voice_id:
        return DEFAULT_ELEVENLABS_VOICE_ID
    return voice_id


@dataclass(frozen=True)
class BeatTiming:
    id: str
    start_sec: float
    audio_duration_sec: float
    duration_sec: float
    text: str


@dataclass(frozen=True)
class SynthesisResult:
    audio_path: Path
    timestamps_path: Path
    total_duration_sec: float
    beats: list[BeatTiming]
    provider_used: str


def probe_duration_sec(media_path: Path) -> float:
    """Measure exact media duration in seconds using ffprobe."""
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(media_path),
    ]
    out = subprocess.check_output(cmd, text=True).strip()
    return float(out)


def _generate_silence_mp3(duration_sec: float, out_path: Path) -> None:
    dur = max(0.05, duration_sec)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            "anullsrc=r=44100:cl=mono",
            "-t",
            f"{dur:.3f}",
            "-q:a",
            "9",
            "-acodec",
            "libmp3lame",
            str(out_path),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def _estimate_speech_seconds(text: str, speed: float = 1.0) -> float:
    words = max(1, len(text.split()))
    # ~2.55 words/sec is natural narration pace
    return max(1.5, (words / 2.55) / max(0.5, speed))


def _extract_words_from_alignment(alignment: dict) -> list[dict]:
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
                words.append({"word": "".join(buf), "start": round(float(w_start), 3), "end": round(float(w_end), 3)})
                buf = []
                w_start = None
                w_end = None
        else:
            if w_start is None:
                w_start = st
            w_end = en
            buf.append(ch)
    if buf and w_start is not None and w_end is not None:
        words.append({"word": "".join(buf), "start": round(float(w_start), 3), "end": round(float(w_end), 3)})
    return words


def _synthesize_elevenlabs_continuous(
    narration: Narration,
    voice: VoiceConfig,
    audio_path: Path,
    timestamps_path: Path,
) -> SynthesisResult:
    """Synthesize all beats in ONE continuous ElevenLabs /with-timestamps request for natural human cadence."""
    _load_env()
    api_key = os.environ.get("ELEVENLABS_API_KEY")
    if not api_key:
        raise RuntimeError("ELEVENLABS_API_KEY is not set.")
    voice_id = _resolve_elevenlabs_voice_id(voice.voice_id)
    full_text = "\n\n".join(b.text.strip() for b in narration.beats)
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}/with-timestamps"
    headers = {
        "xi-api-key": api_key,
        "content-type": "application/json",
    }
    payload = {
        "text": full_text,
        "model_id": "eleven_multilingual_v2",
        "voice_settings": {
            "stability": 0.36,
            "similarity_boost": 0.78,
            "style": 0.25,
            "use_speaker_boost": True,
            "speed": voice.speed,
        },
    }
    with httpx.Client(timeout=90.0) as client:
        resp = client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()

    audio_path.write_bytes(base64.b64decode(data["audio_base64"]))
    total_dur = probe_duration_sec(audio_path)

    alignment = data.get("alignment") or data.get("normalized_alignment") or {}
    all_words = _extract_words_from_alignment(alignment)

    raw_starts: list[float] = []
    word_cursor = 0
    for idx, b in enumerate(narration.beats):
        n_words = max(1, len(b.text.strip().split()))
        start_idx = min(word_cursor, max(0, len(all_words) - 1))
        st = 0.0 if idx == 0 else (float(all_words[start_idx]["start"]) if all_words else 0.0)
        raw_starts.append(st)
        word_cursor += n_words

    timings: list[BeatTiming] = []
    for i, b in enumerate(narration.beats):
        st = raw_starts[i]
        nxt = raw_starts[i + 1] if i + 1 < len(narration.beats) else total_dur
        dur = round(max(1.0, nxt - st), 3)
        timings.append(
            BeatTiming(
                id=b.id,
                start_sec=round(st, 3),
                audio_duration_sec=dur,
                duration_sec=dur,
                text=b.text,
            )
        )

    timestamps_payload = {
        "provider": "elevenlabs",
        "voice_mode": "single_continuous_take",
        "total_duration_sec": round(total_dur, 3),
        "beats": [
            {
                "id": t.id,
                "start_sec": t.start_sec,
                "audio_duration_sec": t.audio_duration_sec,
                "duration_sec": t.duration_sec,
                "text": t.text,
            }
            for t in timings
        ],
        "words": all_words,
    }
    timestamps_path.write_text(json.dumps(timestamps_payload, indent=2) + "\n", encoding="utf-8")
    return SynthesisResult(
        audio_path=audio_path,
        timestamps_path=timestamps_path,
        total_duration_sec=total_dur,
        beats=timings,
        provider_used="elevenlabs",
    )


def _synthesize_elevenlabs_beat(text: str, voice: VoiceConfig, out_path: Path) -> None:
    _load_env()
    api_key = os.environ.get("ELEVENLABS_API_KEY")
    if not api_key:
        raise RuntimeError("ELEVENLABS_API_KEY is not set.")
    voice_id = _resolve_elevenlabs_voice_id(voice.voice_id)
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
    headers = {
        "xi-api-key": api_key,
        "accept": "audio/mpeg",
        "content-type": "application/json",
    }
    payload = {
        "text": text,
        "model_id": "eleven_multilingual_v2",
        "voice_settings": {
            "stability": 0.5,
            "similarity_boost": 0.75,
            "speed": voice.speed,
        },
    }
    with httpx.Client(timeout=60.0) as client:
        resp = client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        out_path.write_bytes(resp.content)


async def _synthesize_edge_tts_beat_async(text: str, voice: VoiceConfig, out_path: Path) -> None:
    import edge_tts

    voice_name = voice.voice_id if "-" in voice.voice_id else "en-US-AndrewNeural"
    rate_pct = int(round((voice.speed - 1.0) * 100))
    rate_str = f"{rate_pct:+d}%"
    communicate = edge_tts.Communicate(text=text, voice=voice_name, rate=rate_str)
    await communicate.save(str(out_path))


def _synthesize_beat(
    text: str,
    voice: VoiceConfig,
    provider: str,
    out_path: Path,
) -> None:
    if provider == "elevenlabs":
        _synthesize_elevenlabs_beat(text, voice, out_path)
    elif provider == "edge-tts":
        asyncio.run(_synthesize_edge_tts_beat_async(text, voice, out_path))
    elif provider == "silent":
        est = _estimate_speech_seconds(text, speed=voice.speed)
        _generate_silence_mp3(est, out_path)
    else:
        raise ValueError(f"Unsupported TTS provider: {provider}")


def _concat_audio_files(parts: list[Path], out_path: Path, work_dir: Path) -> None:
    concat_list = work_dir / "concat.txt"
    lines = [f"file '{p.resolve().as_posix()}'" for p in parts]
    concat_list.write_text("\n".join(lines) + "\n", encoding="utf-8")
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_list),
            "-ar",
            "44100",
            "-ac",
            "1",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "128k",
            str(out_path),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


def synthesize_narration(
    narration: Narration,
    voice: VoiceConfig,
    out_dir: Path,
    provider_override: str | None = None,
    allow_silent_fallback: bool | None = None,
) -> SynthesisResult:
    """Synthesize every beat in narration.json, concatenate into audio.mp3, and emit timestamps.json."""
    if allow_silent_fallback is None:
        allow_silent_fallback = provider_override is None
    _load_env()
    out_dir.mkdir(parents=True, exist_ok=True)
    audio_path = out_dir / "audio.mp3"
    timestamps_path = out_dir / "timestamps.json"
    if provider_override is None and audio_path.exists() and timestamps_path.exists():
        try:
            cached_ts = json.loads(timestamps_path.read_text(encoding="utf-8"))
            cached_beats = [
                BeatTiming(
                    id=b["id"],
                    start_sec=float(b["start_sec"]),
                    audio_duration_sec=float(b["audio_duration_sec"]),
                    duration_sec=float(b["duration_sec"]),
                    text=b["text"],
                )
                for b in cached_ts.get("beats", [])
            ]
            if len(cached_beats) == len(narration.beats) and all(
                cb.id == nb.id and cb.text == nb.text for cb, nb in zip(cached_beats, narration.beats)
            ):
                return SynthesisResult(
                    audio_path=audio_path,
                    timestamps_path=timestamps_path,
                    total_duration_sec=float(cached_ts.get("total_duration_sec", probe_duration_sec(audio_path))),
                    beats=cached_beats,
                    provider_used=str(cached_ts.get("provider", "cached")),
                )
        except Exception:
            pass

    beats_dir = out_dir / "beats"
    beats_dir.mkdir(parents=True, exist_ok=True)

    provider = provider_override or voice.provider
    if provider == "elevenlabs" and not os.environ.get("ELEVENLABS_API_KEY"):
        provider = "edge-tts"
    elif provider_override is None and provider == "edge-tts" and os.environ.get("ELEVENLABS_API_KEY"):
        provider = "elevenlabs"

    if provider == "elevenlabs":
        try:
            return _synthesize_elevenlabs_continuous(narration, voice, audio_path, timestamps_path)
        except Exception:
            if not allow_silent_fallback:
                raise
            provider = "silent"

    part_files: list[Path] = []
    timings: list[BeatTiming] = []
    cursor = 0.0
    actual_provider = provider

    for idx, beat in enumerate(narration.beats):
        beat_mp3 = beats_dir / f"{idx:02d}_{beat.id}.mp3"
        try:
            _synthesize_beat(beat.text, voice, actual_provider, beat_mp3)
        except Exception:
            if not allow_silent_fallback or actual_provider == "silent":
                raise
            actual_provider = "silent"
            _synthesize_beat(beat.text, voice, actual_provider, beat_mp3)

        audio_dur = probe_duration_sec(beat_mp3)
        part_files.append(beat_mp3)

        pause_dur = float(beat.pause_after_sec)
        if pause_dur > 0.05:
            pause_mp3 = beats_dir / f"{idx:02d}_{beat.id}_pause.mp3"
            _generate_silence_mp3(pause_dur, pause_mp3)
            actual_pause = probe_duration_sec(pause_mp3)
            part_files.append(pause_mp3)
        else:
            actual_pause = 0.0

        total_beat_dur = audio_dur + actual_pause
        timings.append(
            BeatTiming(
                id=beat.id,
                start_sec=round(cursor, 3),
                audio_duration_sec=round(audio_dur, 3),
                duration_sec=round(total_beat_dur, 3),
                text=beat.text,
            )
        )
        cursor += total_beat_dur

    audio_path = out_dir / "audio.mp3"
    _concat_audio_files(part_files, audio_path, beats_dir)
    total_dur = probe_duration_sec(audio_path)

    timestamps_path = out_dir / "timestamps.json"
    timestamps_payload = {
        "provider": actual_provider,
        "total_duration_sec": round(total_dur, 3),
        "beats": [
            {
                "id": t.id,
                "start_sec": t.start_sec,
                "audio_duration_sec": t.audio_duration_sec,
                "duration_sec": t.duration_sec,
                "text": t.text,
            }
            for t in timings
        ],
    }
    timestamps_path.write_text(json.dumps(timestamps_payload, indent=2) + "\n", encoding="utf-8")

    return SynthesisResult(
        audio_path=audio_path,
        timestamps_path=timestamps_path,
        total_duration_sec=total_dur,
        beats=timings,
        provider_used=actual_provider,
    )
