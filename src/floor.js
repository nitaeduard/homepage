import * as THREE from 'three';

// Large enough that the distant approach camera stays over the floor; a multiple of
// GRID_SPACING so the outermost grid lines sit on the floor's edges.
export const FLOOR_SIZE = 336;
export const GRID_SPACING = 6;

function createGrid() {
  const points = [];
  const halfSize = FLOOR_SIZE / 2;

  for (let offset = -halfSize; offset <= halfSize; offset += GRID_SPACING) {
    points.push(-halfSize, 0.012, offset, halfSize, 0.012, offset);
    points.push(offset, 0.012, -halfSize, offset, 0.012, halfSize);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));

  const material = new THREE.LineBasicMaterial({
    color: 0x3da9c9,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    toneMapped: false,
  });

  const grid = new THREE.LineSegments(geometry, material);
  grid.name = 'FloorGrid';
  return grid;
}

export function createFloor() {
  const floor = new THREE.Group();
  floor.name = 'ReflectiveFloor';

  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE),
    new THREE.MeshStandardMaterial({
      color: 0x071224,
      metalness: 0.92,
      roughness: 0.32,
    }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.receiveShadow = true;
  floor.add(surface);
  floor.add(createGrid());

  return floor;
}
