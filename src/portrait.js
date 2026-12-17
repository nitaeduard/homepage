import * as THREE from 'three';
import portraitUrl from './assets/portrait.bin?url';
import { COLORS, glowMaterial } from './architecture.js';

// Vector portrait etched into the monolith facade. The traced artwork (assets/portrait.svg)
// is pre-triangulated by `npm run bake:portrait` into assets/portrait.bin, so startup only
// decodes a small buffer. The mesh and material exist immediately (empty geometry) so the
// monolith glow and shader compile pick them up; the geometry arrives when the fetch resolves.

function decodePortrait(buffer) {
  const view = new DataView(buffer);
  const magic = String.fromCharCode(...new Uint8Array(buffer, 0, 4));
  if (magic !== 'PRT1') throw new Error('portrait.bin: unexpected format');
  const vertexCount = view.getUint32(4, true);
  const indexCount = view.getUint32(8, true);
  const width = view.getFloat32(12, true);

  const quantised = new Uint16Array(buffer, 16, vertexCount * 2);
  const positions = new Float32Array(vertexCount * 3);
  let x = 0;
  let y = 0;
  for (let i = 0; i < vertexCount; i += 1) {
    x = (x + quantised[i * 2]) & 0xffff;
    y = (y + quantised[i * 2 + 1]) & 0xffff;
    positions[i * 3] = (x / 0xffff - 0.5) * width;
    positions[i * 3 + 1] = y / 0xffff - 0.5;
  }

  const deltas = new Uint16Array(buffer, 16 + vertexCount * 4, indexCount);
  const indices = new Uint16Array(indexCount);
  let index = 0;
  for (let i = 0; i < indexCount; i += 1) {
    index = (index + deltas[i]) & 0xffff;
    indices[i] = index;
  }

  const normals = new Float32Array(vertexCount * 3);
  for (let i = 2; i < normals.length; i += 3) normals[i] = 1;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

export function createPortrait({ center, height, z }) {
  const surface = glowMaterial(COLORS.cyan, 1.1);
  surface.polygonOffset = true;
  surface.polygonOffsetFactor = -1;
  surface.polygonOffsetUnits = -1;

  const portrait = new THREE.Mesh(new THREE.BufferGeometry(), surface);
  portrait.name = 'MonolithPortrait';
  portrait.position.set(center.x, center.y, z);
  portrait.scale.setScalar(height);
  portrait.renderOrder = 1;

  fetch(portraitUrl)
    .then((response) => {
      if (!response.ok) throw new Error(`portrait.bin: HTTP ${response.status}`);
      return response.arrayBuffer();
    })
    .then((buffer) => {
      portrait.geometry.dispose();
      portrait.geometry = decodePortrait(buffer);
    })
    .catch((error) => console.warn('Portrait unavailable:', error));

  return portrait;
}
