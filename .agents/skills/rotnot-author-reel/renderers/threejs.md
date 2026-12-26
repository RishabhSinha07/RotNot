# Renderer Playbook: Three.js WebGL 3D (`renderer: "threejs"`, `scene.html`)

**Best for:** Moving 3D physical worlds—autonomous cars, drones, LiDAR/radar sensors, robotics control (MPC/PID/SLAM), 3D molecules (DNA/proteins/CRISPR), orbital mechanics, fluid/traffic simulations, and 3D hardware/chip architecture.

## Contract with `rotnot render`
- Set `"renderer": "threejs"` in `manifest.json`; entry file is `scene.html`.
- Import Three.js from the local runner vendor route:
  ```js
  import * as THREE from "/vendor/three/three.module.js";
  ```
- `rotnot render` injects `window.ROTNOT_TIMINGS`, `window.ROTNOT_MANIFEST`, and `window.rotnotBeat(beatId)` before script execution.
- Construct the `THREE.Scene`, `PerspectiveCamera(42..46, 1080/1920, 0.1, 200)`, studio lighting, and `WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })` at `1080×1920`.
- Expose deterministic frame stepping synced to beat timestamps:
  ```js
  window.__renderAt = (sec) => {
    // Update 3D positions, rays, camera orbit, and HTML HUD telemetry cleanly as a pure function of `sec`
    renderer.render(scene, camera);
  };
  ```
- Keep top header (`top: 70px`), bottom telemetry HUD (`bottom: 185px`), and credit footer (`bottom: 60px`, populated from `window.ROTNOT_MANIFEST.credits[0].display_text`) clearly separated so the center 3D viewport stays unobstructed.

## Reference Examples
- `experiments/renderer-bakeoff/04_threejs_3d_biotech/demo.html`
- `experiments/renderer-bakeoff/05_threejs_3d_sim/demo.html`
