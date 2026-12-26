"""38-second L1 intuition reel for GPU Memory Wall (FlashAttention, arXiv:2205.14135)."""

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


class GpuMemoryHierarchyL1(RotNotScene):
    def construct(self) -> None:
        self.add_credit_banner()
        header = self.add_header("GPU Memory Wall", badge="L1 • Intuition")
        self.play(FadeIn(header, shift=DOWN * 0.2), run_time=0.5)

        # ------------------------------------------------------------------
        # Beat 1: Hook — Math vs. Memory Movement
        # ------------------------------------------------------------------
        with self.beat("hook"):
            h_bg = self.make_card(width=7.8, height=2.9, fill_color=CARD_BG, stroke_color=ACCENT_GOLD, stroke_width=2.6)
            h_q = self.make_text("Why is long-context\nSelf-Attention slow?", font_size=38, weight="BOLD", color=WHITE, line_spacing=1.2)
            h_sub = self.make_text("Not math FLOPs  →  Memory traffic (IO)", font_size=26, weight="BOLD", color=ACCENT_GOLD, max_width=7.2)
            hook_card = VGroup(
                h_bg, VGroup(h_q, h_sub).arrange(DOWN, buff=0.3).move_to(h_bg.get_center())
            ).move_to(UP * 1.1)

            self.play(FadeIn(hook_card, shift=UP * 0.2), run_time=0.9)
            self.play(Indicate(h_sub, color=ACCENT_GOLD, scale_factor=1.06), run_time=0.8)

        # ------------------------------------------------------------------
        # Beat 2: A100 Memory Hierarchy (SRAM vs HBM)
        # ------------------------------------------------------------------
        with self.beat("hierarchy"):
            self.play(FadeOut(hook_card), run_time=0.4)

            sram_bg = self.make_card(width=5.4, height=1.85, fill_color="#0E241C", stroke_color=ACCENT_GREEN, stroke_width=2.8)
            s_t = self.make_text("On-Chip SRAM  (Tiny & Blazing)", font_size=24, weight="BOLD", color=ACCENT_GREEN, max_width=5.0)
            s_v = self.make_text("~20 MB total  ·  19 TB/s", font_size=30, weight="BOLD", color=WHITE, max_width=5.0)
            sram_card = VGroup(
                sram_bg, VGroup(s_t, s_v).arrange(DOWN, buff=0.16).move_to(sram_bg.get_center())
            ).move_to(UP * 3.35)

            hbm_bg = self.make_card(width=7.8, height=2.15, fill_color="#2A1219", stroke_color=ACCENT_CORAL, stroke_width=2.8)
            hb_t = self.make_text("GPU HBM  (Huge & 10× Slower)", font_size=25, weight="BOLD", color=ACCENT_CORAL, max_width=7.2)
            hb_v = self.make_text("40–80 GB  ·  1.5–2.0 TB/s", font_size=32, weight="BOLD", color=WHITE, max_width=7.2)
            hb_s = self.make_text("NVIDIA A100 memory hierarchy", font_size=20, color=TEXT_MUTED)
            hbm_card = VGroup(
                hbm_bg, VGroup(hb_t, hb_v, hb_s).arrange(DOWN, buff=0.14).move_to(hbm_bg.get_center())
            ).move_to(UP * 0.15)

            speed_gap = self.make_text("10× bandwidth gap", font_size=22, weight="BOLD", color=ACCENT_GOLD).move_to(UP * 1.8)

            self.play(FadeIn(sram_card, shift=UP * 0.15), run_time=0.8)
            self.play(FadeIn(speed_gap), FadeIn(hbm_card, shift=UP * 0.15), run_time=0.9)

        # ------------------------------------------------------------------
        # Beat 3: Standard Attention HBM Thrashing
        # ------------------------------------------------------------------
        with self.beat("hbm_thrash"):
            thrash_bg = self.make_card(width=7.8, height=2.55, fill_color=CARD_BG, stroke_color=CARD_STROKE, stroke_width=2.4)
            th_title = self.make_text("Standard Attention Trips to HBM", font_size=24, weight="BOLD", color=ACCENT_CORAL)
            th_lines = self.make_text(
                "1. Compute S = QKᵀ  →  write N×N to HBM\n"
                "2. Read S → Softmax P → write N×N to HBM\n"
                "3. Read P & V  →  compute O = PV",
                font_size=22,
                color=WHITE,
                max_width=7.2,
                line_spacing=1.32,
            )
            thrash_card = VGroup(
                thrash_bg, VGroup(th_title, th_lines).arrange(DOWN, buff=0.18).move_to(thrash_bg.get_center())
            ).move_to(DOWN * 3.15)

            arrow_dn = Arrow(sram_card.get_bottom() + LEFT * 0.9, hbm_card.get_top() + LEFT * 0.9, color=ACCENT_CORAL, buff=0.12, stroke_width=4.5)
            arrow_up = Arrow(hbm_card.get_top() + RIGHT * 0.9, sram_card.get_bottom() + RIGHT * 0.9, color=ACCENT_CORAL, buff=0.12, stroke_width=4.5)

            self.play(FadeOut(speed_gap), Create(arrow_dn), Create(arrow_up), run_time=0.7)
            self.play(FadeIn(thrash_card, shift=UP * 0.2), run_time=0.9)
            self.play(Indicate(hbm_bg, color=ACCENT_CORAL, scale_factor=1.03), run_time=0.8)

        # ------------------------------------------------------------------
        # Beat 4: Paper Bridge -> Tiling & Online Softmax
        # ------------------------------------------------------------------
        with self.beat("paper_bridge"):
            self.play(FadeOut(thrash_card), run_time=0.4)

            pb_bg = self.make_card(width=7.8, height=2.55, fill_color="#10233F", stroke_color=ACCENT_BLUE, stroke_width=3.0)
            pb_tag = self.make_text("PAPER BRIDGE  •  FLASHATTENTION (2022)", font_size=20, weight="BOLD", color=ACCENT_BLUE)
            pb_head = self.make_text("Attention is IO-bound, not compute-bound", font_size=27, weight="BOLD", color=ACCENT_GOLD, max_width=7.2)
            pb_sub = self.make_text(
                "Keep everything in fast SRAM—never write N×N.\nNext up: Tiling & Online Softmax  →",
                font_size=23,
                color=WHITE,
                max_width=7.2,
                line_spacing=1.22,
            )
            pb_card = VGroup(
                pb_bg, VGroup(pb_tag, pb_head, pb_sub).arrange(DOWN, buff=0.16).move_to(pb_bg.get_center())
            ).move_to(DOWN * 3.15)

            self.play(FadeIn(pb_card, shift=UP * 0.2), run_time=0.9)
            self.play(Indicate(pb_bg, color=ACCENT_BLUE, scale_factor=1.03), run_time=0.8)
