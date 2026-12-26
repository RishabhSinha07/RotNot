"""35-second L1 intuition reel for Self-Attention — crisp 9:16 portrait layout."""

from __future__ import annotations

from manim import (
    DOWN,
    LEFT,
    RIGHT,
    UP,
    WHITE,
    Create,
    CurvedArrow,
    FadeIn,
    FadeOut,
    GrowFromEdge,
    Indicate,
    Rectangle,
    RoundedRectangle,
    VGroup,
)

from rotnot.scene_base import (
    ACCENT_BLUE,
    ACCENT_GOLD,
    ACCENT_GREEN,
    CARD_BG,
    CARD_STROKE,
    TEXT_MUTED,
    RotNotScene,
)


class SelfAttentionL1(RotNotScene):
    def construct(self) -> None:
        self.add_credit_banner()
        header = self.add_header("Self-Attention", badge="L1 • Intuition")
        self.play(FadeIn(header, shift=DOWN * 0.25), run_time=0.55)

        # ------------------------------------------------------------------
        # Beat 1: Hook — Winograd pronoun ambiguity in a spacious hero card
        # ------------------------------------------------------------------
        with self.beat("hook"):
            hero_bg = self.make_card(
                width=7.8,
                height=3.6,
                fill_color=CARD_BG,
                stroke_color=CARD_STROKE,
                stroke_width=2.5,
            )
            line1 = self.make_text("“The trophy did not fit", font_size=38, color=WHITE)
            line2 = self.make_text("in the suitcase because", font_size=38, color=WHITE)
            it_word = self.make_text("it", font_size=44, weight="BOLD", color=ACCENT_GOLD)
            it_pill = RoundedRectangle(
                corner_radius=0.16,
                width=it_word.width + 0.36,
                height=it_word.height + 0.22,
                fill_color=ACCENT_GOLD,
                fill_opacity=0.18,
                stroke_color=ACCENT_GOLD,
                stroke_width=2.2,
            )
            it_word.move_to(it_pill.get_center())
            it_badge = VGroup(it_pill, it_word)
            rest = self.make_text(" was too big.”", font_size=38, color=WHITE)
            line3 = VGroup(it_badge, rest).arrange(RIGHT, buff=0.12)

            lines = VGroup(line1, line2, line3).arrange(DOWN, buff=0.28)
            lines.move_to(hero_bg.get_center())
            sentence_card = VGroup(hero_bg, lines).move_to(UP * 1.4)

            prompt_q = self.make_text(
                "How does an LLM know what “it” means?",
                font_size=30,
                color=ACCENT_GOLD,
                weight="BOLD",
                max_width=7.6,
            ).next_to(sentence_card, DOWN, buff=0.75)

            self.play(FadeIn(sentence_card, shift=UP * 0.2), run_time=1.2)
            self.play(Indicate(it_badge, color=ACCENT_GOLD, scale_factor=1.18), run_time=0.9)
            self.play(FadeIn(prompt_q, shift=UP * 0.15), run_time=0.8)

        # ------------------------------------------------------------------
        # Beat 2: Query -> Keys diagram (clean top-to-bottom vertical flow)
        # ------------------------------------------------------------------
        with self.beat("qkv_intro"):
            # Compact the quote neatly to upper stage (y = +3.95) and clear the prompt
            self.play(
                FadeOut(prompt_q, shift=DOWN * 0.15),
                sentence_card.animate.scale(0.66).move_to(UP * 3.85),
                run_time=0.75,
            )

            # Query node centered below the quote (y = +1.35)
            q_bg = self.make_card(
                width=3.6,
                height=1.18,
                fill_color="#261E12",
                stroke_color=ACCENT_GOLD,
                stroke_width=3.0,
            )
            q_word = self.make_text("“it”", font_size=38, weight="BOLD", color=ACCENT_GOLD)
            q_role = self.make_text("QUERY  (Q)", font_size=20, weight="BOLD", color=TEXT_MUTED)
            q_inner = VGroup(q_word, q_role).arrange(DOWN, buff=0.08).move_to(q_bg.get_center())
            query_node = VGroup(q_bg, q_inner).move_to(UP * 1.35)

            # Two Key candidate nodes well below Query (y = -1.65)
            def make_key_card(word: str, accent: str) -> VGroup:
                bg = self.make_card(
                    width=3.45,
                    height=1.28,
                    fill_color=CARD_BG,
                    stroke_color=accent,
                    stroke_width=2.8,
                )
                w = self.make_text(word, font_size=36, weight="BOLD", color=WHITE)
                role = self.make_text("KEY  (K)", font_size=20, weight="BOLD", color=accent)
                inner = VGroup(w, role).arrange(DOWN, buff=0.10).move_to(bg.get_center())
                return VGroup(bg, inner)

            key_trophy = make_key_card("trophy", ACCENT_GREEN).move_to(LEFT * 2.0 + DOWN * 1.65)
            key_suitcase = make_key_card("suitcase", ACCENT_BLUE).move_to(RIGHT * 2.0 + DOWN * 1.65)

            # Sleek curved arrows from Query bottom to each Key top (zero overlaps!)
            arrow_trophy = CurvedArrow(
                query_node.get_bottom() + LEFT * 0.45 + DOWN * 0.08,
                key_trophy.get_top() + UP * 0.08,
                angle=0.32,
                color=ACCENT_GOLD,
                stroke_width=4.5,
            )
            arrow_suitcase = CurvedArrow(
                query_node.get_bottom() + RIGHT * 0.45 + DOWN * 0.08,
                key_suitcase.get_top() + UP * 0.08,
                angle=-0.32,
                color=TEXT_MUTED,
                stroke_width=3.5,
            )

            self.play(FadeIn(query_node, scale=0.9), run_time=0.7)
            self.play(
                FadeIn(key_trophy, shift=UP * 0.2),
                FadeIn(key_suitcase, shift=UP * 0.2),
                run_time=0.75,
            )
            self.play(Create(arrow_trophy), Create(arrow_suitcase), run_time=1.0)

        # ------------------------------------------------------------------
        # Beat 3: Dot-product attention weights cleanly below each Key card
        # ------------------------------------------------------------------
        with self.beat("weights"):
            dot_label = self.make_text(
                "Dot Product  Q · K  →  Attention Weight",
                font_size=24,
                weight="BOLD",
                color=TEXT_MUTED,
            ).move_to(DOWN * 2.95)

            def make_score_bar(pct: float, label_txt: str, color: str, center_x: float) -> VGroup:
                bar_w = 3.1
                bar_h = 0.34
                track = RoundedRectangle(
                    corner_radius=0.12,
                    width=bar_w,
                    height=bar_h,
                    fill_color="#1E293B",
                    fill_opacity=1.0,
                    stroke_color="#334155",
                    stroke_width=1.5,
                )
                fill = Rectangle(
                    width=bar_w * pct,
                    height=bar_h - 0.04,
                    fill_color=color,
                    fill_opacity=0.92,
                    stroke_width=0,
                ).align_to(track, LEFT).shift(RIGHT * 0.02)
                pct_lbl = self.make_text(label_txt, font_size=28, weight="BOLD", color=color)
                pct_lbl.next_to(track, DOWN, buff=0.16)
                grp = VGroup(track, fill, pct_lbl)
                grp.move_to([center_x, -3.75, 0])
                return grp

            score_trophy = make_score_bar(0.78, "0.78  (high)", ACCENT_GREEN, -2.0)
            score_suitcase = make_score_bar(0.14, "0.14  (low)", ACCENT_BLUE, 2.0)

            self.play(FadeIn(dot_label), run_time=0.5)
            self.play(
                FadeIn(score_trophy[0]),
                FadeIn(score_suitcase[0]),
                GrowFromEdge(score_trophy[1], LEFT),
                GrowFromEdge(score_suitcase[1], LEFT),
                FadeIn(score_trophy[2]),
                FadeIn(score_suitcase[2]),
                arrow_trophy.animate.set_color(ACCENT_GREEN).set_stroke(width=7.5),
                arrow_suitcase.animate.set_opacity(0.28),
                key_suitcase.animate.set_opacity(0.45),
                run_time=1.35,
            )
            self.play(Indicate(key_trophy, color=ACCENT_GREEN, scale_factor=1.07), run_time=0.9)

        # ------------------------------------------------------------------
        # Beat 4: Takeaway — cleanly replaces the score bars in lower stage
        # ------------------------------------------------------------------
        with self.beat("takeaway"):
            self.play(
                FadeOut(dot_label),
                FadeOut(score_trophy),
                FadeOut(score_suitcase),
                run_time=0.55,
            )

            takeaway_bg = self.make_card(
                width=7.8,
                height=2.45,
                fill_color="#10233F",
                stroke_color=ACCENT_BLUE,
                stroke_width=3.0,
                corner_radius=0.28,
            )
            t_tag = self.make_text("PAPER BRIDGE  •  OVHEAD (2026)", font_size=20, weight="BOLD", color=ACCENT_BLUE)
            t_head = self.make_text(
                "Track what Value writes, not just Q·K",
                font_size=29,
                weight="BOLD",
                color=ACCENT_GREEN,
                max_width=7.2,
            )
            t_sub = self.make_text(
                "Tang & Yang dissect this split in OVHead.\nNext up: QK vs. OV Circuits  →",
                font_size=24,
                color=WHITE,
                max_width=7.2,
                line_spacing=1.22,
            )
            t_inner = VGroup(t_tag, t_head, t_sub).arrange(DOWN, buff=0.16).move_to(takeaway_bg.get_center())
            takeaway_card = VGroup(takeaway_bg, t_inner).move_to(DOWN * 4.2)

            self.play(FadeIn(takeaway_card, shift=UP * 0.25), run_time=0.95)
            self.play(Indicate(takeaway_bg, color=ACCENT_BLUE, scale_factor=1.03), run_time=0.9)
