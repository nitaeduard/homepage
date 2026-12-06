import * as THREE from 'three';

// Holographic ring around the central slab. It is pure light: bands drawn by a shader, with
// gaps that are missing hologram rather than physical joints. Each band is an upright wall
// facing outward from the slab, so the light reads as projected out of the monolith rather
// than up from the floor. The ring plane
// tilts so the side nearest the camera sits higher than the back, and an inner "spinner"
// group turns around the ring's own axis (driven by runtime/ring-spin.js).
const RING = {
  radius: 10.5,
  center: new THREE.Vector3(0, 14, -0.3),
  // Negative tilt lifts the front (camera side) and drops the back behind the slab.
  tilt: THREE.MathUtils.degToRad(-14),
  // Radius gained per unit of height: the band flares outward toward its top like a
  // lampshade, so its panels lean toward a camera looking up from below.
  flare: 0.4,
};

// Layers (heights relative to the ring plane): a tall main band, a faint echo just outside
// it for depth, and thin tracks above and below. Each layer has its own gap pattern so the
// breaks don't line up.
const LAYERS = [
  { radius: 10.5, bottom: -1.0, top: 1.0, strength: 1, sections: 11, seed: 1.7, panels: true },
  { radius: 10.78, bottom: -0.85, top: 0.85, strength: 0.32, sections: 9, seed: 4.2, panels: false },
  { radius: 10.5, bottom: 1.24, top: 1.32, strength: 1.4, sections: 7, seed: 8.9, panels: false },
  { radius: 10.5, bottom: -1.32, top: -1.25, strength: 1.2, sections: 13, seed: 2.3, panels: false },
];

const CYAN = new THREE.Color(0x57e9ff);
const VIOLET = new THREE.Color(0x9a71ff);

const vertexShader = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vWorld;
  void main() {
    vLocal = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uBottom;
  uniform float uTop;
  uniform float uStrength;
  uniform float uSections;
  uniform float uSeed;
  uniform float uPanels;
  uniform float uGlow;
  uniform float uRadius;
  uniform vec3 uCenter;
  uniform vec3 uCyan;
  uniform vec3 uViolet;
  varying vec3 vLocal;
  varying vec3 vWorld;

  float hash(float n) { return fract(sin(n * 127.1 + uSeed * 311.7) * 43758.5453); }

  float noise(float x) {
    float i = floor(x);
    float f = fract(x);
    return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
  }

  void main() {
    // Polar coordinates in the spinning ring's own space, so the pattern turns with it.
    float u = atan(vLocal.z, vLocal.x) / 6.28318530718 + 0.5;
    float v = (vLocal.y - uBottom) / (uTop - uBottom);

    // Missing hologram: some sections drop out entirely, the rest fade in at their ends and
    // break into fragments along their length.
    float s = u * uSections;
    float id = floor(s);
    float f = fract(s);
    float present = step(0.28, hash(id));
    float ends = smoothstep(0.0, 0.06, f) * smoothstep(1.0, 0.94, f);
    float fragments = smoothstep(0.18, 0.42, noise(u * 46.0 + id * 3.1));
    float mask = present * ends * fragments;

    // Bright edges, a faint body, and (on the main band) tiled panels with scan lines.
    float edge = exp(-pow(v / 0.07, 2.0)) + exp(-pow((1.0 - v) / 0.07, 2.0));
    float body = 0.22;
    if (uPanels > 0.5) {
      float tile = fract(u * 150.0);
      float seam = 1.0 - smoothstep(0.0, 0.08, min(tile, 1.0 - tile));
      float scan = 0.5 + 0.5 * sin(v * 3.14159 * 6.0);
      float panelShade = 0.6 + 0.4 * hash(floor(u * 150.0) + 17.0);
      body = (0.16 + 0.14 * scan) * panelShade + seam * 0.35;
    }
    float intensity = (body + edge * 1.6) * mask * uStrength;

    // Colour follows screen side (cyan left, violet right) while the ring turns, and the
    // sides facing the camera glow strongest.
    vec3 offset = vWorld - uCenter;
    vec3 color = mix(uCyan, uViolet, smoothstep(-3.0, 3.0, offset.x));
    float facing = 0.4 + 0.6 * clamp(abs(offset.x) / uRadius, 0.0, 1.0);

    gl_FragColor = vec4(color * intensity * facing * uGlow * 2.4, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // The canvas is premultiplied and transparent over the CSS sky, so coverage must be at
    // least as bright as the light added; otherwise the no-bloom path (which renders straight
    // to the canvas) emits invalid pixels over empty sky.
    gl_FragColor.a = clamp(max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)), 0.0, 1.0);
  }
`;

// Open cone slice: a band facing outward from the ring's axis, flared toward the top.
// Thin tracks follow the same flare, so all layers stay on one lampshade surface.
function wall(radius, bottom, top, segments = 360) {
  const radiusAt = (y) => radius + y * RING.flare;
  const geometry = new THREE.CylinderGeometry(radiusAt(top), radiusAt(bottom), top - bottom, segments, 1, true);
  geometry.translate(0, (top + bottom) / 2, 0);
  return geometry;
}

function hologramMaterial(layer, centerWorld) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBottom: { value: layer.bottom },
      uTop: { value: layer.top },
      uStrength: { value: layer.strength },
      uSections: { value: layer.sections },
      uSeed: { value: layer.seed },
      uPanels: { value: layer.panels ? 1 : 0 },
      uGlow: { value: 1 },
      uRadius: { value: RING.radius },
      uCenter: { value: centerWorld },
      uCyan: { value: CYAN },
      uViolet: { value: VIOLET },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // Additive light and additive coverage: summed alpha stays >= summed colour, so the
    // result remains valid premultiplied output; empty sky with no ring stays transparent.
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor,
  });
}

// Deterministic PRNG so the sparkle layout is stable between reloads.
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Static motes scattered around the ring plane (not spinning, so colours stay on their side).
function createSparkles(count) {
  const random = seededRandom(7);
  const positions = [];
  const colors = [];

  for (let index = 0; index < count; index += 1) {
    const angle = random() * Math.PI * 2;
    const radius = RING.radius + (random() - 0.5) * 2.4;
    const x = Math.cos(angle) * radius;
    positions.push(x, (random() - 0.5) * 3.6, Math.sin(angle) * radius);
    const color = (x < 0 ? CYAN : VIOLET).clone().lerp(new THREE.Color(0xffffff), 0.35)
      .multiplyScalar(0.5 + random() * 0.5);
    colors.push(color.r, color.g, color.b);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  const sparkles = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 0.09,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  sparkles.name = 'HaloRingSparkles';
  return sparkles;
}

// `monolithPosition` is the parent group's world position, used to keep the colour split
// and facing falloff anchored to the slab.
export function createHaloRing({ sparkles = true, monolithPosition = new THREE.Vector3() } = {}) {
  const ring = new THREE.Group();
  ring.name = 'HaloRing';
  ring.position.copy(RING.center);
  ring.rotation.x = RING.tilt;

  const spinner = new THREE.Group();
  spinner.name = 'HaloRingSpinner';
  ring.add(spinner);

  const centerWorld = RING.center.clone().add(monolithPosition);
  for (const layer of LAYERS) {
    const mesh = new THREE.Mesh(wall(layer.radius, layer.bottom, layer.top), hologramMaterial(layer, centerWorld));
    mesh.renderOrder = 2;
    spinner.add(mesh);
  }

  if (sparkles) ring.add(createSparkles(240));

  return ring;
}
