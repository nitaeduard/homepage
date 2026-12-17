// Adaptive quality presets. `?quality=high|medium|low` overrides the device heuristic;
// `low` is the reduced-effects path (no bloom, no floor reflection, 1x pixel ratio, no
// project accent lights, one haze shell, a thinner unlit skyline, no terrain).
export const QUALITY_PRESETS = {
  high: {
    maxPixelRatio: 2,
    bloom: { enabled: true, strength: 0.55, radius: 0.5, threshold: 1.0 },
    sparkles: true,
    projectLights: true,
    motifDensity: 1,
    reflection: { enabled: true, scale: 0.5, taps: 4, strength: 1.1 },
    atmosphere: { hazeLayers: 3, skylineDensity: 1, skylineLights: true, terrain: true },
  },
  medium: {
    maxPixelRatio: 1.25,
    bloom: { enabled: true, strength: 0.5, radius: 0.4, threshold: 1.0 },
    sparkles: true,
    projectLights: true,
    motifDensity: 0.8,
    reflection: { enabled: true, scale: 0.35, taps: 3, strength: 1.1 },
    atmosphere: { hazeLayers: 2, skylineDensity: 0.65, skylineLights: true, terrain: true },
  },
  low: {
    maxPixelRatio: 1,
    bloom: { enabled: false },
    sparkles: false,
    projectLights: false,
    motifDensity: 0.6,
    reflection: { enabled: false },
    atmosphere: { hazeLayers: 1, skylineDensity: 0.4, skylineLights: false, terrain: false },
  },
};

export function resolveQuality() {
  const requested = new URLSearchParams(window.location.search).get('quality');
  if (requested && Object.hasOwn(QUALITY_PRESETS, requested)) {
    return { name: requested, ...QUALITY_PRESETS[requested] };
  }

  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches;
  const fewCores = (navigator.hardwareConcurrency || 8) <= 4;
  const name = coarsePointer || fewCores ? 'medium' : 'high';
  return { name, ...QUALITY_PRESETS[name] };
}
