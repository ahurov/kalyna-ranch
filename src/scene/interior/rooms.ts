import type { Kit } from './kit.ts'
import { furniture as f } from './plan.ts'

type Footprint = readonly [number, number, number, number]
const cream = '#e9dfca',
  oak = '#87553a',
  dark = '#57362b',
  steel = '#818480'

function legs(m: Kit, [x, z, w, d]: Footprint, y: number, h: number) {
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      m.box([x + s * (w / 2 - 0.055), y + h / 2, z + t * (d / 2 - 0.055)], [0.05, h, 0.05], dark)
}

function table(m: Kit, rect: Footprint, color: string) {
  const [x, z, w, d] = rect
  legs(m, rect, 0.4, 0.76)
  m.box([x, 1.131, z], [w, 0.052, d], oak)
  m.round([x, 1.163, z], [w + 0.035, 0.024, d + 0.035], color)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 35; j++) {
      const t = (j + 0.5) / 35
      const shade = m.shade(color, 0.18)
      const edge = 0.018 + Math.cos(t * 32) * 0.009
      const h = 0.17 + 0.068 * Math.sin(t * 4) ** 2 + 0.04 * Math.cos(t * 23)
      m.box([x + w * (t - 0.5), 1.169 - h / 2, z + side * (d / 2 + edge)], [w / 34, h, 0.021], shade)
      m.box([x + side * (w / 2 + edge), 1.17 - h / 2, z + d * (t - 0.5)], [0.02, h, d / 34], shade)
    }
  }
  m.clutter(x, 1.18, z - 0.16, w - 0.08, 0.11, 5)
  for (let i = 0; i < 4; i++) m.cylinder(x, 1.19 + i * 0.012, z + 0.11, 0.116, 0.01, cream)
  m.pot(x + w * 0.3, 1.18, z + 0.12, 0.083, 0.126, '#cbc2a4')
}
function cupboard(m: Kit, [x, z, w, d]: Footprint, h: number, paint: string, side = 1) {
  const alongZ = w < d
  const length = Math.max(w, d),
    depth = Math.min(w, d)
  function panel(u: number, y: number, a: number, b: number, v: number, thick: number, c: string) {
    m.box(
      alongZ ? [x + side * v, y, z + u] : [x + u, y, z + side * v],
      alongZ ? [thick, b, a] : [a, b, thick],
      c,
    )
  }
  panel(0, 0.4 + h / 2, length, h, 0, depth, paint)
  for (const sign of [-1, 1]) {
    const u = sign * length * 0.244
    panel(u, 0.4 + h / 2, length * 0.47, h - 0.12, depth / 2 + 0.012, 0.02, m.shade(paint))
    panel(u, 0.4 + h / 2, length * 0.41, h - 0.18, depth / 2 + 0.023, 0.013, m.shade(paint, 0.45))
    panel(sign * 0.054, 0.4 + 0.51 * h, 0.022, 0.118, depth / 2 + 0.052, 0.043, '#c6a463')
  }
  panel(0, 0.4 + h, length + 0.04, 0.048, 0, depth + 0.06, paint)
}
function hutch(m: Kit, rect: Footprint, side: number) {
  const [x, z, w, d] = rect
  cupboard(m, rect, 0.78, oak, side)
  const tall = w < d,
    len = Math.max(w, d),
    depth = Math.min(w, d)
  const panel = (u: number, y: number, v: number, a: number, h: number, b: number, color: string) =>
    m.box(
      tall ? [x + side * v, y, z + u] : [x + u, y, z + side * v],
      tall ? [b, h, a] : [a, h, b],
      color,
    )
  panel(0, 1.75, -depth * 0.42, len, 1.1, 0.035, '#664635')
  for (const s of [-1, 1]) panel(s * (len / 2 - 0.02), 1.75, 0, 0.035, 1.1, depth * 0.85, oak)
  for (let i = 0; i < 4; i++) {
    const y = 1.25 + i * 0.34
    panel(0, y, 0, len, 0.03, depth * 0.9, oak)
    if (i < 3)
      for (let j = -2; j <= 2; j++) {
        const u = (j * len) / 5.4
        m.pot(
          tall ? x : x + u,
          y + 0.015,
          tall ? z + u : z,
          0.055,
          0.09 + m.random() * 0.1,
          m.shade(cream, 0.54),
          true,
        )
      }
  }
  panel(0, 1.76, depth * 0.45, 0.028, 1.06, 0.032, oak)
}

function bedroom(m: Kit) {
  const [x, z, w, d] = f.ironBed
  m.round([x, 0.81, z], [w, 0.24, d], '#f1eadc')
  for (const s of [-1, 1]) {
    const u = x + (s * w) / 2
    for (const t of [-1, 1]) {
      m.cylinder(u, 0.92, z + (t * d) / 2, 0.022, 1.04, steel)
      m.ball([u, 1.45, z + (t * d) / 2], [0.038, 0.038, 0.038], '#ac9571')
    }
    for (const y of [0.71, 1.27, 1.38]) m.box([u, y, z], [0.028, 0.024, d], steel)
    for (let i = 1; i <= 6; i++) m.cylinder(u, 1.04, z - d / 2 + (i * d) / 7, 0.009, 0.47, steel)
    m.box([x, 0.7, z + (s * d) / 2], [w, 0.052, 0.04], steel)
  }
  m.round([0.99, 0.99, z], [0.47, 0.14, 0.67], cream)
  m.round([1.94, 0.971, z], [0.54, 0.09, 0.83], '#2e323a', [0, -0.19, 0])
  const [sx, sz] = f.stripeSofa
  m.box([sx, 0.59, sz], [2, 0.32, 0.81], dark)
  m.round([sx, 1, sz + 0.27], [2, 0.79, 0.22], '#936b41')
  for (let j = 0; j < 48; j++) {
    const u = sx - 0.96 + (j + 0.5) * 0.04
    const c = m.shade([cream, '#dbad6c', '#d5a265', '#dbae6e', cream, '#a58263'][j % 6])
    m.round([u, 0.82, sz - 0.07], [0.041, 0.18, 0.69], c)
    m.round([u, 1.14, sz + 0.154], [0.041, 0.56, 0.119], c, [-0.099, 0, 0])
  }
  for (const side of [-1, 1]) m.round([sx + side * 0.99, 0.87, sz], [0.12, 0.49, 0.78], oak)
  // Woven hangings on opposite walls, visible at 116–128 s.
  for (const t of [-1, 1]) {
    const wall = t < 0 ? 4.41 : 7.44
    m.box([1.69, 1.56, wall], [2.03, 1.31, 0.024], t < 0 ? '#4c3a2d' : '#673728')
    for (let j = 0; j < 4; j++)
      for (const s of [-1, 1]) {
        const c = j % 2 ? '#82592f' : '#af8e59'
        m.box(
          [1.69, 1.56 + s * (0.63 - j * 0.036), wall - t * 0.018],
          [1.99 - j * 0.074, 0.016, 0.007],
          c,
        )
        m.box(
          [1.69 + s * (0.99 - j * 0.037), 1.56, wall - t * 0.018],
          [0.015, 1.27 - j * 0.072, 0.007],
          c,
        )
      }
    for (let i = -4; i <= 4; i++)
      for (let j = -2; j <= 2; j++) {
        const u = 1.69 + i * 0.177,
          v = 1.56 + j * 0.186
        m.round(
          [u, v, wall - t * 0.02],
          [0.131, 0.131, 0.01],
          (i + j) % 2 ? '#ab824b' : '#855839',
          [0, 0, 0.785],
        )
        m.round([u, v, wall - t * 0.03], [0.092, 0.092, 0.012], '#47332a', [0, 0, 0.785])
        m.box([u, v, wall - t * 0.04], [0.034, 0.034, 0.01], '#bc9861')
      }
  }
  m.rug(1.87, 5.95, 2.41, 0.91, ['#988e75', '#ab9f86', '#b7a98a'])
}

function fittings(m: Kit) {
  // The little clock sits above the crockery as the camera comes inside.
  m.round([6.894, 2.344, 7.66], [0.089, 0.265, 0.243], '#966333')
  m.ball([6.944, 2.344, 7.66], [0.014, 0.099, 0.099], '#d7d1aa')
  for (const [dy, dz] of [
    [0.064, 0.041],
    [0.018, -0.054],
  ])
    m.beam([6.96, 2.344, 7.66], [6.96, 2.344 + dy, 7.66 + dz], 0.007, dark)
  // A kettle, old stool and enamel basin on the opposite side.
  m.ring([7.38, 1.375, 9.51], 0.088, '#302a26')
  m.beam([7.29, 1.25, 9.51], [7.21, 1.36, 9.51], 0.04, steel, 'metal', true)
  m.cylinder(7.38, 1.382, 9.51, 0.062, 0.021, steel)
  m.cylinder(7.68, 1.239, 9.46, 0.135, 0.012, '#5f6465')
  legs(m, [8.27, 9.5, 0.37, 0.36], 0.4, 0.43)
  m.round([8.27, 0.83, 9.5], [0.4, 0.053, 0.38], cream)
  m.pot(8.27, 0.864, 9.5, 0.14, 0.092, '#f4f0da')
  // A jacket hangs from the brown entrance leaf at 24 s.
  m.beam([6.08, 1.91, 9.14], [6.08, 1.91, 9.03], 0.017, steel)
  for (const s of [-1, 1]) {
    m.round([6.08 + 0.06 * s, 1.5, 9.026], [0.14, 0.79, 0.11], '#335a7a', [0.045, 0.03, s * 0.12])
    m.round([6.08 + 0.158 * s, 1.5, 8.97], [0.124, 0.669, 0.113], '#476a8b', [0.19, 0, s * 0.19])
    m.round([6.08 + 0.134 * s, 1.697, 8.983], [0.126, 0.079, 0.119], '#9d4244', [0.19, 0, s * 0.19])
  }
  for (const r of [0.277, 0.319, 0.354]) m.ring([5.656, 0.425, 10.56], r, '#a95536', [Math.PI / 2, 0, 0])
  // Exposed pipe bends, a small framed picture and one chair by the divan.
  m.box([2.96, 1.998, 11.427], [0.47, 0.337, 0.038], dark)
  m.box([2.96, 1.998, 11.404], [0.403, 0.277, 0.013], '#615348')
  m.box([2.97, 1.99, 11.396], [0.341, 0.24, 0.008], '#3e3933')
  for (const x of [1.36, 2.635]) m.beam([x, 0.63, 11.29], [x, 0.94, 11.29], 0.052, cream, 'metal', true)
  for (const y of [1.2, 1.54]) m.beam([0.41, y, 11.39], [0.41, y, 7.67], 0.03, cream, 'metal', true)
  m.beam([3.27, 1.2, 11.39], [3.27, 2.56, 11.39], 0.031, cream, 'metal', true)
  for (let i = 0; i < 11; i++)
    m.round([0.412, 0.792, 5.38 + i * 0.086], [0.149, 0.459, 0.067], m.shade('#cfc8ae'))
  for (const y of [0.62, 0.98]) m.beam([0.408, y, 4.59], [0.408, y, 7.29], 0.032, cream, 'metal', true)
  for (const [x, z] of [
    [1.61, 7.985],
    [3.81, 6.32],
    [3.81, 5.76],
  ]) {
    const chair = x < 3
    legs(m, [x, z, 0.41, 0.42], 0.4, 0.455)
    m.round([x, 0.855, z], [0.421, 0.049, 0.437], oak)
    m.round([x, 0.897, z], [0.391, 0.052, 0.396], '#644535')
    for (const s of [-1, 1])
      m.box(
        [x + (chair ? 0.177 * s : -0.187), 1.11, z + (chair ? -0.187 : 0.177 * s)],
        [0.035, 0.52, 0.035],
        oak,
      )
    m.round(
      [x - (chair ? 0 : 0.187), 1.267, z - (chair ? 0.187 : 0)],
      [chair ? 0.384 : 0.034, 0.19, chair ? 0.034 : 0.384],
      '#925b3b',
    )
  }
  for (const s of [-1, 1]) {
    m.round([5.07 + s * 0.079, 0.494, 6.07 + s * 0.06], [0.116, 0.1, 0.269], '#392e2a', [0, 0.39 * s, 0])
    m.ball([5.07 + s * 0.097, 0.541, 6.12 + s * 0.06], [0.039, 0.01, 0.063], '#201e1d')
  }
}
export function rooms(m: Kit) {
  fittings(m)
  // 3720, 0–24 s. Kitchen table by the pair of veranda windows.
  table(m, f.dining, '#e0ce9c')
  hutch(m, f.dresser, 1)
  cupboard(m, f.basin, 0.74, '#979d67', -1)
  m.pot(7.38, 1.18, 9.51, 0.107, 0.19, '#3f494a')
  m.cylinder(7.68, 1.207, 9.46, 0.145, 0.053, '#a4a6a4')
  m.rug(8.19, 8.62, 1.66, 0.99, ['#9f874d', '#b3a16d', '#7d5945'])
  // Entry hall, refrigerator and pantry with ladder and shelf boards.
  cupboard(m, f.fridge, 1.78, '#ede8d2', -1)
  m.box([3.83, 1.72, 9.069], [0.57, 0.022, 0.027], '#c5af87')
  m.rug(5.16, 8.62, 2.79, 0.91, ['#655f4d', '#a59776', '#493b34'])
  m.rug(4.92, 5.93, 1.35, 2.84, ['#aa9370', '#b35b4b', '#6d7961'])
  m.rug(4.93, 6.57, 0.94, 1.74, ['#605343', '#aaa082', '#625f58'], 0.433)
  for (let j = 0; j < 4; j++) {
    const y = 0.88 + j * 0.43
    m.box([4.97, y, 11.28], [2.88, 0.046, 0.385], m.shade('#99815d'))
    m.clutter(4.52, y + 0.026, 11.28, 1.77, 0.19, 9)
    m.box([3.63, y, 10.57], [0.305, 0.033, 1.07], '#b8a17d')
  }
  for (const t of [-1, 1])
    m.beam([5.87 + 0.26 * t, 0.4, 10.54], [5.87 + 0.26 * t, 2.92, 11.05], 0.057, '#795c46')
  for (let j = 0; j < 9; j++)
    m.box([5.87, 0.64 + j * 0.26, 10.59 + j * 0.053], [0.54, 0.046, 0.068], '#92765b')
  m.beam([5.21, 3.02, 10.93], [5.21, 2.04, 10.93], 0.015, '#625f4c')
  m.ball([5.21, 1.905, 10.93], [0.147, 0.158, 0.135], '#80546e')
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    const u = 5.21 + 0.144 * Math.sin(a),
      v = 10.93 + 0.138 * Math.cos(a)
    m.beam([5.21, 2.31, 10.93], [u, 1.946, v], 0.009, m.shade('#935975'))
    m.beam([u, 1.946, v], [5.21, 1.749, 10.93], 0.006, '#a27078')
  }
  for (let j = 0; j < 15; j++)
    m.ball(
      [5.21 + (m.random() - 0.5) * 0.21, 1.82 + m.random() * 0.17, 10.85],
      [0.044, 0.045, 0.042],
      m.shade('#af9569'),
    )
  // Cobalt room, 68–85 s. Low green divan and the exposed heating loops.
  const [x, z] = f.bed
  m.box([x, 0.603, z], [2.04, 0.39, 1.05], oak)
  for (const s of [-1, 1]) {
    m.round([x, 0.92, z + s * 0.26], [1.99, 0.28, 0.51], '#82a18b')
    m.box([x + s, 0.816, z], [0.052, 0.84, 1.08], oak)
  }
  for (const y of [0.63, 0.78, 0.94])
    m.beam([1.32, y, 11.29], [2.67, y, 11.29], 0.069, cream, 'metal', true)
  for (const y of [1.2, 1.54]) m.beam([0.41, y, 11.39], [3.29, y, 11.39], 0.033, cream, 'metal', true)
  table(m, f.blueTable, cream)
  m.rug(2.15, 8.89, 1.89, 0.87, ['#975f54', '#aa7873', '#c0937a'])
  table(m, f.hallTable, '#dfcd9c')
  cupboard(m, f.wardrobe, 2, '#643c27', 1)
  bedroom(m)
  // 136–160 s. The lens pans across the two street windows, corner
  // hutch, round table, green sofa and mirrored wardrobe.
  const [gx, gz] = f.greenSofa
  m.box([gx, 0.55, gz], [2.11, 0.24, 0.89], dark)
  m.round([gx, 0.79, gz], [2.09, 0.25, 0.84], '#6a9858')
  m.round([gx, 1.109, gz - 0.322], [2.12, 0.63, 0.198], '#638a4c', [0.16, 0, 0])
  m.round([gx, 0.97, gz - 0.094], [1.98, 0.143, 0.198], '#d5a675')
  for (let j = 0; j < 22; j++)
    m.round([gx - 0.934 + j * 0.089, 0.98, gz - 0.094], [0.027, 0.147, 0.204], cream)
  cupboard(m, f.cabinet, 1.86, '#784a36')
  m.box([1.044, 1.461, 2.53], [0.021, 1.42, 0.645], '#94a29e', 'metal')
  hutch(m, f.tall, 1)
  const [rx, rz] = f.round
  m.cylinder(rx, 0.76, rz, 0.07, 0.73, oak)
  m.cylinder(rx, 1.15, rz, 0.596, 0.061, cream)
  for (let j = 0; j < 54; j++) {
    const a = (Math.PI * 2 * j) / 54
    const h = 0.3 + 0.048 * Math.cos(a * 3)
    const r = 0.592 + Math.sin(a * 11) * 0.018
    m.round(
      [rx + Math.sin(a) * r, 1.177 - h / 2, rz + Math.cos(a) * r],
      [0.089, h, 0.042],
      m.shade('#fcf0df'),
      [0, a, 0],
    )
  }
  m.pot(rx, 1.182, rz, 0.073, 0.187, '#774a31')
  m.rug(3.37, 2.64, 1.81, 2.57, ['#69594f', '#c6b99f', '#976553'])
}
