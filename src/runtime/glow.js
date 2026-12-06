import * as THREE from 'three';

// Collects everything that glows under `root` and scales it by one level between 0 (dark)
// and 1 (fully lit): emissive standard materials, additive point clouds, shader materials
// with a `uGlow` uniform, and lights. Objects with `userData.glowIgnore` are skipped so a
// caller can drive them separately. Materials must not be shared with another glow root.
const UNLIT_TRIM = new THREE.Color(0x1a2638);

export function createGlowTargets(root) {
  const materials = [];
  const points = [];
  const shaders = [];
  const lights = [];
  const seen = new Set();

  root.traverse((object) => {
    if (object.userData.glowIgnore) return;
    if (object.isLight) {
      lights.push({ light: object, intensity: object.intensity });
      return;
    }
    const material = object.material;
    if (!material || seen.has(material)) return;
    if (material.uniforms?.uGlow) {
      seen.add(material);
      shaders.push(material);
    } else if (material.isPointsMaterial) {
      seen.add(material);
      points.push({ material, opacity: material.opacity });
    } else if (material.emissive && material.emissiveIntensity > 0) {
      seen.add(material);
      materials.push({ material, intensity: material.emissiveIntensity, color: material.color.clone() });
    }
  });

  return function apply(level) {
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
  };
}
