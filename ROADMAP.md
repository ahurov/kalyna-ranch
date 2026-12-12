# Kalyna Ranch roadmap

These are ideas for future work. The [README](README.md) covers what works today.

## Reconstruct the property

Make the house and yard recognisable from the street and from inside the property.
Compare renders with photos and video frames taken from similar angles. Use new footage
to refine uncertain dimensions, materials and the shapes of trees and shrubs.

## Visual verification

Rework or replace the screenshot prototype. Make it easy to inspect a single change up
close, compare a render with a reference photo from the same angle, or check all saved
views after a broader change. Wait for visible assets to finish loading before capture.

## Interface

Leave most of the screen clear for the property. Explore a compact, collapsible toolbar
for switching designs, views and lighting. Show camera help, quantities and detailed
settings on demand. Let users hide all controls for an unobstructed view.

Try translucent panel backgrounds with subtle backdrop blur. Keep text and icons opaque.
Check both languages against bright sky, dark foliage and detailed textures while moving
the camera, including on small screens.

## Viewing modes

Keep the camera, selected design and lighting fixed when switching modes.

- **Realistic view (default)** shows the selected design in natural light with realistic
  materials. Hide technical outlines and labels.
- **Utilities view** dims the surroundings slightly and highlights pipes, cables and drains
  through walls and soil. Use colour and labels to distinguish systems. Show known depths
  and make estimated routes visually distinct from confirmed ones.
- **Design overlay** draws selected changes over the existing site as a translucent hologram
  with highlighted edges or as a wireframe. For example, show the height and position of
  a proposed fence while keeping the current fence visible.

## Sun and seasons

Where will shadows fall after a change? Will a tree shade the terrace on a summer evening?
How much daylight will reach the window in winter?

- Try four or five time presets from early morning to sunset, adjusted for seasonal daylight.
- Offer spring, summer, autumn and winter. Account for the sun's position and changes in
  the shade cast by deciduous trees.
- Use the location, date, local time and site orientation to position the sun. The current
  `northAngle` is approximate. Check shadow directions and lengths against timestamped photos.
- Preserve the season, time and camera view when comparing designs.

## Image quality and effects

Aim for photographic softness while keeping the image in focus. Check thin branches and fence
slats for shimmer as the camera moves. Retain detail on sunlit walls and in shaded areas.
Try a gentle highlight roll-off, light atmospheric haze in the distance and subtle bloom on
the brightest reflections. Compare each effect on and off from the same view in the same light.

Use WebGL as the starting point. If WebGPU becomes useful, compare image quality, frame pacing
and compatibility on the same scenes and target devices.

## Other ideas

Explore a walk mode with collision detection and a before-and-after slider.
