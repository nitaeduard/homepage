import * as THREE from 'three';
import { createPhaseController } from './runtime/phase.js';
import { createRenderLoop } from './runtime/loop.js';
import { attachInput } from './input.js';
import { createRenderer, resizeRenderer } from './renderer.js';
import { createWorld } from './scene.js';
import { createCameraController } from './camera.js';
import { createApproachWalk } from './runtime/approach-walk.js';
import { createMonolithGlow } from './runtime/monolith-glow.js';
import { createRingSpin } from './runtime/ring-spin.js';
import { createSkylineGlow } from './runtime/skyline-glow.js';
import { createProjectRise } from './runtime/project-rise.js';
import { createProjectSelection } from './runtime/selection.js';
import { createEffects } from './effects.js';
import { resolveQuality } from './quality.js';
import { createPlanarReflection } from './reflection.js';

const canvas = document.querySelector('#grid-canvas');
const worldElement = document.querySelector('#world');

if (!canvas || !worldElement) {
  throw new Error('Grid world mount points are missing.');
}

const quality = resolveQuality();
const { scene, camera, floor, monolith, projects, skyline } = createWorld({ quality });
const renderer = createRenderer(canvas, quality);
const effects = createEffects({ renderer, scene, camera, quality });
const reflection = quality.reflection?.enabled
  ? createPlanarReflection({ renderer, scene, surface: floor.getObjectByName('FloorSurface'), scale: quality.reflection.scale })
  : null;
if (reflection) floor.userData.attachReflection(reflection);
const phase = createPhaseController({ world: worldElement, canvas });
const cameraController = createCameraController(camera);
const approachWalk = createApproachWalk({ floor, phase: phase.phase });
const monolithGlow = createMonolithGlow({ monolith, phase: phase.phase });
const ringSpin = createRingSpin({ monolith, phase: phase.phase });
const skylineGlow = createSkylineGlow({ skyline, phase: phase.phase });
// Compile every material while the project buildings are still visible, so their first
// rise does not stall on shader compilation. The rise then hides them for the approach.
renderer.compile(scene, camera);
const projectRise = createProjectRise({ projects, phase: phase.phase });
const loop = createRenderLoop({
  render: () => {
    reflection?.update(camera);
    effects.render();
  },
  update: (deltaSeconds) => {
    approachWalk.update(deltaSeconds);
    monolithGlow.update(deltaSeconds);
    ringSpin.update(deltaSeconds);
    skylineGlow.update(deltaSeconds);
    projectRise.update(deltaSeconds);
    cameraController.update(deltaSeconds);
  },
});

function resize({ immediate = false } = {}) {
  // A zero-sized window (collapsed embed) would give the renderer and composer empty targets.
  const width = Math.max(window.innerWidth, 1);
  const height = Math.max(window.innerHeight, 1);
  resizeRenderer(renderer, camera, width, height, quality);
  effects.setSize(width, height);
  if (reflection) {
    const drawing = renderer.getDrawingBufferSize(new THREE.Vector2());
    reflection.setSize(drawing.x, drawing.y);
  }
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
const selection = createProjectSelection({
  canvas,
  camera,
  projects,
  status: document.querySelector('#world-status'),
});
attachInput({ canvas, phase, selection });
canvas.addEventListener('gridworldselectionchange', (event) => {
  cameraController.setFocus(event.detail.root);
  projectRise.setSelection(event.detail);
});
canvas.addEventListener('gridworldphasechange', (event) => {
  cameraController.setPhase(event.detail.phase);
  approachWalk.setPhase(event.detail.phase);
  monolithGlow.setPhase(event.detail.phase);
  ringSpin.setPhase(event.detail.phase);
  skylineGlow.setPhase(event.detail.phase);
  projectRise.setPhase(event.detail.phase);
  if (event.detail.phase !== 'interaction') {
    selection.clear({ silent: true });
    selection.hover(null);
  }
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
  returnToStart: phase.returnToStart,
  get selected() {
    return selection.selected;
  },
  select: (id) => selection.select(id),
  step: (direction) => selection.step(direction),
  get projectRise() {
    return projectRise.progress;
  },
  quality: quality.name,
};
