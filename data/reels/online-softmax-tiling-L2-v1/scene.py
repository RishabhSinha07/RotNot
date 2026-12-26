"""40-second L2 mechanics reel for Tiling & Online Softmax (FlashAttention, arXiv:2205.14135)."""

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
    Rectangle,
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


class OnlineSoftmaxTilingL2(RotNotScene):
    def construct(self) -> None:
        self.add_credit_banner()
        header = self.add_header("Tiling & Online Softmax", badge="L2 • Mechanics")
        self.play(FadeIn(header, shift=DOWN * 0.2), run_time=0.5)

        # ------------------------------------------------------------------
        # Beat 1: Hook — Softmax couples the entire row
        # ------------------------------------------------------------------
        with self.beat("hook"):
            prob_bg = self.make_card(width=7.8, height=2.7, fill_color=CARD_BG, stroke_color=ACCENT_GOLD, stroke_width=2.6)
            p_t = self.make_text("Why couldn't we just tile attention?", font_size=29, weight="BOLD", color=ACCENT_GOLD, max_width=7.2)
            p_eq = self.make_text("softmax(x_i)  =  exp(x_i − m) / Σ exp(x_k − m)", font_size=24, weight="BOLD", color=WHITE, max_width=7.2)
            p_sub = self.make_text("Standard softmax needs all N tokens at once", font_size=22, color=TEXT_MUTED, max_width=7.2)
            prob_card = VGroup(
                prob_bg, VGroup(p_t, p_eq, p_sub).arrange(DOWN, buff=0.22).move_to(prob_bg.get_center())
            ).move_to(UP * 1.4)

            self.play(FadeIn(prob_card, shift=UP * 0.2), run_time=0.9)
            self.play(Indicate(p_eq, color=ACCENT_GOLD, scale_factor=1.04), run_time=0.8)

        # ------------------------------------------------------------------
        # Beat 2: Tile Q_i, K_j, V_j into SRAM
        # ------------------------------------------------------------------
        with self.beat("tiling"):
            self.play(FadeOut(prob_card), run_time=0.4)

            def make_tile_stack(label: str, color: str, center_x: float) -> VGroup:
                tiles = VGroup()
                for idx in range(4):
                    fill_op = 0.78 if idx == 1 else 0.16
                    rect = Rectangle(
                        width=1.45,
                        height=0.52,
                        fill_color=color,
                        fill_opacity=fill_op,
                        stroke_color=color,
                        stroke_width=2.0,
                    )
                    tiles.add(rect)
                tiles.arrange(DOWN, buff=0.08)
                lbl = self.make_text(label, font_size=24, weight="BOLD", color=color).next_to(tiles, UP, buff=0.18)
                return VGroup(lbl, tiles).move_to([center_x, 2.75, 0])

            q_stack = make_tile_stack("Q tiles", ACCENT_GOLD, -2.5)
            k_stack = make_tile_stack("K tiles", ACCENT_BLUE, 0.0)
            v_stack = make_tile_stack("V tiles", ACCENT_PURPLE, 2.5)

            sram_bg = self.make_card(width=7.8, height=2.1, fill_color="#0E241C", stroke_color=ACCENT_GREEN, stroke_width=2.8)
            s_tag = self.make_text("FUSED SRAM KERNEL  (ON-CHIP)", font_size=20, weight="BOLD", color=ACCENT_GREEN)
            s_op = self.make_text("Load Q_i, K_j, V_j  →  Local Softmax  →  Update O_i", font_size=24, weight="BOLD", color=WHITE, max_width=7.2)
            s_sub = self.make_text("Zero N×N matrix ever written to HBM", font_size=21, color=TEXT_MUTED)
            sram_box = VGroup(
                sram_bg, VGroup(s_tag, s_op, s_sub).arrange(DOWN, buff=0.14).move_to(sram_bg.get_center())
            ).move_to(DOWN * 0.25)

            arr = Arrow(k_stack.get_bottom() + DOWN * 0.06, sram_box.get_top() + UP * 0.06, color=ACCENT_GREEN, stroke_width=4.5)

            self.play(FadeIn(q_stack), FadeIn(k_stack), FadeIn(v_stack), run_time=0.8)
            self.play(Create(arr), FadeIn(sram_box, shift=UP * 0.15), run_time=0.9)

        # ------------------------------------------------------------------
        # Beat 3: Online Softmax running (m, l) rescaling
        # ------------------------------------------------------------------
        with self.beat("online_softmax"):
            os_bg = self.make_card(width=7.8, height=2.45, fill_color="#1D1631", stroke_color=ACCENT_PURPLE, stroke_width=2.6)
            os_tag = self.make_text("ONLINE SOFTMAX  (EXACT RESCALING)", font_size=20, weight="BOLD", color=ACCENT_PURPLE)
            os_eq = self.make_text("m_new = max(m, m_tile)   ·   rescale old O by exp(m − m_new)", font_size=22, weight="BOLD", color=ACCENT_GOLD, max_width=7.2)
            os_sub = self.make_text(
                "Tracks only running max m and sum ℓ per row\nProduces the exact same output as full attention",
                font_size=22,
                color=WHITE,
                max_width=7.2,
                line_spacing=1.22,
            )
            os_card = VGroup(
                os_bg, VGroup(os_tag, os_eq, os_sub).arrange(DOWN, buff=0.16).move_to(os_bg.get_center())
            ).move_to(DOWN * 3.25)

            self.play(FadeIn(os_card, shift=UP * 0.2), run_time=0.95)
            self.play(Indicate(os_bg, color=ACCENT_PURPLE, scale_factor=1.03), run_time=0.8)

        # ------------------------------------------------------------------
        # Beat 4: Paper Bridge -> O(N) Memory & Backward Pass
        # ------------------------------------------------------------------
        with self.beat("paper_bridge"):
            self.play(FadeOut(os_card), run_time=0.4)

            pb_bg = self.make_card(width=7.8, height=2.45, fill_color="#10233F", stroke_color=ACCENT_BLUE, stroke_width=3.0)
            pb_tag = self.make_text("PAPER BRIDGE  •  FLASHATTENTION (2022)", font_size=20, weight="BOLD", color=ACCENT_BLUE)
            pb_head = self.make_text("O(N²)  →  O(N) Linear Memory (Exact)", font_size=30, weight="BOLD", color=ACCENT_GREEN, max_width=7.2)
            pb_sub = self.make_text(
                "Zero approximation, tiny SRAM footprint.\nFinal part: Backward Recomputation & Speedups  →",
                font_size=22,
                color=WHITE,
                max_width=7.2,
                line_spacing=1.22,
            )
            pb_card = VGroup(
                pb_bg, VGroup(pb_tag, pb_head, pb_sub).arrange(DOWN, buff=0.16).move_to(pb_bg.get_center())
            ).move_to(DOWN * 3.25)

            self.play(FadeIn(pb_card, shift=UP * 0.2), run_time=0.9)
            self.play(Indicate(pb_bg, color=ACCENT_BLUE, scale_factor=1.03), run_time=0.8)
