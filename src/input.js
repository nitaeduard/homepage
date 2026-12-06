export function attachInput({ canvas, phase }) {
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'button');

  function activate(event) {
    if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
    if (event.type === 'keydown') event.preventDefault();
    phase.enterInteraction();
  }

  function handleEscape(event) {
    if (event.key === 'Escape') phase.returnToStart();
  }

  canvas.addEventListener('click', activate);
  canvas.addEventListener('keydown', activate);
  window.addEventListener('keydown', handleEscape);

  return () => {
    canvas.removeEventListener('click', activate);
    canvas.removeEventListener('keydown', activate);
    window.removeEventListener('keydown', handleEscape);
  };
}
