# Renderer Playbook: 2D Puppet Storytelling (`renderer: "puppet-2d"`, `scene.mjs`)

**Best for:** Non-mathematical storytelling, psychology, cognitive biases, habits, founder/history stories, fables, character dialogues, and editorial whiteboard/narrative explainers where consistent, expressive characters act out concepts without flickering AI video.

## Contract with `rotnot render`
- Set `"renderer": "puppet-2d"` in `manifest.json`; entry file is `scene.mjs`.
- Export `createScene({ timings, manifest, width, height, fps, engine })` returning `(ctx, sec) => { ... }`:
  ```js
  export function createScene({ timings, manifest, width, height, engine }) {
    const {
      EditorialPuppet,
      buildGestureTrack,
      drawEditorialBackground,
      drawHeader,
      drawBottomHUD,
      beatById,
      isSpeakingAt,
      creditText,
    } = engine;

    const host = new EditorialPuppet({ name: "host", scale: 1.15 });
    const gestures = buildGestureTrack({
      beats: timings.beats,
      rest: { left: [-95, 55], right: [95, 55], expression: "neutral" },
      cues: [
        {
          beat: "hook",
          offset: 0.6,
          right: [155, -80],
          rightPose: "point",
          expression: "surprised",
          hold: 0.9,
          meaning: "highlight_concept",
        },
      ],
    });

    return (ctx, sec) => {
      drawEditorialBackground(ctx, width, height, { theme: "charcoal" });
      drawHeader(ctx, { title: "Title", pill: "STORYTELLING · PUPPET 2D", phase: "1. Hook" });
      host.draw(ctx, {
        x: 540,
        floorY: 1460,
        sec,
        pose: gestures.poseAt(sec),
        isSpeaking: isSpeakingAt(sec),
      });
      drawBottomHUD(ctx, { caption: "Short readable caption", credit: creditText });
    };
  }
  ```

## Built-In Mechanical QA Guarantees
- **2-Bone Analytic IK (`outsideElbow`):** Automatically bends elbows cleanly and throws if an arm detaches or crosses the torso illegally.
- **Grounded Floor Plane (`supportedY`):** Feet are pinned mathematically to `floorY` (zero floating or floor-clipping).
- **Non-Overlapping Gesture Scheduler (`buildGestureTrack`):** Rejects overlapping gesture envelopes at load time so characters never jitter and always glide through `anticipation → attack → hold → release → rest`.
- **Safe-Area Typography Gate (`drawSafeSingleLine` / `wrapSafeLines`):** Measures actual rendered glyph bounds against 9:16 portrait margins and throws immediately if text overflows.
- **Custom Cutout Kits (`prepareCutout` + `loadCutoutRig`):** External illustrated PNG character parts can be flood-fill cut out (`tools/puppet-engine/cutout.mjs`) and locked by SHA-256 hash for zero visual drift across episodes.

## Reference Example
- `experiments/renderer-bakeoff/06_puppet_2d_story/scene.mjs`
