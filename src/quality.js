// Adaptive quality presets. `?quality=high|medium|low` overrides the device heuristic;
// `low` is the reduced-effects path (no bloom, 1x pixel ratio).
export const QUALITY_PRESETS = {
  high: {
    maxPixelRatio: 2,
    bloom: { enabled: true, strength: 0.55, radius: 0.5, threshold: 1.0 },
    sparkles: true,
  },
  medium: {
    maxPixelRatio: 1.25,
    bloom: { enabled: true, strength: 0.5, radius: 0.4, threshold: 1.0 },
    sparkles: true,
  },
  low: {
    maxPixelRatio: 1,
    bloom: { enabled: false },
    sparkles: false,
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
