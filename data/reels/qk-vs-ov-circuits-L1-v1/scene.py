"""38-second L1 intuition reel for QK vs. OV Circuits (arXiv:2612.34997 Figure 1a)."""

from __future__ import annotations

from manim import (
    DOWN,
    LEFT,
    RIGHT,
    UP,
    WHITE,
    Arrow,
    Create,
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
    CARD_BG,
    CARD_STROKE,
    TEXT_MUTED,
    RotNotScene,
)


class QkVsOvCircuitsL1(RotNotScene):
    def construct(self) -> None:
        self.add_credit_banner()
        header = self.add_header("QK vs. OV Circuits", badge="L1 • Intuition")
        self.play(FadeIn(header, shift=DOWN * 0.2), run_time=0.5)

        # ------------------------------------------------------------------
        # Beat 1: Hook — Anna's Box #84 example from Figure 1a
        # ------------------------------------------------------------------
        with self.beat("hook"):
            q_bg = self.make_card(width=7.8, height=1.5, fill_color="#261E12", stroke_color=ACCENT_GOLD, stroke_width=2.5)
            q_txt = self.make_text(
                "Query: Anna’s delivery is box #84.\nWhere was Anna’s package left?",
                font_size=26,
                weight="BOLD",
                color=ACCENT_GOLD,
                max_width=7.2,
                line_spacing=1.18,
            ).move_to(q_bg.get_center())
            q_card = VGroup(q_bg, q_txt).move_to(UP * 3.85)

            d1_bg = self.make_card(width=7.8, height=1.55, fill_color=CARD_BG, stroke_color=ACCENT_CORAL, stroke_width=2.2)
            d1_lbl = self.make_text("Passage d1  (Distractor)", font_size=22, weight="BOLD", color=ACCENT_CORAL)
            d1_body = self.make_text(
                "“Nobody knew where Anna’s package was left.”",
                font_size=24,
                color=WHITE,
                max_width=7.2,
            )
            d1_card = VGroup(
                d1_bg, VGroup(d1_lbl, d1_body).arrange(DOWN, buff=0.14).move_to(d1_bg.get_center())
            ).move_to(UP * 1.65)

            d2_bg = self.make_card(width=7.8, height=1.55, fill_color=CARD_BG, stroke_color=ACCENT_GREEN, stroke_width=2.2)
            d2_lbl = self.make_text("Passage d2  (Relevant)", font_size=22, weight="BOLD", color=ACCENT_GREEN)
            d2_body = self.make_text(
                "“Reception signed for box #84 at the front desk.”",
                font_size=24,
                color=WHITE,
                max_width=7.2,
            )
            d2_card = VGroup(
                d2_bg, VGroup(d2_lbl, d2_body).arrange(DOWN, buff=0.14).move_to(d2_bg.get_center())
            ).move_to(DOWN * 0.35)

            self.play(FadeIn(q_card, shift=UP * 0.15), run_time=0.8)
            self.play(FadeIn(d1_card, shift=UP * 0.15), run_time=0.9)
            self.play(FadeIn(d2_card, shift=UP * 0.15), run_time=0.9)

        # ------------------------------------------------------------------
        # Beat 2: QK Attention trap (fooled by surface word overlap)
        # ------------------------------------------------------------------
        with self.beat("qk_trap"):
            qk_bg = self.make_card(width=7.8, height=2.25, fill_color="#2A1219", stroke_color=ACCENT_CORAL, stroke_width=2.8)
            qk_title = self.make_text("QK Attention  (Where heads look)", font_size=26, weight="BOLD", color=ACCENT_CORAL)
            qk_scores = self.make_text("d1 (Distractor): 1.12   >   d2 (Relevant): 0.45", font_size=26, weight="BOLD", color=WHITE, max_width=7.2)
            qk_verdict = self.make_text("✗  Fooled by repeated words from the query", font_size=23, color=TEXT_MUTED, max_width=7.2)
            qk_card = VGroup(
                qk_bg,
                VGroup(qk_title, qk_scores, qk_verdict).arrange(DOWN, buff=0.18).move_to(qk_bg.get_center()),
            ).move_to(DOWN * 3.1)

            self.play(FadeIn(qk_card, shift=UP * 0.2), run_time=0.9)
            self.play(Indicate(d1_card[0], color=ACCENT_CORAL, scale_factor=1.03), run_time=0.8)

        # ------------------------------------------------------------------
        # Beat 3: Two Circuits inside every Attention Head
        # ------------------------------------------------------------------
        with self.beat("two_circuits"):
            self.play(FadeOut(d1_card), FadeOut(d2_card), FadeOut(qk_card), run_time=0.55)

            left_bg = self.make_card(width=3.65, height=3.1, fill_color=CARD_BG, stroke_color=ACCENT_GOLD, stroke_width=2.6)
            l_title = self.make_text("QK Circuit", font_size=32, weight="BOLD", color=ACCENT_GOLD)
            l_sub = self.make_text("WHERE\nTO LOOK", font_size=26, weight="BOLD", color=WHITE, line_spacing=1.15)
            l_desc = self.make_text("Computes scalar\nattention weights", font_size=21, color=TEXT_MUTED, line_spacing=1.15)
            left_card = VGroup(
                left_bg, VGroup(l_title, l_sub, l_desc).arrange(DOWN, buff=0.22).move_to(left_bg.get_center())
            ).move_to(LEFT * 2.0 + UP * 0.5)

            right_bg = self.make_card(width=3.65, height=3.1, fill_color="#0F261D", stroke_color=ACCENT_GREEN, stroke_width=2.8)
            r_title = self.make_text("OV Circuit", font_size=32, weight="BOLD", color=ACCENT_GREEN)
            r_sub = self.make_text("WHAT\nTO WRITE", font_size=26, weight="BOLD", color=WHITE, line_spacing=1.15)
            r_desc = self.make_text("Moves answer facts\ninto hidden state", font_size=21, color=TEXT_MUTED, line_spacing=1.15)
            right_card = VGroup(
                right_bg, VGroup(r_title, r_sub, r_desc).arrange(DOWN, buff=0.22).move_to(right_bg.get_center())
            ).move_to(RIGHT * 2.0 + UP * 0.5)

            bridge = Arrow(left_card.get_right(), right_card.get_left(), color=ACCENT_BLUE, buff=0.1, stroke_width=4.0)

            self.play(FadeIn(left_card, shift=UP * 0.2), FadeIn(right_card, shift=UP * 0.2), run_time=1.0)
            self.play(Create(bridge), run_time=0.6)
            self.play(Indicate(right_card[0], color=ACCENT_GREEN, scale_factor=1.04), run_time=0.9)

        # ------------------------------------------------------------------
        # Beat 4: Takeaway — OVHead scores d2 = 2.56 vs d1 = 0.19
        # ------------------------------------------------------------------
        with self.beat("takeaway"):
            ov_bg = self.make_card(width=7.8, height=2.45, fill_color="#0E241C", stroke_color=ACCENT_GREEN, stroke_width=3.0)
            ov_title = self.make_text("OVHead  (What heads actually use)", font_size=27, weight="BOLD", color=ACCENT_GREEN)
            ov_scores = self.make_text("d2 (Relevant): 2.56   >   d1 (Distractor): 0.19", font_size=26, weight="BOLD", color=WHITE, max_width=7.2)
            ov_verdict = self.make_text("Next up: Answer Direction Extraction  →", font_size=24, color=ACCENT_BLUE, max_width=7.2)
            ov_card = VGroup(
                ov_bg,
                VGroup(ov_title, ov_scores, ov_verdict).arrange(DOWN, buff=0.2).move_to(ov_bg.get_center()),
            ).move_to(DOWN * 3.15)

            self.play(FadeIn(ov_card, shift=UP * 0.2), run_time=0.95)
            self.play(Indicate(ov_bg, color=ACCENT_GREEN, scale_factor=1.03), run_time=0.8)
