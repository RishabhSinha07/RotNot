"""34-second L1 intuition reel for Dot Product Similarity — crisp 9:16 portrait layout."""

from __future__ import annotations

import numpy as np
from manim import (
    DOWN,
    LEFT,
    RIGHT,
    UP,
    WHITE,
    Arrow,
    Circle,
    Create,
    FadeIn,
    FadeOut,
    Indicate,
    Transform,
    VGroup,
)

from rotnot.scene_base import (
    ACCENT_BLUE,
    ACCENT_CORAL,
    ACCENT_GOLD,
    ACCENT_GREEN,
    CARD_BG,
    CARD_STROKE,
    TEXT_MUTED,
    RotNotScene,
)


class DotProductL1(RotNotScene):
    def construct(self) -> None:
        self.add_credit_banner()
        header = self.add_header("Dot Product", badge="L1 • Intuition")
        self.play(FadeIn(header, shift=DOWN * 0.2), run_time=0.5)

        origin = np.array([0.0, 0.9, 0.0])
        radius = 2.35

        # ------------------------------------------------------------------
        # Beat 1: Hook — Words as vectors in space
        # ------------------------------------------------------------------
        with self.beat("hook"):
            ring = Circle(
                radius=radius,
                color="#233252",
                stroke_width=2.2,
                fill_color=CARD_BG,
                fill_opacity=0.45,
            ).move_to(origin)

            vec_a = Arrow(
                origin,
                origin + np.array([radius * 0.86, radius * 0.42, 0.0]),
                buff=0,
                color=ACCENT_GOLD,
                stroke_width=6.0,
            )
            lbl_a = self.make_text("vector A", font_size=26, weight="BOLD", color=ACCENT_GOLD)
            lbl_a.next_to(vec_a.get_end(), DOWN, buff=0.18).shift(RIGHT * 0.35)

            vec_b = Arrow(
                origin,
                origin + np.array([radius * 0.72, radius * 0.64, 0.0]),
                buff=0,
                color=ACCENT_BLUE,
                stroke_width=6.0,
            )
            lbl_b = self.make_text("vector B", font_size=26, weight="BOLD", color=ACCENT_BLUE)
            lbl_b.next_to(vec_b.get_end(), UP, buff=0.18).shift(LEFT * 0.45)

            hook_q = self.make_text(
                "How closely do two word vectors align?",
                font_size=30,
                weight="BOLD",
                color=WHITE,
                max_width=7.6,
            ).move_to(DOWN * 2.55)

            self.play(Create(ring), run_time=0.7)
            self.play(Create(vec_a), FadeIn(lbl_a), Create(vec_b), FadeIn(lbl_b), run_time=1.0)
            self.play(FadeIn(hook_q, shift=UP * 0.15), run_time=0.7)

        # ------------------------------------------------------------------
        # Beat 2: Aligned vectors -> large positive dot product
        # ------------------------------------------------------------------
        with self.beat("aligned"):
            self.play(FadeOut(hook_q), run_time=0.35)

            def make_score_card(score_txt: str, desc_txt: str, accent: str) -> VGroup:
                bg = self.make_card(
                    width=7.4,
                    height=2.1,
                    fill_color=CARD_BG,
                    stroke_color=accent,
                    stroke_width=3.0,
                )
                s = self.make_text(f"A · B  =  {score_txt}", font_size=42, weight="BOLD", color=accent)
                d = self.make_text(desc_txt, font_size=26, color=TEXT_MUTED, max_width=6.8)
                inner = VGroup(s, d).arrange(DOWN, buff=0.18).move_to(bg.get_center())
                return VGroup(bg, inner).move_to(DOWN * 3.15)

            score_card = make_score_card("+0.94", "Same direction  →  Strong match", ACCENT_GREEN)
            self.play(FadeIn(score_card, shift=UP * 0.2), run_time=0.8)
            self.play(Indicate(score_card[0], color=ACCENT_GREEN, scale_factor=1.04), run_time=0.9)

        # ------------------------------------------------------------------
        # Beat 3: Orthogonal (0.00) -> Opposite (-0.94)
        # ------------------------------------------------------------------
        with self.beat("orthogonal"):
            vec_b_ortho = Arrow(
                origin,
                origin + np.array([-radius * 0.42, radius * 0.86, 0.0]),
                buff=0,
                color=ACCENT_BLUE,
                stroke_width=6.0,
            )
            lbl_b_ortho = self.make_text("vector B", font_size=26, weight="BOLD", color=ACCENT_BLUE)
            lbl_b_ortho.next_to(vec_b_ortho.get_end(), LEFT, buff=0.18)
            score_ortho = make_score_card("0.00", "90° apart  →  Unrelated", TEXT_MUTED)

            self.play(
                Transform(vec_b, vec_b_ortho),
                Transform(lbl_b, lbl_b_ortho),
                Transform(score_card, score_ortho),
                run_time=1.3,
            )
            self.wait(0.7)

            vec_b_opp = Arrow(
                origin,
                origin + np.array([-radius * 0.86, -radius * 0.42, 0.0]),
                buff=0,
                color=ACCENT_CORAL,
                stroke_width=6.0,
            )
            lbl_b_opp = self.make_text("vector B", font_size=26, weight="BOLD", color=ACCENT_CORAL)
            lbl_b_opp.next_to(vec_b_opp.get_end(), DOWN, buff=0.18)
            score_opp = make_score_card("−0.94", "Opposite direction  →  Mismatch", ACCENT_CORAL)

            self.play(
                Transform(vec_b, vec_b_opp),
                Transform(lbl_b, lbl_b_opp),
                Transform(score_card, score_opp),
                run_time=1.3,
            )

        # ------------------------------------------------------------------
        # Beat 4: Takeaway — Powers every attention head
        # ------------------------------------------------------------------
        with self.beat("takeaway"):
            vec_b_aligned = Arrow(
                origin,
                origin + np.array([radius * 0.82, radius * 0.48, 0.0]),
                buff=0,
                color=ACCENT_GREEN,
                stroke_width=6.5,
            )
            lbl_b_aligned = self.make_text("Key", font_size=26, weight="BOLD", color=ACCENT_GREEN)
            lbl_b_aligned.next_to(vec_b_aligned.get_end(), UP, buff=0.22).shift(LEFT * 0.25)
            lbl_a_q = self.make_text("Query", font_size=26, weight="BOLD", color=ACCENT_GOLD)
            lbl_a_q.next_to(vec_a.get_end(), DOWN, buff=0.24).shift(RIGHT * 0.25)

            takeaway_bg = self.make_card(
                width=7.8,
                height=2.55,
                fill_color="#10233F",
                stroke_color=ACCENT_BLUE,
                stroke_width=3.0,
            )
            t_tag = self.make_text("PAPER BRIDGE  •  OVHEAD (2026)", font_size=20, weight="BOLD", color=ACCENT_BLUE)
            t1 = self.make_text("Q · K only shows where LLMs look", font_size=31, weight="BOLD", color=ACCENT_GOLD, max_width=7.2)
            t2 = self.make_text(
                "Not what they actually use to answer.\nNext up: Self-Attention  →",
                font_size=24,
                color=WHITE,
                max_width=7.2,
                line_spacing=1.22,
            )
            takeaway_card = VGroup(
                takeaway_bg,
                VGroup(t_tag, t1, t2).arrange(DOWN, buff=0.16).move_to(takeaway_bg.get_center()),
            ).move_to(DOWN * 3.15)

            self.play(
                Transform(vec_b, vec_b_aligned),
                Transform(lbl_b, lbl_b_aligned),
                Transform(lbl_a, lbl_a_q),
                FadeOut(score_card),
                FadeIn(takeaway_card, shift=UP * 0.2),
                run_time=1.1,
            )
            self.play(Indicate(takeaway_bg, color=ACCENT_BLUE, scale_factor=1.03), run_time=0.8)
