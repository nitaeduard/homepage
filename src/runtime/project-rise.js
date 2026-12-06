import * as THREE from 'three';
import { createGlowTargets } from './glow.js';

// The project buildings are absent during the approach. Entering the project world raises
// them out of the floor one after another (back pair first) while the camera moves in;
// returning sinks them again in reverse order. The solid floor hides whatever is still
// below y = 0, so no clipping is needed.
//
// One shared progress value moves linearly toward 0 or 1 and each building reads its own
// staggered slice of it. Reversing mid-transition therefore continues smoothly from the
// current heights, and resizing never touches it. With reduced motion the buildings stay
// in place and only fade their light in and out.
const RISE_SECONDS = 3.0; // whole staggered sequence, rising
const SINK_SECONDS = 2.2;
const SPAN = 0.6; // share of the sequence each building spends moving
const OFFSETS = [0.04, 0.12, 0.28, 0.36]; // in PROJECT_BUILDINGS order: 02, 03, 01, 04
const SEAM_SETTLED = 0.3; // seam glow left behind once a building stands
// Standing buildings glow softly until hovered or selected; only the selected one is
// fully lit. The rise sets whether a building glows at all; this scales how much.
const STATE_LEVEL = { idle: 0.32, hovered: 0.6, selected: 1 };
const STATE_RESPONSE = 4;

const easeOutCubic = (t) => 1 - (1 - t) ** 3;

export function createProjectRise({ projects, phase = 'start' }) {
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const buildings = projects.children.map((root, index) => {
    const body = root.getObjectByName(`${root.name}Body`);
    const seam = root.getObjectByName(`${root.name}Seam`);
    return {
      root,
      body,
      seam,
      seamIntensity: seam.material.emissiveIntensity,
      offset: OFFSETS[index] ?? 0,
      glow: createGlowTargets(root),
      state: STATE_LEVEL.idle,
      stateTarget: STATE_LEVEL.idle,
    };
  });

  let target = phase === 'interaction' ? 1 : 0;
  let progress = target;

  function apply() {
    const still = reducedMotion?.matches;
    for (const building of buildings) {
      const local = THREE.MathUtils.clamp((progress - building.offset) / SPAN, 0, 1);
      const present = local > 0;
      const glow = still ? local : THREE.MathUtils.smoothstep(local, 0.55, 1);

      building.body.visible = present;
      building.body.position.y = still ? 0 : -building.root.userData.sinkDepth * (1 - easeOutCubic(local));
      building.glow(glow * building.state);

      // The seam flares while the body passes through the floor, then settles to a dim trim.
      const flare = still ? 0 : Math.sin(Math.PI * Math.min(local / 0.8, 1));
      building.seam.visible = present;
      building.seam.material.emissiveIntensity = building.seamIntensity * (flare + SEAM_SETTLED * glow);

      building.root.userData.risen = local >= 1;
    }
  }

  function update(deltaSeconds) {
    const dt = Math.min(deltaSeconds, 0.1);
    let changed = false;
    for (const building of buildings) {
      if (building.state === building.stateTarget) continue;
      building.state += (building.stateTarget - building.state) * (1 - Math.exp(-STATE_RESPONSE * dt));
      if (Math.abs(building.stateTarget - building.state) < 0.002) building.state = building.stateTarget;
      changed = true;
    }
    if (progress !== target) {
      const step = dt / (target > progress ? RISE_SECONDS : SINK_SECONDS);
      progress = target > progress ? Math.min(progress + step, target) : Math.max(progress - step, target);
      changed = true;
    }
    if (changed) apply();
  }

  // From `gridworldselectionchange`: brighten the hovered and selected buildings.
  function setSelection({ projectId = null, hovered = null } = {}) {
    for (const building of buildings) {
      const id = building.root.userData.projectId;
      building.stateTarget = id === projectId
        ? STATE_LEVEL.selected
        : id === hovered ? STATE_LEVEL.hovered : STATE_LEVEL.idle;
    }
  }

  apply();
  reducedMotion?.addEventListener?.('change', apply);

  return {
    setPhase(nextPhase) {
      target = nextPhase === 'interaction' ? 1 : 0;
    },
    update,
    setSelection,
    get progress() {
      return progress;
    },
  };
}
