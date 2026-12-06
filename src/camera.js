import * as THREE from 'three';
import { MONOLITH_BOUNDS } from './central-monolith.js';
import { FLOOR_SIZE } from './floor.js';

// The camera never backs off past this z, so floor always fills the bottom of the frame.
// Very narrow viewports then let the monolith exceed its width share instead.
const FLOOR_MARGIN = 20;
const MAX_CAMERA_Z = FLOOR_SIZE / 2 - FLOOR_MARGIN;

// Each phase is described by framing constraints rather than fixed positions, so the
// same composition is solved continuously for any viewport aspect.
const PHASE_FRAMING = {
  start: {
    // Small and distant: the floor walks toward it, but the camera never closes in.
    heightFill: 0.2, // share of frame height the monolith occupies
    widthFill: 0.3, // max share of frame width the monolith may occupy
    lift: 0.12, // monolith centre sits this fraction of the half-frame above centre
    eyeHeight: 2.0,
  },
  interaction: {
    heightFill: 0.62,
    widthFill: 0.9,
    lift: 0.18,
    eyeHeight: 4.0,
  },
};

export function createCameraController(camera) {
  const desiredPosition = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();
  const currentTarget = new THREE.Vector3();
  let currentPhase = 'start';

  function getComposition(phase) {
    const framing = PHASE_FRAMING[phase];
    if (!framing) return null;

    const { center, height, width, frontZ } = MONOLITH_BOUNDS;
    const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distanceForHeight = height / (framing.heightFill * 2 * halfTan);
    const distanceForWidth = width / (framing.widthFill * 2 * halfTan * camera.aspect);
    const distance = Math.min(Math.max(distanceForHeight, distanceForWidth), MAX_CAMERA_Z - frontZ);

    const halfFrameHeight = distance * halfTan;
    const target = new THREE.Vector3(center.x, height / 2 - framing.lift * halfFrameHeight, center.z);
    const position = new THREE.Vector3(center.x, framing.eyeHeight, frontZ + distance);

    return { position, target };
  }

  function setPhase(phase, { immediate = false } = {}) {
    const composition = getComposition(phase);
    if (!composition) return;
    currentPhase = phase;

    desiredPosition.copy(composition.position);
    desiredTarget.copy(composition.target);

    if (immediate) {
      camera.position.copy(desiredPosition);
      currentTarget.copy(desiredTarget);
      camera.lookAt(currentTarget);
    }
  }

  function resize({ immediate = false } = {}) {
    setPhase(currentPhase, { immediate });
  }

  function update(deltaSeconds) {
    const damping = 1 - Math.exp(-4.5 * deltaSeconds);
    camera.position.lerp(desiredPosition, damping);
    currentTarget.lerp(desiredTarget, damping);
    camera.lookAt(currentTarget);
  }

  setPhase('start', { immediate: true });

  return {
    setPhase,
    resize,
    update,
  };
}
