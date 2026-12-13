import { interior } from '../interior/plan.ts'
import { Color, Vector3 } from 'three'
import type { Rect } from '../../model/index.ts'
import { randomStream } from '../random.ts'
import { type Builder, elevation, type Elevation } from './batch.ts'

// Photo estimates from IMG_3739, 3744, 3746, 3775 and photo_177.
const openings = {
  approx: true,
  road: [2.02, 4.78],
  yard: [1.47, 3.18, 5.8],
  orchard: [5.71],
  rear: [1.99],
  headReturn: 0.073,
}

const white = '#e8e9e7'
// White vertex colour lets the material carry the selected paint.
const untinted = '#ffffff'

function glazing(
  { model, point, box }: Elevation,
  center: number,
  bottom: number,
  width: number,
  height: number,
  split: boolean,
  curtain: string,
  veranda = false,
) {
  const mid = bottom + height / 2
  const pane = veranda ? -0.052 : -0.142
  const glass = model.batch('glass')
  const fabric = model.batch(veranda ? 'sheer' : 'trim')
  const origin = new Vector3(...point(center, mid, 0))
  const along = new Vector3(...point(center + 1, mid, 0)).sub(origin)
  const outward = new Vector3(...point(center, mid, 1)).sub(origin)
  const forward = along.cross(new Vector3(0, 1, 0)).dot(outward) > 0
  const columns = 76
  const rows = split ? 16 : 88
  const tint = new Color(curtain)
  const thread = new Color('#c3c0b3')
  // The sheers hang behind the outer sash. Shallow gathers and a woven border
  // are visible under the reflection in IMG_3739 and IMG_3746.
  for (let i = 0; i <= columns; i++) {
    const t = i / columns
    const u = center + width * (t - 0.5)
    for (let k = 0; k <= rows; k++) {
      const v = k / rows
      const y = bottom + height * v
      const phase = t * 63 + 1.9 * Math.cos(15 * t + v) + center + 0.55 * v
      const fold = Math.sin(phase) + 0.25 * Math.sin(phase * 2.2)
      const stitch = Math.cos(t * 114 + Math.sin(v * 19) * 2)
      const border = split && (k === 12 || k === 3)
      const density = border ? 1.09 + 0.23 * stitch : 0.9 + 0.07 * stitch
      const c = tint.clone().multiplyScalar(density * (0.9 + 0.13 * Math.sin(t * 11 + center)))
      // Mirrored floral sprays on the street sheers in IMG_3739.
      if (!split) {
        const across = center === openings.road[0] ? t : 1 - t
        const stem = across - 0.29 + Math.sin(v * 19) * 0.034
        const tier = Math.round((v - 0.53) * 10)
        const dx = stem + (tier % 2 ? 0.056 : -0.056)
        const dy = (v - 0.53 - tier / 10) * height
        const petals = 0.046 + 0.017 * Math.cos(6 * Math.atan2(dy, dx) + tier)
        const flower = Math.max(0, 1 - Math.abs(Math.hypot(dx, dy) - petals) * 42)
        const vine = Math.max(0, 1 - Math.abs(stem) * 48)
        c.lerp(thread, (0.48 * flower + 0.24 * vine) * Math.max(0, 1 - Math.abs(tier) / 4))
      }
      const depth = pane - 0.077 + (split ? 0.012 : 0.004) * fold
      const j = fabric.vertex(new Vector3(...point(u, y, depth)), c, u, y)
      if (i && k) {
        const prev = j - rows - 1
        if (forward) fabric.quad(prev - 1, j - 1, j, prev)
        else fabric.quad(prev - 1, prev, j, j - 1)
      }
    }
  }
  // Interior reveals close the gap to the fabric at grazing angles.
  const reveal = '#60584d'
  const clear = new Color(untinted)
  for (const sign of [-1, 1]) {
    const edge = center + (sign * width) / 2
    const j = glass.vertex(new Vector3(...point(edge, bottom, pane)), clear, edge, bottom)
    glass.vertex(new Vector3(...point(edge, bottom + height, pane)), clear, edge, bottom + height)
    if (sign > 0) {
      if (forward) glass.quad(j - 2, j, j + 1, j - 1)
      else glass.quad(j - 2, j - 1, j + 1, j)
    }
    const y = mid + (sign * height) / 2
    box(center, y - sign * 0.011, pane - 0.071, width, 0.022, 0.094, reveal)
    box(edge - sign * 0.011, mid, pane - 0.071, 0.022, height, 0.094, reveal)
    box(center, y - sign * 0.035, pane, width, 0.07, 0.076, white)
    box(center, y - sign * 0.074, pane + 0.013, width - 0.132, 0.009, 0.018, '#493f39')
    box(edge - sign * 0.033, mid, pane, 0.066, height - 0.14, 0.076, white)
    box(edge - sign * 0.07, mid, pane + 0.013, 0.009, height - 0.14, 0.018, '#493f39')
    if (!split) {
      // Raised glazing beads sit just outside the rubber seal.
      box(center, y - sign * 0.061, pane + 0.041, width - 0.1, 0.017, 0.012, '#f4f4f2')
      box(edge - sign * 0.058, mid, pane + 0.041, 0.016, height - 0.14, 0.012, '#f4f4f2')
    }
    if (split) {
      box(center + sign * 0.049, mid, pane + 0.013, 0.01, height - 0.14, 0.018, '#493f39')
      // The opening half has a second raised lip.
      box(center + width / 4, y - sign * 0.055, pane + 0.04, width / 2 - 0.06, 0.031, 0.013, white)
    }
  }
  if (split) {
    box(center, mid, pane, 0.091, height - 0.14, 0.085, white)
    box(center + 0.012, mid, pane + 0.043, 0.005, height - 0.14, 0.004, '#999892')
  }
  const span = width + (veranda ? 0.048 : 0.39)
  const lip = veranda ? 0.098 : 0.179
  box(center, bottom - 0.012, (lip + pane) / 2, span, 0.032, lip - pane, white, 'metal')
  box(center, bottom - 0.04, lip, span, 0.054, 0.009, white, 'metal')
  for (const sign of [-1, 1])
    box(center + sign * (span / 2 - 0.005), bottom, lip / 2, 0.009, 0.042, lip, white, 'metal')
}

function surround({ box }: Elevation, u: number, sill: number, w: number, h: number) {
  const head = sill + h
  const random = randomStream(Math.round(u * 100))
  for (const sign of [-1, 1]) {
    box(u + sign * (w / 2 + 0.032), sill + h / 2, -0.088, 0.078, h, 0.182, untinted, 'windowReturn')
    for (let i = 0; i < 6; i++) {
      const span = 0.119 + Math.max(i - 1, 0) * 0.044
      const offset = w / 2 + span / 2
      box(u + sign * offset, head - 0.14 + i * 0.075, 0.034, span, 0.073, 0.093, untinted, 'windowPaint')
    }
  }
  const lintel = 0.212 + openings.headReturn
  box(u, head + 0.212 - lintel / 2, -0.066, w + 0.09, lintel, 0.209, untinted, 'windowBase')
  for (let i = -7; i <= 7; i++) {
    const drop = (i / 7) ** 2 * 0.053
    box(
      u + (i * (w + 0.03)) / 15,
      head + 0.101 - drop / 2,
      -0.012 + (random() - 0.5) * 0.009,
      (w + 0.03) / 15 - 0.003,
      0.217 + drop,
      0.181,
      random() < 0.3 ? '#efefef' : untinted,
      'windowCap',
    )
  }
  box(u, head + 0.251, 0.036, w + 0.69, 0.077, 0.17, untinted, 'windowPaint')
  box(u, sill - 0.086, 0.045, w + 0.32, 0.098, 0.19, untinted, 'windowBase')
  for (let i = -2; i <= 2; i++)
    box(u + i * 0.266, sill - 0.17, 0.034, 0.12, 0.081, 0.127, untinted, 'windowPaint')
}

export function mainWalls(model: Builder, { x, z, w, d }: Rect, eave: number) {
  const corner = 0.54
  function wall(
    face: Elevation,
    from: number,
    length: number,
    centers: number[],
    colors: string[],
    split: boolean,
    passage = false,
  ) {
    const { box } = face
    const mid = from + length / 2
    const sill = 1.085
    const h = 1.36
    const width = 1.015
    const top = eave - 0.235
    const panel = (start: number, end: number, low: number, high: number) => {
      box((start + end) / 2, (low + high) / 2, -0.095, end - start, high - low, 0.19, '#ffffff', 'brick')
    }
    const brick = (start: number, end: number, low: number, high: number) => {
      const left = interior.verandaDoor - 0.52,
        right = left + 1.04
      if (!passage || end <= left || start >= right || low >= 2.44) return panel(start, end, low, high)
      if (start < left) panel(start, left, low, high)
      if (end > right) panel(right, end, low, high)
      if (high > 2.44) panel(left, right, 2.44, high)
    }
    brick(from + corner, from + length - corner, 0.158, sill)
    brick(from + corner, from + length - corner, sill + h, top)
    let cursor = from + corner
    centers.forEach((center, i) => {
      const u = center + from
      brick(cursor, u - width / 2, sill, sill + h)
      cursor = u + width / 2
      glazing(face, u, sill, width, h - openings.headReturn, split, colors[i])
      surround(face, u, sill, width, h)
    })
    brick(cursor, from + length - corner, sill, sill + h)
    for (const edge of [from + corner / 2, from + length - corner / 2]) {
      box(edge, 0.5 * (top + 0.158), -0.093, corner, top - 0.158, 0.197, white, 'painted')
    }
    box(mid, top + 0.108, -0.04, length + 0.07, 0.218, 0.165, '#cccac0', 'painted')
    box(mid, top + 0.115, 0.049, length + 0.105, 0.042, 0.033, '#b9b8ad')
    const count = Math.round((length - corner * 2) / 0.172)
    for (let i = 0; i < count; i++) {
      box(
        from + corner + ((i + 0.5) * (length - 2 * corner)) / count,
        top - 0.04,
        0.008,
        0.096,
        0.08,
        0.059,
        i % 3 ? '#aa7964' : '#8f6151',
        'stone',
      )
    }
  }
  model.box([x + w / 2, 0.033, z + d / 2], [w + 0.075, 0.25, d + 0.075], '#838075', 'stone')
  wall(elevation(model, 'x', z, -1), x, w, openings.road, ['#807d76', '#917966'], false)
  wall(
    elevation(model, 'z', x + w, 1),
    z,
    d,
    openings.yard,
    ['#383b3c', '#62615b', '#424545'],
    true,
    true,
  )
  wall(elevation(model, 'z', x, -1), z, d, openings.orchard, ['#596362'], true)
  const rear = elevation(model, 'x', z + d, 1)
  wall(rear, x, w, openings.rear, ['#745c50'], true)
  // IMG_3775 shows a pale infill and an irregular cement repair running
  // diagonally to the white corner below it. Positions are photo estimates.
  rear.box(x + 5.76, 2.46, 0.003, 0.21, 0.41, 0.012, '#aeafac', 'stone')
  rear.box(x + 5.827, 2.46, 0.012, 0.074, 0.41, 0.018, white, 'painted')
  rear.box(x + 5.77, 2.49, 0.013, 0.041, 0.348, 0.017, '#644b39', 'stone')
  rear.box(x + 5.76, 2.67, 0.026, 0.228, 0.017, 0.083, '#79776e', 'metal')
  const patch = model.batch('stone')
  const random = randomStream(3775)
  for (let i = 0; i <= 26; i++) {
    const t = i / 26
    const drift = (random() - 0.5) * 0.036
    const y = 2.26 - t * 0.54
    const tint = new Color('#cac4b8').multiplyScalar(0.86 + random() * 0.19)
    for (const sign of [-1, 1]) {
      const edge = 5.82 + 0.411 * t + drift + sign * (0.037 + random() * 0.041)
      const u = x + Math.min(w - corner, edge)
      const j = patch.vertex(new Vector3(...rear.point(u, y, 0.005)), tint, u, y)
      if (i && sign > 0) patch.quad(j - 3, j - 1, j, j - 2)
    }
  }
  rear.box(x + 5.25, 1.55, 0.075, 0.245, 0.34, 0.155, '#484840', 'metal')
  rear.box(x + 5.25, 1.58, 0.156, 0.176, 0.19, 0.025, '#b3ad9d')
  rear.box(x + 5.25, 1.61, 0.17, 0.109, 0.048, 0.014, '#1b2425')
  model.beam(
    rear.point(x + 5.25, 1.72, 0.062),
    rear.point(x + 5.25, 2.58, 0.05),
    0.025,
    '#343637',
    'trim',
    true,
  )
  model.beam(
    rear.point(x + 5.25, 2.58, 0.05),
    rear.point(x + 4.75, eave, 0.084),
    0.025,
    '#343637',
    'trim',
    true,
  )
}

export function veranda(model: Builder, rect: Rect, eave: number, door: number) {
  const { x, z, w, d } = rect
  const sill = 0.956
  const head = 2.33
  const edge = x + w
  model.box([x + w / 2, 0.023, z + d / 2], [w + 0.03, 0.195, d + 0.04], '#514e45', 'stone')
  function panel(face: Elevation, a: number, b: number, window: boolean, accent: boolean) {
    const { box } = face
    const mid = (a + b) / 2
    const length = b - a
    box(mid, (sill + 0.12) / 2, -0.08, length, sill - 0.12, 0.16, white, 'painted')
    box(mid, (eave + head) / 2, -0.08, length, eave - head, 0.16, white, 'painted')
    const start = window ? a + 1.085 : a
    if (b - start > 0.001)
      box((start + b) / 2, (sill + head) / 2, -0.08, b - start, head - sill, 0.16, white, 'painted')
    if (window) glazing(face, a + 0.5425, sill, 1.085, head - sill, true, '#b8b9ad', true)
    box(mid, sill - 0.077, 0.024, length, 0.093, 0.075, white, 'painted')
    box(mid, sill - 0.028, 0.042, length, 0.031, 0.086, white, 'painted')
    box(
      mid,
      eave - 0.1,
      0.042,
      length,
      0.057,
      0.078,
      accent ? untinted : white,
      accent ? 'verandaPaint' : 'painted',
    )
    box(
      mid,
      eave - 0.157,
      0.016,
      length,
      0.145,
      0.072,
      accent ? untinted : white,
      accent ? 'verandaPaint' : 'painted',
    )
    for (let u = a + 0.115; u < b - 0.03; u += 0.26) {
      box(u, sill - 0.156, 0.017, 0.125, 0.07, 0.055, white, 'painted')
    }
  }
  const front = elevation(model, 'x', z, -1)
  // Front panel is mirrored, with glazing adjoining the painted corner.
  const corner = 0.378
  panel(front, edge - corner - 1.085, edge - corner, true, true)
  panel(front, x, edge - corner - 1.085, false, true)
  model.box(
    [edge - corner / 2, (eave + 0.12) / 2, z + corner / 2],
    [corner, eave - 0.12, corner],
    untinted,
    'verandaPaint',
  )
  const side = elevation(model, 'z', edge, 1)
  panel(side, z + corner, door - 0.51, true, true)
  panel(side, door + 0.51, z + d, false, false)
  side.box(door, (head + eave) / 2, -0.08, 1.02, eave - head, 0.16, untinted, 'verandaPaint')
  const rear = elevation(model, 'x', z + d, 1)
  panel(rear, x, edge - 0.16, false, false)
  for (const u of [x + 0.15, edge - 0.15])
    rear.box(u, (eave + 0.12) / 2, 0.025, 0.3, eave - 0.12, 0.105, white, 'painted')
  side.box(z + d - 0.15, (eave + 0.12) / 2, 0.023, 0.3, eave - 0.12, 0.1, white, 'painted')
}
