# Cinematic Three.js Homepage World

An explorable personal homepage set in a dark neon architectural world. The environment is the primary interface: a monumental central building and four project structures communicate the site’s identity and navigation.

The visual reference informs composition, atmosphere, lighting, and material language only. It is not an asset to reproduce or modify.

## Run locally

Install the JavaScript dependencies, then start the Vite development server:

```bash
npm install
npm run dev
```

Create the static production build with `npm run build`; the deployable output is written to `dist/`. Use `npm run preview` to serve that build locally.

The runtime has no production server dependency. Three.js is bundled into the static output and Vite is used only during development and builds.

Quality is chosen automatically (`medium` for coarse pointers or four or fewer CPU cores, otherwise `high`). Append `?quality=high`, `?quality=medium`, or `?quality=low` to the URL to force a preset; `low` disables bloom, sparkles, the floor reflection, the project buildings' accent lights, the skyline's lights, and the flank terrain, thins the motifs and the skyline, keeps one haze layer, and renders at 1× pixel ratio.

## Current state

- **Approach phase:** the central monolith stands dark and distant at the horizon. The floor grid streams toward the camera so the view reads as walking toward it, while the camera holds its framing.
- **Project world phase:** click, tap, Enter, or Space moves the camera in to frame the monolith. Its cyan, violet, and amber edge lights fade in, and a holographic halo ring with sparkles appears and slowly spins. Four project buildings rise out of the floor, back pair first, each lighting its portal as it settles. Escape returns to the approach phase and reverses all of this, sinking the buildings front pair first.
- **Project buildings:** portal frames with slanted tops, blank header plates, recessed display cavities, and abstract motifs (a dot wave, wireframe cubes, wave lines, a triangulated mountain) in cyan, violet, and amber. They line the main road toward the monolith with their portals facing across it, so the road view sees them at an angle. They glow softly until selected. They are absent during the approach and stay fixed in world space; on narrow viewports the front pair leaves the frame first.
- **Camera:** a continuous solver frames the monolith per phase from its height and base width and the viewport aspect. It keeps the camera over the floor and damps changes during resize.
- **Selecting projects:** in the project world, tap or click a building to move the camera in front of its portal and light it fully. Swipe left or right, or use the arrow keys, to go to the next or previous building; tap empty space or press Escape to return to the road view, and press Escape again to go back to the approach. Mouse hover brightens a building.
- **Floor:** glazed dark ceramic tiles with glowing seams and intersection nodes. On `high` and `medium` a planar reflection mirrors the monolith, ring, buildings, horizon glow, and haze with wet-floor streaks that break along the tile joints, so the far floor carries warm and violet sheen even during the approach. The grid glows softly during the approach and brightens in the project world.
- **Atmosphere and background:** a horizon glow (amber left of the monolith, cool cyan to violet along the rest of the horizon) and layered haze shells sit in world space around the monolith, so they stay on the horizon in every phase, focus view, and aspect. Beyond the haze, wireframe dot hills rise on both flanks and a procedural skyline wraps around the far horizon: low behind the monolith, taller off its shoulders but never above it, with sparse windows and edge lights that stay dim during the approach and come up with the project world. All of it is static and present in both phases.
- **Rendering:** MSAA, bloom, and tone mapping on `high` and `medium`. The canvas stays transparent over a CSS sky gradient, stars, and grain.
- **Motion preferences:** with `prefers-reduced-motion`, the grid walk and ring spin stay still, and the project buildings appear in place instead of rising.
- **Not built yet:** project labels and content, frame-time-based quality, and the remaining items in [docs/implementation-phases.md](docs/implementation-phases.md).

## Presentation phases

### Approach / start

- A low camera travels across a reflective metallic floor toward one monumental building at the horizon.
- The scene establishes scale, lighting, haze, skyline depth, and visual identity before project content is exposed.
- Conventional navigation, labels, cards, and dashboard UI remain hidden.
- The phase ends through an explicit click, tap, Enter, or Space action.

### Project world / interaction

- The camera settles near the main building.
- Four secondary buildings appear around it as project or project-category destinations.
- Each building has a distinct silhouette, accent color, portal treatment, and abstract visual motif while sharing the same architectural language.
- Project selection happens through proximity, pointer/touch focus, keyboard focus, and building activation.
- Supporting UI appears only when it helps the current interaction.
- Escape or another deliberate return action restores the approach phase.

## Three.js scene specification

### World composition

- Use a perspective camera with explicit phase state and smooth transitions.
- Build the floor as real world geometry: a large dark metallic plane, emissive grid lines, colored light strips, and controlled wet-surface response.
- Build the main structure from beveled low-poly architectural meshes with dark structural materials, cyan and violet edge lighting, amber stair lights, inset facade panels, and a stepped base.
- Add four secondary project buildings as named interactive groups with shared construction rules and distinct silhouettes.
- Add a distant skyline, segmented cyan/violet ring structure, atmospheric layers, sparse stars, fog, and horizon lighting to create depth.
- Use instancing for repeated skyline and particle elements where practical.

### Materials and lighting

- Use physically based metallic materials for the floor and architectural surfaces.
- Use emissive materials for grid lines, portal frames, ring segments, facade trims, and stairs.
- Use directional, hemisphere, point, and area lights sparingly so the silhouettes remain dark and readable.
- Use fog and layered transparent atmosphere to create depth without depending on expensive volumetric rendering.
- Use selective bloom, tone mapping, subtle vignette, and restrained color grading. Bloom should enhance emissive details without washing out the scene.

### Continuous responsive camera

The world must not require a fixed aspect ratio. Landscape and portrait are different views of the same stable world, not separate layouts.

Use a continuous constraint-based camera solver that responds to viewport dimensions and active phase. It may adjust:

- camera distance
- field of view
- target position
- small horizontal and vertical framing offsets

The solver should preserve these composition constraints:

- the main building stays centered and readable;
- the main building’s base and stairs remain visible;
- the horizon stays behind the structure;
- the reflective floor occupies enough of the frame to preserve scale;
- a selected project remains visible and interactive;
- secondary projects may naturally leave the frame on narrow screens.

World positions, geometry, phase state, and selection must remain stable during resize and orientation changes. Camera changes should be damped so resizing the browser feels like a natural cinematic reframing rather than a layout jump.

### Interaction

- Raycast against building root groups rather than individual decorative meshes.
- Use hover/focus to provide restrained emissive feedback.
- Support pointer, touch, keyboard focus, Enter/Space activation, and Escape to return to the approach phase.
- Keep the canvas and interactive targets accessible through concise phase and project metadata.

### Adaptive quality

Provide quality controls for:

- renderer pixel ratio
- bloom resolution and strength
- reflections
- shadow maps
- fog and atmosphere density
- particle and skyline density

Choose effects based on frame time and capability rather than relying only on device categories. The reduced-effects mode must preserve the camera composition, building hierarchy, interaction, and phase transitions.

## Implementation sequence

1. Add the minimal Three.js module and renderer setup.
2. Establish phase state, perspective camera, resize handling, and the continuous composition solver.
3. Build the reflective floor, grid, horizon lighting, and basic atmosphere.
4. Build the central monolith, stairs, facade details, and emissive materials.
5. Add the four interactive project buildings.
6. Add skyline, ring structure, haze, particles, lighting, and controlled postprocessing.
7. Add raycast interaction, keyboard/touch behavior, and reversible phase transitions.
8. Add adaptive quality settings and validate landscape, portrait, and live resizing.
9. Introduce project content or contextual UI only after the world navigation and camera behavior feel correct.
