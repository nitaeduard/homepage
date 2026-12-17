import * as THREE from 'three';
import { MONOLITH_BOUNDS } from './central-monolith.js';
import { seededRandom } from './random.js';

// Distant procedural skyline: towers on an arc around the monolith, beyond the outermost
// haze shell and in front of the horizon glow (see atmosphere.js). It wraps far enough to
// the sides that the focus views (which look across the road along ±x) and wide 21:9
// frames still see towers. Behind the monolith the towers stay low and sparse, so its
// silhouette and the ring keep the centre; the tallest stand off its shoulders.
//
// Every block (tower body, setback crown, spire) is one instance of a unit box in a single
// InstancedMesh, so the whole skyline is one draw call. Windows and edge lights are drawn
// in the same shader from per-instance size and seed, scaled to world metres.
// Not fogged: scene fog would flatten them to opaque fog-coloured slabs over the CSS sky.
const CENTER = new THREE.Vector3(MONOLITH_BOUNDS.center.x, 0, MONOLITH_BOUNDS.center.z);
const LAYOUT = {
  towers: 96,
  arc: THREE.MathUtils.degToRad(112), // half angle from the monolith's back (-z)
  radius: [238, 330],
  height: [8, 38],
  width: [5, 13],
};

// Rendered by the main camera only (enabled in scene.js); the reflection camera skips it.
export const BACKGROUND_LAYER = 2;

const ACCENTS = [new THREE.Color(0x57e9ff), new THREE.Color(0x9a71ff), new THREE.Color(0xffb84f)];

const vertexShader = /* glsl */ `
  attribute vec3 aSize;
  attribute vec2 aSeed; // seed, accent index
  varying vec3 vUnit;
  varying vec3 vFaceNormal;
  varying vec3 vSize;
  varying vec2 vSeed;
  varying float vDistance;
  void main() {
    vUnit = position;
    vFaceNormal = normal;
    vSize = aSize;
    vSeed = aSeed;
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vec4 view = viewMatrix * world;
    vDistance = length(view.xyz);
    gl_Position = projectionMatrix * view;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uLights;
  uniform float uLightLevel; // eased per phase by runtime/skyline-glow.js
  uniform vec3 uHaze;
  uniform vec3 uAccents[3];
  varying vec3 vUnit;
  varying vec3 vFaceNormal;
  varying vec3 vSize;
  varying vec2 vSeed;
  varying float vDistance;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    // Facade coordinates in metres: u across the face, v up from the block's base.
    bool sideFace = abs(vFaceNormal.x) > 0.5;
    bool roof = vFaceNormal.y > 0.5;
    float faceWidth = sideFace ? vSize.z : vSize.x;
    float u = ((sideFace ? vUnit.z : vUnit.x) + 0.5) * faceWidth;
    float v = vUnit.y * vSize.y;

    // Dark silhouette, faintly lifted toward the top where it catches the horizon glow;
    // side faces a touch darker than fronts so the blocks keep their volume.
    vec3 color = vec3(0.010, 0.017, 0.036) * mix(0.55, 1.35, vUnit.y) * (sideFace ? 0.75 : 1.0);
    if (roof) color = vec3(0.016, 0.024, 0.046);

    if (uLights > 0.5 && !roof) {
      float seed = vSeed.x;
      vec3 accent = uAccents[int(vSeed.y + 0.5)];
      vec2 aa = max(fwidth(vec2(u, v)), vec2(1e-3));
      float light = 0.0;

      // Vertical edge strips on some towers.
      if (seed > 0.7) {
        float edge = min(u, faceWidth - u);
        light += (1.0 - smoothstep(0.18, 0.18 + aa.x * 1.5, edge)) * 0.9;
      }
      // A thin rim under the roof line.
      if (fract(seed * 7.13) > 0.6) {
        float rim = vSize.y - v;
        light += (1.0 - smoothstep(0.25, 0.25 + aa.y * 1.5, abs(rim - 0.9))) * 0.8;
      }
      // Sparse lit windows: cells of 2 m by 3.2 m, a few percent lit, warm-white or accent.
      vec2 cell = floor(vec2(u / 2.0, v / 3.2));
      vec2 inCell = fract(vec2(u / 2.0, v / 3.2));
      float lit = step(0.97, hash(cell + seed * 91.0)) * step(1.0, cell.y);
      float pane = step(0.25, inCell.x) * step(inCell.x, 0.75) * step(0.3, inCell.y) * step(inCell.y, 0.7);
      // Windows smaller than about a pixel fade out instead of shimmering.
      float resolve = 1.0 - smoothstep(0.35, 0.9, max(aa.x, aa.y));
      vec3 windowColor = mix(vec3(1.0, 0.82, 0.6), accent, step(0.5, hash(cell + 3.7)));
      color += windowColor * lit * pane * resolve * 0.6 * uLightLevel;

      float distanceFade = mix(1.0, 0.55, smoothstep(260.0, 480.0, vDistance));
      color += accent * light * 1.1 * distanceFade * uLightLevel;
    }

    // Aerial perspective: distant towers lift toward the horizon haze, more toward their base.
    float aerial = mix(0.25, 0.5, smoothstep(250.0, 480.0, vDistance)) * (1.0 - vUnit.y * 0.5);
    color = mix(color, uHaze, aerial);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Height envelope by angle: low behind the monolith, tallest off its shoulders, easing
// down again toward the far sides.
function heightEnvelope(angle) {
  const a = Math.abs(angle);
  return 0.32 + 0.68 * smoothstep(0.1, 0.42, a) * (1 - 0.45 * smoothstep(1.2, LAYOUT.arc, a));
}

function layoutBlocks(density) {
  const random = seededRandom(23);
  const blocks = [];
  const count = Math.round(LAYOUT.towers * density);
  // Stratified angles keep the arc evenly covered at any density.
  for (let index = 0; index < count; index += 1) {
    const slot = (index + random()) / count;
    const angle = (slot * 2 - 1) * LAYOUT.arc;
    // Gaps keep the silhouette broken; the axis behind the monolith stays mostly open.
    if (random() < (Math.abs(angle) < 0.14 ? 0.7 : 0.15)) continue;
    const radius = THREE.MathUtils.lerp(LAYOUT.radius[0], LAYOUT.radius[1], random());
    const envelope = heightEnvelope(angle);
    const height = THREE.MathUtils.lerp(LAYOUT.height[0], LAYOUT.height[1], random() ** 1.6) * envelope;
    const width = THREE.MathUtils.lerp(LAYOUT.width[0], LAYOUT.width[1], random());
    const depth = THREE.MathUtils.lerp(LAYOUT.width[0], LAYOUT.width[1], random());
    const x = CENTER.x + Math.sin(angle) * radius;
    const z = CENTER.z - Math.cos(angle) * radius;
    const yaw = -angle + (random() - 0.5) * 0.5;
    const seed = random();
    const accent = random() < 0.1 ? 2 : (x < 0 ? 0 : 1);

    blocks.push({ x, z, y: 0, yaw, width, height, depth, seed, accent });
    // Setback crown on some towers.
    if (random() < 0.4 && height > 22) {
      const crown = height * THREE.MathUtils.lerp(0.12, 0.25, random());
      blocks.push({ x, z, y: height, yaw, width: width * 0.62, height: crown, depth: depth * 0.62, seed: random(), accent });
      if (random() < 0.5) {
        blocks.push({ x, z, y: height + crown, yaw, width: 0.7, height: THREE.MathUtils.lerp(4, 9, random()), depth: 0.7, seed: 0, accent });
      }
    }
  }
  return blocks;
}

export function createSkyline({ density = 1, lights = true } = {}) {
  const blocks = layoutBlocks(density);
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  geometry.translate(0, 0.5, 0);
  const sizes = new Float32Array(blocks.length * 3);
  const seeds = new Float32Array(blocks.length * 2);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLights: { value: lights ? 1 : 0 },
      uLightLevel: { value: 1 },
      uAccents: { value: ACCENTS },
      uHaze: { value: new THREE.Color(0x14284a) },
    },
    vertexShader,
    fragmentShader,
  });

  const mesh = new THREE.InstancedMesh(geometry, material, blocks.length);
  mesh.name = 'Skyline';
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  blocks.forEach((block, index) => {
    quaternion.setFromAxisAngle(up, block.yaw);
    matrix.compose(
      new THREE.Vector3(block.x, block.y, block.z),
      quaternion,
      new THREE.Vector3(block.width, block.height, block.depth),
    );
    mesh.setMatrixAt(index, matrix);
    sizes.set([block.width, block.height, block.depth], index * 3);
    seeds.set([block.seed, block.accent], index * 2);
  });
  geometry.setAttribute('aSize', new THREE.InstancedBufferAttribute(sizes, 3));
  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 2));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  // Kept out of the floor's mirror pass: a mirror would stretch the towers' reflections
  // across most of the floor and compete with the buildings' own.
  mesh.layers.set(BACKGROUND_LAYER);

  // Scales windows and edge lights (0 = unlit, 1 = full).
  mesh.userData.setLightLevel = (level) => {
    material.uniforms.uLightLevel.value = level;
  };

  return mesh;
}
