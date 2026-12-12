import { Color, Vector3 } from 'three'
import type { Rect, Vec3 } from '../../model/index.ts'
import { type Builder } from './batch.ts'

interface Pitch {
  // Sheet coordinates in metres across the roof and fraction up the pitch.
  point: (along: number, t: number, lift: number) => Vec3
  span: number
  inset: number
  rows: number
  patches?: boolean
}

// Ribbed cement sheets, with small differences in colour between sheets.
// Clipping each row to the hips preserves the corrugated eave silhouette.
function sheets(model: Builder, { point, span, inset, rows, patches }: Pitch) {
  const batch = model.batch('slate')
  const waves = Math.round(span / 0.15)
  const subdivisions = 8
  const pieces = waves * subdivisions
  const panel = subdivisions * 7
  const replacement = ['#76787a', '#d4d3cc', '#777878', '#c6c6c0', '#d9d8d0', '#c6c6c0', '#727575']
  for (let row = 0; row < rows; row++) {
    const bottom = row / rows
    const top = (row + 1) / rows
    for (let first = 0; first < pieces; first += panel) {
      const i = first / panel
      const color = new Color(patches && row === 0 ? replacement[i % replacement.length] : '#82817d')
      color.multiplyScalar(0.96 + 0.13 * Math.sin(i * 4.2 + 1.35 * row))
      let prev = -1
      for (let step = first; step <= Math.min(first + panel, pieces); step++) {
        const u = (span * step) / pieces
        const end = Math.min(top, inset ? Math.min(u, span - u) / inset : 1)
        if (end < bottom - span / pieces / Math.max(inset, 0.01)) continue
        const lift = 0.019 * Math.cos((2 * Math.PI * step) / subdivisions)
        const x = Math.max(bottom * inset, Math.min(span - bottom * inset, u))
        const base = batch.vertex(new Vector3(...point(x, bottom, lift + 0.014)), color, x, bottom * 4)
        const t = Math.max(bottom, end)
        batch.vertex(
          new Vector3(...point(x, t, lift + 0.014 * (1 - (t - bottom) * rows))),
          color,
          x,
          t * 4,
        )
        if (prev >= 0) batch.quad(prev, base, base + 1, prev + 1)
        prev = base
      }
    }
    // Substrate closes the laps and keeps the attic dark at the eaves.
    const shade = new Color('#494640')
    const ring = [bottom, bottom, top, top].map((t, i) => {
      const u = i === 1 || i === 2 ? span - t * inset : t * inset
      return batch.vertex(new Vector3(...point(u, t, -0.025)), shade, u, t * 4)
    })
    batch.quad(ring[0], ring[1], ring[2], ring[3])
  }
}

export function houseRoof(model: Builder, rect: Rect, eave: number, rise: number, overhang: number) {
  const cx = rect.x + rect.w / 2
  const run = rect.w / 2 + overhang
  const front = rect.z - overhang
  const span = rect.d + overhang * 2
  const hip = (run * 2) / 3
  const peak = eave + rise
  const side = (sign: number, u: number, t: number, lift: number): Vec3 => [
    cx + sign * run * (1 - t),
    eave + rise * t + lift,
    front + u,
  ]
  for (const sign of [-1, 1]) {
    sheets(model, { span, rows: 2, inset: hip, point: (u, t, lift) => side(sign, u, (2 * t) / 3, lift) })
    sheets(model, {
      span: span - 2 * hip + 0.42,
      rows: 1,
      inset: 0,
      point: (u, t, lift) => side(sign, hip - 0.21 + u, (2 + t) / 3, lift),
    })
    model.box(
      [cx + sign * (run - 0.1), eave - 0.065, front + span / 2],
      [0.105, 0.14, span - 0.14],
      '#49463d',
    )
  }
  const flashing = '#abb3b4'
  for (const sign of [-1, 1]) {
    const z = sign === -1 ? front : front + span
    const face = z - sign * hip
    const spring = peak - rise / 3
    sheets(model, {
      span: run * 2,
      inset: hip,
      rows: 2,
      patches: sign === -1,
      point: (u, t, lift) => [cx - run + u, eave + (2 * rise * t) / 3 + lift, z - sign * hip * t],
    })
    model.box([cx, eave - 0.065, z - sign * 0.1], [2 * run - 0.14, 0.14, 0.105], '#484139')
    for (const edge of [-1, 1]) {
      const x = cx + (edge * run) / 3
      model.beam([cx + edge * run, eave, z], [x, spring + 0.015, face], 0.106, flashing, 'metal')
      model.beam(
        [x, spring - 0.075, face + sign * 0.155],
        [cx, peak - 0.075, face + sign * 0.155],
        0.118,
        '#345143',
      )
      model.beam(
        [x, spring, face + sign * 0.195],
        [cx, peak, face + sign * 0.195],
        0.065,
        '#515957',
        'metal',
      )
    }
    for (let i = -10; i <= 10; i++) {
      const width = (2 * run) / 63
      const h = (rise / 3) * (1 - Math.abs(i) / 10.5)
      model.box(
        [cx + i * width, spring + h / 2 - 0.052, face],
        [width, h + 0.07, 0.09],
        i % 3 ? '#334b40' : '#385043',
      )
    }
    // Small pentagonal attic vent.
    model.box([cx, spring + 0.325, face + sign * 0.05], [0.255, 0.173, 0.03], '#171e1d')
    for (let i = -5; i <= 5; i++) {
      const h = 0.247 - 0.019 * Math.abs(i)
      model.box(
        [cx + i * 0.021, spring + 0.25 + h / 2, face + sign * 0.069],
        [0.018, h, 0.02],
        '#b2bcba',
      )
    }
  }
  model.beam(
    [cx, peak + 0.01, front + hip - 0.24],
    [cx, peak + 0.01, front + span - hip + 0.24],
    0.135,
    flashing,
    'metal',
    true,
  )
  const flueZ = rect.z + 0.52 * rect.d
  model.beam(
    [cx - 0.24, peak - 0.45, flueZ],
    [cx - 0.24, peak + 0.33, flueZ],
    0.185,
    '#946952',
    'stone',
    true,
  )
  model.beam(
    [cx - 0.24, peak + 0.32, flueZ],
    [cx - 0.24, peak + 0.35, flueZ],
    0.2,
    '#52463b',
    'metal',
    true,
  )
}

export function leanTo(model: Builder, rect: Rect, outer: number, inner: number) {
  const { x, z, w, d } = rect
  const pitch = (inner - outer) / w
  const y = (u: number) => inner - pitch * u
  sheets(model, {
    span: d + 0.5,
    inset: 0,
    rows: 2,
    point: (along, t, lift) => {
      const u = (w + 0.26) * (1 - t) - 0.025
      return [x + u, y(u) + lift, z - 0.25 + along]
    },
  })
  for (const edge of [z, z + d]) {
    const count = 32
    for (let i = 0; i < count; i++) {
      const u = (w * (i + 0.5)) / count
      const height = y(u) - outer + 0.07
      model.box(
        [x + u, outer - 0.09 + height / 2, edge + (edge === z ? 0.09 : -0.09)],
        [w / count, height, 0.175],
        '#c4b9a4',
        'painted',
      )
    }
    const end = edge + (edge === z ? -0.195 : 0.195)
    model.beam([x, inner - 0.069, end], [x + w + 0.21, y(w + 0.21) - 0.069, end], 0.095, '#42453d')
  }
  model.beam(
    [x + w + 0.22, outer - 0.096, z - 0.26],
    [x + w + 0.22, outer - 0.096, z + d + 0.26],
    0.095,
    '#747775',
    'metal',
    true,
  )
}
