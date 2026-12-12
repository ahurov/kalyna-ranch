import { Color, Vector3 } from 'three'
import type { Rect } from '../../model/index.ts'
import { type Builder, elevation, type Elevation } from './batch.ts'

// Photo estimates from IMG_3739, 3744, 3746, 3775 and photo_177.
const openings = {
  approx: true,
  road: [2.02, 4.78],
  yard: [1.47, 3.18, 5.8],
  orchard: [5.71],
  rear: [1.99],
}

const white = '#e7e6dc'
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
) {
  const mid = bottom + height / 2
  // The tint follows the folds of curtains behind the glass. Specular
  // reflection is left to the scene lighting and environment.
  const glass = model.batch('glass')
  const segments = 96
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const u = center + width * (t - 0.5)
    const fold = 0.7 + 0.14 * Math.sin(65 * t + 2 * Math.cos(16 * t)) + 0.08 * Math.cos(132 * t)
    const c = new Color(curtain).multiplyScalar(fold)
    if (t < 0.1 || t > 0.9) c.multiplyScalar(0.61)
    const j = glass.vertex(new Vector3(...point(u, bottom, -0.116)), c, u, bottom)
    glass.vertex(
      new Vector3(...point(u, bottom + height, -0.116)),
      c.multiplyScalar(0.63),
      u,
      bottom + height,
    )
    if (i) glass.quad(j - 2, j, j + 1, j - 1)
  }
  for (const sign of [-1, 1]) {
    box(center, mid + (sign * (height - 0.065)) / 2, -0.093, width, 0.065, 0.075, white)
    const edge = center + (sign * (width - 0.062)) / 2
    box(edge, mid, -0.093, 0.062, height - 0.13, 0.075, white)
    box(edge - sign * 0.034, mid, -0.092, 0.009, height - 0.13, 0.041, '#484845')
  }
  if (split) {
    box(center, mid, -0.085, 0.095, height - 0.127, 0.079, white)
    box(center + 0.013, mid, -0.045, 0.005, height - 0.14, 0.004, '#b9b5ab')
  }
  box(center, bottom - 0.013, 0.043, width + 0.34, 0.032, 0.34, white, 'metal')
  box(center, bottom - 0.044, 0.205, width + 0.34, 0.047, 0.015, white, 'metal')
}

function surround({ box }: Elevation, u: number, sill: number, w: number, h: number) {
  const head = sill + h
  for (const sign of [-1, 1]) {
    box(u + sign * (w / 2 + 0.032), sill + h / 2, -0.055, 0.078, h, 0.148, untinted, 'windowReturn')
    for (let i = 0; i < 6; i++) {
      const offset = w / 2 + 0.062 + Math.max(i - 1, 0) * 0.048
      box(
        u + sign * offset,
        head - 0.148 + i * 0.075,
        0.034,
        0.108,
        0.073,
        0.093,
        untinted,
        'windowPaint',
      )
    }
  }
  box(u, head + 0.107, -0.047, w + 0.09, 0.243, 0.21, untinted, 'windowBase')
  for (let i = -7; i <= 7; i++) {
    const drop = (i / 7) ** 2 * 0.046
    box(
      u + (i * (w + 0.03)) / 15,
      head + 0.111 - drop / 2,
      0.051,
      (w + 0.03) / 15 - 0.002,
      0.198 + drop,
      0.052,
      untinted,
      'windowCap',
    )
  }
  box(u, head + 0.251, 0.036, w + 0.57, 0.077, 0.13, untinted, 'windowPaint')
  box(u, head + 0.297, 0.059, w + 0.65, 0.022, 0.14, untinted, 'windowCap')
  box(u, sill - 0.094, 0.045, w + 0.28, 0.12, 0.19, untinted, 'windowBase')
  for (let i = -2; i <= 2; i++)
    box(u + i * 0.251, sill - 0.191, 0.034, 0.12, 0.081, 0.127, untinted, 'windowPaint')
}

export function mainWalls(model: Builder, { x, z, w, d }: Rect, eave: number) {
  function wall(
    face: Elevation,
    from: number,
    length: number,
    centers: number[],
    colors: string[],
    split: boolean,
  ) {
    const { box } = face
    const mid = from + length / 2
    const sill = 1.085
    const h = 1.36
    const width = 1.015
    const top = eave - 0.235
    const corner = 0.54
    const brick = (start: number, end: number, low: number, high: number) => {
      box((start + end) / 2, (low + high) / 2, -0.095, end - start, high - low, 0.19, '#ffffff', 'brick')
    }
    brick(from + corner, from + length - corner, 0.158, sill)
    brick(from + corner, from + length - corner, sill + h, top)
    let cursor = from + corner
    centers.forEach((center, i) => {
      const u = center + from
      brick(cursor, u - width / 2, sill, sill + h)
      cursor = u + width / 2
      glazing(face, u, sill, width, h, split, colors[i])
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
        i % 3 ? '#9c5d46' : '#834933',
        'stone',
      )
    }
  }
  model.box([x + w / 2, 0.033, z + d / 2], [w + 0.075, 0.25, d + 0.075], '#838075', 'stone')
  wall(elevation(model, 'x', z, -1), x, w, openings.road, ['#b7a996', '#bc9277'], false)
  wall(elevation(model, 'z', x + w, 1), z, d, openings.yard, ['#50605d', '#8b9692', '#625f57'], true)
  wall(elevation(model, 'z', x, -1), z, d, openings.orchard, ['#596362'], true)
  const rear = elevation(model, 'x', z + d, 1)
  wall(rear, x, w, openings.rear, ['#ac8577'], true)
  rear.box(x + 5.76, 2.46, 0.011, 0.21, 0.41, 0.04, '#443d35')
  rear.box(x + 5.76, 2.69, 0.04, 0.29, 0.04, 0.12, '#7c776b')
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
    if (window) glazing(face, a + 0.5425, sill, 1.085, head - sill, true, '#898c78')
    box(mid, sill - 0.083, 0.024, length, 0.12, 0.075, white, 'painted')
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
      box(u, sill - 0.167, 0.017, 0.125, 0.07, 0.055, white, 'painted')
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
  panel(elevation(model, 'x', z + d, 1), x, edge, false, false)
}
