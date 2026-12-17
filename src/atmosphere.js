import * as THREE from 'three';
import { MONOLITH_BOUNDS } from './central-monolith.js';

// World-anchored atmosphere around the monolith. The sky itself stays CSS behind the
// transparent canvas; everything that belongs to the horizon lives here so it stays on the
// horizon in every phase, focus view, and aspect:
// - a far horizon glow shell (cool band along the horizon, an amber glow left of the
//   monolith) that the skyline stands in front of;
// - layered haze shells, open cylinders around the monolith with dense, floor-hugging mist
//   that thins upward. They are depth tested, so anything beyond a shell is seen through
//   its haze: shells separate the buildings, the terrain, and the skyline, and the
//   outermost one hides the floor's far edge.
// Static: no drift. Normal premultiplied blending, so coverage always equals the light added.
//
// Draw order among transparent objects (lower first): glow shell, terrain, haze from the
// outermost shell inward, then everything else (ring, sparkles, motifs) inside the haze.
export const ATMOSPHERE_RENDER_ORDER = { glow: -30, terrain: -20, haze: -12 };

const CENTER = new THREE.Vector3(MONOLITH_BOUNDS.center.x, 0, MONOLITH_BOUNDS.center.z);

// Radii are from the monolith. The outermost shell stays inside the floor (its nearest edge
// is 156 behind the monolith) and usually encloses every camera (the approach camera is
// ~131 away). On very narrow portrait viewports the approach camera backs out to 160, past
// the shell; haze closer to the camera than NEAR_FADE fades out, so the wall it backs
// through never shows. Inner shells are open toward the camera so the camera never passes
// through one when the phase changes. `arc` is the half angle from the monolith's back (-z).
const HAZE_SHELLS = [
  { radius: 150, arc: Math.PI, falloff: 13, top: 44, strength: 0.8, floor: 0.92 },
  { radius: 105, arc: THREE.MathUtils.degToRad(128), falloff: 6.5, top: 26, strength: 0.32, floor: 0.4 },
  { radius: 62, arc: THREE.MathUtils.degToRad(112), falloff: 4.5, top: 17, strength: 0.22, floor: 0.26 },
];

// Beyond the skyline (towers stand at 230-330).
const GLOW_SHELL = {
  radius: 430, arc: THREE.MathUtils.degToRad(165), falloff: 26, top: 110, strength: 0.55, floor: 0.6,
  amber: { angle: THREE.MathUtils.degToRad(-24), width: 0.3, height: 30, strength: 0.6 },
};

// Haze this close to the camera (world units) fades out; the nearest intended view of a
// shell wall is the focus camera's ~150.
const NEAR_FADE = [18, 34];

const COLORS = {
  // Base matches the scene fog so the outermost shell blends into the fogged far floor.
  hazeBase: new THREE.Color(0x0a1830),
  hazeLeft: new THREE.Color(0x2c5a8c),
  hazeRight: new THREE.Color(0x433a86),
  glowBase: new THREE.Color(0x2a4a7e),
  glowLeft: new THREE.Color(0x2f7fb0),
  glowRight: new THREE.Color(0x5a45b0),
  amber: new THREE.Color(0xff9248),
};

const vertexShader = /* glsl */ `
  varying vec3 vLocal;
  varying float vViewDistance;
  void main() {
    vLocal = position;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vViewDistance = length(view.xyz);
    gl_Position = projectionMatrix * view;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uRadius;
  uniform float uArc;
  uniform float uFalloff;
  uniform float uTop;
  uniform float uStrength;
  uniform float uFloor;
  uniform vec3 uBase;
  uniform vec3 uLeft;
  uniform vec3 uRight;
  uniform vec4 uAmber; // angle, width (rad), height, strength
  uniform vec3 uAmberColor;
  uniform vec2 uNearFade;
  varying vec3 vLocal;
  varying float vViewDistance;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), u.x), u.y);
  }

  void main() {
    // Angle from the monolith's back: negative is screen left from the road.
    float angle = atan(vLocal.x, -vLocal.z);
    float y = max(vLocal.y, 0.0);
    float along = angle * uRadius; // arc length, so wisps keep their size on every shell

    // Floor-hugging density that thins upward, broken into static horizontal wisps above
    // the floor. The very bottom stays even so the floor's far edge is always covered.
    float density = exp(-y / uFalloff) * (1.0 - smoothstep(uTop * 0.55, uTop, y));
    float wisps = noise(vec2(along / 46.0, y / 5.5)) * 0.65 + noise(vec2(along / 13.0, y / 2.2)) * 0.35;
    density *= mix(1.0, mix(0.45, 1.3, wisps), smoothstep(0.0, uFalloff * 0.8, y));
    float alpha = max(density * uStrength, uFloor * (1.0 - smoothstep(0.0, 2.5, y)));
    alpha *= 1.0 - smoothstep(uArc - 0.4, uArc, abs(angle));

    vec3 color = mix(uLeft, uRight, smoothstep(-0.7, 0.7, angle));
    color = mix(uBase, color, smoothstep(0.0, uFalloff * 1.6, y));

    float amber = uAmber.w * exp(-pow((angle - uAmber.x) / uAmber.y, 2.0) - pow(y / uAmber.z, 2.0));
    color = mix(color, uAmberColor, amber / max(alpha + amber, 1e-4));
    alpha = clamp(alpha + amber, 0.0, 0.96) * smoothstep(uNearFade.x, uNearFade.y, vViewDistance);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Premultiplied output: the canvas is composited over the CSS sky.
    gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha);
  }
`;

function shellMaterial(shell, colors) {
  const amber = shell.amber ?? { angle: 0, width: 1, height: 1, strength: 0 };
  return new THREE.ShaderMaterial({
    uniforms: {
      uRadius: { value: shell.radius },
      uArc: { value: shell.arc },
      uFalloff: { value: shell.falloff },
      uTop: { value: shell.top },
      uStrength: { value: shell.strength },
      uFloor: { value: shell.floor },
      uBase: { value: colors.base },
      uLeft: { value: colors.left },
      uRight: { value: colors.right },
      uAmber: { value: new THREE.Vector4(amber.angle, amber.width, amber.height, amber.strength) },
      uAmberColor: { value: COLORS.amber },
      uNearFade: { value: new THREE.Vector2(...NEAR_FADE) },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    premultipliedAlpha: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function shellMesh(shell, colors, name) {
  // CylinderGeometry measures theta from +z toward +x; the arc is centred on -z (theta = pi).
  const thetaLength = Math.min(shell.arc * 2, Math.PI * 2);
  const segments = Math.max(24, Math.round(thetaLength * shell.radius / 6));
  const geometry = new THREE.CylinderGeometry(
    shell.radius, shell.radius, shell.top, segments, 1, true, Math.PI - thetaLength / 2, thetaLength,
  );
  geometry.translate(0, shell.top / 2, 0);
  const mesh = new THREE.Mesh(geometry, shellMaterial(shell, colors));
  mesh.name = name;
  mesh.position.copy(CENTER);
  mesh.frustumCulled = false; // cameras sit inside the shells
  return mesh;
}

// `hazeLayers` (1-3) keeps that many shells, outermost first; overdraw is the main cost.
export function createAtmosphere({ hazeLayers = HAZE_SHELLS.length } = {}) {
  const atmosphere = new THREE.Group();
  atmosphere.name = 'Atmosphere';

  const glow = shellMesh(GLOW_SHELL, { base: COLORS.glowBase, left: COLORS.glowLeft, right: COLORS.glowRight }, 'HorizonGlow');
  glow.renderOrder = ATMOSPHERE_RENDER_ORDER.glow;
  atmosphere.add(glow);

  HAZE_SHELLS.slice(0, Math.max(1, hazeLayers)).forEach((shell, index) => {
    const mesh = shellMesh(shell, { base: COLORS.hazeBase, left: COLORS.hazeLeft, right: COLORS.hazeRight }, `HazeShell${index + 1}`);
    mesh.renderOrder = ATMOSPHERE_RENDER_ORDER.haze + index; // outermost drawn first
    atmosphere.add(mesh);
  });

  return atmosphere;
}
