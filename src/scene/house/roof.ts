import { Color, Vector3 } from 'three'
import type { Rect, Vec3 } from '../../model/index.ts'
import { randomStream } from '../random.ts'
import { type Builder } from './batch.ts'

interface Pitch {
  // Sheet coordinates in metres across the roof and fraction up the pitch.
  point: (along: number, t: number, lift: number) => Vec3
  span: number
  inset: number
  rows: number
  patches?: boolean
  crown?: boolean
}

// From IMG_3739, in increasing X order (right to left from the road).
// The upper course was replaced too, except for a dark piece on the left.
const roadSheets = [
  ['#757576', '#cacac4', '#d5d4cd', '#cacbc7', '#777779', '#d7d7d2', '#727373'],
  ['#81807a', '#cac9c1', '#c8c6bf', '#cfcdc6', '#d0cfc8', '#777775', '#787874'],
]

function sheets(model: Builder, { point, span, inset, rows, patches, crown }: Pitch) {
  const batch = model.batch('slate')
  const waves = Math.round(span / 0.15)
  const subdivisions = 8
  const pieces = waves * subdivisions
  const panel = subdivisions * 7
  const random = randomStream(Math.round(span * 1000) + (patches ? 71 : 0))
  const length = new Vector3(...point(0, 0, 0)).distanceTo(new Vector3(...point(0, 1, 0)))
  const bands = 4
  // IMG_3739 shows a full lower sheet and a shorter cut row below the gable.
  const joint = patches ? 0.55 : 1 / rows
  for (let row = 0; row < rows; row++) {
    const bottom = row * joint
    const top = row === rows - 1 ? 1 : bottom + joint
    for (let first = 0; first < pieces; first += panel) {
      const i = first / panel
      const tint = patches ? roadSheets[row][i] : undefined
      const sheet = new Color(tint ?? '#797a79').multiplyScalar(0.88 + 0.24 * random())
      const older = sheet.r < 0.35
      const lip = sheet.clone().multiplyScalar(0.36)
      let prev = -1
      for (let step = first; step <= Math.min(first + panel, pieces); step++) {
        const u = (span * step) / pieces
        const x = Math.max(bottom * inset, Math.min(span - bottom * inset, u))
        if (Math.abs(x - u) > span / pieces) continue
        const end = inset ? Math.min(top, Math.min(x, span - x) / inset) : top
        const wave = Math.cos((2 * Math.PI * step) / subdivisions)
        const lift = 0.019 * wave
        // A cut edge follows the corrugation. Close the course joint down
        // to the previous sheet, including at the projecting gable ends.
        const apron = crown ? 0.058 : row ? 0.018 : 0.009
        const base = batch.vertex(
          new Vector3(...point(x, bottom, lift + 0.014 - apron)),
          lip,
          x,
          bottom * length - apron,
        )
        batch.vertex(new Vector3(...point(x, bottom, lift + 0.014)), lip, x, bottom * length)
        if (prev >= 0) batch.quad(prev, base, base + 1, prev + 1)
        const streak = (random() - 0.5) * 0.23 + wave * 0.055
        for (let k = 0; k <= bands; k++) {
          const t = bottom + ((end - bottom) * k) / bands
          const wear = streak + (random() - 0.5) * 0.32 - (k === 0 ? 0.11 : 0)
          // Pale unweathered band at the head of the replacement sheets.
          const band = patches && !older && t > 0.94 ? 0.23 : 0
          const color = sheet.clone().multiplyScalar(1 + band + wear * (older ? 1 : 0.35))
          const index = batch.vertex(
            new Vector3(...point(x, t, lift + (0.014 * (top - t)) / (top - bottom))),
            color,
            x,
            t * length,
          )
          if (prev >= 0 && k > 0) {
            const left = prev + 2 + k
            batch.quad(left - 1, index - 1, index, left)
          }
        }
        prev = base
      }
    }
  }
  // Set the decking back so daylight passes below the wavy sheet ends.
  const shade = new Color('#494640')
  const start = crown ? 0 : 0.07 / length
  const ring = [start, start, 1, 1].map((t, i) => {
    const u = i === 1 || i === 2 ? span - t * inset : t * inset
    return batch.vertex(new Vector3(...point(u, t, -0.026)), shade, u, t * length)
  })
  batch.quad(ring[0], ring[1], ring[2], ring[3])
}

// Thin metal with separate inner and outer faces for the single-sided finish.
function metalStrip(model: Builder, a: Vec3, b: Vec3, c: Vec3, d: Vec3, tint: string) {
  const batch = model.batch('metal')
  const color = new Color(tint)
  for (const face of [
    [a, b, c, d],
    [d, c, b, a],
  ]) {
    const corners = face.map((p) => batch.vertex(new Vector3(...p), color, p[0], p[2]))
    batch.quad(corners[0], corners[1], corners[2], corners[3])
  }
}

// Folded galvanised caps with raised laps, as seen at the rear corner in IMG_3775.
function flashing(model: Builder, a: Vec3, b: Vec3, slope: number) {
  const delta = new Vector3(...b).sub(new Vector3(...a))
  const count = Math.ceil(delta.length() / 1.7)
  const hip = delta.x !== 0
  const width = hip ? 0.102 : 0.135
  for (let i = 0; i < count; i++) {
    const point = (t: number, offset: number): Vec3 => [
      a[0] + (delta.x * (i + t)) / count + offset,
      a[1] + (delta.y * (i + t)) / count + 0.068 - 0.009 * t - Math.abs(offset) * (slope + 0.18),
      a[2] + (delta.z * (i + t)) / count - offset * Math.sign(delta.x * delta.z),
    ]
    for (const w of [-width, width]) {
      metalStrip(
        model,
        point(0, 0),
        point(1, 0),
        point(1, w),
        point(0, w),
        i % 2 ? '#a4adaf' : '#b5bdbd',
      )
      const fold = (x: number): Vec3 => {
        const p = point(0, x)
        return [p[0], p[1] - 0.012, p[2]]
      }
      metalStrip(model, point(0, 0), point(0, w), fold(w), fold(0), '#7b8183')
    }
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
      crown: true,
      inset: 0,
      point: (u, t, lift) => side(sign, hip - 0.21 + u, (2 + t) / 3, lift),
    })
    model.box(
      [cx + sign * (run - 0.1), eave - 0.065, front + span / 2],
      [0.105, 0.14, span - 0.305],
      '#49463d',
    )
    // The cornice terminates inside the fascia. A board across the underside
    // closes that return without flattening the exposed edge of the sheets.
    model.box(
      [cx + sign * (run - overhang / 2 - 0.072), eave - 0.058, front + span / 2],
      [overhang, 0.038, span - 0.32],
      '#554a40',
    )
  }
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
    model.box([cx, eave - 0.065, z - sign * 0.1], [2 * run - 0.096, 0.14, 0.105], '#282a25')
    model.box([cx, eave - 0.06, z - sign * (overhang / 2 + 0.072)], [rect.w, 0.038, overhang], '#594f46')
    for (const edge of [-1, 1]) {
      const x = cx + (edge * run) / 3
      flashing(model, [cx + edge * run, eave, z], [x, spring, face], rise / run)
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
    // Horizontal weatherboard behind the projecting green bargeboards.
    const boards = model.batch('slate')
    const backing = (offset: number, y: number) =>
      boards.vertex(new Vector3(cx + offset, y, face), new Color('#2e4036'), offset, y)
    const tip = backing(0, peak - 0.032)
    boards.quad(backing(-run / 3, spring - 0.055), backing(run / 3, spring - 0.055), tip, tip)
    const course = rise / 3 / 9
    for (let i = 0; i < 9; i++) {
      const tint = new Color(['#4c725e', '#406350', '#446c57', '#527360'][i % 4])
      const corner = (edge: number, top: number) => {
        const u = (edge * run * (9 - i - top)) / 27
        const h = (i + top) * course
        return boards.vertex(
          new Vector3(cx + u, spring + h - 0.036, face + sign * (0.022 - top * 0.009)),
          tint,
          u,
          h,
        )
      }
      boards.quad(corner(-1, 0), corner(1, 0), corner(1, 1), corner(-1, 1))
    }
    // Small pentagonal attic vent.
    model.box([cx, spring + 0.325, face + sign * 0.03], [0.255, 0.173, 0.03], '#171e1d')
    for (let i = -5; i <= 5; i++) {
      const h = 0.247 - 0.019 * Math.abs(i)
      model.box([cx + i * 0.021, spring + 0.25 + h / 2, face + sign * 0.05], [0.018, h, 0.02], '#b2bcba')
    }
  }
  flashing(model, [cx, peak, front + hip - 0.24], [cx, peak, front + span - hip + 0.24], rise / run)
  // Short round flue and collar just below the ridge, visible in IMG_3728.
  const flueZ = rect.z + 0.52 * rect.d
  const flue = (dy: number): Vec3 => [cx - 0.24, peak + dy, flueZ]
  model.beam(flue(-0.45), flue(-0.033), 0.255, '#696967', 'metal', true)
  model.beam(flue(-0.04), flue(0.36), 0.192, '#916e5a', 'stone', true)
  model.beam(flue(0.337), flue(0.366), 0.203, '#52463b', 'metal', true)
  model.beam(flue(0.363), flue(0.37), 0.149, '#242321', 'stone', true)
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
  model.box([x + w + 0.126, y(w + 0.126) - 0.086, z + d / 2], [0.068, 0.123, d + 0.29], '#42443c')
  for (let u = 0; u <= d; u += 0.8) {
    model.beam(
      [x + w + 0.115, outer - 0.086, z + u],
      [x + w + 0.249, outer - 0.139 - u * 0.003, z + u],
      0.026,
      '#585852',
      'metal',
    )
  }
  // Open half-round rain gutter with rolled edge and straps.
  const lip = x + w + 0.255
  const trough = (along: number, angle: number, radius = 0.066): Vec3 => [
    lip + radius * Math.cos(angle),
    y(w + 0.235) - 0.031 - radius * Math.sin(angle) - along * 0.003,
    z + along,
  ]
  const from = -0.27
  const to = d + 0.27
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI * i) / 10
    const b = (Math.PI * (i + 1)) / 10
    metalStrip(model, trough(from, a), trough(to, a), trough(to, b), trough(from, b), '#81817b')
    for (let u = 0; u <= d; u += 0.8) {
      metalStrip(
        model,
        trough(u, a, 0.07),
        trough(u + 0.03, a, 0.07),
        trough(u + 0.03, b, 0.07),
        trough(u, b, 0.07),
        '#595c57',
      )
    }
  }
  model.beam(trough(from, 0), trough(to, 0), 0.012, '#999a94', 'metal', true)
}
