import * as THREE from 'three';

// Large enough that the distant approach camera stays over the floor; a multiple of
// GRID_SPACING so the outermost grid lines sit on the floor's edges.
export const FLOOR_SIZE = 336;
export const GRID_SPACING = 6;
// The approach walk scrolls the floor pattern by an offset that wraps at this distance.
// Every per-tile value and noise layer repeats exactly on it along the walk direction, so
// the wrap is invisible (wrapping at one grid cell would make per-tile tone, tilt, and wet
// patches, and with them the reflections, jump).
const TILE_PERIOD = 64; // tiles
export const WALK_PERIOD = TILE_PERIOD * GRID_SPACING;
// Noise frequencies (cycles per world unit) chosen as whole numbers of cycles per period.
const NOISE = { wet: 17 / WALK_PERIOD, patch: 81 / WALK_PERIOD, grain: 653 / WALK_PERIOD };
const glslFloat = (value) => (Number.isInteger(value) ? `${value}.0` : `${value}`);

// Glazed dark ceramic tiles, one per grid cell, with emissive seams between them. Everything
// is procedural in the floor's own shader (a MeshStandardMaterial extended through
// onBeforeCompile), so the floor keeps PBR lighting from the scene's lights and fog:
// - per-tile tone, roughness, and a slight tilt, so reflections break at the tile joints;
// - low-frequency wet patches that vary reflection strength across the surface;
// - anti-aliased glowing grid lines with a soft halo and brighter nodes at intersections,
//   fading with distance so the far floor stays restrained;
// - optionally, a planar reflection (see reflection.js) sampled with a short vertical streak
//   blur and Fresnel weighting, like a polished wet surface under a low camera.
// The tiles and grid are scrolled by a shader offset (see WALK_PERIOD); the mesh itself
// never moves, so the mirror plane stays put.
const GRID = {
  color: new THREE.Color(0x3fd2ff),
  strength: 1.7,
  lineWidth: 0.03, // world units, half width
};

const vertexPars = /* glsl */ `
  varying vec2 vFloorUv;
  varying vec3 vFloorWorld;
  uniform float uWalkOffset;
  #ifdef USE_PLANAR_REFLECTION
    uniform mat4 uReflectionMatrix;
    varying vec4 vReflectCoord;
  #endif
`;

const vertexMain = /* glsl */ `
  // Local +y is world -z. Sampling further along +y as the offset grows shows each piece
  // of the pattern at a smaller y, i.e. at larger world z: it slides toward the camera.
  vFloorUv = position.xy + vec2(0.0, uWalkOffset);
  vFloorWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  #ifdef USE_PLANAR_REFLECTION
    vReflectCoord = uReflectionMatrix * vec4(position, 1.0);
  #endif
`;

const fragmentPars = /* glsl */ `
  varying vec2 vFloorUv;
  varying vec3 vFloorWorld;
  uniform float uSkyStrength;
  uniform mat4 projectionMatrix; // set by three for every program; declared here for the sky lookup
  uniform float uGridSpacing;
  uniform float uGridStrength;
  uniform float uGridWidth;
  uniform vec3 uGridColor;
  #ifdef USE_PLANAR_REFLECTION
    uniform sampler2D uReflection;
    uniform float uReflectionStrength;
    uniform float uReflectionStreak;
    uniform float uReflectionDistort;
    varying vec4 vReflectCoord;
  #endif

  float floorHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  vec3 srgbToLinear(vec3 c) { return pow(c, vec3(2.2)); }

  float band(float y, float top, float height) {
    // A blurred box (the mist layers are blurred 30px), as a soft vertical band.
    return smoothstep(top - 0.05, top + 0.06, y) * (1.0 - smoothstep(top + height - 0.06, top + height + 0.05, y));
  }

  // Mirrors the stylesheet's sky (.grid-world background and the two .mist layers) at a
  // CSS-space uv (y down), in linear colour.
  vec3 cssSky(vec2 uv) {
    float d = length((uv - vec2(0.5, 0.35)) / vec2(0.72, 0.92));
    vec3 base = mix(vec3(0.090, 0.176, 0.380), vec3(0.035, 0.075, 0.161), smoothstep(0.0, 0.29, d));
    base = mix(base, vec3(0.016, 0.027, 0.067), smoothstep(0.29, 0.72, d));

    // Amber horizon glow (see .grid-world in styles.css).
    float amber = exp(-pow(length((uv - vec2(0.3, 0.48)) / vec2(0.26, 0.1)), 2.0) * 1.6);
    base = mix(base, vec3(1.0, 0.573, 0.282), amber * 0.3);

    float x = uv.x * 1.2 - 0.1;
    vec3 mistOneColor = mix(vec3(0.463, 0.745, 1.0), vec3(0.545, 0.404, 1.0), smoothstep(0.33, 0.66, x));
    float mistOne = band(uv.y, 0.39, 0.22) * smoothstep(0.0, 0.33, x) * (1.0 - smoothstep(0.66, 1.0, x));
    base = mix(base, mistOneColor, mistOne * 0.2);
    float mistTwo = band(uv.y, 0.47, 0.22) * smoothstep(0.0, 0.5, x) * (1.0 - smoothstep(0.5, 1.0, x));
    base = mix(base, vec3(0.322, 0.867, 1.0), mistTwo * 0.12 * 0.55);
    return srgbToLinear(base);
  }

  // Value noise that repeats every \`period\` lattice cells along y.
  float floorNoise(vec2 p, float period) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float y0 = mod(i.y, period);
    float y1 = mod(i.y + 1.0, period);
    return mix(
      mix(floorHash(vec2(i.x, y0)), floorHash(vec2(i.x + 1.0, y0)), u.x),
      mix(floorHash(vec2(i.x, y1)), floorHash(vec2(i.x + 1.0, y1)), u.x),
      u.y
    );
  }
`;

// After <color_fragment>: per-tile values shared by the later injections.
const tileFragment = /* glsl */ `
  vec2 tileId = floor(vFloorUv / uGridSpacing);
  tileId.y = mod(tileId.y, TILE_PERIOD);
  float tileHash = floorHash(tileId);
  vec2 tileTilt = vec2(floorHash(tileId + 17.3), floorHash(tileId + 41.7)) - 0.5;
  float wetness = floorNoise(vFloorUv * NOISE_WET, NOISE_WET * WALK_PERIOD) * 0.65
    + floorNoise(vFloorUv * NOISE_PATCH, NOISE_PATCH * WALK_PERIOD) * 0.35;
  // Glaze darkens slightly toward each joint, so tiles read as separate pieces.
  vec2 tileEdge = min(fract(vFloorUv / uGridSpacing), 1.0 - fract(vFloorUv / uGridSpacing)) * uGridSpacing;
  float joint = smoothstep(0.0, 0.35, min(tileEdge.x, tileEdge.y));
  diffuseColor.rgb *= mix(0.6, 1.35, tileHash) * mix(0.55, 1.0, joint);
`;

const roughnessFragment = /* glsl */ `
  roughnessFactor = clamp(roughnessFactor * mix(0.6, 1.5, tileHash) + (0.5 - wetness) * 0.25 + (floorNoise(vFloorUv * NOISE_GRAIN, NOISE_GRAIN * WALK_PERIOD) - 0.5) * 0.08, 0.04, 1.0);
`;

// Slight per-tile tilt so reflections and highlights break along the joints.
const normalFragment = /* glsl */ `
  normal = normalize(normal + (viewMatrix * vec4(tileTilt.x, 0.0, tileTilt.y, 0.0)).xyz * 0.06);
`;

const gridFragment = /* glsl */ `
  {
    vec2 aa = max(fwidth(vFloorUv), vec2(1e-4));
    vec2 gridDist = abs(fract(vFloorUv / uGridSpacing + 0.5) - 0.5) * uGridSpacing;
    // Lines never draw thinner than a pixel; sub-pixel lines dim instead of aliasing.
    vec2 drawWidth = max(vec2(uGridWidth), aa);
    vec2 cover = (1.0 - smoothstep(drawWidth - aa, drawWidth + aa, gridDist)) * (uGridWidth / drawWidth);
    float line = max(cover.x, cover.y);
    float nearest = min(gridDist.x, gridDist.y);
    float halo = exp(-nearest / 0.28) * 0.22 * clamp(0.5 / (aa.x + aa.y), 0.0, 1.0);
    float node = exp(-dot(gridDist, gridDist) / 0.04) * clamp(0.3 / (aa.x + aa.y), 0.0, 1.0);
    float fade = mix(0.25, 1.0, exp(-length(vViewPosition) / 60.0));
    totalEmissiveRadiance += uGridColor * uGridStrength * (line + halo + node * 2.6) * fade;
  }
`;

const reflectionFragment = /* glsl */ `
  {
    vec3 viewDir = normalize(vViewPosition);
    float facing = clamp(dot(normal, viewDir), 0.0, 1.0);
    float fresnel = 0.05 + 0.95 * pow(1.0 - facing, 5.0);
    float glaze = mix(0.45, 1.0, wetness) * (1.0 - roughnessFactor * 0.7);
    float coverage = 0.0;

    #ifdef USE_PLANAR_REFLECTION
      vec2 reflectUv = vReflectCoord.xy / vReflectCoord.w + tileTilt * uReflectionDistort;
      // Short vertical streak blur: a polished wet floor smears light toward the viewer.
      float spread = uReflectionStreak * (0.35 + roughnessFactor * 2.0);
      vec4 reflected = vec4(0.0);
      float weights = 0.0;
      for (int i = -REFLECTION_TAPS; i <= REFLECTION_TAPS; i++) {
        float t = float(i) / float(REFLECTION_TAPS);
        float w = exp(-t * t * 2.5);
        reflected += texture2D(uReflection, reflectUv + vec2(0.0, t * spread)) * w;
        weights += w;
      }
      reflected /= weights;
      coverage = clamp(reflected.a, 0.0, 1.0);
      outgoingLight += reflected.rgb * fresnel * glaze * uReflectionStrength;
    #endif

    // The sky is CSS behind a transparent canvas, so the mirror pass sees it as empty.
    // Reflect it here instead: mirror the view ray, find where that ray's sky appears on
    // screen, and evaluate the same gradients the stylesheet draws there.
    vec3 incident = normalize(vFloorWorld - cameraPosition);
    vec3 mirrored = reflect(incident, normalize(vec3(tileTilt.x * 0.06, 1.0, tileTilt.y * 0.06)));
    vec4 skyClip = projectionMatrix * viewMatrix * vec4(cameraPosition + mirrored * 1000.0, 1.0);
    vec2 skyUv = clamp(skyClip.xy / max(skyClip.w, 1e-3) * 0.5 + 0.5, 0.0, 1.0);
    vec3 sky = cssSky(vec2(skyUv.x, 1.0 - skyUv.y));
    outgoingLight += sky * (1.0 - coverage) * fresnel * glaze * uSkyStrength;
  }
  #include <opaque_fragment>
`;

function createFloorMaterial({ reflection }) {
  const material = new THREE.MeshStandardMaterial({
    color: 0x0b1628,
    metalness: 0.35,
    roughness: 0.24,
  });

  const uniforms = {
    uGridSpacing: { value: GRID_SPACING },
    uWalkOffset: { value: 0 },
    uGridStrength: { value: GRID.strength },
    uGridWidth: { value: GRID.lineWidth },
    uGridColor: { value: GRID.color },
    uReflection: { value: null },
    uReflectionMatrix: { value: new THREE.Matrix4() },
    uReflectionStrength: { value: reflection?.strength ?? 0 },
    uSkyStrength: { value: 4.5 },
    uReflectionStreak: { value: 0.035 },
    uReflectionDistort: { value: 0.025 },
  };

  material.defines = {
    TILE_PERIOD: glslFloat(TILE_PERIOD),
    WALK_PERIOD: glslFloat(WALK_PERIOD),
    NOISE_WET: glslFloat(NOISE.wet),
    NOISE_PATCH: glslFloat(NOISE.patch),
    NOISE_GRAIN: glslFloat(NOISE.grain),
  };
  if (reflection?.enabled) {
    Object.assign(material.defines, { USE_PLANAR_REFLECTION: '', REFLECTION_TAPS: reflection.taps ?? 4 });
  }

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertexMain}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragmentPars}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${tileFragment}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${roughnessFragment}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normalFragment}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${gridFragment}`)
      .replace('#include <opaque_fragment>', reflectionFragment);
  };

  return { material, uniforms };
}

export function createFloor({ reflection } = {}) {
  const floor = new THREE.Group();
  floor.name = 'ReflectiveFloor';

  const { material, uniforms } = createFloorMaterial({ reflection });
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE), material);
  surface.name = 'FloorSurface';
  surface.rotation.x = -Math.PI / 2;
  surface.receiveShadow = true;
  floor.add(surface);

  // Scales the grid glow (approach-walk dims it during the approach).
  // Scrolls the tiles and grid (approach-walk); wrap the offset at WALK_PERIOD.
  floor.userData.setWalkOffset = (offset) => {
    uniforms.uWalkOffset.value = offset;
  };

  floor.userData.setGridLevel = (level) => {
    uniforms.uGridStrength.value = GRID.strength * level;
  };

  // Connects a planar reflection (created once the renderer exists) to the floor shader.
  floor.userData.attachReflection = ({ texture, textureMatrix }) => {
    uniforms.uReflection.value = texture;
    uniforms.uReflectionMatrix.value = textureMatrix;
  };

  return floor;
}
