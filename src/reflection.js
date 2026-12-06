import * as THREE from 'three';

// Planar mirror for the floor. Each frame the scene is rendered from the camera mirrored in
// the floor plane, with an oblique near plane so nothing below the floor leaks in, into a
// half-float target (so emissive light stays brighter than 1 and still blooms once the
// floor shader adds it back). The floor itself is hidden during that pass.
//
// Same maths as three's Reflector, but driven explicitly before the main render so the
// floor can keep its standard PBR material and sample the result from its own shader.
const CLIP_BIAS = 0.003;

export function createPlanarReflection({ renderer, scene, surface, scale = 0.5 }) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: false,
    depthBuffer: true,
  });
  target.texture.name = 'FloorReflection';

  const virtualCamera = new THREE.PerspectiveCamera();
  const textureMatrix = new THREE.Matrix4();
  const plane = new THREE.Plane();
  const clipPlane = new THREE.Vector4();
  const normal = new THREE.Vector3();
  const surfacePosition = new THREE.Vector3();
  const cameraPosition = new THREE.Vector3();
  const rotation = new THREE.Matrix4();
  const lookAt = new THREE.Vector3();
  const view = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const q = new THREE.Vector4();

  function update(camera) {
    scene.updateMatrixWorld();
    surfacePosition.setFromMatrixPosition(surface.matrixWorld);
    cameraPosition.setFromMatrixPosition(camera.matrixWorld);
    rotation.extractRotation(surface.matrixWorld);
    normal.set(0, 0, 1).applyMatrix4(rotation);

    view.subVectors(surfacePosition, cameraPosition);
    if (view.dot(normal) > 0) return; // camera below the floor: nothing to mirror
    view.reflect(normal).negate().add(surfacePosition);

    rotation.extractRotation(camera.matrixWorld);
    lookAt.set(0, 0, -1).applyMatrix4(rotation).add(cameraPosition);
    aim.subVectors(surfacePosition, lookAt).reflect(normal).negate().add(surfacePosition);

    virtualCamera.position.copy(view);
    virtualCamera.up.set(0, 1, 0).applyMatrix4(rotation).reflect(normal);
    virtualCamera.lookAt(aim);
    virtualCamera.far = camera.far;
    virtualCamera.updateMatrixWorld();
    virtualCamera.projectionMatrix.copy(camera.projectionMatrix);

    textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0,
    );
    textureMatrix.multiply(virtualCamera.projectionMatrix);
    textureMatrix.multiply(virtualCamera.matrixWorldInverse);
    textureMatrix.multiply(surface.matrixWorld);

    // Oblique near plane: clip everything on the far side of the mirror.
    plane.setFromNormalAndCoplanarPoint(normal, surfacePosition);
    plane.applyMatrix4(virtualCamera.matrixWorldInverse);
    clipPlane.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const projection = virtualCamera.projectionMatrix.elements;
    q.x = (Math.sign(clipPlane.x) + projection[8]) / projection[0];
    q.y = (Math.sign(clipPlane.y) + projection[9]) / projection[5];
    q.z = -1.0;
    q.w = (1.0 + projection[10]) / projection[14];
    clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
    projection[2] = clipPlane.x;
    projection[6] = clipPlane.y;
    projection[10] = clipPlane.z + 1.0 - CLIP_BIAS;
    projection[14] = clipPlane.w;
    virtualCamera.projectionMatrixInverse.copy(virtualCamera.projectionMatrix).invert();

    const previousTarget = renderer.getRenderTarget();
    surface.visible = false;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, virtualCamera);
    renderer.setRenderTarget(previousTarget);
    surface.visible = true;
  }

  function setSize(drawingWidth, drawingHeight) {
    target.setSize(
      Math.max(1, Math.round(drawingWidth * scale)),
      Math.max(1, Math.round(drawingHeight * scale)),
    );
  }

  return { texture: target.texture, textureMatrix, update, setSize };
}
