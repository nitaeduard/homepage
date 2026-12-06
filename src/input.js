// Canvas input for both phases.
//
// Approach: tap, click, Enter, or Space enters the project world.
// Project world:
// - tap or click a building to select it (the camera turns to face it); tap empty space to
//   return to the road view;
// - swipe left / right (touch or mouse drag) for the next / previous building;
// - arrow keys do the same, and Enter or Space selects the first building;
// - mouse hover highlights a building.
// Escape clears the selection first, then returns to the approach phase.
const TAP_SLOP = 10; // px a press may move and still count as a tap
const SWIPE_MIN = 50; // px of horizontal travel for a swipe
const SWIPE_MAX_MS = 800;

export function attachInput({ canvas, phase, selection }) {
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'button');

  const inWorld = () => phase.phase === 'interaction';
  let press = null;

  function tap(clientX, clientY) {
    if (!inWorld()) {
      phase.enterInteraction();
      return;
    }
    const id = selection.pick(clientX, clientY);
    if (id) selection.select(id);
    else selection.clear();
  }

  function onPointerDown(event) {
    if (!event.isPrimary || event.button > 0) return;
    press = { x: event.clientX, y: event.clientY, time: performance.now(), id: event.pointerId };
  }

  function onPointerUp(event) {
    if (!press || event.pointerId !== press.id) return;
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    const elapsed = performance.now() - press.time;
    press = null;

    if (Math.abs(dx) < TAP_SLOP && Math.abs(dy) < TAP_SLOP) {
      tap(event.clientX, event.clientY);
    } else if (inWorld() && Math.abs(dx) > SWIPE_MIN && Math.abs(dx) > Math.abs(dy) * 1.5 && elapsed < SWIPE_MAX_MS) {
      // Content follows the finger: swiping left brings the next building.
      selection.step(dx < 0 ? 1 : -1);
    }
  }

  function onPointerCancel() {
    press = null;
  }

  function onPointerMove(event) {
    if (event.pointerType !== 'mouse' || press) return;
    selection.hover(inWorld() ? selection.pick(event.clientX, event.clientY) : null);
  }

  function onPointerLeave() {
    selection.hover(null);
  }

  function onKeyDown(event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!inWorld()) phase.enterInteraction();
      else if (!selection.selected) selection.step(1);
      return;
    }
    if (!inWorld()) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      selection.step(1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      selection.step(-1);
    }
  }

  function onEscape(event) {
    if (event.key !== 'Escape') return;
    if (selection.selected) selection.clear();
    else phase.returnToStart();
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('keydown', onKeyDown);
  window.addEventListener('keydown', onEscape);

  return () => {
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keydown', onEscape);
  };
}
