import { createPhaseController } from './runtime/phase.js';
import { createRenderLoop } from './runtime/loop.js';
import { attachInput } from './input.js';
import { createRenderer, resizeRenderer } from './renderer.js';
import { createWorld } from './scene.js';
import { createCameraController } from './camera.js';

const canvas = document.querySelector('#grid-canvas');
const worldElement = document.querySelector('#world');

if (!canvas || !worldElement) {
  throw new Error('Grid world mount points are missing.');
}

const { scene, camera } = createWorld();
const renderer = createRenderer(canvas);
const phase = createPhaseController({ world: worldElement, canvas });
const cameraController = createCameraController(camera);
const loop = createRenderLoop({
  renderer,
  scene,
  camera,
  update: (deltaSeconds) => cameraController.update(deltaSeconds),
});

function resize() {
  resizeRenderer(renderer, camera, window.innerWidth, window.innerHeight);
}

resize();
window.addEventListener('resize', resize, { passive: true });
attachInput({ canvas, phase });
canvas.addEventListener('gridworldphasechange', (event) => {
  cameraController.setPhase(event.detail.phase);
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') loop.stop();
  else loop.start();
});

loop.start();

window.gridWorld = {
  get phase() {
    return phase.phase;
  },
  enterInteraction: phase.enterInteraction,
};
