import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SavePass } from 'three/examples/jsm/postprocessing/SavePass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

// The canvas is transparent over the CSS sky. UnrealBloomPass writes opaque alpha across
// the whole frame, so the scene's own alpha is saved before bloom and restored at the end;
// glow over empty sky keeps an alpha equal to its brightness (valid premultiplied output).
const RestoreAlphaShader = {
  uniforms: {
    tDiffuse: { value: null },
    tSceneAlpha: { value: null },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tSceneAlpha;
    varying vec2 vUv;
    void main() {
      vec3 color = texture2D(tDiffuse, vUv).rgb;
      float sceneAlpha = texture2D(tSceneAlpha, vUv).a;
      float glowAlpha = max(color.r, max(color.g, color.b));
      gl_FragColor = vec4(color, clamp(max(sceneAlpha, glowAlpha), 0.0, 1.0));
    }
  `,
};

export function createEffects({ renderer, scene, camera, quality }) {
  if (!quality.bloom.enabled) {
    return {
      render: () => renderer.render(scene, camera),
      setSize: () => {},
    };
  }

  // The composer's default targets are not multisampled, which would discard the renderer's
  // antialiasing; thin grid lines and emissive strips need MSAA to stay clean.
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));

  const sceneAlpha = new SavePass();
  composer.addPass(sceneAlpha);

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(1, 1),
    quality.bloom.strength,
    quality.bloom.radius,
    quality.bloom.threshold,
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const restoreAlpha = new ShaderPass(RestoreAlphaShader);
  restoreAlpha.uniforms.tSceneAlpha.value = sceneAlpha.renderTarget.texture;
  composer.addPass(restoreAlpha);

  return {
    render: () => composer.render(),
    setSize(width, height) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(width, height);
    },
  };
}
