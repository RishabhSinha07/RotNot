"""40-second L3 research reel for OVHead Reranking (arXiv:2612.34997)."""

from __future__ import annotations

from manim import (
    DOWN,
    LEFT,
    RIGHT,
    UP,
    WHITE,
    FadeIn,
    FadeOut,
    Indicate,
    Rectangle,
    VGroup,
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


class OvHeadRerankingL3(RotNotScene):
    def construct(self) -> None:
        self.add_credit_banner()
        header = self.add_header("OVHead Reranking", badge="L3 • Research")
        self.play(FadeIn(header, shift=DOWN * 0.2), run_time=0.5)

        # ------------------------------------------------------------------
        # Beat 1: Hook — Negative filler tokens cancel out answer tokens
        # ------------------------------------------------------------------
        with self.beat("hook"):
            chart_bg = self.make_card(width=7.8, height=3.4, fill_color=CARD_BG, stroke_color=CARD_STROKE, stroke_width=2.4)
            chart_title = self.make_text("Token OV Projections  ⟨W_O v_n, u_t⟩", font_size=25, weight="BOLD", color=TEXT_MUTED)
            chart_title.move_to(chart_bg.get_top() + DOWN * 0.45)

            baseline = Rectangle(width=6.8, height=0.03, fill_color="#475569", fill_opacity=1.0, stroke_width=0)
            baseline.move_to(chart_bg.get_center() + DOWN * 0.15)

            tokens = [
                ("the", -0.55, ACCENT_CORAL),
                ("signed", -0.35, ACCENT_CORAL),
                ("box#84", +0.85, ACCENT_GREEN),
                ("at", -0.45, ACCENT_CORAL),
                ("front", +1.35, ACCENT_GREEN),
                ("desk", +1.45, ACCENT_GREEN),
            ]
            bars = VGroup()
            xs = [-2.75, -1.65, -0.55, 0.55, 1.65, 2.75]
            for x_pos, (tok, val, col) in zip(xs, tokens):
                h = abs(val) * 0.72
                bar = Rectangle(width=0.62, height=h, fill_color=col, fill_opacity=0.88, stroke_width=0)
                if val >= 0:
                    bar.move_to([x_pos, baseline.get_y() + h / 2.0 + 0.03, 0])
                else:
                    bar.move_to([x_pos, baseline.get_y() - h / 2.0 - 0.03, 0])
                lbl = self.make_text(tok, font_size=18, color=WHITE, max_width=0.95)
                lbl.move_to([x_pos, chart_bg.get_bottom()[1] + 0.32, 0])
                bars.add(VGroup(bar, lbl))

            hook_chart = VGroup(chart_bg, chart_title, baseline, bars).move_to(UP * 2.4)
            self.play(FadeIn(hook_chart, shift=UP * 0.15), run_time=1.1)

        # ------------------------------------------------------------------
        # Beat 2: Positive projection clipping equation
        # ------------------------------------------------------------------
        with self.beat("formula"):
            eq_bg = self.make_card(width=7.8, height=2.55, fill_color="#10233F", stroke_color=ACCENT_BLUE, stroke_width=3.0)
            eq_tag = self.make_text("POSITIVE OV ATTRIBUTION", font_size=21, weight="BOLD", color=ACCENT_BLUE)
            eq_main = self.make_text(
                "Score(d)  =  Σ  a_(t,n) · max( ⟨W_O v_n, u_t⟩ , 0 )",
                font_size=26,
                weight="BOLD",
                color=ACCENT_GOLD,
                max_width=7.2,
            )
            eq_sub = self.make_text(
                "Clips negative filler noise to 0  →  preserves true evidence",
                font_size=22,
                color=WHITE,
                max_width=7.2,
            )
            eq_card = VGroup(
                eq_bg,
                VGroup(eq_tag, eq_main, eq_sub).arrange(DOWN, buff=0.22).move_to(eq_bg.get_center()),
            ).move_to(DOWN * 1.1)

            # Fade out negative red bars to show max(..., 0) clipping visually!
            neg_bars = [bars[0][0], bars[1][0], bars[3][0]]
            self.play(FadeIn(eq_card, shift=UP * 0.2), run_time=0.95)
            self.play(*[b.animate.set_opacity(0.15) for b in neg_bars], run_time=0.9)
            self.play(Indicate(eq_main, color=ACCENT_GOLD, scale_factor=1.05), run_time=0.8)

        # ------------------------------------------------------------------
        # Beat 3: Calibrated Deeper OV Head Selection
        # ------------------------------------------------------------------
        with self.beat("head_selection"):
            self.play(FadeOut(hook_chart), eq_card.animate.move_to(UP * 3.05), run_time=0.7)

            hs_bg = self.make_card(width=7.8, height=2.7, fill_color="#1D1631", stroke_color=ACCENT_PURPLE, stroke_width=2.6)
            hs_title = self.make_text("Calibrated Deeper OV Heads  (h ∈ H_K)", font_size=27, weight="BOLD", color=ACCENT_PURPLE)
            hs_body = self.make_text(
                "• Selected once on a small calibration set\n"
                "• ~50% differ from QK-selected heads\n"
                "• Concentrated in middle-to-upper layers",
                font_size=23,
                color=WHITE,
                max_width=7.1,
                line_spacing=1.32,
            )
            hs_card = VGroup(
                hs_bg,
                VGroup(hs_title, hs_body).arrange(DOWN, buff=0.22).move_to(hs_bg.get_center()),
            ).move_to(DOWN * 0.15)

            self.play(FadeIn(hs_card, shift=UP * 0.2), run_time=0.95)
            self.play(Indicate(hs_bg, color=ACCENT_PURPLE, scale_factor=1.03), run_time=0.8)

        # ------------------------------------------------------------------
        # Beat 4: Benchmark Results (BEIR +4.1, BRIGHT-Pro +3.3)
        # ------------------------------------------------------------------
        with self.beat("takeaway"):
            beir_bg = self.make_card(width=3.65, height=2.3, fill_color="#0E241C", stroke_color=ACCENT_GREEN, stroke_width=2.8)
            beir_num = self.make_text("+4.1", font_size=50, weight="BOLD", color=ACCENT_GREEN)
            beir_lbl = self.make_text("NDCG@10 on BEIR\nvs. QK baselines", font_size=20, color=WHITE, line_spacing=1.2)
            beir_card = VGroup(
                beir_bg, VGroup(beir_num, beir_lbl).arrange(DOWN, buff=0.14).move_to(beir_bg.get_center())
            ).move_to(LEFT * 2.0 + DOWN * 3.35)

            bright_bg = self.make_card(width=3.65, height=2.3, fill_color="#10233F", stroke_color=ACCENT_BLUE, stroke_width=2.8)
            bright_num = self.make_text("+3.3", font_size=50, weight="BOLD", color=ACCENT_BLUE)
            bright_lbl = self.make_text("BRIGHT-Pro\nreasoning search", font_size=20, color=WHITE, line_spacing=1.2)
            bright_card = VGroup(
                bright_bg, VGroup(bright_num, bright_lbl).arrange(DOWN, buff=0.14).move_to(bright_bg.get_center())
            ).move_to(RIGHT * 2.0 + DOWN * 3.35)

            self.play(FadeIn(beir_card, shift=UP * 0.2), FadeIn(bright_card, shift=UP * 0.2), run_time=1.0)
            self.play(
                Indicate(beir_bg, color=ACCENT_GREEN, scale_factor=1.04),
                Indicate(bright_bg, color=ACCENT_BLUE, scale_factor=1.04),
                run_time=0.9,
            )
