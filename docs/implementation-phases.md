# Proposed Three.js Implementation Phases

This document is the working implementation reference for the cinematic Three.js homepage world. It replaces the earlier renderer-specific planning and should guide the next build sequence.

## Goals

- Create one explorable Three.js/WebGL world for desktop and mobile.
- Match the reference’s cinematic hierarchy: reflective foreground, glowing horizon, monumental central structure, framed project buildings, and atmospheric depth.
- Keep the world as the primary interface.
- Preserve a stable world while continuously adapting the camera to the viewport.
- Make the approach and interaction phases explicit, reversible, and independent from resize handling.

## Phase 1 — Runtime foundation

Establish the minimal Three.js application shell and runtime boundaries.

### Work

- Add the Three.js dependency and minimal local development setup.
- Mount a WebGL renderer from the existing page shell.
- Create the scene, perspective camera, clock, render loop, and resize handling.
- Set up color management, tone mapping, capped pixel ratio, and a dark initial clear color.
- Separate runtime phase state, camera state, scene construction, interaction, and rendering effects.
- Keep page-level CSS limited to viewport sizing, overflow handling, and fallback presentation.

### Completion criteria

- A blank Three.js scene renders reliably.
- The renderer responds to resize and orientation changes without regenerating world geometry.
- The render loop can be paused or reduced when the document is hidden.
- Phase state is available independently from renderer-specific code.

## Phase 2 — Continuous cinematic camera

Build the camera system before adding detailed geometry. Composition is the foundation of the reference match.

### Work

- Define explicit camera state for `start` and `interaction` phases.
- Implement a continuous constraint-based composition solver.
- Let the solver adjust camera distance, field of view, target position, and small framing offsets.
- Use viewport dimensions continuously rather than desktop/tablet/mobile breakpoints.
- Preserve the same world coordinates in landscape, portrait, narrow, and resized browser viewports.
- Smooth camera changes during resize and orientation changes.
- Keep the main building centered and readable, retain its base and stairs, preserve a large foreground floor, and keep the horizon behind the structure.
- Treat secondary buildings as lower-priority composition elements that may naturally leave the frame on narrow screens.

### Completion criteria

- The camera produces a convincing low, wide cinematic composition in landscape.
- The same world produces a deliberate vertical composition in portrait.
- Resizing feels like natural reframing rather than a layout jump.
- Camera position, target, phase, and selection remain stable while resizing.

## Phase 3 — Reflective floor and horizon

Create the foreground surface and lighting foundation.

### Work

- Add a large dark blue-black metallic floor plane.
- Add real grid geometry extending beyond the camera frustum.
- Add restrained cyan grid emission with depth-aware fading.
- Add subtle violet and amber light accents.
- Add broad soft horizon illumination.
- Add physically based roughness and normal variation for a wet metallic response.
- Establish low-intensity environment, directional, and local lighting.

### Completion criteria

- The floor communicates depth and scale without overpowering the buildings.
- Grid lines remain readable without becoming a flat overlay.
- Reflections and highlights respond consistently to camera movement.
- The horizon remains soft, luminous, and atmospheric.

## Phase 4 — Central monolith

Build the primary visual anchor from procedural architectural geometry.

### Work

- Create a tall, asymmetrical low-poly central building.
- Add beveled edges and separate structural panels.
- Add cyan-lit and violet-lit side faces.
- Add inset facade panels and emissive trim geometry.
- Add a stepped base, stairs, and amber stair lighting.
- Add a central facade area reserved for future identity or project content.
- Add a controlled local light halo without flattening the silhouette.

### Completion criteria

- The central structure dominates the composition at all supported aspect ratios.
- Its silhouette remains readable through fog and bloom.
- The material response feels architectural, metallic, and dimensional.
- The building’s base remains visible in both phases.

## Phase 5 — Project buildings

Add the four secondary structures as reusable interactive world objects.

### Work

- Place four project buildings around the central structure in stable world space.
- Build each from shared architectural components with distinct proportions and silhouettes.
- Add portal frames, recessed display cavities, emissive outlines, and base platforms.
- Assign cyan, violet, and amber accent roles.
- Add simple abstract motifs inside the portals without introducing final project content yet.
- Name each building root for raycasting and accessibility metadata.

### Completion criteria

- All four buildings read as a coherent family.
- Their accent colors distinguish them without breaking palette restraint.
- They remain interactive when visible.
- They can leave the portrait composition naturally without being moved or deleted.

## Phase 6 — Atmosphere and background depth

Recreate the reference’s layered sense of scale.

### Work

- Add exponential or distance-based fog.
- Add layered mist bands and haze planes.
- Add a distant procedural skyline with varied tower silhouettes.
- Add sparse stars and atmospheric particles.
- Add segmented cyan and violet ring geometry behind the main building.
- Add distant wave or mountain forms where they improve depth.
- Use instancing for repeated background elements.

### Completion criteria

- The background reads as a deep environment rather than a flat gradient.
- Haze separates foreground, buildings, and skyline.
- The ring frames the main building without becoming the focal point.
- Background detail remains performant on mobile.

## Phase 7 — Lighting and postprocessing

Tune the cinematic finish after the geometry and composition are stable.

### Work

- Add selective emissive bloom.
- Add tone mapping and restrained color grading.
- Add subtle vignette and optional grain.
- Tune colored local lights around portals, stairs, grid, and ring segments.
- Preserve dark silhouettes while allowing emissive details to glow.
- Keep expensive effects configurable by quality level.

### Completion criteria

- Bloom enhances emissive details without washing out the scene.
- Cyan, violet, and amber accents remain distinct.
- The scene retains contrast on both desktop and mobile displays.
- The cinematic look comes from lighting and material response, not excessive postprocessing.

## Phase 8 — Phase transitions and interaction

Connect the world to the two presentation phases.

### Work

- Implement the `start` phase with a low camera traveling toward the central building.
- Keep the central destination fixed in world space.
- Implement the `interaction` phase with the camera settled near the central building.
- Reveal or activate the four project buildings through the transition.
- Add smooth interpolation for camera position and target.
- Add raycasting against building root groups.
- Add pointer hover, touch selection, keyboard focus, Enter/Space activation, and Escape return.
- Keep contextual UI deferred until the world interaction proves useful without it.

### Completion criteria

- The transition is explicit, cinematic, and reversible.
- The approach phase feels atmospheric rather than like a loading screen.
- The interaction phase clearly communicates available project destinations.
- Focus and selection remain coherent across resize and orientation changes.

## Phase 9 — Adaptive quality and resilience

Make the experience dependable across devices.

### Work

- Add quality controls for pixel ratio, bloom, reflections, shadows, fog, particles, and skyline density.
- Prefer frame-time measurements over device-category assumptions.
- Reduce effects progressively rather than changing the composition.
- Pause or reduce rendering when the page is hidden.
- Handle WebGL context loss where practical.
- Preserve accessible fallback text and phase metadata.

### Completion criteria

- Reduced-effects mode preserves the building hierarchy and camera experience.
- Portrait mode remains legible and performant.
- The application stays responsive during browser resize and device rotation.
- No effect setting changes world positions or phase semantics.

## Phase 10 — Visual and behavioral validation

Validate the complete world before introducing project-specific content.

### Viewports

- wide landscape desktop
- standard landscape laptop
- narrow browser window
- portrait phone
- portrait tablet
- orientation change while the page is active

### Behaviors

- initial approach presentation
- approach-to-interaction transition
- Escape return transition
- pointer and touch focus
- keyboard focus and activation
- selected project during resize
- live browser resizing
- reduced-effects quality mode

### Visual checks

- central building remains the dominant focal point;
- floor occupies enough of the frame to communicate scale;
- horizon remains behind the central structure;
- project buildings leave the frame naturally when the viewport narrows;
- ring, skyline, and mist remain layered behind the buildings;
- bloom and reflections remain controlled;
- the scene stays original and does not reproduce branded or exact film assets.

## Deferred until the world is proven

- final project copy and labels
- persistent navigation or dashboard panels
- detailed project-specific interior scenes
- external GLTF assets
- advanced volumetric lighting
- complex shader-driven effects

These additions should only be introduced after camera composition, phase transitions, interaction, and performance are stable.
