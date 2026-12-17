# Proposed Three.js Implementation Phases

This document is the working implementation reference for the cinematic Three.js homepage world and guides the build sequence.

## Goals

- Create one explorable Three.js/WebGL world for desktop and mobile.
- Match the reference’s cinematic hierarchy: reflective foreground, glowing horizon, monumental central structure, framed project buildings, and atmospheric depth.
- Keep the world as the primary interface.
- Preserve a stable world while continuously adapting the camera to the viewport.
- Make the approach and interaction phases explicit, reversible, and independent from resize handling.

## Current status

Each phase's work items are checkboxes: `[x]` is in place, `[ ]` is open, and an italic note on an open item says what is missing. Update a box and its count here when a change lands.

| Phase | Done |
| --- | --- |
| [1 — Runtime foundation](#phase-1--runtime-foundation) | 6 / 6 |
| [2 — Continuous cinematic camera](#phase-2--continuous-cinematic-camera) | 7 / 8 |
| [3 — Reflective floor and horizon](#phase-3--reflective-floor-and-horizon) | 6 / 7 |
| [4 — Central monolith](#phase-4--central-monolith) | 6 / 7 |
| [5 — Project buildings](#phase-5--project-buildings) | 7 / 7 |
| [6 — Atmosphere and background depth](#phase-6--atmosphere-and-background-depth) | 7 / 7 |
| [7 — Lighting and postprocessing](#phase-7--lighting-and-postprocessing) | 3 / 6 |
| [8 — Phase transitions and interaction](#phase-8--phase-transitions-and-interaction) | 9 / 9 |
| [9 — Adaptive quality and resilience](#phase-9--adaptive-quality-and-resilience) | 1 / 6 |
| [10 — Visual and behavioral validation](#phase-10--visual-and-behavioral-validation) | 0 / 21 |

## Phase 1 — Runtime foundation

Establish the minimal Three.js application shell and runtime boundaries.

### Work

- [x] Add the Three.js dependency and minimal local development setup.
- [x] Mount a WebGL renderer from the existing page shell.
- [x] Create the scene, perspective camera, clock, render loop, and resize handling.
- [x] Set up color management, tone mapping, capped pixel ratio, and a dark initial clear color.
- [x] Separate runtime phase state, camera state, scene construction, interaction, and rendering effects.
- [x] Keep page-level CSS limited to viewport sizing, overflow handling, and fallback presentation.

### Completion criteria

- A blank Three.js scene renders reliably.
- The renderer responds to resize and orientation changes without regenerating world geometry.
- The render loop can be paused or reduced when the document is hidden.
- Phase state is available independently from renderer-specific code.

## Phase 2 — Continuous cinematic camera

Build the camera system before adding detailed geometry. Composition is the foundation of the reference match.

### Work

- [x] Define explicit camera state for `start` and `interaction` phases.
- [x] Implement a continuous constraint-based composition solver.
- [ ] Let the solver adjust camera distance, field of view, target position, and small framing offsets. *Distance and target only; field of view is fixed and there are no horizontal offsets.*
- [x] Use viewport dimensions continuously rather than desktop/tablet/mobile breakpoints.
- [x] Preserve the same world coordinates in landscape, portrait, narrow, and resized browser viewports.
- [x] Smooth camera changes during resize and orientation changes.
- [x] Keep the main building centered and readable, retain its base and stairs, preserve a large foreground floor, and keep the horizon behind the structure.
- [x] Treat secondary buildings as lower-priority composition elements that may naturally leave the frame on narrow screens. *The solver still frames only the monolith; the front pair reaches the frame edge at 16:9, clips on anything narrower, and all four leave in portrait.*

### Completion criteria

- The camera produces a convincing low, wide cinematic composition in landscape.
- The same world produces a deliberate vertical composition in portrait.
- Resizing feels like natural reframing rather than a layout jump.
- Camera position, target, phase, and selection remain stable while resizing.

## Phase 3 — Reflective floor and horizon

Create the foreground surface and lighting foundation.

### Work

- [x] Add a large dark blue-black metallic floor plane. *Glazed dark ceramic tiles, one per grid cell, with a planar reflection (streak-blurred, Fresnel-weighted) on `high` and `medium`.*
- [x] Add real grid geometry extending beyond the camera frustum. *Drawn in the floor shader as anti-aliased seams between tiles.*
- [x] Add restrained cyan grid emission with depth-aware fading. *Lines, a soft halo, and brighter intersection nodes fade with distance; the grid glows softly in the approach and brightens in the project world.*
- [x] Add subtle violet and amber light accents. *The floor reflects the 3D horizon glow (amber left of the monolith) and the cyan-violet haze in both phases on `high` and `medium`; the monolith and buildings add their light in the project world.*
- [x] Add broad soft horizon illumination. *A world-anchored horizon glow shell (Phase 6); the floor shader also mirrors the stylesheet's sky gradient where the mirror pass sees only empty sky.*
- [x] Add physically based roughness and normal variation for a wet metallic response. *Per-tile tone, roughness, and tilt, darker joints, and low-frequency wet patches.*
- [ ] Establish low-intensity environment, directional, and local lighting. *Hemisphere, directional fill, and local lights exist; no environment map.*

### Completion criteria

- The floor communicates depth and scale without overpowering the buildings.
- Grid lines remain readable without becoming a flat overlay.
- Reflections and highlights respond consistently to camera movement.
- The horizon remains soft, luminous, and atmospheric.

## Phase 4 — Central monolith

Build the primary visual anchor from procedural architectural geometry.

### Work

- [x] Create a tall, asymmetrical low-poly central building.
- [x] Add beveled edges and separate structural panels.
- [x] Add cyan-lit and violet-lit side faces.
- [ ] Add inset facade panels and emissive trim geometry. *Emissive trim exists; no inset facade panels.*
- [x] Add a stepped base, stairs, and amber stair lighting.
- [x] Add a central facade area reserved for future identity or project content.
- [x] Add a controlled local light halo without flattening the silhouette.

### Completion criteria

- The central structure dominates the composition at all supported aspect ratios.
- Its silhouette remains readable through fog and bloom.
- The material response feels architectural, metallic, and dimensional.
- The building’s base remains visible in both phases.

## Phase 5 — Project buildings

Add the four secondary structures as reusable interactive world objects.

### Work

- [x] Place four project buildings around the central structure in stable world space. *They line the main road at x = ±12, portals facing across it; their depths come from unprojecting the reference's building bases through the 16:9 project-world camera.*
- [x] Build each from shared architectural components with distinct proportions and silhouettes.
- [x] Add portal frames, recessed display cavities, emissive outlines, and base platforms.
- [x] Assign cyan, violet, and amber accent roles.
- [x] Add simple abstract motifs inside the portals without introducing final project content yet.
- [x] Name each building root for raycasting and accessibility metadata. *Roots carry `userData` and a layer-1 hit proxy; raycasting itself is Phase 8.*
- [x] Keep the buildings absent during the approach and raise them out of the floor, staggered and reversibly, on entering the project world. *Reduced motion fades them in place.*

### Completion criteria

- All four buildings read as a coherent family.
- Their accent colors distinguish them without breaking palette restraint.
- They remain interactive when visible.
- They can leave the portrait composition naturally without being moved or deleted.

## Phase 6 — Atmosphere and background depth

Recreate the reference’s layered sense of scale.

### Work

- [x] Add exponential or distance-based fog. *Scene fog for the near world; the skyline and terrain are unfogged and fade by their own aerial perspective, since fog would turn them into opaque fog-coloured slabs over the CSS sky.*
- [x] Add layered mist bands and haze planes. *World-anchored haze shells (open cylinders around the monolith, dense at the floor and thinning upward) replace the screen-pinned CSS mist, so the haze stays on the horizon in every phase, focus view, and aspect. The outermost shell hides the floor's far edge; inner shells are open toward the camera so it never passes through one.*
- [x] Add a distant procedural skyline with varied tower silhouettes. *Seeded towers on an arc 238–330 from the monolith, wide enough for 21:9 and the side focus views; low and sparse behind the monolith, tallest off its shoulders, with setback crowns, spires, sparse windows, and edge lights. Every tower stays below the monolith's apparent height in the approach, and its lights stay dim there (runtime/skyline-glow.js) until the project world. Kept out of the floor reflection.*
- [x] Add sparse stars and atmospheric particles.
- [x] Add segmented cyan and violet ring geometry behind the main building.
- [x] Add distant wave or mountain forms where they improve depth. *Wireframe dot hills on both flanks between the outer haze shell and the skyline, dimmer than the portal motifs.*
- [x] Use instancing for repeated background elements. *The whole skyline is one InstancedMesh draw; the terrain is one point and one line draw.*

### Completion criteria

- The background reads as a deep environment rather than a flat gradient.
- Haze separates foreground, buildings, and skyline.
- The ring frames the main building without becoming the focal point.
- Background detail remains performant on mobile.

## Phase 7 — Lighting and postprocessing

Tune the cinematic finish after the geometry and composition are stable.

### Work

- [x] Add selective emissive bloom.
- [ ] Add tone mapping and restrained color grading. *Tone mapping only.*
- [ ] Add subtle vignette and optional grain. *Grain only, as a CSS overlay.*
- [ ] Tune colored local lights around portals, stairs, grid, and ring segments. *Ongoing; each portal has one accent light (off on `low`).*
- [x] Preserve dark silhouettes while allowing emissive details to glow.
- [x] Keep expensive effects configurable by quality level.

### Completion criteria

- Bloom enhances emissive details without washing out the scene.
- Cyan, violet, and amber accents remain distinct.
- The scene retains contrast on both desktop and mobile displays.
- The cinematic look comes from lighting and material response, not excessive postprocessing.

## Phase 8 — Phase transitions and interaction

Connect the world to the two presentation phases.

### Work

- [x] Implement the `start` phase with a low camera traveling toward the central building. *Travel is conveyed by the floor grid streaming toward a fixed camera.*
- [x] Keep the central destination fixed in world space.
- [x] Implement the `interaction` phase with the camera settled near the central building.
- [x] Reveal or activate the four project buildings through the transition.
- [x] Add smooth interpolation for camera position and target.
- [x] Add raycasting against building root groups. *Against each building's layer-1 hit proxy; only fully risen buildings respond.*
- [x] Add pointer hover, touch selection, keyboard focus, Enter/Space activation, and Escape return. *Tap or click selects, horizontal swipes and arrow keys step through the buildings, mouse hover brightens one, and Escape clears the selection before leaving the project world. Selections are announced in a polite live region.*
- [x] Keep contextual UI deferred until the world interaction proves useful without it.
- [x] Activating a project building moves the camera close to it and turns it to face that portal; Escape or a deliberate back action returns to the road view of the project world. *Standing buildings glow softly; hover brightens one and selection lights it fully.*

### Completion criteria

- The transition is explicit, cinematic, and reversible.
- The approach phase feels atmospheric rather than like a loading screen.
- The interaction phase clearly communicates available project destinations.
- Focus and selection remain coherent across resize and orientation changes.

## Phase 9 — Adaptive quality and resilience

Make the experience dependable across devices.

### Work

- [ ] Add quality controls for pixel ratio, bloom, reflections, shadows, fog, particles, and skyline density. *Pixel ratio, bloom, sparkles, floor reflection, project lights, motif density, haze layers, skyline density and lights, and terrain; no shadows or fog control.*
- [ ] Prefer frame-time measurements over device-category assumptions. *Presets are chosen from pointer type and CPU core count.*
- [ ] Reduce effects progressively rather than changing the composition. *Presets keep the composition but are fixed for the session.*
- [x] Pause or reduce rendering when the page is hidden.
- [ ] Handle WebGL context loss where practical.
- [ ] Preserve accessible fallback text and phase metadata. *Phase metadata exists; no fallback text if WebGL is unavailable.*

### Completion criteria

- Reduced-effects mode preserves the building hierarchy and camera experience.
- Portrait mode remains legible and performant.
- The application stays responsive during browser resize and device rotation.
- No effect setting changes world positions or phase semantics.

## Phase 10 — Visual and behavioral validation

Validate the complete world before introducing project-specific content.

### Viewports

- [ ] wide landscape desktop
- [ ] standard landscape laptop
- [ ] narrow browser window
- [ ] portrait phone
- [ ] portrait tablet
- [ ] orientation change while the page is active

### Behaviors

- [ ] initial approach presentation
- [ ] approach-to-interaction transition
- [ ] Escape return transition
- [ ] pointer and touch focus
- [ ] keyboard focus and activation
- [ ] selected project during resize
- [ ] live browser resizing
- [ ] reduced-effects quality mode

### Visual checks

- [ ] central building remains the dominant focal point;
- [ ] floor occupies enough of the frame to communicate scale;
- [ ] horizon remains behind the central structure;
- [ ] project buildings leave the frame naturally when the viewport narrows;
- [ ] ring, skyline, and mist remain layered behind the buildings;
- [ ] bloom and reflections remain controlled;
- [ ] the scene stays original and does not reproduce branded or exact film assets.

## Deferred until the world is proven

- final project copy and labels
- persistent navigation or dashboard panels
- detailed project-specific interior scenes
- external GLTF assets
- advanced volumetric lighting
- complex shader-driven effects

These additions should only be introduced after camera composition, phase transitions, interaction, and performance are stable.
