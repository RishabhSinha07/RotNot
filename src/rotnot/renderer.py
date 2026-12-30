"""On-the-fly Manim + TTS rendering pipeline with proper 9:16/16:9 camera config and beat contact sheets."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

from rotnot.schemas import RendererType, WatermarkConfig
from rotnot.store import DataStore, ReelBundle
from rotnot.tts import probe_duration_sec, synthesize_narration


@dataclass(frozen=True)
class RenderResult:
    reel_id: str
    content_hash: str
    video_path: Path
    audio_path: Path
    timestamps_path: Path
    contact_sheet_path: Path | None
    duration_sec: float
    provider_used: str
    cached: bool


def _resolve_manim_command() -> list[str]:
    manim_bin = shutil.which("manim")
    if manim_bin:
        return [manim_bin]
    return [sys.executable, "-m", "manim"]


def _geometry_for(aspect_ratio: str, quality: str) -> tuple[int, int, float, float, int]:
    """Return (pixel_w, pixel_h, frame_w, frame_h, fps)."""
    if aspect_ratio == "16:9":
        if quality == "draft":
            return (1280, 720, 16.0, 9.0, 30)
        return (1920, 1080, 16.0, 9.0, 30)
    # Default 9:16 vertical short-form reel (full portrait coordinate space!)
    if quality == "draft":
        return (720, 1280, 9.0, 16.0, 30)
    return (1080, 1920, 9.0, 16.0, 30)


def _write_manim_cfg(
    cfg_path: Path,
    pixel_w: int,
    pixel_h: int,
    frame_w: float,
    frame_h: float,
    fps: int,
) -> None:
    cfg_text = (
        "[CLI]\n"
        f"pixel_width = {pixel_w}\n"
        f"pixel_height = {pixel_h}\n"
        f"frame_width = {frame_w}\n"
        f"frame_height = {frame_h}\n"
        f"frame_rate = {fps}\n"
    )
    cfg_path.write_text(cfg_text, encoding="utf-8")


def _extract_beat_contact_sheet(
    video_path: Path,
    timestamps_path: Path,
    out_sheet: Path,
) -> Path | None:
    """Capture one crisp frame per narration beat (at 75% into each beat) and tile horizontally."""
    if not timestamps_path.exists():
        return None
    data = json.loads(timestamps_path.read_text(encoding="utf-8"))
    beats = data.get("beats", [])
    if not beats:
        return None

    frames_dir = out_sheet.parent / "beat_frames"
    frames_dir.mkdir(parents=True, exist_ok=True)
    frame_paths: list[Path] = []
    for idx, b in enumerate(beats):
        sample_t = float(b["start_sec"]) + float(b["duration_sec"]) * 0.72
        frame_p = frames_dir / f"beat_{idx:02d}_{b['id']}.png"
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-ss",
                f"{sample_t:.2f}",
                "-i",
                str(video_path),
                "-frames:v",
                "1",
                "-vf",
                "scale=360:-1",
                str(frame_p),
            ],
            check=False,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        if frame_p.exists():
            frame_paths.append(frame_p)

    if not frame_paths:
        return None

    # Tile all captured beat frames side-by-side into one contact sheet
    inputs: list[str] = []
    for fp in frame_paths:
        inputs.extend(["-i", str(fp)])
    n = len(frame_paths)
    filter_expr = f"hstack=inputs={n}" if n > 1 else "null"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            *inputs,
            "-filter_complex",
            filter_expr,
            str(out_sheet),
        ],
        check=False,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return out_sheet if out_sheet.exists() else None


def _resolve_node_command() -> str:
    node_bin = shutil.which("node")
    if not node_bin:
        raise RuntimeError("Node.js ('node') is required for Remotion, HTML-GSAP, and Three.js reels.")
    return node_bin


def _render_manim_video(
    store: DataStore,
    bundle: ReelBundle,
    out_dir: Path,
    timestamps_path: Path,
    quality: str,
) -> Path:
    pixel_w, pixel_h, frame_w, frame_h, fps = _geometry_for(
        bundle.manifest.aspect_ratio, quality
    )
    cfg_path = out_dir / "manim.cfg"
    _write_manim_cfg(cfg_path, pixel_w, pixel_h, frame_w, frame_h, fps)

    manim_media_dir = out_dir / "manim_media"
    silent_video = out_dir / "silent.mp4"

    env = os.environ.copy()
    src_dir = str((store.paths.root / "src").resolve())
    existing_py = env.get("PYTHONPATH", "")
    env["PYTHONPATH"] = f"{src_dir}:{existing_py}" if existing_py else src_dir
    env["ROTNOT_TIMESTAMPS_PATH"] = str(timestamps_path.resolve())
    env["ROTNOT_MANIFEST_PATH"] = str((bundle.reel_dir / "manifest.json").resolve())

    cmd = [
        *_resolve_manim_command(),
        "render",
        "-c",
        str(cfg_path.resolve()),
        "--media_dir",
        str(manim_media_dir),
        "-o",
        str(silent_video.resolve()),
        str(bundle.scene_path.resolve()),
        bundle.manifest.scene_class,
    ]
    proc = subprocess.run(cmd, env=env, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(
            f"Manim render failed for {bundle.manifest.id} (exit {proc.returncode}):\n"
            f"STDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
        )

    if not silent_video.exists():
        mp4s = sorted(manim_media_dir.rglob("*.mp4"), key=lambda p: p.stat().st_mtime)
        if not mp4s:
            raise FileNotFoundError(f"Manim succeeded but produced no .mp4 in {manim_media_dir}")
        silent_video = mp4s[-1]
    return silent_video


def _render_web_video(
    store: DataStore,
    bundle: ReelBundle,
    out_dir: Path,
    timestamps_path: Path,
    quality: str,
) -> Path:
    pixel_w, pixel_h, _fw, _fh, fps = _geometry_for(bundle.manifest.aspect_ratio, quality)
    web_tools = store.paths.root / "tools" / "web-renderer"
    script_name = (
        "render_remotion.mjs"
        if bundle.manifest.renderer == RendererType.REMOTION
        else "render_html.mjs"
    )
    runner_script = web_tools / script_name
    if not runner_script.exists():
        raise FileNotFoundError(f"Web renderer runner missing: {runner_script}")
    if not (web_tools / "node_modules").exists():
        raise RuntimeError(
            f"Web renderer dependencies not installed in {web_tools}. Run: cd {web_tools} && npm install"
        )

    silent_video = out_dir / "silent.mp4"
    cmd = [
        _resolve_node_command(),
        str(runner_script.resolve()),
        str(bundle.scene_path.resolve()),
        str(timestamps_path.resolve()),
        str((bundle.reel_dir / "manifest.json").resolve()),
        str(silent_video.resolve()),
        str(pixel_w),
        str(pixel_h),
        str(fps),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(
            f"{bundle.manifest.renderer.value} render failed for {bundle.manifest.id} (exit {proc.returncode}):\n"
            f"STDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
        )
    if not silent_video.exists():
        raise FileNotFoundError(f"Renderer succeeded but produced no video at {silent_video}")
    return silent_video


def _resolve_blender_command() -> str:
    for candidate in (
        os.environ.get("ROTNOT_BLENDER_BIN"),
        shutil.which("blender"),
        "/Applications/Blender.app/Contents/MacOS/Blender",
    ):
        if candidate and Path(candidate).exists():
            return str(candidate)
    raise RuntimeError(
        "Headless Blender ('blender') is required for blender-3d reels. Install via: brew install --cask blender"
    )


def _render_blender_video(
    store: DataStore,
    bundle: ReelBundle,
    out_dir: Path,
    timestamps_path: Path,
    quality: str,
) -> Path:
    pixel_w, pixel_h, _fw, _fh, fps = _geometry_for(bundle.manifest.aspect_ratio, quality)
    samples = 6 if quality == "draft" else 10
    silent_video = out_dir / "silent.mp4"

    env = os.environ.copy()
    blender_tools = str((store.paths.root / "tools" / "blender-engine").resolve())
    existing_py = env.get("PYTHONPATH", "")
    env["PYTHONPATH"] = f"{blender_tools}:{existing_py}" if existing_py else blender_tools

    cmd = [
        _resolve_blender_command(),
        "-b",
        "--python",
        str(bundle.scene_path.resolve()),
        "--",
        "--timestamps",
        str(timestamps_path.resolve()),
        "--out",
        str(silent_video.resolve()),
        "--width",
        str(pixel_w),
        "--height",
        str(pixel_h),
        "--fps",
        str(fps),
        "--samples",
        str(samples),
    ]
    proc = subprocess.run(cmd, env=env, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(
            f"blender-3d render failed for {bundle.manifest.id} (exit {proc.returncode}):\n"
            f"STDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
        )
    if not silent_video.exists():
        raise FileNotFoundError(f"Blender renderer succeeded but produced no video at {silent_video}")
    return silent_video


def _render_puppet_video(
    store: DataStore,
    bundle: ReelBundle,
    out_dir: Path,
    timestamps_path: Path,
    quality: str,
) -> Path:
    pixel_w, pixel_h, _fw, _fh, fps = _geometry_for(bundle.manifest.aspect_ratio, quality)
    puppet_tools = store.paths.root / "tools" / "puppet-engine"
    runner_script = puppet_tools / "render_puppet.mjs"
    if not runner_script.exists():
        raise FileNotFoundError(f"Puppet engine runner missing: {runner_script}")
    if not (puppet_tools / "node_modules").exists():
        raise RuntimeError(
            f"Puppet engine dependencies not installed in {puppet_tools}. Run: cd {puppet_tools} && npm install"
        )

    silent_video = out_dir / "silent.mp4"
    cmd = [
        _resolve_node_command(),
        str(runner_script.resolve()),
        str(bundle.scene_path.resolve()),
        str(timestamps_path.resolve()),
        str((bundle.reel_dir / "manifest.json").resolve()),
        str(silent_video.resolve()),
        str(pixel_w),
        str(pixel_h),
        str(fps),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(
            f"puppet-2d render failed for {bundle.manifest.id} (exit {proc.returncode}):\n"
            f"STDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
        )
    if not silent_video.exists():
        raise FileNotFoundError(f"Puppet renderer succeeded but produced no video at {silent_video}")
    return silent_video


def _build_watermark_overlay(
    store: DataStore,
    watermark: WatermarkConfig,
    pixel_w: int,
    pixel_h: int,
    out_png: Path,
) -> Path | None:
    """Render a transparent global footer watermark PNG when enabled in data/config.json."""
    handle = watermark.handle.strip()
    if not watermark.enabled or watermark.style == "none" or not handle:
        return None

    puppet_tools = store.paths.root / "tools" / "puppet-engine"
    script = puppet_tools / "render_watermark.mjs"
    if not script.exists() or not (puppet_tools / "node_modules").exists():
        return None

    cmd = [
        _resolve_node_command(),
        str(script.resolve()),
        str(out_png.resolve()),
        str(pixel_w),
        str(pixel_h),
        handle,
        f"{watermark.opacity:.2f}",
        watermark.style,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(
            f"Watermark overlay render failed (exit {proc.returncode}):\n"
            f"STDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
        )
    return out_png if out_png.exists() else None


def _mux_video_and_audio(
    silent_video: Path,
    audio_path: Path,
    final_video: Path,
    watermark_png: Path | None = None,
) -> None:
    """Mux silent video + voiceover audio, applying the global watermark overlay if provided."""
    if watermark_png and watermark_png.exists():
        cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(silent_video),
            "-i",
            str(watermark_png),
            "-i",
            str(audio_path),
            "-filter_complex",
            "[0:v][1:v]overlay=0:0:format=auto[v]",
            "-map",
            "[v]",
            "-map",
            "2:a",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-crf",
            "18",
            "-preset",
            "fast",
            "-c:a",
            "aac",
            "-b:a",
            "160k",
            "-shortest",
            "-movflags",
            "+faststart",
            str(final_video),
        ]
    else:
        cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(silent_video),
            "-i",
            str(audio_path),
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "160k",
            "-shortest",
            str(final_video),
        ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def render_reel(
    store: DataStore,
    reel_id: str,
    quality: str = "hd",
    tts_provider: str | None = None,
    force: bool = False,
) -> RenderResult:
    """Render a reel on the fly (dispatched by manifest.renderer) or return cached output."""
    bundle: ReelBundle = store.load_reel(reel_id)
    content_hash = bundle.content_hash()
    cache_key = f"{content_hash}_{quality}"
    out_dir = store.paths.renders_dir / reel_id / cache_key
    final_video = out_dir / "video.mp4"
    audio_path = out_dir / "audio.mp3"
    timestamps_path = out_dir / "timestamps.json"
    contact_sheet = out_dir / "contact_sheet.png"

    if not force and final_video.exists() and audio_path.exists() and timestamps_path.exists():
        dur = probe_duration_sec(final_video)
        return RenderResult(
            reel_id=reel_id,
            content_hash=content_hash,
            video_path=final_video,
            audio_path=audio_path,
            timestamps_path=timestamps_path,
            contact_sheet_path=contact_sheet if contact_sheet.exists() else None,
            duration_sec=dur,
            provider_used="cached",
            cached=True,
        )

    out_dir.mkdir(parents=True, exist_ok=True)

    # 1. Synthesize beat-by-beat voiceover & measure exact timings
    synth = synthesize_narration(
        narration=bundle.narration,
        voice=bundle.manifest.voice,
        out_dir=out_dir,
        provider_override=tts_provider,
    )

    # 2. Dispatch video rendering to the manifest's chosen engine (manim | remotion | html-gsap | threejs | puppet-2d | blender-3d)
    if bundle.manifest.renderer == RendererType.MANIM:
        silent_video = _render_manim_video(store, bundle, out_dir, synth.timestamps_path, quality)
    elif bundle.manifest.renderer == RendererType.PUPPET_2D:
        silent_video = _render_puppet_video(store, bundle, out_dir, synth.timestamps_path, quality)
    elif bundle.manifest.renderer == RendererType.BLENDER_3D:
        silent_video = _render_blender_video(store, bundle, out_dir, synth.timestamps_path, quality)
    else:
        silent_video = _render_web_video(store, bundle, out_dir, synth.timestamps_path, quality)

    # 3. Apply global footer watermark (from data/config.json) & mux video + voiceover audio
    pixel_w, pixel_h, _fw, _fh, _fps = _geometry_for(bundle.manifest.aspect_ratio, quality)
    project_cfg = store.load_config()
    watermark_png = _build_watermark_overlay(
        store=store,
        watermark=project_cfg.watermark,
        pixel_w=pixel_w,
        pixel_h=pixel_h,
        out_png=out_dir / "watermark.png",
    )
    _mux_video_and_audio(
        silent_video=silent_video,
        audio_path=synth.audio_path,
        final_video=final_video,
        watermark_png=watermark_png,
    )

    sheet = _extract_beat_contact_sheet(final_video, synth.timestamps_path, contact_sheet)
    final_dur = probe_duration_sec(final_video)
    return RenderResult(
        reel_id=reel_id,
        content_hash=content_hash,
        video_path=final_video,
        audio_path=synth.audio_path,
        timestamps_path=synth.timestamps_path,
        contact_sheet_path=sheet,
        duration_sec=final_dur,
        provider_used=synth.provider_used,
        cached=False,
    )
