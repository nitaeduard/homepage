import * as THREE from 'three';

export function createRenderLoop({ render: renderFrame, update }) {
  const clock = new THREE.Clock();
  let animationFrame = null;
  let running = false;

  function render() {
    if (!running) return;
    const deltaSeconds = clock.getDelta();
    update?.(deltaSeconds);
    renderFrame();
    animationFrame = window.requestAnimationFrame(render);
  }

  return {
    start() {
      if (running) return;
      running = true;
      clock.start();
      animationFrame = window.requestAnimationFrame(render);
    },
    stop() {
      running = false;
      if (animationFrame !== null) {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = null;
      }
    },
    get running() {
      return running;
    },
  };
}
