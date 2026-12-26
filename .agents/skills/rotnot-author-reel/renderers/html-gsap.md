# Renderer Playbook: HTML + SVG + GSAP (`renderer: "html-gsap"`, `scene.html`)

**Best for:** Finance, quant, macroeconomics, yield curves, options Greeks, market structure, editorial data stories, and historical/legal timelines.

## Contract with `rotnot render`
- Set `"renderer": "html-gsap"` in `manifest.json`; entry file is `scene.html`.
- Load GSAP from the local runner vendor route: `<script src="/vendor/gsap/gsap.min.js"></script>`.
- `rotnot render` injects `window.ROTNOT_TIMINGS`, `window.ROTNOT_MANIFEST`, and helper `window.rotnotBeat(beatId)` **before** your `<script>` executes.
- Build a paused GSAP timeline (`const tl = gsap.timeline({ paused: true })`), placing beat animations at `rotnotBeat("<id>").start_sec`, and expose:
  ```js
  window.__renderAt = (sec) => {
    tl.seek(sec, false);
    draw(); // if updating dynamic SVG paths or live numeric counters
  };
  ```
- Design strictly for a **1080×1920** canvas (`width: 1080px; height: 1920px; overflow: hidden`) using matte editorial charcoal (`#0C0C0E`), clean CSS Grid/Flexbox cards, monospace KPI readouts, and a fixed bottom credit banner populated from `window.ROTNOT_MANIFEST.credits[0].display_text`.

## Reference Example
- `experiments/renderer-bakeoff/03_html_gsap_finance/demo.html`
