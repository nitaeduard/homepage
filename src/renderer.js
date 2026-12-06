import * as THREE from 'three';

export function createRenderer(canvas, { maxPixelRatio = 2 } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });

  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;

  return renderer;
}

// Width and height must already be clamped to at least 1 (see main.js). The pixel ratio is
// re-read on every resize so moving between displays keeps the canvas sharp.
export function resizeRenderer(renderer, camera, width, height, { maxPixelRatio = 2 } = {}) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
