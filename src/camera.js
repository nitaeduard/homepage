import * as THREE from 'three';

const PHASE_CAMERAS = {
  start: {
    position: new THREE.Vector3(0, 2.4, 28),
    target: new THREE.Vector3(0, 1.1, -8),
  },
  interaction: {
    position: new THREE.Vector3(0, 3.8, 13),
    target: new THREE.Vector3(0, 1.3, -1),
  },
};

export function createCameraController(camera) {
  const desiredPosition = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();
  const currentTarget = new THREE.Vector3();

  function setPhase(phase, { immediate = false } = {}) {
    const composition = PHASE_CAMERAS[phase];
    if (!composition) return;

    desiredPosition.copy(composition.position);
    desiredTarget.copy(composition.target);

    if (immediate) {
      camera.position.copy(desiredPosition);
      currentTarget.copy(desiredTarget);
      camera.lookAt(currentTarget);
    }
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
    update,
  };
}
