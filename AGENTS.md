# Kalyna Ranch

Recreate the house and grounds in 3D to evaluate renovations and landscaping before work begins.
Aim for photorealism, especially at eye level and from the saved comparison views.

## Geometry and references

- Use dimensions from the property plans first, then manual measurements, then estimates from
  photos and videos. Mark estimates with `approx: true` or the relevant flag in the schema.
- Work in metres with Y up. The origin is at ground level at the roadside corner of the house
  farthest from the entrance. +X follows the facade toward the entrance (left when viewed from
  the road). +Z runs into the property. The main house spans X 0–6.80 and Z 0–11.80.
  The road lies at Z < 0.
- Check shapes, proportions and materials against `capture/raw/`. Refine estimates as new
  photos and videos become available.

## Visual quality

- Aim for a soft photographic look. Smooth jagged edges, soften highlights and avoid excessive
  sharpening. Keep texture and shadow detail visible.
- Use post-processing and visual effects where they add atmosphere or help identify objects
  in special viewing modes.
- Preserve distinctive features, including visible irregularities and weathering.
- Use physically plausible lighting and materials. Keep direct sunlight, cast shadows and
  reflections out of base colour textures so the light can change throughout the day.
- Prioritise details that affect silhouettes, shadows and key views. Reuse materials where
  the difference would be hard to see.
- Treat the current control panel as a functional prototype. Design future controls around
  the 3D view, keeping the property visible and text legible as the camera and light change.

## Working in the project

- Use Three.js and React Three Fiber for the scene. Choose procedural geometry, headless
  Blender or existing assets as appropriate.
- Keep the code and data needed to reproduce the scene. Keep React and Three.js out of `src/model`.
- Write documentation, comments and diagnostics in English. Provide UI text and scene labels
  in English (default, `en`) and Ukrainian (`uk`). Preserve identifiers from the property plans.
- Keep `baseline` true to the existing site. Compare options from the same view under the same
  lighting. Derive quantities and costs from geometry and unit prices.
- After a scene change, visually inspect the affected views before reporting back.
  The current `npm run shots` workflow is a prototype and can be improved or replaced.
