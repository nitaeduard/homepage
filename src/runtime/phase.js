const PHASE_LABELS = {
  start: 'Approach phase: travel toward the horizon building. Activate to enter the project world.',
  interaction: 'Project world: four projects line the road. Tap a project, swipe, or use the arrow keys to view one; press Escape to return to the approach phase.',
};

export function createPhaseController({ world, canvas }) {
  let currentPhase = 'start';

  function syncPhaseMetadata() {
    world.dataset.phase = currentPhase;
    canvas.dataset.phase = currentPhase;
    canvas.setAttribute('aria-label', PHASE_LABELS[currentPhase]);
  }

  function setPhase(nextPhase) {
    if (!PHASE_LABELS[nextPhase] || currentPhase === nextPhase) return;

    currentPhase = nextPhase;
    syncPhaseMetadata();
    canvas.dispatchEvent(new CustomEvent('gridworldphasechange', {
      detail: { phase: currentPhase },
    }));
  }

  syncPhaseMetadata();

  return {
    get phase() {
      return currentPhase;
    },
    enterInteraction() {
      setPhase('interaction');
    },
    returnToStart() {
      setPhase('start');
    },
  };
}
