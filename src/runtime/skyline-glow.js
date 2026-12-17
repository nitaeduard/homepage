// The skyline's windows and edge lights stay dim during the approach, so the dark monolith
// remains the focal point, and come up with the project world. Eases like monolith-glow.
const LEVEL = { start: 0.3, interaction: 1 };
const RESPONSE = 1.8; // higher = faster fade

export function createSkylineGlow({ skyline, phase = 'start' }) {
  const levelFor = (nextPhase) => LEVEL[nextPhase] ?? LEVEL.start;
  let target = levelFor(phase);
  let level = target;

  function update(deltaSeconds) {
    if (level === target) return;
    const dt = Math.min(deltaSeconds, 0.1);
    level += (target - level) * (1 - Math.exp(-RESPONSE * dt));
    if (Math.abs(target - level) < 0.002) level = target;
    skyline.userData.setLightLevel(level);
  }

  skyline.userData.setLightLevel(level);

  return {
    setPhase(nextPhase) {
      target = levelFor(nextPhase);
    },
    update,
  };
}
