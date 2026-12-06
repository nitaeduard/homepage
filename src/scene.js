import * as THREE from 'three';
import { createFloor } from './floor.js';
import { createCentralMonolith } from './central-monolith.js';

export function createWorld({ quality } = {}) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x071224, 0.0085);

  const floor = createFloor();
  scene.add(floor);
  const monolith = createCentralMonolith({ sparkles: quality?.sparkles ?? true });
  scene.add(monolith);

  const hemisphere = new THREE.HemisphereLight(0x8db8e8, 0x03050d, 1.65);
  scene.add(hemisphere);

  // A soft camera-side fill reveals the dark architectural materials while leaving
  // the emissive cyan, violet, and amber borders as the brightest visual accents.
  const frontFill = new THREE.DirectionalLight(0x6f96d4, 0.75);
  frontFill.position.set(0, 12, 14);
  frontFill.target.position.set(0, 6, -12);
  scene.add(frontFill.target);
  scene.add(frontFill);

  const horizonLight = new THREE.PointLight(0x4bbfe9, 18, 90, 2);
  horizonLight.position.set(0, 5, -24);
  scene.add(horizonLight);

  const violetFill = new THREE.PointLight(0x795bff, 8, 70, 2);
  violetFill.position.set(-28, 4, -12);
  scene.add(violetFill);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);

  return { scene, camera, floor, monolith };
}
