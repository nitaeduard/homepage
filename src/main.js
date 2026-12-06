import { createPhaseController } from './runtime/phase.js';
import { createRenderLoop } from './runtime/loop.js';
import { attachInput } from './input.js';
import { createRenderer, resizeRenderer } from './renderer.js';
import { createWorld } from './scene.js';
import { createCameraController } from './camera.js';
import { createApproachWalk } from './runtime/approach-walk.js';
import { createMonolithGlow } from './runtime/monolith-glow.js';
import { createRingSpin } from './runtime/ring-spin.js';
import { createEffects } from './effects.js';
import { resolveQuality } from './quality.js';

const canvas = document.querySelector('#grid-canvas');
const worldElement = document.querySelector('#world');

if (!canvas || !worldElement) {
  throw new Error('Grid world mount points are missing.');
}

const quality = resolveQuality();
const { scene, camera, floor, monolith } = createWorld({ quality });
const renderer = createRenderer(canvas, quality);
const effects = createEffects({ renderer, scene, camera, quality });
const phase = createPhaseController({ world: worldElement, canvas });
const cameraController = createCameraController(camera);
const approachWalk = createApproachWalk({ floor, phase: phase.phase });
const monolithGlow = createMonolithGlow({ monolith, phase: phase.phase });
const ringSpin = createRingSpin({ monolith, phase: phase.phase });
const loop = createRenderLoop({
  render: effects.render,
  update: (deltaSeconds) => {
    approachWalk.update(deltaSeconds);
    monolithGlow.update(deltaSeconds);
    ringSpin.update(deltaSeconds);
    cameraController.update(deltaSeconds);
  },
});

function resize({ immediate = false } = {}) {
  // A zero-sized window (collapsed embed) would give the renderer and composer empty targets.
  const width = Math.max(window.innerWidth, 1);
  const height = Math.max(window.innerHeight, 1);
  resizeRenderer(renderer, camera, width, height, quality);
  effects.setSize(width, height);
  cameraController.resize({ immediate });
}

// Moving the window to a display with another pixel density does not always fire `resize`,
// so watch the current density and re-arm the query each time it changes.
function watchPixelRatio() {
  window.matchMedia?.(`(resolution: ${window.devicePixelRatio}dppx)`)
    .addEventListener('change', () => {
      resize();
      watchPixelRatio();
    }, { once: true });
}

// The first layout snaps to the solved composition; later resizes interpolate toward it.
resize({ immediate: true });
window.addEventListener('resize', () => resize(), { passive: true });
watchPixelRatio();
attachInput({ canvas, phase });
canvas.addEventListener('gridworldphasechange', (event) => {
  cameraController.setPhase(event.detail.phase);
  approachWalk.setPhase(event.detail.phase);
  monolithGlow.setPhase(event.detail.phase);
  ringSpin.setPhase(event.detail.phase);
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
  quality: quality.name,
};
