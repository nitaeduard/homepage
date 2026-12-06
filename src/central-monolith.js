import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { createHaloRing } from './halo-ring.js';

const MONOLITH_POSITION = new THREE.Vector3(0, 0, -12);
// Widest part of the building: the bottom plinth.
const BASE_WIDTH = 15.5;

// Shared dimensions, also used by the camera solver to frame the building.
// `width` is the base footprint so the stepped base stays in frame on narrow screens.
export const MONOLITH_BOUNDS = {
  center: MONOLITH_POSITION.clone(),
  height: 21.5,
  width: BASE_WIDTH,
  frontZ: MONOLITH_POSITION.z + 1.6,
};

const PLINTH_TOP = 2.8;
const SLAB_FRONT_Z = 1.6;

// Slab silhouette: narrower at the base, wider and asymmetrically sloped at the crown.
const SLAB = {
  base: { left: -4.1, right: 4.3, y: PLINTH_TOP, back: -1.7 },
  crown: { left: -5.1, right: 5.4, leftY: 17.2, rightY: 18.6, back: -1.1 },
  chamfer: 0.55,
};

const COLORS = {
  shell: 0x1a2940,
  shellDeep: 0x101b2c,
  shellEdge: 0x2a3f5c,
  slab: 0x16233a,
  cyan: 0x57e9ff,
  violet: 0x9a71ff,
  amber: 0xffb84f,
};

function material(color, { emissive = 0x000000, intensity = 0, roughness = 0.42, metalness = 0.8 } = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    emissive,
    emissiveIntensity: intensity,
    flatShading: intensity === 0,
    toneMapped: intensity === 0,
  });
}

// Axis-aligned block with chamfered edges whose outer size matches width/height/depth exactly.
function box(width, height, depth, position, surface, bevel = 0.08) {
  const b = Math.min(bevel, width / 4, height / 4, depth / 4);
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2 + b, -height / 2 + b);
  shape.lineTo(width / 2 - b, -height / 2 + b);
  shape.lineTo(width / 2 - b, height / 2 - b);
  shape.lineTo(-width / 2 + b, height / 2 - b);
  shape.closePath();

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - b * 2,
    bevelEnabled: b > 0,
    bevelSegments: 1,
    bevelSize: b,
    bevelThickness: b,
  });
  geometry.translate(0, 0, -(depth - b * 2) / 2);

  const mesh = new THREE.Mesh(geometry, surface);
  mesh.position.copy(position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Thin emissive bar between two points, used for edge light along non-axis-aligned lines.
function strip(from, to, thickness, surface) {
  const direction = new THREE.Vector3().subVectors(to, from);
  const length = direction.length();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, length, thickness), surface);
  mesh.position.addVectors(from, to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function polyline(points, thickness, surface) {
  const group = new THREE.Group();
  for (let index = 0; index < points.length - 1; index += 1) {
    group.add(strip(points[index], points[index + 1], thickness, surface));
  }
  return group;
}

function slabCorners() {
  const { base, crown, chamfer } = SLAB;
  const crownY = (x) => THREE.MathUtils.mapLinear(x, crown.left, crown.right, crown.leftY, crown.rightY);
  return {
    // Front vertical edges are chamfered so the edge light sits on its own facet.
    baseFrontLeft: [new THREE.Vector3(base.left, base.y, SLAB_FRONT_Z - chamfer), new THREE.Vector3(base.left + chamfer, base.y, SLAB_FRONT_Z)],
    baseFrontRight: [new THREE.Vector3(base.right - chamfer, base.y, SLAB_FRONT_Z), new THREE.Vector3(base.right, base.y, SLAB_FRONT_Z - chamfer)],
    crownFrontLeft: [
      new THREE.Vector3(crown.left, crownY(crown.left) - chamfer * 0.6, SLAB_FRONT_Z - chamfer),
      new THREE.Vector3(crown.left + chamfer, crownY(crown.left + chamfer), SLAB_FRONT_Z),
    ],
    crownFrontRight: [
      new THREE.Vector3(crown.right - chamfer, crownY(crown.right - chamfer), SLAB_FRONT_Z),
      new THREE.Vector3(crown.right, crownY(crown.right) - chamfer * 0.6, SLAB_FRONT_Z - chamfer),
    ],
    back: [
      new THREE.Vector3(base.left + 0.3, base.y, base.back),
      new THREE.Vector3(base.right - 0.3, base.y, base.back),
      new THREE.Vector3(crown.left + 0.5, crownY(crown.left + 0.5) - 0.2, crown.back),
      new THREE.Vector3(crown.right - 0.5, crownY(crown.right - 0.5) - 0.2, crown.back),
    ],
    crownY,
  };
}

function createSlab(group, slabMaterial, cyan, violet) {
  const corners = slabCorners();
  const points = [
    ...corners.baseFrontLeft,
    ...corners.baseFrontRight,
    ...corners.crownFrontLeft,
    ...corners.crownFrontRight,
    ...corners.back,
  ];

  const slab = new THREE.Mesh(new ConvexGeometry(points), slabMaterial);
  slab.name = 'CentralMonolithSlab';
  slab.castShadow = true;
  slab.receiveShadow = true;
  group.add(slab);

  // Edge light runs along the centre of each front chamfer facet, nudged outward.
  const facetLine = ([a, b], [c, d], outward) => [
    a.clone().add(b).multiplyScalar(0.5).add(outward),
    c.clone().add(d).multiplyScalar(0.5).add(outward),
  ];
  const [leftFrom, leftTo] = facetLine(corners.baseFrontLeft, corners.crownFrontLeft, new THREE.Vector3(-0.04, 0, 0.04));
  const [rightFrom, rightTo] = facetLine(corners.baseFrontRight, corners.crownFrontRight, new THREE.Vector3(0.04, 0, 0.04));
  group.add(strip(leftFrom, leftTo, 0.16, cyan));
  group.add(strip(rightFrom, rightTo, 0.16, violet));

  // Crown edge: cyan fades into violet across the sloped top.
  const crownLeft = corners.crownFrontLeft[1].clone().add(new THREE.Vector3(0, 0.03, 0.04));
  const crownRight = corners.crownFrontRight[0].clone().add(new THREE.Vector3(0, 0.03, 0.04));
  const crownMid = crownLeft.clone().lerp(crownRight, 0.5);
  group.add(strip(crownLeft, crownMid, 0.12, cyan));
  group.add(strip(crownMid, crownRight, 0.12, violet));

  return corners;
}

// Amber brackets frame a reserved, intentionally empty area for a future focal mark.
function addFacadeBrackets(group, amber) {
  const z = SLAB_FRONT_Z + 0.06;
  const bracket = (y, direction) => polyline([
    new THREE.Vector3(-2.7, y, z),
    new THREE.Vector3(-2.15, y + direction * 0.55, z),
    new THREE.Vector3(2.15, y + direction * 0.55, z),
    new THREE.Vector3(2.7, y, z),
  ], 0.07, amber);

  group.add(bracket(13.4, 1));
  group.add(bracket(9.0, -1));
  group.add(strip(new THREE.Vector3(-0.45, 7.4, z), new THREE.Vector3(0.45, 7.4, z), 0.07, amber));
}

function addPlinths(group, shellDeep, shell, shellEdge, amber) {
  // Three stepped plinths ground the slab; the top one is the slab's footing at PLINTH_TOP.
  group.add(box(BASE_WIDTH, 0.6, 9.4, new THREE.Vector3(0, 0.3, 0.2), shellDeep, 0.14));
  group.add(box(13, 1.0, 7.6, new THREE.Vector3(0, 1.1, -0.3), shell, 0.12));
  group.add(box(10.8, 1.2, 6.0, new THREE.Vector3(0, 2.2, -0.8), shellEdge, 0.1));

  // Warm platform lights either side of the stairs.
  for (const side of [-1, 1]) {
    group.add(box(2.6, 0.06, 0.08, new THREE.Vector3(side * 4.6, 1.62, 3.45), amber, 0.02));
    group.add(box(1.6, 0.06, 0.08, new THREE.Vector3(side * 6.4, 0.62, 4.85), amber, 0.02));
  }
}

function addStairs(group, shellEdge, amber) {
  // Solid steps rise from the floor to the top plinth; each lower step reaches further forward.
  const stairCount = 8;
  const stairWidth = 5.4;
  const rise = PLINTH_TOP / stairCount;
  const tread = 0.62;
  const backZ = 2.2;

  for (let index = 0; index < stairCount; index += 1) {
    const height = rise * (index + 1);
    const frontZ = backZ + (stairCount - index) * tread;
    const depth = frontZ - backZ + 0.4;
    group.add(box(
      stairWidth,
      height,
      depth,
      new THREE.Vector3(0, height / 2, frontZ - depth / 2),
      shellEdge,
      0.03,
    ));
    group.add(box(stairWidth - 0.1, 0.035, 0.05, new THREE.Vector3(0, height + 0.005, frontZ - 0.02), amber, 0.01));
  }
}

export function createCentralMonolith({ sparkles = true } = {}) {
  const monolith = new THREE.Group();
  monolith.name = 'CentralMonolith';
  monolith.position.copy(MONOLITH_POSITION);

  const shell = material(COLORS.shell, { roughness: 0.34 });
  const shellDeep = material(COLORS.shellDeep, { roughness: 0.28 });
  const shellEdge = material(COLORS.shellEdge, { roughness: 0.3 });
  const slab = material(COLORS.slab, { roughness: 0.22, metalness: 0.88 });
  const cyan = material(COLORS.cyan, { emissive: COLORS.cyan, intensity: 2.8, roughness: 0.22, metalness: 0.25 });
  const violet = material(COLORS.violet, { emissive: COLORS.violet, intensity: 2.6, roughness: 0.24, metalness: 0.25 });
  const amber = material(COLORS.amber, { emissive: COLORS.amber, intensity: 3.2, roughness: 0.28, metalness: 0.3 });
  // Stair edges sit close together, so they glow softer to stay readable as separate lines.
  const stairAmber = material(COLORS.amber, { emissive: COLORS.amber, intensity: 1.3, roughness: 0.28, metalness: 0.3 });

  addPlinths(monolith, shellDeep, shell, shellEdge, amber);
  addStairs(monolith, shellEdge, stairAmber);
  createSlab(monolith, slab, cyan, violet);
  addFacadeBrackets(monolith, amber);
  monolith.add(createHaloRing({ sparkles, monolithPosition: MONOLITH_POSITION }));

  // Local light washes each edge facet and the stairs without flattening the night contrast.
  const cyanLight = new THREE.PointLight(COLORS.cyan, 5, 20, 2);
  cyanLight.position.set(-5.2, 9, 3);
  monolith.add(cyanLight);
  // Stronger violet wash: the ring's right side should tint the slab's right face.
  const violetLight = new THREE.PointLight(COLORS.violet, 8, 22, 2);
  violetLight.position.set(6.2, 11, 2.6);
  monolith.add(violetLight);
  const stairLight = new THREE.PointLight(COLORS.amber, 1.2, 10, 2);
  stairLight.position.set(0, 1.4, 6.5);
  monolith.add(stairLight);

  return monolith;
}
