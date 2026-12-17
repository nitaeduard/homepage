import * as THREE from 'three';
import { createFloor } from './floor.js';
import { createCentralMonolith } from './central-monolith.js';
import { createProjectBuildings } from './project-buildings.js';
import { createAtmosphere } from './atmosphere.js';
import { BACKGROUND_LAYER, createSkyline } from './skyline.js';
import { createTerrain } from './terrain.js';

export function createWorld({ quality } = {}) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x071224, 0.0085);

  const floor = createFloor({ reflection: quality?.reflection });
  scene.add(floor);
  const monolith = createCentralMonolith({ sparkles: quality?.sparkles ?? true });
  scene.add(monolith);
  const projects = createProjectBuildings({
    lights: quality?.projectLights ?? true,
    density: quality?.motifDensity ?? 1,
  });
  scene.add(projects);
  const atmosphere = createAtmosphere({ hazeLayers: quality?.atmosphere?.hazeLayers });
  scene.add(atmosphere);
  const skyline = createSkyline({
    density: quality?.atmosphere?.skylineDensity ?? 1,
    lights: quality?.atmosphere?.skylineLights ?? true,
  });
  scene.add(skyline);
  if (quality?.atmosphere?.terrain ?? true) {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, quality?.maxPixelRatio ?? 2);
    scene.add(createTerrain({ pixelRatio }));
  }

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
  camera.layers.enable(BACKGROUND_LAYER);

  return { scene, camera, floor, monolith, projects, atmosphere, skyline };
}
