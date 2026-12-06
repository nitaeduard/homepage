const canvas = document.querySelector('#grid-canvas');
const context = canvas.getContext('2d');
const world = document.querySelector('#world');

// The scene is authored in a fixed 1440 × 900 coordinate system.
// Resizing scales or crops that camera view; it does not regenerate the world.
const DESIGN_WIDTH = 1440;
const DESIGN_HEIGHT = 900;
const HORIZON_Y = 400;
const VANISHING_X = DESIGN_WIDTH / 2;
const TRAVEL_CYCLE_MS = 5200;

const runtime = {
  phase: 'start',
  startedAt: performance.now(),
};

function getCamera() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const scale = Math.max(width / DESIGN_WIDTH, height / DESIGN_HEIGHT);
  const offsetX = (width - DESIGN_WIDTH * scale) / 2;
  const offsetY = (height - DESIGN_HEIGHT * scale) / 2;

  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio * scale, 0, 0, pixelRatio * scale, pixelRatio * offsetX, pixelRatio * offsetY);

  return { scale };
}

function drawMainBuilding(scale) {
  const building = { left: 522, right: 918, base: HORIZON_Y + 18, roof: 301 };
  const center = (building.left + building.right) / 2;

  context.save();
  context.globalCompositeOperation = 'screen';
  const aura = context.createRadialGradient(center, building.base - 46, 0, center, building.base - 46, 250);
  aura.addColorStop(0, 'rgba(77, 185, 255, 0.18)');
  aura.addColorStop(0.45, 'rgba(70, 105, 230, 0.07)');
  aura.addColorStop(1, 'rgba(30, 60, 130, 0)');
  context.fillStyle = aura;
  context.fillRect(building.left - 180, building.roof - 130, 760, 300);
  context.restore();

  context.save();
  context.shadowColor = 'rgba(70, 190, 255, 0.22)';
  context.shadowBlur = 24 / scale;
  const body = context.createLinearGradient(0, building.roof, 0, building.base);
  body.addColorStop(0, '#162d5b');
  body.addColorStop(0.45, '#0b1835');
  body.addColorStop(1, '#050a18');
  context.fillStyle = body;
  context.beginPath();
  context.moveTo(building.left + 38, building.base);
  context.lineTo(building.left + 38, building.roof + 44);
  context.lineTo(center - 84, building.roof + 8);
  context.lineTo(center - 54, building.roof);
  context.lineTo(center + 54, building.roof);
  context.lineTo(center + 84, building.roof + 8);
  context.lineTo(building.right - 38, building.roof + 44);
  context.lineTo(building.right - 38, building.base);
  context.closePath();
  context.fill();
  context.strokeStyle = 'rgba(106, 211, 255, 0.38)';
  context.lineWidth = 1.5 / scale;
  context.stroke();
  context.restore();

  context.save();
  context.globalCompositeOperation = 'screen';
  context.strokeStyle = 'rgba(86, 215, 255, 0.52)';
  context.lineWidth = 2 / scale;
  context.shadowColor = 'rgba(75, 220, 255, 0.8)';
  context.shadowBlur = 9 / scale;
  context.beginPath();
  context.moveTo(center, building.roof - 34);
  context.lineTo(center, building.base - 7);
  context.moveTo(center - 54, building.roof);
  context.lineTo(center - 72, building.base);
  context.moveTo(center + 54, building.roof);
  context.lineTo(center + 72, building.base);
  context.stroke();
  context.restore();

  context.save();
  context.globalCompositeOperation = 'screen';
  for (let row = 0; row < 4; row += 1) {
    const y = building.roof + 39 + row * 28;
    const width = 112 + row * 28;
    const windows = 8;
    for (let column = 0; column < windows; column += 1) {
      const x = center - width / 2 + column * (width / (windows - 1));
      context.fillStyle = `rgba(94, 218, 255, ${0.08 + row * 0.02})`;
      context.fillRect(x - 1.5 / scale, y, 3 / scale, 8 / scale);
    }
  }
  context.restore();
}

function drawScene(now) {
  const { scale } = getCamera();
  const horizon = HORIZON_Y;
  const bottom = DESIGN_HEIGHT + 80;
  const travel = ((now - runtime.startedAt) % TRAVEL_CYCLE_MS) / TRAVEL_CYCLE_MS;

  context.clearRect(-200, -100, DESIGN_WIDTH + 400, DESIGN_HEIGHT + 200);

  const floor = context.createLinearGradient(0, horizon, 0, bottom);
  floor.addColorStop(0, 'rgba(42, 80, 112, 0.16)');
  floor.addColorStop(0.28, 'rgba(12, 31, 54, 0.34)');
  floor.addColorStop(1, 'rgba(1, 6, 16, 0.82)');
  context.fillStyle = floor;
  context.fillRect(-120, horizon, DESIGN_WIDTH + 240, bottom - horizon);

  context.save();
  context.globalCompositeOperation = 'screen';
  context.strokeStyle = 'rgba(103, 189, 220, 0.055)';
  context.lineWidth = 34 / scale;
  context.shadowColor = 'rgba(91, 190, 235, 0.08)';
  context.shadowBlur = 34 / scale;
  context.beginPath();
  context.moveTo(-220, bottom - 80);
  context.lineTo(DESIGN_WIDTH + 220, bottom - 285);
  context.stroke();
  context.restore();

  context.save();
  context.globalCompositeOperation = 'screen';
  context.lineCap = 'round';
  const reflectionBands = [
    { y: bottom - 75, width: 18, alpha: 0.075 },
    { y: bottom - 205, width: 10, alpha: 0.05 },
    { y: bottom - 330, width: 6, alpha: 0.035 },
  ];
  reflectionBands.forEach(({ y, width: bandWidth, alpha }) => {
    const reflection = context.createLinearGradient(0, y, DESIGN_WIDTH, y - 120);
    reflection.addColorStop(0, 'rgba(80, 190, 225, 0)');
    reflection.addColorStop(0.5, `rgba(125, 220, 245, ${alpha})`);
    reflection.addColorStop(1, 'rgba(80, 190, 225, 0)');
    context.strokeStyle = reflection;
    context.lineWidth = bandWidth / scale;
    context.shadowColor = `rgba(91, 190, 235, ${alpha})`;
    context.shadowBlur = 20 / scale;
    context.beginPath();
    context.moveTo(-180, y);
    context.lineTo(DESIGN_WIDTH + 180, y - 120);
    context.stroke();
  });
  context.restore();

  const horizontalLines = [];
  const perspectivePower = 2.7;
  const horizontalLineCount = 14;
  for (let index = 0; index < horizontalLineCount; index += 1) {
    const progress = (index + travel) / horizontalLineCount;
    const wrappedProgress = progress % 1;
    const y = horizon + Math.pow(wrappedProgress, perspectivePower) * (bottom - horizon);
    horizontalLines.push({ y, depth: wrappedProgress });
  }

  context.save();
  context.strokeStyle = 'rgba(74, 215, 255, 0.27)';
  context.lineWidth = 1 / scale;
  context.shadowColor = 'rgba(74, 215, 255, 0.13)';
  context.shadowBlur = 2 / scale;
  horizontalLines.forEach(({ y, depth }) => {
    const lineAlpha = 0.035 + Math.pow(depth, 0.7) * 0.235;
    context.strokeStyle = `rgba(74, 215, 255, ${lineAlpha})`;
    context.beginPath();
    context.moveTo(-100, y);
    context.lineTo(DESIGN_WIDTH + 100, y);
    context.stroke();
  });

  const verticalLines = [];
  for (let x = -900; x <= 2340; x += 180) {
    verticalLines.push(x);
    const verticalFade = context.createLinearGradient(0, horizon, 0, bottom);
    verticalFade.addColorStop(0, 'rgba(74, 215, 255, 0.015)');
    verticalFade.addColorStop(0.18, 'rgba(74, 215, 255, 0.05)');
    verticalFade.addColorStop(1, 'rgba(74, 215, 255, 0.27)');
    context.strokeStyle = verticalFade;
    context.beginPath();
    context.moveTo(VANISHING_X, horizon);
    context.lineTo(x, bottom);
    context.stroke();
  }
  context.restore();

  context.save();
  context.globalCompositeOperation = 'screen';
  horizontalLines.forEach(({ y, depth }) => {
    verticalLines.forEach((x) => {
      const intersectionX = VANISHING_X + (x - VANISHING_X) * depth;
      const radius = (2.5 + 3 * depth) / scale;
      const glowStrength = 0.015 + Math.pow(depth, 0.8) * 0.12;
      const point = context.createRadialGradient(intersectionX, y, 0, intersectionX, y, radius);
      point.addColorStop(0, `rgba(105, 229, 255, ${glowStrength})`);
      point.addColorStop(0.35, `rgba(105, 229, 255, ${glowStrength * 0.35})`);
      point.addColorStop(1, 'rgba(105, 229, 255, 0)');
      context.fillStyle = point;
      context.beginPath();
      context.arc(intersectionX, y, radius, 0, Math.PI * 2);
      context.fill();
    });
  });
  context.restore();

  drawMainBuilding(scale);

  const glow = context.createLinearGradient(0, horizon - 1, DESIGN_WIDTH, horizon + 1);
  glow.addColorStop(0, 'rgba(91, 230, 255, 0)');
  glow.addColorStop(0.5, 'rgba(91, 230, 255, 0.85)');
  glow.addColorStop(1, 'rgba(91, 230, 255, 0)');
  context.save();
  context.strokeStyle = glow;
  context.lineWidth = 2 / scale;
  context.shadowColor = 'rgba(91, 230, 255, 0.7)';
  context.shadowBlur = 18 / scale;
  context.beginPath();
  context.moveTo(0, horizon);
  context.lineTo(DESIGN_WIDTH, horizon);
  context.stroke();
  context.restore();
}

function render(now) {
  drawScene(now);
  if (runtime.phase === 'start') window.requestAnimationFrame(render);
}

function setPhase(nextPhase) {
  if (runtime.phase === nextPhase) return;
  runtime.phase = nextPhase;
  canvas.dataset.phase = runtime.phase;
  canvas.setAttribute(
    'aria-label',
    runtime.phase === 'start'
      ? 'Approach phase: travel toward the horizon building. Activate to enter the project world.'
      : 'Project world phase is ready. Phase 2 building interactions are not implemented yet. Press Escape to return to the approach phase.',
  );
  world.dataset.phase = runtime.phase;
  canvas.dispatchEvent(new CustomEvent('gridworldphasechange', { detail: { phase: runtime.phase } }));
}

function enterInteraction() {
  setPhase('interaction');
}

function returnToStart() {
  if (runtime.phase !== 'interaction') return;
  runtime.startedAt = performance.now();
  setPhase('start');
  window.requestAnimationFrame(render);
}

function activateFromInput(event) {
  if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
  if (event.type === 'keydown') event.preventDefault();
  enterInteraction();
}

function handleEscape(event) {
  if (event.key === 'Escape') returnToStart();
}

canvas.tabIndex = 0;
canvas.dataset.phase = runtime.phase;
canvas.setAttribute('role', 'button');
canvas.setAttribute('aria-label', 'Approach phase: travel toward the horizon building. Activate to enter the project world.');
world.dataset.phase = runtime.phase;
canvas.addEventListener('click', activateFromInput);
canvas.addEventListener('keydown', activateFromInput);
window.addEventListener('keydown', handleEscape);

window.addEventListener('resize', () => drawScene(performance.now()), { passive: true });
window.gridWorld = {
  get phase() {
    return runtime.phase;
  },
  enterInteraction,
};

drawScene(runtime.startedAt);
window.requestAnimationFrame(render);
