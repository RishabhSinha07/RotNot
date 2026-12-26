"""Demo 1 (Manim Community): AI / Math — Softmax Temperature & Probability Sharpening (12s 9:16 HD)."""

from __future__ import annotations

import math
from manim import (
    DOWN,
    LEFT,
    RIGHT,
    UP,
    WHITE,
    DecimalNumber,
    FadeIn,
    Indicate,
    Rectangle,
    Transform,
    ValueTracker,
    VGroup,
    always_redraw,
)

from rotnot.scene_base import (
    ACCENT_BLUE,
    ACCENT_CORAL,
    ACCENT_GOLD,
    ACCENT_GREEN,
    ACCENT_PURPLE,
    CARD_BG,
    CARD_STROKE,
    TEXT_MUTED,
    RotNotScene,
)


def softmax(logits: list[float], temp: float) -> list[float]:
    scaled = [x / max(temp, 0.05) for x in logits]
    m = max(scaled)
    exps = [math.exp(x - m) for x in scaled]
    s = sum(exps)
    return [e / s for e in exps]


class SoftmaxTemperatureDemo(RotNotScene):
    def construct(self) -> None:
        self.add_credit_banner("Engine 1/4: Manim Community (Python)  ·  Sector: AI & Math")
        header = self.add_header("Softmax Temperature", badge="Manim · AI & Math")
        self.play(FadeIn(header, shift=DOWN * 0.2), run_time=0.5)

        logits = [3.2, 2.5, 1.9, 1.1]
        labels = ["cat", "dog", "fox", "car"]
        colors = [ACCENT_GREEN, ACCENT_BLUE, ACCENT_PURPLE, ACCENT_CORAL]
        temp_tracker = ValueTracker(1.0)

        # Equation card at top of stage
        eq_bg = self.make_card(width=7.8, height=1.55, fill_color=CARD_BG, stroke_color=CARD_STROKE, stroke_width=2.2)
        eq_txt = self.make_text("P(i)  =  exp(z_i / T)  /  Σ exp(z_j / T)", font_size=26, weight="BOLD", color=ACCENT_GOLD, max_width=7.2)
        eq_card = VGroup(eq_bg, eq_txt.move_to(eq_bg.get_center())).move_to(UP * 3.8)

        # Dynamic Temperature readout pill
        def make_temp_badge() -> VGroup:
            t = temp_tracker.get_value()
            mode = "Greedy / Focused" if t < 0.55 else ("Balanced" if t < 1.35 else "Creative / Flat")
            col = ACCENT_GREEN if t < 0.55 else (ACCENT_GOLD if t < 1.35 else ACCENT_CORAL)
            bg = self.make_card(width=6.4, height=1.05, fill_color=CARD_BG, stroke_color=col, stroke_width=2.4)
            txt = self.make_text(f"T = {t:.2f}   ·   {mode}", font_size=28, weight="BOLD", color=col, max_width=5.9)
            return VGroup(bg, txt.move_to(bg.get_center())).move_to(UP * 1.95)

        temp_badge = always_redraw(make_temp_badge)

        # Dynamic Probability Bar Chart
        chart_base_y = -2.35
        max_bar_h = 3.1
        xs = [-2.55, -0.85, 0.85, 2.55]

        def make_bars() -> VGroup:
            probs = softmax(logits, temp_tracker.get_value())
            grp = VGroup()
            baseline = Rectangle(width=7.2, height=0.04, fill_color="#334155", fill_opacity=1.0, stroke_width=0)
            baseline.move_to([0, chart_base_y, 0])
            grp.add(baseline)
            for x_pos, tok, p, col in zip(xs, labels, probs, colors):
                h = max(0.08, p * max_bar_h)
                bar = Rectangle(width=1.1, height=h, fill_color=col, fill_opacity=0.88, stroke_color=col, stroke_width=1.5)
                bar.move_to([x_pos, chart_base_y + h / 2.0 + 0.03, 0])
                pct = self.make_text(f"{int(round(p * 100))}%", font_size=24, weight="BOLD", color=WHITE)
                pct.move_to([x_pos, chart_base_y + h + 0.34, 0])
                lbl = self.make_text(tok, font_size=24, color=TEXT_MUTED)
                lbl.move_to([x_pos, chart_base_y - 0.38, 0])
                grp.add(bar, pct, lbl)
            return grp

        bars = always_redraw(make_bars)

        note_bg = self.make_card(width=7.8, height=1.5, fill_color="#10233F", stroke_color=ACCENT_BLUE, stroke_width=2.4)
        note_txt = self.make_text(
            "Low T sharpens the top token · High T flattens probabilities",
            font_size=23,
            color=WHITE,
            max_width=7.2,
        )
        note_card = VGroup(note_bg, note_txt.move_to(note_bg.get_center())).move_to(DOWN * 4.3)

        self.play(FadeIn(eq_card, shift=UP * 0.15), FadeIn(temp_badge), FadeIn(bars), run_time=1.0)
        self.wait(0.8)
        # Sharpen (T: 1.0 -> 0.25)
        self.play(temp_tracker.animate.set_value(0.25), run_time=2.6)
        self.wait(1.0)
        # Flatten (T: 0.25 -> 2.40)
        self.play(temp_tracker.animate.set_value(2.40), run_time=2.8)
        self.wait(0.8)
        # Return to balanced + summary card
        self.play(temp_tracker.animate.set_value(0.80), FadeIn(note_card, shift=UP * 0.2), run_time=1.5)
        self.play(Indicate(note_bg, color=ACCENT_BLUE, scale_factor=1.03), run_time=0.8)
        self.wait(0.6)
