import * as THREE from 'three';
import { MONOLITH_BOUNDS } from './central-monolith.js';
import { ATMOSPHERE_RENDER_ORDER } from './atmosphere.js';
import { BACKGROUND_LAYER } from './skyline.js';
import { seededRandom } from './random.js';

// Distant wireframe hills on both flanks: a dot lattice with faint contour lines, between the
// outermost haze shell (150) and the skyline (238+), so haze separates them from the
// buildings and the towers stand behind them. Kept well below the portal motifs' brightness
// (two motifs already use dots and a mountain) and static in both phases.
const CENTER = new THREE.Vector3(MONOLITH_BOUNDS.center.x, 0, MONOLITH_BOUNDS.center.z);
const PATCH = {
  angles: [0.42, 1.48], // from the monolith's back (-z), mirrored to both sides
  radius: [168, 226],
  spacing: 4, // world units between lattice points
  height: 24,
};

const COLORS = { left: new THREE.Color(0x3fd2ff), right: new THREE.Color(0x6f86ff) };

const vertexShader = /* glsl */ `
  attribute float aLevel; // 0..1 height share
  uniform float uPointSize;
  varying float vLevel;
  varying float vSide;
  void main() {
    vLevel = aLevel;
    vSide = position.x;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uPointSize;
    gl_Position = projectionMatrix * view;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uLeft;
  uniform vec3 uRight;
  uniform float uStrength;
  uniform float uRound;
  varying float vLevel;
  varying float vSide;
  void main() {
    float shape = 1.0;
    if (uRound > 0.5) {
      vec2 p = gl_PointCoord - 0.5;
      shape = 1.0 - smoothstep(0.25, 0.5, length(p));
    }
    vec3 color = mix(uLeft, uRight, step(0.0, vSide));
    // Ridges glow; the hills dissolve toward the floor into the haze.
    float level = smoothstep(0.02, 0.35, vLevel) * mix(0.45, 1.0, vLevel);
    gl_FragColor = vec4(color * level * uStrength * shape, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Additive light with coverage equal to its brightness: valid premultiplied output.
    gl_FragColor.a = clamp(max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)), 0.0, 1.0);
  }
`;

function additiveMaterial(strength, { round = false, pointSize = 1 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLeft: { value: COLORS.left },
      uRight: { value: COLORS.right },
      uStrength: { value: strength },
      uRound: { value: round ? 1 : 0 },
      uPointSize: { value: pointSize },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor,
  });
}

// Smooth seeded value noise over the lattice, for rolling ridges.
function createNoise(seed) {
  const random = seededRandom(seed);
  const table = Array.from({ length: 256 }, () => random());
  const at = (i, j) => table[((i * 73856093) ^ (j * 19349663)) & 255];
  const fade = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = fade(x - i);
    const v = fade(y - j);
    const a = THREE.MathUtils.lerp(at(i, j), at(i + 1, j), u);
    const b = THREE.MathUtils.lerp(at(i, j + 1), at(i + 1, j + 1), u);
    return THREE.MathUtils.lerp(a, b, v);
  };
}

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function buildLattice() {
  const noise = createNoise(41);
  const [a0, a1] = PATCH.angles;
  const [r0, r1] = PATCH.radius;
  const rows = Math.round((r1 - r0) / PATCH.spacing);
  const midRadius = (r0 + r1) / 2;
  const columns = Math.round(((a1 - a0) * midRadius) / PATCH.spacing);

  const positions = [];
  const levels = [];
  const lineIndices = [];

  for (const side of [-1, 1]) {
    const base = positions.length / 3;
    for (let row = 0; row <= rows; row += 1) {
      const tR = row / rows;
      const radius = THREE.MathUtils.lerp(r0, r1, tR);
      for (let column = 0; column <= columns; column += 1) {
        const tA = column / columns;
        const angle = side * THREE.MathUtils.lerp(a0, a1, tA);
        // Hills rise toward the back of the patch and settle to the floor at its ends.
        const envelope = Math.sin(Math.PI * tA) ** 0.7 * smoothstep(0, 0.55, tR) * (1 - 0.3 * smoothstep(0.75, 1, tR));
        const ridge = noise(column / 7 + (side > 0 ? 40 : 0), row / 4) * 0.65 + noise(column / 3, row / 2 + 9) * 0.35;
        const level = THREE.MathUtils.clamp(envelope * (ridge * 1.35 - 0.15), 0, 1);
        positions.push(
          CENTER.x + Math.sin(angle) * radius,
          level * PATCH.height,
          CENTER.z - Math.cos(angle) * radius,
        );
        levels.push(level);
        const index = base + row * (columns + 1) + column;
        // Contour lines along each row, and every other column across the rows.
        if (column < columns) lineIndices.push(index, index + 1);
        if (row < rows && column % 2 === 0) lineIndices.push(index, index + columns + 1);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aLevel', new THREE.Float32BufferAttribute(levels, 1));
  return { geometry, lineIndices };
}

export function createTerrain({ pixelRatio = 1 } = {}) {
  const terrain = new THREE.Group();
  terrain.name = 'WaveTerrain';

  const { geometry, lineIndices } = buildLattice();
  const points = new THREE.Points(geometry, additiveMaterial(0.9, { round: true, pointSize: 2.2 * pixelRatio }));
  points.name = 'WaveTerrainDots';

  const lineGeometry = geometry.clone();
  lineGeometry.setIndex(lineIndices);
  const lines = new THREE.LineSegments(lineGeometry, additiveMaterial(0.22));
  lines.name = 'WaveTerrainLines';

  for (const object of [lines, points]) {
    object.renderOrder = ATMOSPHERE_RENDER_ORDER.terrain;
    object.layers.set(BACKGROUND_LAYER); // not mirrored, like the skyline
    terrain.add(object);
  }
  return terrain;
}
