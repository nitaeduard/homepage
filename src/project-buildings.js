import * as THREE from 'three';
import { COLORS, box, chain, glowMaterial, material, strips } from './architecture.js';

// Four secondary portal buildings lining the main road (the x = 0 axis toward the monolith).
// Depths come from the reference composition (each base unprojected through the solved
// 16:9 project-world camera onto the floor): a back pair beside the stairs and a larger
// front pair near the camera. Both pairs stand on one street line on either side of the
// road with their portals facing across it, so from the road they are seen at an angle;
// selecting one (Phase 8) is what turns the camera to face it. Positions are fixed world
// coordinates and never move with the viewport.
//
// Each building is a root group (named for raycasting) holding:
// - `body`: everything that rises out of the floor (runtime/project-rise.js moves it);
// - `seam`: a footprint outline on the floor that flares while the body passes through;
// - an accent point light that stays in the scene so the light count never changes.

const PLATFORM = { height: 0.4, sideMargin: 0.6, frontMargin: 0.6, backMargin: 1.0 };
const CAVITY_DEPTH = 0.75;
// Portals face the road squarely; lower this to angle them toward the approaching camera.
const YAW = THREE.MathUtils.degToRad(90);
const STREET_X = 12; // road centre to each building's front edge

export const PROJECT_BUILDINGS = [
  {
    id: 'project-02', label: 'Project 02', position: [-STREET_X, -1.6], accent: 'violet', motif: 'cubes',
    width: 4.4, height: 6.2, slant: 0.45, depth: 1.3,
    portal: { width: 2.9, bottom: 0.35, top: 4.7, chamfer: 0.45 }, sideStrips: 'outer',
  },
  {
    id: 'project-03', label: 'Project 03', position: [STREET_X, -1.6], accent: 'violet', motif: 'waves',
    width: 4.5, height: 6.0, slant: 0.45, depth: 1.3,
    portal: { width: 3.0, bottom: 0.35, top: 4.6, chamfer: 0.45 }, sideStrips: 'outer',
  },
  {
    id: 'project-01', label: 'Project 01', position: [-STREET_X, 8.2], accent: 'cyan', motif: 'dotWave',
    width: 5.6, height: 7.4, slant: 0.6, depth: 1.5,
    portal: { width: 3.7, bottom: 0.35, top: 5.7, chamfer: 0.55 }, sideStrips: 'outer',
  },
  {
    id: 'project-04', label: 'Project 04', position: [STREET_X, 8.2], accent: 'amber', motif: 'mountain',
    width: 5.8, height: 7.6, slant: 0.6, depth: 1.5,
    portal: { width: 3.9, bottom: 0.35, top: 5.9, chamfer: 0.55 }, sideStrips: 'both',
  },
];

const BLUE = 0x6f86ff;

function portalPoints({ width, bottom, top, chamfer }, z = 0) {
  const half = width / 2;
  return [
    new THREE.Vector3(-half, bottom, z),
    new THREE.Vector3(half, bottom, z),
    new THREE.Vector3(half, top - chamfer, z),
    new THREE.Vector3(half - chamfer, top, z),
    new THREE.Vector3(-half + chamfer, top, z),
    new THREE.Vector3(-half, top - chamfer, z),
  ];
}

// Frame slab: slanted top (outer side higher) with the chamfered portal cut through it.
// Local origin is the bottom-centre of the front face; the slab extends toward -z.
function createFrame(spec, outerSign, surface) {
  const { width, height, slant, depth } = spec;
  const half = width / 2;
  const leftY = outerSign < 0 ? height : height - slant;
  const rightY = outerSign < 0 ? height - slant : height;

  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(half, 0);
  shape.lineTo(half, rightY);
  shape.lineTo(-half, leftY);
  shape.closePath();
  // Hole winding is the reverse of the outline.
  shape.holes.push(new THREE.Path(portalPoints(spec.portal).reverse().map((point) => new THREE.Vector2(point.x, point.y))));

  const bevel = 0.06;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  geometry.translate(0, 0, -(depth - bevel));
  const frame = new THREE.Mesh(geometry, surface);
  frame.castShadow = true;
  frame.receiveShadow = true;
  return { frame, leftY, rightY };
}

// Blank header plate above the portal, parallel to the slanted top. Reserved for a future
// project mark; intentionally empty until labels are approved.
function createHeaderPlate(spec, leftY, rightY, surface) {
  const inset = 0.42;
  const half = spec.width / 2 - inset;
  const bottom = spec.portal.top + 0.38;
  const topAt = (x) => THREE.MathUtils.mapLinear(x, -spec.width / 2, spec.width / 2, leftY, rightY) - inset;
  const shape = new THREE.Shape();
  shape.moveTo(-half, bottom);
  shape.lineTo(half, bottom);
  shape.lineTo(half, topAt(half));
  shape.lineTo(-half, topAt(-half));
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
  return new THREE.Mesh(geometry, surface);
}

// --- Portal motifs: simple abstract line and point drawings, one per building. ----------
// `area` is the portal opening in frame coordinates; `z` is just in front of the cavity back.

function dotWaveMotif(area, z, color, density) {
  const columns = Math.round(36 * density);
  const rows = Math.round(16 * density);
  const positions = [];
  const colors = [];
  const base = new THREE.Color(color);
  const white = new THREE.Color(0xffffff);
  const width = area.width - 0.3;
  for (let row = 0; row < rows; row += 1) {
    const depth = row / (rows - 1);
    for (let column = 0; column < columns; column += 1) {
      const u = column / (columns - 1);
      const x = -width / 2 + u * width;
      // Rows stack up and back like a terrain surface seen from the front.
      const y = area.bottom + 0.45 + depth * 1.9 + 0.42 * Math.sin(u * 5.2 + depth * 2.4) * (0.6 + depth * 0.4);
      positions.push(x, y, z + 0.05 + (1 - depth) * (CAVITY_DEPTH - 0.15));
      const tint = base.clone().lerp(white, 0.15 + 0.35 * (1 - depth)).multiplyScalar(0.8 + 0.6 * (1 - depth));
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 0.11,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
}

function cubeEdges(size, matrix) {
  const h = size / 2;
  const corners = [];
  for (const x of [-h, h]) for (const y of [-h, h]) for (const zz of [-h, h]) corners.push(new THREE.Vector3(x, y, zz).applyMatrix4(matrix));
  const segments = [];
  for (let a = 0; a < 8; a += 1) {
    for (let b = a + 1; b < 8; b += 1) {
      // Corners differing in exactly one axis share an edge.
      const diff = (a ^ b);
      if (diff === 1 || diff === 2 || diff === 4) segments.push([corners[a], corners[b]]);
    }
  }
  return segments;
}

function cubesMotif(area, z, color) {
  const rotation = new THREE.Euler(THREE.MathUtils.degToRad(35), THREE.MathUtils.degToRad(45), 0);
  const centre = (area.bottom + area.top) / 2;
  const place = (x, y, size) => cubeEdges(size, new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z + 0.45),
    new THREE.Quaternion().setFromEuler(rotation),
    new THREE.Vector3(1, 1, 1),
  ));
  const segments = [
    ...place(-0.38, centre - 0.75, 0.95),
    ...place(0.42, centre + 0.1, 0.8),
  ];
  return strips(segments, 0.035, glowMaterial(color, 1.8));
}

function wavesMotif(area, z) {
  const group = new THREE.Group();
  const width = area.width - 0.3;
  const violet = glowMaterial(COLORS.violet, 1.6);
  const blue = glowMaterial(BLUE, 1.6);
  for (let line = 0; line < 6; line += 1) {
    const points = [];
    for (let step = 0; step <= 40; step += 1) {
      const u = step / 40;
      const x = -width / 2 + u * width;
      const envelope = Math.sin(u * Math.PI);
      const y = area.bottom + 1.1 + line * 0.14 + 0.38 * envelope * Math.sin(u * 7.5 + line * 0.45);
      points.push(new THREE.Vector3(x, y, z + 0.08 + line * 0.06));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 80, 0.022, 5, false), line % 2 ? violet : blue));
  }
  return group;
}

function mountainMotif(area, z, color) {
  const width = area.width - 0.5;
  const height = area.top - area.bottom - 1.0;
  const node = (u, v, depth = 0) => new THREE.Vector3(-width / 2 + u * width, area.bottom + 0.25 + v * height, z + 0.1 + depth);
  const n = {
    peak: node(0.62, 0.88, 0.2), left: node(0.34, 0.56, 0.3), right: node(0.82, 0.5, 0.25),
    midL: node(0.14, 0.26, 0.4), mid: node(0.5, 0.3, 0.45), midR: node(0.96, 0.2, 0.35),
    b0: node(0, 0, 0.55), b1: node(0.3, 0, 0.6), b2: node(0.66, 0, 0.6), b3: node(1, 0, 0.55),
  };
  const edges = [
    ['peak', 'left'], ['peak', 'right'], ['peak', 'mid'], ['left', 'mid'], ['right', 'mid'],
    ['left', 'midL'], ['midL', 'mid'], ['right', 'midR'], ['mid', 'midR'],
    ['midL', 'b0'], ['midL', 'b1'], ['mid', 'b1'], ['mid', 'b2'], ['midR', 'b2'], ['midR', 'b3'],
    ['b0', 'b1'], ['b1', 'b2'], ['b2', 'b3'],
  ];
  const group = new THREE.Group();
  group.add(strips(edges.map(([a, b]) => [n[a], n[b]]), 0.03, glowMaterial(color, 1.8)));

  const nodes = Object.values(n).flatMap((point) => [point.x, point.y, point.z]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(nodes, 3));
  group.add(new THREE.Points(geometry, new THREE.PointsMaterial({
    color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.4),
    size: 0.14,
    sizeAttenuation: true,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })));
  return group;
}

function createMotif(spec, area, z, color, density) {
  switch (spec.motif) {
    case 'dotWave': return dotWaveMotif(area, z, color, density);
    case 'cubes': return cubesMotif(area, z, color);
    case 'waves': return wavesMotif(area, z);
    case 'mountain': return mountainMotif(area, z, color);
    default: return new THREE.Group();
  }
}

function createBuilding(spec, { lights, density }) {
  const [x, z] = spec.position;
  const outerSign = Math.sign(x) || 1;
  const accent = COLORS[spec.accent];

  const root = new THREE.Group();
  root.name = `ProjectBuilding${spec.id.slice(-2)}`;
  root.position.set(x, 0, z);
  // Turn the portal toward the road.
  root.rotation.y = -outerSign * YAW;
  root.userData = {
    projectId: spec.id,
    label: spec.label,
    accent: spec.accent,
    interactive: true,
    risen: false,
  };

  // Fresh materials per building: each one fades on its own schedule.
  const stone = material(COLORS.shell, { roughness: 0.48, metalness: 0.72 });
  const plinth = material(COLORS.shellDeep, { roughness: 0.3 });
  const plate = material(COLORS.shellDeep, { roughness: 0.4 });
  const cavity = material(0x050b16, { emissive: accent, intensity: 0.05, roughness: 0.35, metalness: 0.85 });
  const outline = glowMaterial(accent, 2.6);
  const innerOutline = glowMaterial(accent, 0.9);
  const sideLight = glowMaterial(accent, 2.2);
  const amber = glowMaterial(COLORS.amber, 3.0, { roughness: 0.28, metalness: 0.3 });

  const body = new THREE.Group();
  body.name = `${root.name}Body`;
  root.add(body);

  // Base platform: the frame stands on it, set back from its glowing front edge.
  const platformWidth = spec.width + PLATFORM.sideMargin * 2;
  const platformDepth = spec.depth + PLATFORM.frontMargin + PLATFORM.backMargin;
  body.add(box(platformWidth, PLATFORM.height, platformDepth,
    new THREE.Vector3(0, PLATFORM.height / 2, -platformDepth / 2), plinth, 0.08));
  body.add(box(platformWidth - 0.4, 0.05, 0.06, new THREE.Vector3(0, PLATFORM.height + 0.005, -0.06), outline, 0.01));
  for (const side of [-1, 1]) {
    body.add(box(0.5, 0.07, 0.06, new THREE.Vector3(side * (platformWidth / 2 - 0.45), PLATFORM.height * 0.5, 0.01), amber, 0.01));
  }

  const frameGroup = new THREE.Group();
  frameGroup.position.set(0, PLATFORM.height, -PLATFORM.frontMargin);
  body.add(frameGroup);

  const { frame, leftY, rightY } = createFrame(spec, outerSign, stone);
  frameGroup.add(frame);
  const header = createHeaderPlate(spec, leftY, rightY, plate);
  header.position.z = 0.005;
  frameGroup.add(header);

  // Portal outline on the front face, plus a dimmer echo around the cavity back for depth.
  frameGroup.add(strips(chain(portalPoints(spec.portal, 0.04), true), 0.1, outline));
  frameGroup.add(strips(chain(portalPoints(spec.portal, -CAVITY_DEPTH + 0.05), true), 0.05, innerOutline));

  // Recessed display cavity: a dark panel set back inside the opening.
  const { portal } = spec;
  const area = { width: portal.width, bottom: portal.bottom, top: portal.top };
  const panel = box(portal.width, portal.top - portal.bottom, 0.06,
    new THREE.Vector3(0, (portal.top + portal.bottom) / 2, -CAVITY_DEPTH), cavity, 0.0);
  frameGroup.add(panel);
  frameGroup.add(createMotif(spec, area, -CAVITY_DEPTH, accent, density));

  // Vertical light strips on the pillars beside the portal.
  const pillarX = (portal.width / 2 + spec.width / 2) / 2;
  const sides = spec.sideStrips === 'both' ? [-1, 1] : [outerSign];
  const stripSegments = sides.map((side) => [
    new THREE.Vector3(side * pillarX, portal.bottom + 0.4, 0.04),
    new THREE.Vector3(side * pillarX, portal.top - 0.9, 0.04),
  ]);
  frameGroup.add(strips(stripSegments, 0.08, sideLight));

  // Invisible raycast proxy for the whole building (layer 1: never drawn by the camera).
  const totalHeight = PLATFORM.height + Math.max(leftY, rightY);
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(platformWidth, totalHeight, platformDepth),
    new THREE.MeshBasicMaterial(),
  );
  hit.name = `${root.name}Hit`;
  hit.position.set(0, totalHeight / 2, -platformDepth / 2);
  hit.layers.set(1);
  hit.userData.projectRoot = root;
  body.add(hit);

  // Footprint seam on the floor, driven directly by the rise (not by the glow level).
  const seamMaterial = glowMaterial(accent, 2.4);
  const corners = [
    new THREE.Vector3(-platformWidth / 2, 0.01, 0),
    new THREE.Vector3(platformWidth / 2, 0.01, 0),
    new THREE.Vector3(platformWidth / 2, 0.01, -platformDepth),
    new THREE.Vector3(-platformWidth / 2, 0.01, -platformDepth),
  ];
  const seam = strips(chain(corners, true), 0.07, seamMaterial);
  seam.name = `${root.name}Seam`;
  seam.userData.glowIgnore = true;
  root.add(seam);

  if (lights) {
    const light = new THREE.PointLight(accent, 7, 16, 2);
    light.position.set(0, 1.4, 2.4);
    root.add(light);
  }

  root.userData.sinkDepth = totalHeight + 0.3;
  // What the camera frames when this building is selected: the portal centre, seen
  // square-on along the building's facing, with the whole frame and platform in view.
  root.userData.focus = {
    center: new THREE.Vector3(0, PLATFORM.height + (portal.bottom + portal.top) / 2, -PLATFORM.frontMargin),
    width: platformWidth,
    height: totalHeight,
  };
  return root;
}

// Order used for next/previous: down the left side of the road, then back up the right.
export const PROJECT_ORDER = ['project-01', 'project-02', 'project-03', 'project-04'];

export function createProjectBuildings({ lights = true, density = 1 } = {}) {
  const group = new THREE.Group();
  group.name = 'ProjectBuildings';
  for (const spec of PROJECT_BUILDINGS) group.add(createBuilding(spec, { lights, density }));
  return group;
}
