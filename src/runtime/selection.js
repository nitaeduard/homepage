import * as THREE from 'three';
import { PROJECT_ORDER } from '../project-buildings.js';

// Which project building is selected (and, for mouse users, hovered) in the project world.
// Selection changes dispatch `gridworldselectionchange` on the canvas with
// `{ projectId, root }` (both null when cleared); the camera and the building glow react.
// Picking raycasts against each building's layer-1 hit proxy and ignores buildings that
// have not finished rising. Announcements go to a polite live region for screen readers.
export function createProjectSelection({ canvas, camera, projects, status }) {
  const roots = PROJECT_ORDER
    .map((id) => projects.children.find((root) => root.userData.projectId === id))
    .filter(Boolean);
  const proxies = roots.map((root) => root.getObjectByName(`${root.name}Hit`)).filter(Boolean);
  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(1);
  const pointer = new THREE.Vector2();

  let selected = null;
  let hovered = null;

  const rootFor = (id) => roots.find((root) => root.userData.projectId === id) ?? null;

  function announce(text) {
    if (status) status.textContent = text;
  }

  function dispatch() {
    canvas.dispatchEvent(new CustomEvent('gridworldselectionchange', {
      detail: { projectId: selected, root: rootFor(selected), hovered },
    }));
  }

  function select(id, { silent = false } = {}) {
    const next = id && rootFor(id) ? id : null;
    if (next === selected) return;
    selected = next;
    if (!silent) {
      const label = rootFor(selected)?.userData.label;
      announce(label
        ? `${label} selected. Use the arrow keys or swipe to move between projects; press Escape to return to the road.`
        : 'Road view. Use the arrow keys, swipe, or tap a project to view it.');
    }
    dispatch();
  }

  function step(direction) {
    const index = PROJECT_ORDER.indexOf(selected);
    const next = index < 0
      ? (direction > 0 ? 0 : PROJECT_ORDER.length - 1)
      : (index + direction + PROJECT_ORDER.length) % PROJECT_ORDER.length;
    select(PROJECT_ORDER[next]);
  }

  function hover(id) {
    if (id === hovered) return;
    hovered = id;
    canvas.style.cursor = id ? 'pointer' : '';
    dispatch();
  }

  // Client coordinates to the projectId of a fully risen building, or null.
  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    for (const hit of raycaster.intersectObjects(proxies, false)) {
      const root = hit.object.userData.projectRoot;
      if (root?.userData.risen) return root.userData.projectId;
    }
    return null;
  }

  return {
    get selected() {
      return selected;
    },
    select,
    clear: (options) => select(null, options),
    step,
    hover,
    pick,
  };
}
