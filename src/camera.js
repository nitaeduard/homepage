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

// A selected project building is framed square-on through its portal.
const FOCUS_FRAMING = {
  heightFill: 0.72,
  widthFill: 0.8,
  // The road is 24 units wide; never back off further than this from the facade.
  maxDistance: 20,
};

const UP = new THREE.Vector3(0, 1, 0);

export function createCameraController(camera) {
  const desiredPosition = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();
  const desiredQuaternion = new THREE.Quaternion();
  const lookMatrix = new THREE.Matrix4();
  let currentPhase = 'start';
  let focus = null; // root group of the selected project building

  const halfTan = () => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

  function phaseComposition(phase) {
    const framing = PHASE_FRAMING[phase];
    if (!framing) return null;

    const { center, height, width, frontZ } = MONOLITH_BOUNDS;
    const tan = halfTan();
    const distanceForHeight = height / (framing.heightFill * 2 * tan);
    const distanceForWidth = width / (framing.widthFill * 2 * tan * camera.aspect);
    const distance = Math.min(Math.max(distanceForHeight, distanceForWidth), MAX_CAMERA_Z - frontZ);

    const halfFrameHeight = distance * tan;
    const target = new THREE.Vector3(center.x, height / 2 - framing.lift * halfFrameHeight, center.z);
    const position = new THREE.Vector3(center.x, framing.eyeHeight, frontZ + distance);

    return { position, target };
  }

  function focusComposition(root) {
    const { center, width, height } = root.userData.focus;
    root.updateWorldMatrix(true, false);
    const target = root.localToWorld(center.clone());
    const facing = new THREE.Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));

    const tan = halfTan();
    const distance = Math.min(
      Math.max(height / (FOCUS_FRAMING.heightFill * 2 * tan), width / (FOCUS_FRAMING.widthFill * 2 * tan * camera.aspect)),
      FOCUS_FRAMING.maxDistance,
    );
    const position = target.clone().addScaledVector(facing, distance);
    return { position, target };
  }

  function solve({ immediate = false } = {}) {
    const composition = currentPhase === 'interaction' && focus
      ? focusComposition(focus)
      : phaseComposition(currentPhase);
    if (!composition) return;

    desiredPosition.copy(composition.position);
    desiredTarget.copy(composition.target);
    lookMatrix.lookAt(desiredPosition, desiredTarget, UP);
    desiredQuaternion.setFromRotationMatrix(lookMatrix);

    if (immediate) {
      camera.position.copy(desiredPosition);
      camera.quaternion.copy(desiredQuaternion);
    }
  }

  function setPhase(phase, { immediate = false } = {}) {
    if (!PHASE_FRAMING[phase]) return;
    currentPhase = phase;
    if (phase !== 'interaction') focus = null;
    solve({ immediate });
  }

  // `root` is a project building group, or null for the road view of the project world.
  function setFocus(root) {
    focus = root ?? null;
    solve();
  }

  function resize({ immediate = false } = {}) {
    solve({ immediate });
  }

  // Position eases toward its goal; orientation turns toward its goal by spherical
  // interpolation, so moving between buildings on opposite sides of the road swings the
  // view around instead of passing the look-at point through the camera.
  function update(deltaSeconds) {
    const damping = 1 - Math.exp(-4.5 * deltaSeconds);
    camera.position.lerp(desiredPosition, damping);
    camera.quaternion.slerp(desiredQuaternion, damping);
  }

  setPhase('start', { immediate: true });

  return {
    setPhase,
    setFocus,
    resize,
    update,
  };
}
