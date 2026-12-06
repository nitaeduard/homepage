import { GRID_SPACING } from '../floor.js';

// Approach-phase motion: the floor grid streams toward the camera so the view reads as a
// steady walk toward the monolith, while the camera and monolith keep their distance.
// The grid is uniform, so wrapping its offset by one cell is seamless.
const WALK_SPEED = 3.2; // world units per second
const SPEED_RESPONSE = 1.6; // how quickly the walk eases in and out on phase changes

export function createApproachWalk({ floor, phase = 'start' }) {
  const grid = floor.getObjectByName('FloorGrid');
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let currentPhase = phase;
  let targetSpeed = 0;
  let speed = 0;
  let offset = 0;

  function refreshTarget() {
    const walking = currentPhase === 'start' && !reducedMotion?.matches;
    targetSpeed = walking ? WALK_SPEED : 0;
  }

  function setPhase(nextPhase) {
    currentPhase = nextPhase;
    refreshTarget();
  }

  function update(deltaSeconds) {
    // Clamp long frames (tab switches) so the walk never jumps.
    const dt = Math.min(deltaSeconds, 0.1);
    speed += (targetSpeed - speed) * (1 - Math.exp(-SPEED_RESPONSE * dt));
    if (speed < 1e-4) return;

    offset = (offset + speed * dt) % GRID_SPACING;
    grid.position.z = offset;
  }

  refreshTarget();
  speed = targetSpeed; // already walking on first frame
  reducedMotion?.addEventListener?.('change', refreshTarget);

  return { setPhase, update };
}
