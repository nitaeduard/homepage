# Agent Development Guide

## Project overview

This is a personal homepage built as an explorable cinematic Three.js/WebGL world inspired by a dark neon sci-fi environment. The experience is world-first: a monumental central building and four project structures form the primary navigation surface.

## Source of truth

- `index.html` is the application shell: the `#world` container, the CSS star layer, and the `#grid-canvas` mount point.
- `styles.css` controls page-level layout, viewport behavior, the CSS sky gradient and stars, film grain, and fallback atmosphere behind the transparent canvas. Horizon haze and glow are 3D (`src/atmosphere.js`); the floor shader's `cssSky()` mirrors the CSS sky gradient, so keep them in step.
- `src/main.js` is the runtime entry point; it wires the modules below together and owns resize handling.
- `reference.png` is a visual reference only; do not overwrite or modify it.

### Module map

| Module | Responsibility |
| --- | --- |
| `src/scene.js` | Assembles the world: fog, floor, central monolith, project buildings, atmosphere, skyline, terrain, scene lights, and the perspective camera (which also renders the background layer). |
| `src/architecture.js` | Shared architectural vocabulary: palette, material recipe, chamfered blocks, and emissive strips (merged for line drawings). |
| `src/floor.js` | Tiled ceramic floor (`FloorSurface`): a MeshStandardMaterial extended with procedural tiles, wet patches, the emissive grid, and planar-reflection sampling; exports `FLOOR_SIZE` and `GRID_SPACING`. |
| `src/atmosphere.js` | World-anchored horizon glow shell and layered haze shells around the monolith (premultiplied, static); exports the transparent draw order for background elements. |
| `src/skyline.js` | Distant procedural skyline: seeded tower arc in one `InstancedMesh` with shader windows and edge lights; exports `BACKGROUND_LAYER` (main camera only, skipped by the floor reflection). |
| `src/terrain.js` | Wireframe dot hills on both flanks between the haze and the skyline. |
| `src/random.js` | Seeded PRNG shared by procedural layouts. |
| `src/reflection.js` | Planar mirror pass for the floor: renders the scene from the mirrored camera into a half-float target before the main render. |
| `src/central-monolith.js` | Procedural central building (slab, plinths, stairs, edge lights, facade brackets, local lights); exports `MONOLITH_BOUNDS` for camera framing. |
| `src/portrait.js` | Vector portrait etched into the monolith facade between the amber brackets: decodes the pre-triangulated `src/assets/portrait.bin` into one emissive mesh that joins the monolith glow. Rebuild the `.bin` from the traced source `src/assets/portrait.svg` with `npm run bake:portrait` (`scripts/bake-portrait.mjs`). |
| `src/project-buildings.js` | The four portal buildings (frame, header plate, cavity, motif, light strips, base platform, floor seam, accent light). Named `ProjectBuilding01`–`04` roots with project `userData` and a layer-1 raycast proxy. |
| `src/halo-ring.js` | Shader-driven holographic ring around the monolith, its `HaloRingSpinner` group, and sparkles. |
| `src/camera.js` | Constraint-based camera solver per phase and for a selected project building, damped position and slerped orientation, and resize reframing. |
| `src/renderer.js` | WebGL renderer setup, color management, tone mapping, size and pixel ratio. |
| `src/effects.js` | Postprocessing chain (MSAA composer, bloom, output, alpha restore) or a direct render when bloom is off. |
| `src/quality.js` | Quality presets (`high`, `medium`, `low`) and their selection, including atmosphere density (haze layers, skyline density and lights, terrain). |
| `src/input.js` | Canvas input: tap/click/Enter to enter, tap to select a building, horizontal swipes and arrow keys to step, mouse hover, and Escape (clear selection, then leave). |
| `src/runtime/phase.js` | Phase state, phase metadata, and the `gridworldphasechange` event. |
| `src/runtime/selection.js` | Selected and hovered project building, raycast picking, live-region announcements, and the `gridworldselectionchange` event. |
| `src/runtime/loop.js` | Render loop with start/stop for page visibility. |
| `src/runtime/approach-walk.js` | Approach-phase floor streaming that reads as walking toward the monolith, and the grid's glow level per phase. |
| `src/runtime/glow.js` | Collects a root's emissive materials, point clouds, `uGlow` shaders, and lights, and scales them by one glow level. |
| `src/runtime/monolith-glow.js` | Fades the monolith's glow between phases. |
| `src/runtime/project-rise.js` | Raises the project buildings out of the floor (staggered, reversible) when the project world is entered and sinks them on return; drives their glow (soft when idle, brighter on hover, full when selected) and floor seams. |
| `src/runtime/ring-spin.js` | Project-world rotation of the halo ring. |
| `src/runtime/skyline-glow.js` | Dims the skyline's windows and edge lights during the approach and brings them up in the project world. |

## Visual direction

- Keep the world free of navigation bars, labels, cards, and other conventional UI until explicitly requested.
- Use a low cinematic camera over a large dark blue-black metallic floor.
- Preserve a strong central building, four secondary project buildings, a soft horizon glow, atmospheric haze, distant structures, and restrained cyan, violet, and amber lighting.
- Use real depth, reflective materials, emissive architectural details, and controlled bloom to approach the reference image’s cinematic quality.
- Keep the visual language original and atmospheric; avoid copying branded characters, logos, or exact film assets.

## Renderer and architecture

- Three.js/WebGL is the primary renderer and implementation direction.
- Keep scene construction, renderer effects, runtime phase state, camera composition, and interaction logic in separate modules.
- Use a minimal Three.js dependency setup; do not add an application framework unless explicitly requested.
- Prefer procedural geometry for the floor, buildings, skyline, portals, ring structure, and atmospheric elements.
- Introduce external models or textures only when they materially improve the scene and are intentionally approved.
- The canvas is transparent over the CSS sky. Every render path must output valid premultiplied alpha (alpha at least as bright as the color added), including additive and postprocessed light.
- Runtime behaviors react to `gridworldphasechange` through their own `setPhase` and `update` functions and respect `prefers-reduced-motion`.
- Use physically based materials, emissive trim, fog, atmospheric layers, and selective postprocessing rather than flat screen-space approximations.

## Responsive cinematic camera

- Do not require a fixed aspect ratio. The same world must work naturally in landscape, portrait, narrow, and resized browser viewports.
- Keep world geometry and phase semantics stable while continuously adapting camera distance, field of view, target, and small framing offsets.
- Use a constraint-based camera solver rather than discrete desktop/tablet/mobile layouts or profile breakpoints.
- Keep the main building centered and readable, preserve its base and stairs, retain enough foreground floor to communicate scale, and keep the horizon behind the structure.
- Treat secondary buildings as lower-priority composition elements: they may gradually leave the frame on narrow screens without being repositioned or removed from the world.
- Keep a selected or focused project building visible and interactive when interaction requires it.
- Smooth camera changes during resize and orientation changes; do not snap or regenerate geometry.
- Preserve camera position, target, phase, and selection through resizing, then interpolate toward the new composition.

## Runtime phases

The homepage has two explicit, reversible presentation phases:

1. **Approach / start** — a low camera travels across the reflective floor toward one monumental building at the horizon. The phase is atmospheric and intentionally free of conventional UI.
2. **Project world / interaction** — the camera settles near the central building and four secondary project buildings become available as world interactions. Contextual UI may appear only when it helps the current interaction.

Transitions must be explicit and independent of resize handling. Enter, click, or tap may enter the project world; Escape or an equivalent deliberate action returns to the approach phase. Do not add ambient camera drift or decorative animation outside the active phase behavior.

## Interaction and accessibility

- Use raycasting against named building groups for pointer and touch focus.
- Support keyboard focus, Enter/Space activation, and Escape to return to the approach phase.
- Provide accessible metadata for the active phase and interactive project targets.
- Keep decorative scene elements non-semantic and ensure essential project actions have an accessible equivalent.

## Performance and validation

- Provide adaptive quality settings for bloom, reflections, shadows, particles, fog, and pixel ratio. `?quality=high|medium|low` overrides the automatic preset; `low` is the reduced-effects path.
- Prefer stable frame time and readable composition over maximum effect density.
- Validate wide landscape, standard landscape, portrait, and live browser resize behavior.
- Validate phase transitions, orientation changes, keyboard and touch interaction, selected-building focus, and reduced-effects rendering.
- Confirm that resize changes the camera composition continuously without changing world geometry or causing unwanted motion.

## Safety and approval policy

- Treat the repository root as the boundary of the task.
- Do not read, write, create, delete, execute, or inspect files outside the repository without explicit confirmation first.
- Do not request elevated permissions without explaining the exact command and target.
- Never run `git push`, create or update a pull request, merge a pull request, publish a release, or send an external message without explicit confirmation in the current conversation.
- Never use destructive commands such as `git reset --hard`, `git checkout --`, `rm -rf`, or equivalent cleanup commands without explicit confirmation.
- Before installing dependencies or accessing a network resource, state what will be accessed and why.
- Treat generated files, secrets, credentials, and unrelated worktree changes as out of scope unless explicitly requested.
- If an action could affect external systems or other people, stop and ask before performing it.
