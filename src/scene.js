import * as THREE from 'three';
import { createFloor } from './floor.js';

export function createWorld() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x071224, 0.012);

  scene.add(createFloor());

  const hemisphere = new THREE.HemisphereLight(0x8db8e8, 0x03050d, 1.4);
  scene.add(hemisphere);

  const horizonLight = new THREE.PointLight(0x4bbfe9, 18, 90, 2);
  horizonLight.position.set(0, 5, -24);
  scene.add(horizonLight);

  const violetFill = new THREE.PointLight(0x795bff, 8, 70, 2);
  violetFill.position.set(-28, 4, -12);
  scene.add(violetFill);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);

  return { scene, camera };
}
