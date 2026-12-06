import { WALK_PERIOD } from '../floor.js';

// Approach-phase motion: the floor grid streams toward the camera so the view reads as a
// steady walk toward the monolith, while the camera and monolith keep their distance.
// The floor pattern repeats exactly every WALK_PERIOD along the walk, so wrapping the
// offset there is seamless.
const WALK_SPEED = 3.2; // world units per second
const SPEED_RESPONSE = 1.6; // how quickly the walk eases in and out on phase changes
// The grid glows softly during the approach and brightens with the project world.
const GRID_LEVEL = { start: 0.4, interaction: 1 };
const GRID_RESPONSE = 2.2;

export function createApproachWalk({ floor, phase = 'start' }) {
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let currentPhase = phase;
  let targetSpeed = 0;
  let speed = 0;
  let offset = 0;
  let gridLevel = GRID_LEVEL[phase] ?? GRID_LEVEL.start;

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
    const targetLevel = GRID_LEVEL[currentPhase] ?? GRID_LEVEL.start;
    if (gridLevel !== targetLevel) {
      gridLevel += (targetLevel - gridLevel) * (1 - Math.exp(-GRID_RESPONSE * dt));
      if (Math.abs(targetLevel - gridLevel) < 0.002) gridLevel = targetLevel;
      floor.userData.setGridLevel?.(gridLevel);
    }
    if (speed < 1e-4) return;

    offset = (offset + speed * dt) % WALK_PERIOD;
    floor.userData.setWalkOffset(offset);
  }

  refreshTarget();
  speed = targetSpeed; // already walking on first frame
  floor.userData.setGridLevel?.(gridLevel);
  reducedMotion?.addEventListener?.('change', refreshTarget);

  return { setPhase, update };
}
