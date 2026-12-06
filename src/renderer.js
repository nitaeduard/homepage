import * as THREE from 'three';

const MAX_PIXEL_RATIO = 2;

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });

  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;

  return renderer;
}

export function resizeRenderer(renderer, camera, width, height) {
  const safeHeight = Math.max(height, 1);
  renderer.setSize(width, safeHeight, false);
  camera.aspect = width / safeHeight;
  camera.updateProjectionMatrix();
}
