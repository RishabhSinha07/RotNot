"""42-second L3 research reel for FlashAttention (arXiv:2205.14135)."""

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
    VGroup,
)

from rotnot.scene_base import (
    ACCENT_BLUE,
    ACCENT_CORAL,
    ACCENT_GOLD,
    ACCENT_GREEN,
    ACCENT_PURPLE,
    CARD_BG,
    TEXT_MUTED,
    RotNotScene,
)


class FlashAttentionL3(RotNotScene):
    def construct(self) -> None:
        self.add_credit_banner()
        header = self.add_header("FlashAttention", badge="L3 • Research")
        self.play(FadeIn(header, shift=DOWN * 0.2), run_time=0.5)

        # ------------------------------------------------------------------
        # Beat 1: Hook — Backward Pass dilemma
        # ------------------------------------------------------------------
        with self.beat("hook"):
            hk_bg = self.make_card(width=7.8, height=2.65, fill_color=CARD_BG, stroke_color=ACCENT_CORAL, stroke_width=2.6)
            hk_t = self.make_text("The Backward Pass Dilemma", font_size=32, weight="BOLD", color=ACCENT_CORAL)
            hk_b = self.make_text(
                "Standard backprop stores the N×N matrix\nin HBM to compute gradients—breaking O(N) memory.",
                font_size=24,
                color=WHITE,
                max_width=7.2,
                line_spacing=1.28,
            )
            hk_card = VGroup(
                hk_bg, VGroup(hk_t, hk_b).arrange(DOWN, buff=0.22).move_to(hk_bg.get_center())
            ).move_to(UP * 1.5)

            self.play(FadeIn(hk_card, shift=UP * 0.2), run_time=0.9)
            self.play(Indicate(hk_bg, color=ACCENT_CORAL, scale_factor=1.03), run_time=0.8)

        # ------------------------------------------------------------------
        # Beat 2: On-chip Recomputation (More FLOPs = Faster Wall Clock!)
        # ------------------------------------------------------------------
        with self.beat("recompute"):
            self.play(FadeOut(hk_card), run_time=0.4)

            rec_bg = self.make_card(width=7.8, height=2.55, fill_color="#1D1631", stroke_color=ACCENT_PURPLE, stroke_width=2.8)
            rec_tag = self.make_text("ON-CHIP RECOMPUTATION", font_size=21, weight="BOLD", color=ACCENT_PURPLE)
            rec_main = self.make_text("Save only (m, ℓ)  →  Recompute in SRAM", font_size=28, weight="BOLD", color=ACCENT_GOLD, max_width=7.2)
            rec_sub = self.make_text(
                "Extra FLOPs are tiny compared to avoiding\nslow HBM reads → faster wall-clock time!",
                font_size=23,
                color=WHITE,
                max_width=7.2,
                line_spacing=1.24,
            )
            rec_card = VGroup(
                rec_bg, VGroup(rec_tag, rec_main, rec_sub).arrange(DOWN, buff=0.18).move_to(rec_bg.get_center())
            ).move_to(UP * 2.95)

            self.play(FadeIn(rec_card, shift=UP * 0.2), run_time=0.95)
            self.play(Indicate(rec_bg, color=ACCENT_PURPLE, scale_factor=1.03), run_time=0.8)

        # ------------------------------------------------------------------
        # Beat 3: IO Complexity Bound O(N^2 d^2 M^-1)
        # ------------------------------------------------------------------
        with self.beat("io_bound"):
            io_bg = self.make_card(width=7.8, height=2.55, fill_color="#10233F", stroke_color=ACCENT_BLUE, stroke_width=3.0)
            io_tag = self.make_text("IO COMPLEXITY  (HBM ACCESSES)", font_size=20, weight="BOLD", color=ACCENT_BLUE)
            io_eq = self.make_text("Standard: Ω(Nd + N²)   →   Flash: O(N² d² M⁻¹)", font_size=25, weight="BOLD", color=ACCENT_GOLD, max_width=7.2)
            io_sub = self.make_text(
                "Up to 9× fewer HBM reads/writes  (M = SRAM size)\nProvably optimal across SRAM sizes",
                font_size=22,
                color=WHITE,
                max_width=7.2,
                line_spacing=1.24,
            )
            io_card = VGroup(
                io_bg, VGroup(io_tag, io_eq, io_sub).arrange(DOWN, buff=0.18).move_to(io_bg.get_center())
            ).move_to(DOWN * 0.1)

            self.play(FadeIn(io_card, shift=UP * 0.2), run_time=0.95)
            self.play(Indicate(io_eq, color=ACCENT_GOLD, scale_factor=1.04), run_time=0.8)

        # ------------------------------------------------------------------
        # Beat 4: Real-world results (GPT-2 3x, BERT 15%, 16K-64K Context)
        # ------------------------------------------------------------------
        with self.beat("paper_bridge"):
            c1_bg = self.make_card(width=3.65, height=2.3, fill_color="#0E241C", stroke_color=ACCENT_GREEN, stroke_width=2.8)
            c1_n = self.make_text("3×", font_size=54, weight="BOLD", color=ACCENT_GREEN)
            c1_l = self.make_text("Faster GPT-2\n+15% BERT-large", font_size=21, color=WHITE, line_spacing=1.2)
            c1 = VGroup(c1_bg, VGroup(c1_n, c1_l).arrange(DOWN, buff=0.12).move_to(c1_bg.get_center())).move_to(LEFT * 2.0 + DOWN * 3.35)

            c2_bg = self.make_card(width=3.65, height=2.3, fill_color="#10233F", stroke_color=ACCENT_BLUE, stroke_width=2.8)
            c2_n = self.make_text("64K", font_size=50, weight="BOLD", color=ACCENT_BLUE)
            c2_l = self.make_text("First to solve\nPath-X & Path-256", font_size=21, color=WHITE, line_spacing=1.2)
            c2 = VGroup(c2_bg, VGroup(c2_n, c2_l).arrange(DOWN, buff=0.12).move_to(c2_bg.get_center())).move_to(RIGHT * 2.0 + DOWN * 3.35)

            self.play(FadeIn(c1, shift=UP * 0.2), FadeIn(c2, shift=UP * 0.2), run_time=1.0)
            self.play(
                Indicate(c1_bg, color=ACCENT_GREEN, scale_factor=1.04),
                Indicate(c2_bg, color=ACCENT_BLUE, scale_factor=1.04),
                run_time=0.9,
            )
