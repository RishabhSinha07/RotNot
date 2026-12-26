"""36-second L2 mechanics reel for Answer Direction Extraction (arXiv:2612.34997)."""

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
    ACCENT_GOLD,
    ACCENT_GREEN,
    ACCENT_PURPLE,
    CARD_BG,
    CARD_STROKE,
    TEXT_MUTED,
    RotNotScene,
)


class AnswerDirectionL2(RotNotScene):
    def construct(self) -> None:
        self.add_credit_banner()
        header = self.add_header("Answer Direction", badge="L2 • Mechanics")
        self.play(FadeIn(header, shift=DOWN * 0.2), run_time=0.5)

        # ------------------------------------------------------------------
        # Beat 1: Hook — Missing ground truth + mixed prior problem
        # ------------------------------------------------------------------
        with self.beat("hook"):
            prob_bg = self.make_card(width=7.8, height=3.1, fill_color=CARD_BG, stroke_color=ACCENT_GOLD, stroke_width=2.6)
            p1 = self.make_text("Reranking Challenge", font_size=34, weight="BOLD", color=ACCENT_GOLD)
            p2 = self.make_text(
                "1. No ground-truth answer at test time\n2. Hidden states mix passage facts + LLM prior",
                font_size=26,
                color=WHITE,
                max_width=7.2,
                line_spacing=1.35,
            )
            prob_card = VGroup(
                prob_bg, VGroup(p1, p2).arrange(DOWN, buff=0.28).move_to(prob_bg.get_center())
            ).move_to(UP * 1.2)

            self.play(FadeIn(prob_card, shift=UP * 0.2), run_time=1.0)
            self.play(Indicate(prob_bg, color=ACCENT_GOLD, scale_factor=1.03), run_time=0.8)

        # ------------------------------------------------------------------
        # Beat 2: Pass 1 (With Passages -> h_doc)
        # ------------------------------------------------------------------
        with self.beat("dual_pass"):
            self.play(FadeOut(prob_card), run_time=0.45)

            pass1_bg = self.make_card(width=7.8, height=2.0, fill_color="#0F261D", stroke_color=ACCENT_GREEN, stroke_width=2.6)
            p1_tag = self.make_text("PASS 1  •  WITH PASSAGES", font_size=22, weight="BOLD", color=ACCENT_GREEN)
            p1_flow = self.make_text("Passages + Query  →  Short Answer  →  h_doc", font_size=26, weight="BOLD", color=WHITE, max_width=7.2)
            p1_sub = self.make_text("Contains:  Passage Evidence  +  Model Prior", font_size=22, color=TEXT_MUTED, max_width=7.2)
            pass1_card = VGroup(
                pass1_bg,
                VGroup(p1_tag, p1_flow, p1_sub).arrange(DOWN, buff=0.14).move_to(pass1_bg.get_center()),
            ).move_to(UP * 3.25)

            self.play(FadeIn(pass1_card, shift=UP * 0.2), run_time=1.0)
            self.play(Indicate(pass1_bg, color=ACCENT_GREEN, scale_factor=1.03), run_time=0.8)

        # ------------------------------------------------------------------
        # Beat 3: Pass 2 (Without Passages -> h_empty) and subtraction
        # ------------------------------------------------------------------
        with self.beat("subtract_prior"):
            minus_txt = self.make_text("−", font_size=54, weight="BOLD", color=ACCENT_GOLD).move_to(UP * 1.65)

            pass2_bg = self.make_card(width=7.8, height=2.0, fill_color="#1D1631", stroke_color=ACCENT_PURPLE, stroke_width=2.6)
            p2_tag = self.make_text("PASS 2  •  NO PASSAGES  (∅)", font_size=22, weight="BOLD", color=ACCENT_PURPLE)
            p2_flow = self.make_text("∅ + Query  →  Same Answer Tokens  →  h_empty", font_size=26, weight="BOLD", color=WHITE, max_width=7.2)
            p2_sub = self.make_text("Contains:  Model Prior Knowledge Only", font_size=22, color=TEXT_MUTED, max_width=7.2)
            pass2_card = VGroup(
                pass2_bg,
                VGroup(p2_tag, p2_flow, p2_sub).arrange(DOWN, buff=0.14).move_to(pass2_bg.get_center()),
            ).move_to(UP * 0.05)

            down_arrow = Arrow(pass2_card.get_bottom() + DOWN * 0.08, DOWN * 2.15, color=ACCENT_BLUE, stroke_width=5.0)

            self.play(FadeIn(minus_txt), FadeIn(pass2_card, shift=UP * 0.2), run_time=1.0)
            self.play(Create(down_arrow), run_time=0.6)

        # ------------------------------------------------------------------
        # Beat 4: Takeaway — u_t = h_doc - h_empty
        # ------------------------------------------------------------------
        with self.beat("takeaway"):
            res_bg = self.make_card(width=7.8, height=2.45, fill_color="#10233F", stroke_color=ACCENT_BLUE, stroke_width=3.2)
            r_eq = self.make_text("u_t  =  h_doc  −  h_empty", font_size=38, weight="BOLD", color=ACCENT_GOLD)
            r_desc = self.make_text(
                "Isolates pure passage evidence (no prior).\nFinal part: Positive OVHead Scoring  →",
                font_size=24,
                color=WHITE,
                max_width=7.2,
                line_spacing=1.22,
            )
            res_card = VGroup(
                res_bg, VGroup(r_eq, r_desc).arrange(DOWN, buff=0.22).move_to(res_bg.get_center())
            ).move_to(DOWN * 3.55)

            self.play(FadeIn(res_card, shift=UP * 0.2), run_time=0.95)
            self.play(Indicate(res_bg, color=ACCENT_BLUE, scale_factor=1.04), run_time=0.8)
