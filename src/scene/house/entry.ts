import type { Building, Rect } from '../../model/index.ts'
import { type Builder, elevation } from './batch.ts'

export function entry(model: Builder, rect: Rect, door: number, porch?: Building) {
  const face = elevation(model, 'z', rect.x + rect.w, 1)
  const { box, point } = face
  const floor = porch?.height ?? 0.4
  box(door, 1.215, -0.042, 1.02, 2.23, 0.084, '#412c28')
  box(door, (2.29 + floor) / 2, 0.007, 0.918, 2.29 - floor, 0.042, '#59342e')
  const metal = '#b3aca0'
  box(door + 0.363, 1.29, 0.033, 0.041, 0.174, 0.028, metal, 'metal')
  box(door + 0.306, 1.322, 0.076, 0.136, 0.021, 0.031, metal, 'metal')
  box(door + 0.36, 1.318, 0.05, 0.026, 0.026, 0.073, metal, 'metal')
  box(door, 1.816, 0.035, 0.021, 0.021, 0.015, metal, 'metal')
  if (porch) {
    const { w, d } = porch.parts[0]
    for (let i = 0; i < 3; i++) {
      const height = (floor * (3 - i)) / 3
      const depth = w - i * 0.31
      box(door, height / 2 - 0.04, depth / 2, d + i * 0.03, height + 0.08, depth, '#979184', 'stone')
      box(door, height + 0.009, depth - 0.149, d - 0.05, 0.018, 0.284, '#554b41', 'stone')
    }
  }
  for (const sign of [-1, 1]) {
    const u = door + sign * 0.595
    model.beam(point(u, 2.13, 0), point(u, 2.399, 0.64), 0.024, '#262727', 'metal')
    model.beam(point(u, 2.47, 0), point(u, 2.35, 1.03), 0.032, '#262727', 'metal')
    for (let i = 0; i < 18; i++) {
      const curl = (t: number) => point(u, 2.334 + Math.sin(t) * 0.079, 0.213 + Math.cos(t) * 0.079)
      model.beam(curl((i * Math.PI) / 9), curl(((i + 1) * Math.PI) / 9), 0.011, '#32302c', 'metal')
    }
  }
  for (let i = 0; i < 12; i++) {
    const depth = (i + 0.5) * 0.095
    box(door, 2.506 - depth * 0.115, depth, 1.55, 0.038, 0.096, '#61544b', 'metal')
  }

  // Wall vent, weather hood and insulated flue visible in IMG_3756.
  const u = rect.z + rect.d - 0.85
  box(u - 0.87, 2.078, 0.012, 0.18, 0.216, 0.041, '#c1c1b9')
  for (let i = 0; i < 10; i++) box(u - 0.87, 2.004 + 0.017 * i, 0.036, 0.14, 0.009, 0.009, '#484941')
  box(u, 0.862, 0.133, 0.424, 0.23, 0.29, '#4c3930', 'metal')
  box(u, 0.862, 0.289, 0.211, 0.165, 0.032, '#271f1b', 'metal')
  box(u, 1.51, 0.245, 0.796, 0.029, 0.5, '#a5a7a3', 'metal')
  for (const offset of [-0.33, 0.33])
    box(u + offset, 1.27, 0.037, 0.032, 0.48, 0.052, '#646965', 'metal')
  model.beam(point(u, 2.23, 0), point(u, 2.23, 0.62), 0.139, metal, 'metal', true)
  model.beam(point(u, 2.17, 0.56), point(u, 3.66, 0.56), 0.139, metal, 'metal', true)
  for (let i = 0; i < 10; i++)
    model.beam(
      point(u, 2.28 + i * 0.084, 0.56),
      point(u, 2.302 + i * 0.084, 0.56),
      0.149,
      '#8c8883',
      'metal',
      true,
    )
}
