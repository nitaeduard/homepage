import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Shared architectural vocabulary for the central monolith and the project buildings:
// one palette, one material recipe, chamfered blocks, and emissive edge strips.
export const COLORS = {
  shell: 0x1a2940,
  shellDeep: 0x101b2c,
  shellEdge: 0x2a3f5c,
  slab: 0x16233a,
  cyan: 0x57e9ff,
  violet: 0x9a71ff,
  amber: 0xffb84f,
};

export function material(color, { emissive = 0x000000, intensity = 0, roughness = 0.42, metalness = 0.8 } = {}) {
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

// Emissive accent in one call: the surface colour and the glow share the same hue.
export function glowMaterial(color, intensity, { roughness = 0.24, metalness = 0.25 } = {}) {
  return material(color, { emissive: color, intensity, roughness, metalness });
}

// Axis-aligned block with chamfered edges whose outer size matches width/height/depth exactly.
export function box(width, height, depth, position, surface, bevel = 0.08) {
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

function stripGeometry(from, to, thickness) {
  const direction = new THREE.Vector3().subVectors(to, from);
  const geometry = new THREE.BoxGeometry(thickness, direction.length(), thickness);
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()),
    new THREE.Vector3(1, 1, 1),
  );
  return geometry.applyMatrix4(matrix);
}

// Thin emissive bar between two points, used for edge light along non-axis-aligned lines.
export function strip(from, to, thickness, surface) {
  return new THREE.Mesh(stripGeometry(from, to, thickness), surface);
}

export function polyline(points, thickness, surface) {
  const group = new THREE.Group();
  for (let index = 0; index < points.length - 1; index += 1) {
    group.add(strip(points[index], points[index + 1], thickness, surface));
  }
  return group;
}

// Many bars merged into one mesh: `segments` is a list of [from, to] pairs. Used where a
// line drawing (outlines, wireframe motifs) would otherwise cost one draw call per edge.
export function strips(segments, thickness, surface) {
  const geometry = mergeGeometries(segments.map(([from, to]) => stripGeometry(from, to, thickness)));
  return new THREE.Mesh(geometry, surface);
}

// Consecutive pairs of a point list, optionally closing the loop.
export function chain(points, closed = false) {
  const segments = [];
  for (let index = 0; index < points.length - 1; index += 1) segments.push([points[index], points[index + 1]]);
  if (closed && points.length > 2) segments.push([points[points.length - 1], points[0]]);
  return segments;
}
