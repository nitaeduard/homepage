// Turns the holographic ring around its own axis while the project world is active.
// The spin eases in and out with the phase; reduced-motion users get a still ring.
const SPIN_SPEED = 0.14; // radians per second (~45 s per turn)
const SPEED_RESPONSE = 1.4;

export function createRingSpin({ monolith, phase = 'start' }) {
  const spinner = monolith.getObjectByName('HaloRingSpinner');
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let currentPhase = phase;
  let targetSpeed = 0;
  let speed = 0;

  function refreshTarget() {
    const spinning = currentPhase === 'interaction' && !reducedMotion?.matches;
    targetSpeed = spinning ? SPIN_SPEED : 0;
  }

  function update(deltaSeconds) {
    if (!spinner) return;
    const dt = Math.min(deltaSeconds, 0.1);
    speed += (targetSpeed - speed) * (1 - Math.exp(-SPEED_RESPONSE * dt));
    if (speed < 1e-4) return;
    spinner.rotation.y = (spinner.rotation.y + speed * dt) % (Math.PI * 2);
  }

  refreshTarget();
  speed = targetSpeed;
  reducedMotion?.addEventListener?.('change', refreshTarget);

  return {
    setPhase(nextPhase) {
      currentPhase = nextPhase;
      refreshTarget();
    },
    update,
  };
}
