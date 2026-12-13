import { BoxGeometry, Color, CylinderGeometry, Matrix4, Vector3 } from 'three'
import type { Building, Rect } from '../../model/index.ts'
import { type Builder, type Elevation, elevation } from './batch.ts'

export function entry(model: Builder, leaf: Builder, rect: Rect, door: number, porch?: Building) {
  const face = elevation(model, 'z', rect.x + rect.w, 1)
  const { point } = face
  const { box } = elevation(leaf, 'z', rect.x + rect.w, 1)
  const floor = porch?.height ?? 0.4
  face.box(door, 2.31, -0.042, 1.02, 0.04, 0.084, '#412c28')
  face.box(door, (floor + 0.11) / 2, -0.042, 1.02, floor - 0.11, 0.084, '#412c28')
  box(door, (2.29 + floor) / 2, 0.007, 0.918, 2.29 - floor, 0.042, '#59342e')
  // Embossed burgundy door, curved paired rails and narrow flutes, IMG_3756.
  const metal = '#b3aca0'
  for (let i = -9; i <= 9; i++)
    box(door + 0.045 * i, 1.345, 0.028, 0.023, 1.835, 0.003, i % 2 ? '#52302d' : '#55312f')
  for (const sign of [-1, 1]) {
    const jamb = door + sign * 0.485
    face.box(jamb, 1.36, 0.021, 0.052, 1.93, 0.053, '#362323')
    box(door + sign * 0.452, 1.35, 0.03, 0.008, 1.89, 0.012, '#241e1f')
    for (const y of [0.57, 2.09]) {
      if (sign < 0)
        model.beam(
          point(jamb + 0.03, y, 0.048),
          point(jamb + 0.03, y + 0.086, 0.048),
          0.023,
          '#352625',
          'metal',
          true,
        )
      box(door, y, 0.031, 0.514, 0.014, 0.011, '#613832')
    }
    for (const offset of [0.21, 0.261]) {
      for (const [lo, hi] of [
        [0.58, 0.94],
        [1.147, 2.092],
      ])
        box(door + sign * offset, (lo + hi) / 2, 0.031, 0.012, hi - lo, 0.01, '#5c3530')
    }
  }
  for (const y of [0.94, 0.995, 1.092, 1.147]) {
    const arc = (i: number) => point(door + i * 0.052, y - 0.038 * Math.cos(i * 0.314), 0.032)
    for (let i = -5; i < 5; i++) leaf.beam(arc(i), arc(i + 1), 0.014, '#603a34')
  }
  face.box(door, floor + 0.012, 0.051, 0.98, 0.024, 0.117, '#753e34', 'metal')
  box(door + 0.366, 1.538, 0.032, 0.042, 0.055, 0.004, '#213b76')
  box(door + 0.363, 1.247, 0.048, 0.009, 0.029, 0.005, '#242322')
  box(door + 0.363, 1.29, 0.033, 0.041, 0.174, 0.028, metal, 'metal')
  box(door + 0.306, 1.322, 0.076, 0.136, 0.021, 0.031, metal, 'metal')
  box(door + 0.36, 1.318, 0.05, 0.026, 0.026, 0.073, metal, 'metal')
  box(door, 1.816, 0.035, 0.021, 0.021, 0.015, metal, 'metal')
  if (porch) steps(face, door, floor, porch.parts[0])

  // Two staggered courses of tar-painted brick at the foot of the veranda.
  for (let row = 0; row < 2; row++) {
    const end = rect.z + rect.d
    for (let start = rect.z + 0.13 * row; start < end; start += 0.26) {
      const width = Math.min(0.25, end - start)
      const relief = 0.012 + 0.004 * Math.sin(start * 113)
      face.box(
        start + width / 2,
        0.014 + row * 0.071,
        relief,
        width,
        0.064,
        relief * 2,
        relief > 0.013 ? '#363737' : '#42413c',
        'stone',
      )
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
  // A folded sheet with separately wound underside for eye-level views.
  const sheet = model.batch('metal')
  function hood(count: number, section: (i: number, side: number) => Vector3, color: string) {
    for (const sign of [-1, 1]) {
      const tint = new Color(color)
      for (let i = 0; i <= count; i++) {
        const a = section(i, sign)
        const b = section(i, -sign)
        const j = sheet.vertex(a, tint, a.x, a.z)
        sheet.vertex(b, tint, b.x, b.z)
        if (i) sheet.quad(j - 2, j - 1, j + 1, j)
      }
    }
  }
  hood(
    88,
    (i, side) => {
      const out = side > 0 ? 1.14 : -0.014
      const wave = 0.021 * Math.cos((i * Math.PI) / 4)
      return new Vector3(...point(door + 1.55 * (i / 88 - 0.5), 2.516 - out * 0.115 + wave, out))
    },
    '#71675c',
  )
  for (const out of [0.045, 0.98])
    face.box(door, 2.48 - out * 0.115, out, 1.47, 0.033, 0.045, '#3c3934', 'metal')

  // Wall vent, weather hood and insulated flue visible in IMG_3756.
  const u = rect.z + rect.d - 0.85
  face.box(u - 0.87, 2.078, 0.012, 0.18, 0.216, 0.041, '#c1c1b9')
  for (let i = 0; i < 10; i++)
    face.box(u - 0.87, 2.004 + 0.017 * i, 0.036, 0.14, 0.009, 0.009, '#484941')
  face.box(u, 0.862, 0.133, 0.424, 0.23, 0.29, '#4c3930', 'metal')
  face.box(u, 0.862, 0.289, 0.211, 0.165, 0.032, '#271f1b', 'metal')
  hood(
    14,
    (i, side) => {
      const out = (0.5 * i) / 14
      return new Vector3(...point(u + side * 0.398, 1.517 + out * (0.39 - out), out))
    },
    '#a5a7a3',
  )
  for (let i = -4; i <= 4; i++)
    face.box(u + i * 0.023, 0.862, 0.312, 0.009, 0.139, 0.016, '#514035', 'metal')
  for (const offset of [-0.33, 0.33])
    face.box(u + offset, 1.27, 0.037, 0.032, 0.48, 0.052, '#646965', 'metal')
  // Crumpled foil beneath the wire ties, estimated from IMG_3756.
  const foil = model.batch('metal')
  function wrap(length: number, transform: Matrix4) {
    const sleeve = new CylinderGeometry(0.068, 0.068, length, 18, Math.ceil(length / 0.017))
    const positions = sleeve.attributes.position
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i)
      const z = positions.getZ(i)
      const y = positions.getY(i)
      const fold = 1 + 0.08 * Math.sin(201 * y + 62 * x) + 0.045 * Math.sin(365 * z + 132 * y)
      positions.setXYZ(i, x * fold, y, z * fold)
    }
    foil.add(sleeve, transform, '#acb2b6')
    sleeve.dispose()
  }
  wrap(0.62, new Matrix4().makeRotationZ(-Math.PI / 2).setPosition(...point(u, 2.23, 0.31)))
  wrap(0.94, new Matrix4().setPosition(...point(u, 2.17 + 0.47, 0.56)))
  model.beam(point(u, 3.1, 0.56), point(u, 3.66, 0.56), 0.134, '#858e95', 'metal', true)
  for (let i = 0; i < 10; i++) {
    const y = 2.28 + i * 0.086 + 0.009 * Math.sin(i * 8)
    const tie = new CylinderGeometry(0.073, 0.073, 0.008, 16, 1, true)
    foil.add(
      tie,
      new Matrix4().makeRotationZ(0.14 * Math.sin(i * 2)).setPosition(...point(u, y, 0.56)),
      '#65584c',
    )
    tie.dispose()
  }
}

// IMG_3751 shows one lower tread with two coverings and a bare patch
// beside the mat on the landing. Individual mat sizes are approximate.
function steps({ model, point, box }: Elevation, door: number, floor: number, { w, d }: Rect) {
  const stone = model.batch('stone')
  const landing = w * 0.52
  for (const [depth, width, top, bottom] of [
    [w, d, floor / 2, -0.06],
    [landing, d - 0.024, floor, floor / 2 - 0.02],
  ]) {
    const height = top - bottom
    const slab = new BoxGeometry(depth, height, width, 28, 8, 40)
    const { position, normal } = slab.attributes
    const index = slab.getIndex()!
    let offset = 0
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) + depth / 2
      const y = position.getY(i) + bottom + height / 2
      const z = position.getZ(i)
      // Shared positions on adjoining faces must erode together.
      const grain = Math.sin(x * 153 + y * 87 + z * 213) * Math.cos(z * 84 - y * 179)
      const edge = Math.min(depth - x, width / 2 - Math.abs(z))
      const chip = edge < 0.001 ? 0.009 + grain * 0.008 : 0
      const out = x > depth - 0.001 ? x - chip : x
      const u = door + z - (Math.abs(z) > width / 2 - 0.001 ? Math.sign(z) * chip : 0)
      const p = new Vector3(...point(u, y - chip * 0.55, out))
      const stain = Math.max(0, 1 - (y - bottom) / 0.14 + grain * 0.22)
      const tint = new Color('#aea99b').lerp(new Color('#555745'), Math.min(stain, 1))
      tint.multiplyScalar(1 + grain * 0.19 - chip * 19)
      const vertex = stone.vertex(
        p,
        tint,
        Math.abs(normal.getX(i)) > 0.5 ? p.z : p.x,
        Math.abs(normal.getY(i)) > 0.5 ? p.z : p.y,
      )
      if (i === 0) offset = vertex
    }
    for (let i = 0; i < index.count; i += 6)
      stone.quad(
        offset + index.getX(i),
        offset + index.getX(i + 1),
        offset + index.getX(i + 4),
        offset + index.getX(i + 2),
      )
    slab.dispose()
  }

  function mat(u: number, y: number, start: number, end: number, color: string, ribbed: boolean) {
    const width = d / 2 - 0.027
    box(u, y + 0.005, (start + end) / 2, width, 0.01, end - start, color, 'stone')
    if (ribbed)
      for (let x = start + 0.012; x < end; x += 0.024)
        box(u, y + 0.011, x, width, 0.003, 0.005, '#897f6e', 'stone')
  }
  mat(door + d / 4, floor, 0.113, landing - 0.012, '#60574b', true)
  mat(door + d / 4, floor / 2, landing + 0.02, w - 0.015, '#554e44', true)
  mat(door - d / 4, floor / 2, landing + 0.014, w - 0.021, '#74716b', false)
}
