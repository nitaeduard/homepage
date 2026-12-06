import { createGlowTargets } from './glow.js';

// The monolith stays dark during the approach and lights up only once the project world is
// entered. Every emissive material and local light under the monolith is scaled by one
// shared glow level that eases between 0 (approach) and 1 (project world).
const GLOW_RESPONSE = 2.2; // higher = faster fade

export function createMonolithGlow({ monolith, phase = 'start' }) {
  const apply = createGlowTargets(monolith);
  const levelFor = (nextPhase) => (nextPhase === 'interaction' ? 1 : 0);
  let target = levelFor(phase);
  let level = target;

  function update(deltaSeconds) {
    if (level === target) return;
    const dt = Math.min(deltaSeconds, 0.1);
    level += (target - level) * (1 - Math.exp(-GLOW_RESPONSE * dt));
    if (Math.abs(target - level) < 0.002) level = target;
    apply(level);
  }

  apply(level);

  return {
    setPhase(nextPhase) {
      target = levelFor(nextPhase);
    },
    update,
  };
}
