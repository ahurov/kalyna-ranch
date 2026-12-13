import { openLeaf, partitions, spans, type Axis } from './plan.ts'
import type { Kit } from './kit.ts'

export const lamps = [
  [8.04, 2.24, 8.14],
  [5.18, 2.65, 8.72],
  [4.88, 2.67, 10.64],
  [1.78, 2.56, 9.24],
  [4.92, 2.66, 5.85],
  [1.8, 2.65, 5.87],
  [3.51, 2.6, 2.33],
  [17.31, 2.12, 10.56],
] as const

export function shell(m: Kit) {
  const paint = '#dfd9c7',
    wood = '#714035'
  function slab(
    x: number,
    z: number,
    w: number,
    d: number,
    floor: number,
    ceiling: number,
    color: string,
  ) {
    m.box([x, ceiling + 0.03, z], [w, 0.06, d], x > 12 ? '#33717e' : '#eee9db')
    m.box([x, floor - 0.063, z], [w, 0.092, d], '#443029')
    if (x > 12) {
      m.box([x, floor - 0.01, z], [w, 0.02, d], '#665446', 'stone')
      return
    }
    const n = Math.ceil(d / 0.143)
    for (let i = 0; i < n; i++)
      m.box(
        [x, floor - 0.01, z - d / 2 + (d * (i + 0.5)) / n],
        [w, 0.02, d / n - 0.002],
        m.shade(color, 0.24),
        'painted',
      )
  }
  slab(3.4, 5.9, 6.48, 11.5, 0.4, 3.03, '#8b4738')
  slab(7.94, 9.2, 2.43, 4.94, 0.4, 2.59, '#94785a')
  slab(17.38, 10.52, 4.95, 3.26, 0.1, 2.4, '#604736')

  function plane(axis: Axis, line: number) {
    return (u: number, y: number, w: number, h: number, d: number, c: string, out = 0) =>
      axis === 'x' ? m.box([u, y, line + out], [w, h, d], c) : m.box([line + out, y, u], [d, h, w], c)
  }
  function wall(axis: Axis, k: number, a: number, b: number, low: number, high: number, thick: number) {
    const box = plane(axis, k),
      u = (a + b) / 2
    box(u, (low + high) / 2, b - a, high - low, thick, paint)
    box(u, low + 0.044, b - a, 0.088, thick + 0.031, '#794939')
    box(u, high - 0.04, b - a, 0.078, thick + 0.04, '#eee7d6')
    box(u, high - 0.09, b - a, 0.023, thick + 0.025, '#cac2ae')
  }
  for (const run of partitions) {
    const [axis, k, , , door, width = 1] = run
    const top = k === 9.89 ? 2.59 : 3.04
    for (const [a, b] of spans(run)) wall(axis, k, a, b, 0.4, top, 0.116)
    if (door === undefined) continue
    const box = plane(axis, k)
    const color = k === 6.72 || k === 9.85 ? wood : '#f4eddd'
    box(door, (2.44 + top) / 2, width, top - 2.44, 0.116, paint)
    for (const s of [-1, 1]) {
      box(door + s * (width / 2 - 0.017), 1.42, 0.058, 2.04, 0.15, color)
      for (const r of [-1, 1])
        box(door + s * (width / 2 + 0.017), 1.43, 0.089, 2.09, 0.028, color, r * 0.081)
    }
    box(door, 2.435, width + 0.13, 0.091, 0.184, color)
    box(door, 0.423, width, 0.046, 0.168, wood)
    // Park the open leaves against the reveals on the far side of each threshold.
    const {
      leaf: [direction, hinge],
      side,
      center,
    } = openLeaf(run)!
    const leaf = plane(direction, hinge)
    leaf(center, 1.424, width - 0.1, 1.94, 0.04, color)
    for (const sign of [-1, 1]) {
      for (const h of [0.92, 1.91]) {
        leaf(center, h, width - 0.24, 0.78, 0.022, color, sign * 0.026)
        for (const t of [-1, 1])
          leaf(center + t * (width / 2 - 0.135), h, 0.023, 0.78, 0.015, '#b8a78a', sign * 0.04)
      }
      leaf(center + side * 0.31, 1.38, 0.09, 0.165, 0.018, '#997e51', sign * 0.032)
      leaf(center + side * 0.29, 1.39, 0.15, 0.031, 0.03, '#665040', sign * 0.08)
    }
  }
  for (const [a, b] of [
    [6.75, 8.18],
    [9.22, 9.87],
  ])
    wall('z', 6.819, a, b, 0.4, 2.59, 0.035)
  plane('z', 6.819)(8.7, 2.515, 1.04, 0.15, 0.033, paint)
  // Whitewashed lining. The two door returns have to remain clear.
  for (const [k, a, b] of [
    [0.245, 0.22, 11.55],
    [6.55, 0.22, 8.18],
    [6.55, 9.22, 11.55],
  ])
    wall('z', k, a, b, 0.4, 3.04, 0.105)
  for (const k of [0.25, 11.55]) wall('x', k, 0.2, 6.67, 0.4, 3.04, 0.106)
  wall('x', 6.85, 6.76, 9.15, 0.4, 2.59, 0.1)
  for (const [a, b] of [
    [6.84, 8.19],
    [9.21, 9.88],
  ])
    wall('z', 9.1, a, b, 0.4, 2.59, 0.1)
  for (const k of [9.01, 12.2]) wall('x', k, 14.96, 19.78, 0.1, 2.4, 0.085)
  wall('z', 19.72, 9, 12.24, 0.1, 2.4, 0.09)
  for (const [a, b] of [
    [9, 10.3],
    [11.32, 12.24],
  ])
    wall('z', 15.02, a, b, 0.1, 2.4, 0.085)
  // The cobalt dado wraps the rear room, including both sides of its doorway.
  for (const [k, a, b] of [
    [0.31, 7.6, 11.49],
    [3.32, 7.6, 8.2],
    [3.32, 9.2, 11.49],
  ])
    plane('z', k)((a + b) / 2, 1.04, b - a, 1.15, 0.02, '#365e99')
  for (const k of [7.61, 11.48]) plane('x', k)(1.81, 1.04, 3.04, 1.15, 0.02, '#335998')
  for (let j = 0; j < 13; j++)
    plane('x', 11.48)(4.95, 0.5 + j * 0.2, 2.95, 0.195, 0.038, m.shade('#e2d8bf'))
  // Pairs of sashes behind softly folded curtains. Angle the daylight
  // through the same openings as the exterior window surrounds.
  function window(
    axis: Axis,
    k: number,
    dir: number,
    u: number,
    w = 1.04,
    base = 1.085,
    h = 1.3,
    blue = false,
    stripes = false,
  ) {
    const box = plane(axis, k),
      mid = base + h / 2
    const frame = blue ? '#345384' : '#e6e1d5'
    box(u, mid, w + 0.13, h + 0.13, 0.05, frame)
    for (let i = 0; i < 2; i++) {
      const v = u + ((i - 0.5) * w) / 2
      const pos: [number, number, number] =
        axis === 'x' ? [v, mid, k + dir * 0.035] : [k + dir * 0.035, mid, v]
      m.box(
        pos,
        axis === 'x' ? [w / 2 - 0.048, h - 0.032, 0.014] : [0.014, h - 0.032, w / 2 - 0.048],
        blue ? '#54759d' : '#c2d3e5',
        'glass',
      )
    }
    box(u, base - 0.024, w + 0.24, 0.063, 0.24, frame, dir * 0.058)
    if (blue) {
      if (h > 1) box(u, mid - 0.24, w, 0.035, 0.03, frame, dir * 0.05)
      box(u, mid + 0.1, w, 0.042, 0.03, frame, dir * 0.05)
      return
    }
    const top = base + h + 0.145
    box(u, top + 0.035, w + 0.52, 0.051, 0.066, '#806550', dir * 0.11)
    for (let j = 0; j < 58; j++) {
      const v = u + ((j - 28.5) * (w + 0.22)) / 58
      const out = dir * (0.166 + 0.03 * Math.sin(j * 0.95))
      const drop = top - 0.69 + 0.027 * Math.sin(j * 0.42)
      const tint = m.shade('#f7edd4', 0.21)
      const p: [number, number, number] =
        axis === 'x' ? [v, top - drop / 2, k + out] : [k + out, top - drop / 2, v]
      const size: [number, number, number] =
        axis === 'x' ? [(w + 0.23) / 58, drop, 0.021] : [0.021, drop, (w + 0.23) / 58]
      m.box(p, size, tint, 'sheer')
      for (let row = 0; row < (stripes ? 6 : 2); row++)
        box(
          v,
          top - drop + 0.08 + row * (stripes ? 0.295 : 0.056),
          0.022,
          stripes ? 0.085 : 0.012,
          0.025,
          stripes ? (row % 2 ? '#d49b56' : '#b77457') : '#eedebc',
          out,
        )
    }
  }
  for (const u of [2.02, 4.78]) window('x', 0.316, 1, u)
  for (const u of [1.47, 3.18, 5.8]) window('z', 6.47, -1, u)
  window('z', 0.31, 1, 5.71, 1.04, 1.08, 1.31, false, true)
  window('x', 11.45, -1, 1.99)
  window('x', 6.92, 1, 8.39, 1.05, 1, 1.28)
  window('z', 9.04, -1, 7.55, 0.97, 1, 1.28)
  for (const u of [16.4, 18.2]) window('x', 9.075, 1, u, 0.67, 0.91, 1.12, true)
  window('z', 15.08, 1, 9.47, 0.77, 1.38, 0.43, true)
  lamps.forEach(([x, y, z], i) => {
    const ceiling = i === 0 ? 2.59 : i === 7 ? 2.4 : 3.03
    m.beam([x, ceiling, z], [x, y, z], 0.012, '#635649', 'trim', true)
    m.cylinder(x, ceiling - 0.015, z, 0.08, 0.025, '#dbd3c4')
    for (let j = 0; j < (i === 6 ? 4 : 1); j++) {
      const u = x + (i === 6 ? 0.29 * Math.sin(j * 1.57) : 0),
        v = z + (i === 6 ? 0.29 * Math.cos(j * 1.57) : 0)
      if (i === 6) m.beam([x, y - 0.1, z], [u, y, v], 0.022, '#956a36', 'metal', true)
      m.cylinder(u, y, v, 0.034, 0.077, '#6b5032')
      m.ball([u, y - 0.08, v], [0.053, 0.074, 0.053], '#ffebb5', 'windowCap')
      if (i === 6 || i === 5) m.cylinder(u, y - 0.045, v, 0.117, 0.112, '#f0d5a1', 'windowCap')
    }
  })
}
