import * as THREE from 'three';

// The monolith stays dark during the approach and lights up only once the project world is
// entered. Every emissive material and local light under the monolith is scaled by one
// shared glow level that eases between 0 (approach) and 1 (project world).
const GLOW_RESPONSE = 2.2; // higher = faster fade
const UNLIT_TRIM = new THREE.Color(0x1a2638);

export function createMonolithGlow({ monolith, phase = 'start' }) {
  const materials = [];
  const points = [];
  const shaders = [];
  const lights = [];
  const seen = new Set();

  monolith.traverse((object) => {
    if (object.isLight) {
      lights.push({ light: object, intensity: object.intensity });
      return;
    }
    const material = object.material;
    if (material?.uniforms?.uGlow && !seen.has(material)) {
      seen.add(material);
      shaders.push(material);
      return;
    }
    if (material?.isPointsMaterial && !seen.has(material)) {
      seen.add(material);
      points.push({ material, opacity: material.opacity });
      return;
    }
    if (!material?.emissive || material.emissiveIntensity <= 0 || seen.has(material)) return;
    seen.add(material);
    materials.push({
      material,
      intensity: material.emissiveIntensity,
      color: material.color.clone(),
    });
  });

  const levelFor = (nextPhase) => (nextPhase === 'interaction' ? 1 : 0);
  let target = levelFor(phase);
  let level = target;

  function apply() {
    for (const entry of materials) {
      entry.material.emissiveIntensity = entry.intensity * level;
      // Unlit trim reads as dark inset metal rather than coloured bars.
      entry.material.color.copy(UNLIT_TRIM).lerp(entry.color, level);
    }
    for (const material of shaders) {
      material.uniforms.uGlow.value = level;
      material.visible = level > 0.001;
    }
    for (const entry of points) {
      entry.material.opacity = entry.opacity * level;
      entry.material.visible = level > 0.001;
    }
    for (const entry of lights) {
      entry.light.intensity = entry.intensity * level;
    }
  }

  function update(deltaSeconds) {
    if (level === target) return;
    const dt = Math.min(deltaSeconds, 0.1);
    level += (target - level) * (1 - Math.exp(-GLOW_RESPONSE * dt));
    if (Math.abs(target - level) < 0.002) level = target;
    apply();
  }

  apply();

  return {
    setPhase(nextPhase) {
      target = levelFor(nextPhase);
    },
    update,
  };
}
