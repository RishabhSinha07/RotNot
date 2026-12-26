"""Base Manim Scene class with crisp 9:16/16:9 safe zones and beat voiceover sync."""

from __future__ import annotations

import json
import os
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from manim import (
    DOWN,
    LEFT,
    RIGHT,
    UP,
    WHITE,
    Dot,
    Line,
    RoundedRectangle,
    Scene,
    Text,
    VGroup,
    config,
)

# Design palette (3Blue1Brown-inspired dark slate + vibrant semantic accents)
BG_COLOR = "#0A0F1E"
CARD_BG = "#131C31"
CARD_STROKE = "#2A3958"
ACCENT_BLUE = "#58A6FF"
ACCENT_GOLD = "#F5B841"
ACCENT_GREEN = "#3FB950"
ACCENT_PURPLE = "#A371F7"
ACCENT_CORAL = "#F778BA"
TEXT_MUTED = "#94A3B8"
DEFAULT_FONT = "Helvetica Neue"


class RotNotScene(Scene):
    """Manim Scene helper that syncs animation beats with TTS voiceover timings.

    For 9:16 vertical reels (frame_width=9.0, frame_height=16.0):
      - X range: [-4.5, +4.5]  (safe content width: 7.8)
      - Y range: [-8.0, +8.0]
        * Header zone:  y in [5.5, 7.4]
        * Stage zone:   y in [-5.4, 5.1]  (center ~ y = -0.15)
        * Footer zone:  y in [-7.5, -6.1] (credit banner)
    """

    def setup(self) -> None:
        super().setup()
        self.camera.background_color = BG_COLOR
        self._timings: dict[str, dict] = {}
        self._manifest: dict = {}

        ts_path = os.environ.get("ROTNOT_TIMESTAMPS_PATH")
        if ts_path and Path(ts_path).exists():
            data = json.loads(Path(ts_path).read_text(encoding="utf-8"))
            for b in data.get("beats", []):
                self._timings[b["id"]] = b

        manifest_path = os.environ.get("ROTNOT_MANIFEST_PATH")
        if manifest_path and Path(manifest_path).exists():
            self._manifest = json.loads(Path(manifest_path).read_text(encoding="utf-8"))

        self.add_subtle_grid()

    @property
    def safe_width(self) -> float:
        return float(config.frame_width) * 0.86

    @property
    def is_vertical(self) -> bool:
        return float(config.frame_height) > float(config.frame_width)

    def add_subtle_grid(self) -> None:
        """Subtle dark dot-grid background for visual depth."""
        dots = VGroup()
        half_w = float(config.frame_width) / 2.0
        half_h = float(config.frame_height) / 2.0
        step = 1.0
        x = -int(half_w)
        while x <= int(half_w):
            y = -int(half_h)
            while y <= int(half_h):
                dots.add(Dot([x, y, 0], radius=0.025, color="#233252", fill_opacity=0.45))
                y += step
            x += step
        dots.set_z_index(-10)
        self.add(dots)

    def beat_duration(self, beat_id: str, default: float = 5.0) -> float:
        """Total duration (audio + trailing pause) allocated to a narration beat."""
        entry = self._timings.get(beat_id)
        if not entry:
            return default
        return float(entry.get("duration_sec", default))

    def beat_text(self, beat_id: str) -> str:
        entry = self._timings.get(beat_id)
        return str(entry.get("text", "")) if entry else ""

    @contextmanager
    def beat(self, beat_id: str, default: float = 5.0) -> Iterator[float]:
        """Context manager that pads remaining time so animations match voiceover beats."""
        target = self.beat_duration(beat_id, default=default)
        start_t = float(self.renderer.time)
        yield target
        elapsed = float(self.renderer.time) - start_t
        remaining = target - elapsed
        if remaining > 0.05:
            self.wait(remaining)

    def make_text(
        self,
        text: str,
        font_size: int = 34,
        color: str = WHITE,
        weight: str = "NORMAL",
        max_width: float | None = None,
        line_spacing: float = 1.15,
    ) -> Text:
        """Create crisp sans-serif text constrained to max_width."""
        t = Text(
            text,
            font=DEFAULT_FONT,
            font_size=font_size,
            color=color,
            weight=weight,
            line_spacing=line_spacing,
        )
        limit = max_width if max_width is not None else self.safe_width
        if t.width > limit:
            t.scale_to_fit_width(limit)
        return t

    def make_card(
        self,
        width: float,
        height: float,
        fill_color: str = CARD_BG,
        stroke_color: str = CARD_STROKE,
        fill_opacity: float = 0.94,
        stroke_width: float = 2.5,
        corner_radius: float = 0.28,
    ) -> RoundedRectangle:
        return RoundedRectangle(
            corner_radius=corner_radius,
            width=width,
            height=height,
            fill_color=fill_color,
            fill_opacity=fill_opacity,
            stroke_color=stroke_color,
            stroke_width=stroke_width,
        )

    def add_credit_banner(self, text: str | None = None) -> VGroup:
        """Pin a clean, readable source attribution pill in the bottom footer zone."""
        if text is None:
            credits = self._manifest.get("credits", [])
            text = credits[0].get("display_text", "RotNot") if credits else "RotNot"

        pill_w = self.safe_width + 0.3
        label = self.make_text(
            text,
            font_size=22,
            color=TEXT_MUTED,
            max_width=pill_w - 0.5,
        )
        bg = self.make_card(
            width=pill_w,
            height=max(0.72, label.height + 0.34),
            fill_color="#0F172A",
            stroke_color="#1E293B",
            fill_opacity=0.95,
            stroke_width=1.8,
            corner_radius=0.22,
        )
        label.move_to(bg.get_center())
        banner = VGroup(bg, label)
        banner.to_edge(DOWN, buff=0.55)
        banner.set_z_index(100)
        self.add(banner)
        return banner

    def add_header(self, title: str, badge: str = "") -> VGroup:
        """Render a clean top header title + glowing tier badge + subtle accent divider."""
        title_mobj = self.make_text(
            title,
            font_size=56 if self.is_vertical else 46,
            weight="BOLD",
            color=WHITE,
            max_width=self.safe_width,
        )
        items = [title_mobj]

        if badge:
            badge_text = self.make_text(
                badge.upper(),
                font_size=22,
                weight="BOLD",
                color=ACCENT_BLUE,
                max_width=self.safe_width * 0.7,
            )
            badge_box = RoundedRectangle(
                corner_radius=0.22,
                width=badge_text.width + 0.55,
                height=badge_text.height + 0.26,
                fill_color=ACCENT_BLUE,
                fill_opacity=0.14,
                stroke_color=ACCENT_BLUE,
                stroke_width=1.8,
            )
            badge_text.move_to(badge_box.get_center())
            badge_group = VGroup(badge_box, badge_text)
            badge_group.next_to(title_mobj, DOWN, buff=0.26)
            items.append(badge_group)

        divider = Line(
            LEFT * (self.safe_width * 0.42),
            RIGHT * (self.safe_width * 0.42),
            color="#1E293B",
            stroke_width=2.0,
        )
        divider.next_to(items[-1], DOWN, buff=0.32)
        items.append(divider)

        header = VGroup(*items)
        header.to_edge(UP, buff=0.65)
        header.set_z_index(50)
        return header
