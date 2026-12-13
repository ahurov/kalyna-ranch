import { followStreet, frontage } from '../terrain/frontage.ts'
import { randomStream } from '../random.ts'
import { BufferGeometry, Color, Float32BufferAttribute } from 'three'

type Point = [number, number, number]

// Approximate off-site landmarks. Positions use the local camera fit for the
// two adjoining yards and the satellite views for more distant roof clusters.
export function neighbours() {
  const random = randomStream(798)
  const weather = randomStream(3726)
  let timberEnd = 0
  const positions: number[] = [],
    uvs: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  function face(color: string, a: Point, b: Point, c: Point, d?: Point) {
    const n = positions.length / 3
    const shade = new Color(color).multiplyScalar(0.85 + 0.25 * random())
    // Project the shared fence grain along hewn logs and up narrow boards.
    const vertical = !timberEnd && Math.abs(c[1] - a[1]) > Math.hypot(c[0] - a[0], c[2] - a[2])
    if (!timberEnd) shade.multiplyScalar(1.55)
    for (const point of d ? [a, b, c, d] : [a, b, c]) {
      if (!timberEnd) {
        const along = point[0] + point[2]
        uvs.push((vertical ? along : point[1]) / 1.53, (vertical ? point[1] : along) / 2.87)
      } else uvs.push(0, 0)
      positions.push(...point)
      colors.push(shade.r, shade.g, shade.b)
    }
    indices.push(n, n + 1, n + 2)
    if (d) indices.push(n, n + 2, n + 3)
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    const a = x - w / 2,
      b = x + w / 2,
      l = z - d / 2,
      r = z + d / 2,
      t = y + h
    face(color, [a, y, l], [a, t, l], [b, t, l], [b, y, l])
    face(color, [b, y, r], [b, t, r], [a, t, r], [a, y, r])
    face(color, [a, y, r], [a, t, r], [a, t, l], [a, y, l])
    face(color, [b, y, l], [b, t, l], [b, t, r], [b, y, r])
    face(color, [a, t, l], [a, t, r], [b, t, r], [b, t, l])
  }

  // IMG_3725–26, older 174 and 181 and the street walk at 35–48 s.
  // The rough-hewn log ends are rounded over but the long faces are flat.
  function logHouse() {
    const x = -23.42,
      side = -20.72,
      front = -13.42,
      back = -3.04
    const eaves = 2.02,
      ridge = 3.72,
      wood = '#514a44'
    const rot = '#302c2c',
      wash = '#b2adaa'
    box(x, -0.24, (front + back) / 2, 5.35, 0.31, back - front, '#645a4c')
    box(x - 2.62, 0.08, -8.23, 0.14, eaves, back - front, rot)
    // The breach reveals a pale inner jamb and a dark room beyond (181).
    // Estimate the doorway width from the sightline at 45.5 s.
    for (const offset of [-1.83, 1.44]) {
      const width = offset < 0 ? 1.57 : 2.3
      for (let i = 0; i < 11; i++) {
        box(
          x + offset,
          0.04 + i * 0.18,
          -9.83,
          width,
          0.176,
          0.1 + weather() * 0.04,
          offset < 0 ? '#847d71' : '#554c45',
        )
      }
    }
    box(x - 1.06, 0.05, -9.86, 0.12, 1.9, 0.21, '#918477')
    box(x - 0.39, 1.71, -9.83, 1.4, 0.21, 0.19, wood)

    // At the torn opening the ends are splintered and almost black.
    function timber(a: number, b: number, i: number, paint: string, z?: number, snapped = false) {
      const y = 0.04 + 0.185 * i
      const skew = (snapped ? 0.145 : 0.059) * (random() - 0.5)
      const slip = snapped ? random() * 0.13 : 0
      const depth = 0.085 + 0.03 * random()
      function point(t: number, out: number, height: number): Point {
        const u = a + t * (b - a),
          h = y + height + skew * t - slip * (1 - t)
        return z === undefined ? [side + out, h, u] : [u, h, z + (z === front ? -out : out)]
      }
      const bevel = 0.012 + weather() * 0.016
      const section = [
        [-0.09, 0],
        [depth - 0.026, 0],
        [depth, bevel],
        [depth, 0.183 - bevel],
        [depth - 0.024, 0.182],
        [-0.09, 0.182],
      ]
      const ends = [0, 1].map((t) =>
        section.map(([o, h]) => point(snapped && t === 0 ? -random() * 0.21 : t, o, h)),
      )
      for (let j = 0; j < section.length; j++) {
        const k = (j + 1) % section.length
        const edge = paint === wash ? '#928579' : wood
        face(j === 2 ? paint : j === 5 ? rot : edge, ends[0][j], ends[1][j], ends[1][k], ends[0][k])
      }
      for (const end of ends) {
        const cap = paint === wash ? '#928578' : wood
        face(cap, end[0], end[1], end[4], end[5])
        face(cap, end[1], end[2], end[3], end[4])
      }
      // Broken, tapered remnants of limewash and bare grain.
      for (let j = 0; j < (b - a) * (z === back ? 1 : 2.8); j++) {
        const span = Math.min(0.8, (0.13 + 0.71 * weather()) / (b - a))
        const t = (1 - span) * weather(),
          h = 0.03 + 0.092 * weather(),
          d = depth + 0.004
        const worn = paint === rot ? '#554f4a' : weather() < 0.5 ? '#74675b' : '#ada89f'
        face(
          worn,
          point(t, d, h),
          point(t + span, d, h + 0.006),
          point(t + span * weather(), d, h + 0.008 + weather() * 0.026),
        )
      }
      if (snapped) {
        const d = depth + 0.006
        for (let j = 0; j < 3; j++) {
          const h = 0.035 + 0.038 * j
          face(rot, point(0, d, h), point(0.29 + random() * 0.6, d, h + 0.014), point(0, d, h + 0.04))
          face(wood, point(0, d, h), point(-0.13 - random() * 0.24, d, h + 0.02), point(0, d, h + 0.035))
        }
      }
    }

    for (const z of [front, back]) {
      const near = z === front
      const color = near ? wash : '#777169'
      for (let i = 0; i < 11; i++) {
        const left = x - 2.8 + 0.04 * random(),
          right = side + 0.15 - 0.04 * random()
        if (near && i >= 3 && i < 9) {
          timber(left, x - 1.99, i, color, z)
          timber(x - 1.13, x + 0.85, i, color, z)
          timber(x + 1.71, right, i, color, z)
        } else timber(left, right, i, color, z)
      }
      // Vertical gable boarding, with uneven gaps under the ridge.
      for (let j = -15; j < 15; j++) {
        const u = j * 0.18,
          v = u + 0.176
        const top = (s: number) => ridge - Math.abs(s) * 0.6 - random() * 0.09
        face('#383738', [x + u, 2, z], [x + v, 2, z], [x + v, top(v), z], [x + u, top(u), z])
      }
      box(x, 1.98, z, 5.65, 0.13, 0.26, rot)
    }
    for (const dx of [-1.56, 1.28]) {
      const cx = x + dx
      for (const h of [0.56, 1.71]) box(cx, h, front, 1.06, 0.08, 0.31, '#918679')
      for (const d of [-0.43, 0, 0.43]) box(cx + d, 0.6, front, 0.061, 1.11, 0.15, wood)
      box(cx, 1.18, front, 0.86, 0.05, 0.09, wood)
      if (dx > 0) {
        for (let i = -2; i <= 2; i++) {
          const a = cx + i * 0.16 - 0.08
          face(
            '#817f7c',
            [a, 0.61, front - 0.08],
            [a + 0.15, 0.61, front - 0.08],
            [a + 0.22, 1.67, front - 0.09],
            [a + 0.07, 1.67, front - 0.09],
          )
        }
      }
    }

    // In 3773 at 45.5 s the whitewashed corner is missing two
    // courses at ground level. The lintel still spans the breach.
    for (let i = 0; i < 11; i++) {
      if (i > 1) timber(front, -12.62, i, i === 2 ? wood : '#a29a96')
      if (i < 9) {
        const breakAt = -10.59 - random() * 0.44
        timber(breakAt, -9.83, i, i === 3 || i === 5 || i === 7 ? rot : '#807977', undefined, true)
      } else {
        timber(-12.62, -11.84 + random() * 0.24, i, '#858180')
        timber(-11.68, -9.83, i, '#635b56', undefined, true)
      }
      if (i < 10) timber(-9.83, -8, i, i < 2 ? wood : '#9d9084')
      if (i < 8 && i !== 6) timber(-6.65, -4.1 + random() * 0.25, i, '#887b70')
    }
    for (const z of [front, -12.62, -9.83, -8, -6.65, -4.11, back]) {
      box(side, 0, z, 0.235, eaves, 0.108, z <= -12.62 ? '#a49a92' : '#746860')
    }
    timber(-12.62, -10.94, 8, '#8a8580')
    // The wall plate has snapped where the roof is caving in.
    box(side, 1.89, -12.25, 0.24, 0.15, 2.56, rot)
    box(side, 1.87, -6.13, 0.24, 0.15, 6.28, rot)
    for (const [z, loose] of [
      [-10.97, -10.23],
      [-9.27, -10.03],
    ]) {
      face(
        wood,
        [side + 0.12, 2, z],
        [side + 0.12, 1.77, loose],
        [side + 0.12, 1.67, loose],
        [side + 0.12, 1.87, z],
      )
    }
    // The dark interior is visible through both gaps. A broken board
    // leans across the torn blue sheeting, as in older photo 181.
    box(x, 1.93, -8.23, 4.68, 0.07, 10.38, rot)
    for (const z of [-12.46, -10.81, -7.76, -5.17]) {
      box(x, 1.82, z, 5.56, 0.12, 0.16, rot)
    }

    // Blue sheet folded back around a torn opening and loose planks.
    box(side - 0.18, 0.05, -7.32, 0.07, 0.55, 1.39, '#323d42')
    for (let i = 0; i < 8; i++) {
      const a = -8 + i * 0.17,
        d = side - 0.17 + 0.055 * (i % 2)
      const low = 1.48 - 0.86 * Math.pow((i - 3.5) / 3.5, 4)
      face(
        '#213351',
        [d, 1.92, a],
        [d - 0.02, 1.92, a + 0.18],
        [d, low - 0.12 * random(), a + 0.18],
        [d + 0.05, low, a],
      )
    }
    for (const [z, dx, h] of [
      [-8, -0.08, 1.3],
      [-5.16, 0.26, 1.55],
    ]) {
      face(
        '#73695e',
        [side + dx, 0.04, z],
        [side + dx, 0.04, z + 0.26],
        [side + 0.09, h, z + 1.02],
        [side + 0.09, h, z + 0.81],
      )
    }

    // Fallen sections of sill and cladding below the splintered ends.
    for (let j = 0; j < 7; j++) {
      const u = side + 0.32 - 0.15 * j,
        z = -12.5 + weather() * 0.92
      const h = 0.14 + weather() * 0.4,
        w = 0.07 + weather() * 0.095
      face(
        j % 3 ? '#56483e' : '#867c6d',
        [u, 0, z],
        [u, w, z],
        [u - 0.21, h + w, -10.42],
        [u - 0.21, h, -10.42],
      )
    }
    timberEnd = indices.length

    // Corrugated sheets have fallen through in a diagonal swath from
    // the ridge above the front gable down to the missing wall. Indices
    // count half-waves along Z, starting at the road end.
    function missing(row: number, rib: number) {
      if (row === 0) return (rib >= 2 && rib < 19) || (rib >= 54 && rib < 61)
      if (row === 1) return (rib >= 15 && rib < 43) || (rib >= 49 && rib < 55)
      return (rib >= 34 && rib < 58) || (rib >= 91 && rib < 96)
    }
    for (const sign of [-1, 1]) {
      const start = front - 0.3,
        pitch = 0.845
      function slope(u: number, z: number, lift = 0): Point {
        const t = (z - start) / pitch
        const sag = 0.105 * Math.sin(t * 0.24) + 0.035 * Math.sin(t * 1.42)
        const dip = sign > 0 ? 0.21 * u * Math.exp(-0.48 * (t - 4.3) ** 2) : 0
        return [x + sign * u * 3.06, ridge - 1.81 * u - sag - dip + lift, z]
      }
      for (let i = 0; i <= 13; i++) {
        const z = start + i * pitch
        const end = sign > 0 && i === 4 ? 0.62 : 1
        face(
          wood,
          slope(0, z, -0.09),
          slope(end, z, -0.09),
          slope(end, z + 0.085, -0.09),
          slope(0, z + 0.085, -0.09),
        )
        face(rot, slope(0, z, -0.09), slope(end, z, -0.09), slope(end, z, -0.22), slope(0, z, -0.22))
        if (i === 13) break
        for (let row = 1; row < 8; row++) {
          if (sign > 0 && ((row === 5 && i === 2) || (row >= 6 && (i === 3 || i === 4)))) continue
          const u = row / 8 + 0.012 * Math.sin(i + row)
          const v = row / 8 + 0.012 * Math.sin(i + row + 1)
          const lath = row % 3 === 1 ? '#736d67' : '#5d5650'
          face(
            lath,
            slope(u, z, -0.05),
            slope(u + 0.021, z, -0.05),
            slope(v + 0.021, z + pitch, -0.05),
            slope(v, z + pitch, -0.05),
          )
          face(
            wood,
            slope(u + 0.021, z, -0.05),
            slope(u + 0.021, z, -0.098),
            slope(v + 0.021, z + pitch, -0.098),
            slope(v + 0.021, z + pitch, -0.05),
          )
        }
        for (let k = 0; k < 3; k++) {
          const u = k / 3,
            v = u + 0.35 + 0.026 * (random() - 0.5)
          const bend = (i < 5 ? 0.13 : 0.062) * (random() - 0.5)
          const lift = 0.028 * (2 - k)
          const slate = random() < 0.5 ? '#494846' : '#414143'
          const moss = random() < 0.5 ? '#393d2b' : '#454735'
          for (let j = 0; j < 12; j++) {
            const rib = i * 12 + j
            const a = z + (j * pitch) / 12,
              b = a + pitch / 12
            const offset = j % 2 ? 0.026 : 0
            const broken = sign > 0 && missing(k, rib)
            if (broken && (k === 0 || random() < 0.46)) continue
            const torn = sign > 0 && (broken || missing(k, rib - 1) || missing(k, rib + 1))
            const edge = broken ? u + 0.095 * random() : v
            const left = edge - (torn && !broken ? 0.16 * random() : 0)
            const right = edge - (torn && !broken ? 0.16 * random() : 0)
            const drop = torn ? bend - 0.14 * random() : bend
            // Irregular bands of moss and exposed grey cement run across
            // the corrugations, breaking up the rectangular sheet edges.
            const line = 0.52 + 0.26 * Math.sin(0.34 * rib + 2 * k) + 0.14 * random()
            const split = Math.min(left, right) - u
            const t = u + line * split
            const mid = lift + drop * line
            const cap = Math.sin(0.17 * rib + k) > 0.14 ? moss : slate
            const foot = Math.cos(0.34 * rib + k) > 0.02 ? moss : slate
            face(
              cap,
              slope(u, a, lift + offset),
              slope(t, a, mid + offset),
              slope(t, b, mid + 0.026 - offset),
              slope(u, b, lift + 0.026 - offset),
            )
            face(
              foot,
              slope(t, a, mid + offset),
              slope(left, a, lift + drop + offset),
              slope(right, b, lift + drop + 0.026 - offset),
              slope(t, b, mid + 0.026 - offset),
            )
          }
        }
        if (i > 1) {
          face(
            '#555450',
            slope(0, z, 0.095),
            slope(0.043, z, 0.091),
            slope(0.043, z + pitch, 0.091),
            slope(0, z + pitch, 0.095),
          )
        }
      }
    }
  }

  function roof(
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    rise: number,
    color: string,
    gable?: string,
  ) {
    const half = w / 2 + 0.31,
      end = d / 2 + 0.33
    const hip = Math.min(half * 0.83, end * 0.75)
    const peak = y + rise
    const a: Point = [x - half, y, z - end],
      b: Point = [x + half, y, z - end]
    const c: Point = [x + half, y, z + end],
      e: Point = [x - half, y, z + end]
    const p: Point = [x, peak, z - end + hip],
      q: Point = [x, peak, z + end - (gable ? 0 : hip)]
    box(x, y - 0.13, z, half * 2, 0.15, end * 2, '#574f49')
    face(color, a, p, b)
    face(color, a, e, q, p)
    face(color, b, p, q, c)
    face(gable ?? color, c, q, e)
    box(x, peak - 0.044, (p[2] + q[2]) / 2, 0.17, 0.096, q[2] - p[2], color)
    if (!gable) return
    const metal = w > 6 ? '#a39494' : '#767574'
    for (let t = z - end + 0.17; t < q[2] - 0.04; t += 0.34) {
      const u = Math.max(0, (p[2] - t) / hip)
      const high = peak - rise * u + 0.027
      face(
        metal,
        [x - half * u, high, t],
        [x - half, y + 0.027, t],
        [x - half, y + 0.027, t + 0.031],
        [x - half * u, high, t + 0.031],
      )
    }
    for (const sign of [-1, 1]) {
      const edge = x + half * sign
      face(
        metal,
        [x, peak + 0.04, p[2]],
        [edge, y + 0.04, z - end],
        [edge, y + 0.04, z - end + 0.12],
        [x, peak + 0.04, p[2] + 0.12],
      )
      face('#594d47', [x, peak, q[2]], [edge, y, q[2]], [edge, y - 0.12, q[2]], [x, peak - 0.12, q[2]])
    }
    for (let i = -13; i < 13; i++) {
      const a = x + (i * half) / 13,
        b = a + half / 13 - 0.013
      const top = peak - (rise * Math.max(Math.abs(i), Math.abs(i + 1))) / 13
      if (top > y)
        face(
          gable,
          [a, y, q[2] + 0.018],
          [b, y, q[2] + 0.018],
          [b, top, q[2] + 0.018],
          [a, top, q[2] + 0.018],
        )
    }
    box(x, y + 0.24, z + end, 0.75, 0.96, 0.09, '#69594e')
    box(x, y + 0.29, z + end, 0.61, 0.84, 0.11, '#433c37')
    box(x, y + 0.29, z + end, 0.036, 0.84, 0.13, '#796858')
  }

  // IMG_3757–60, 3773 at 153 s and the look back in 3803 at 243 s.
  function westYard() {
    box(43, -0.15, 14, 8, 3.06, 11.4, '#c5cac6')
    box(43, 0, 8.3, 8, 2.9, 0.1, '#c69780')
    box(43, -0.12, 14, 8.15, 0.52, 11.55, '#786f67')
    roof(43, 14, 8, 11.4, 2.97, 2.35, '#907980', '#80716b')
    box(44.1, 4.24, 14.3, 0.41, 1.48, 0.61, '#986f5d')
    box(44.1, 5.67, 14.3, 0.49, 0.12, 0.69, '#585551')
    for (const x of [39.17, 46.83]) box(x, 0.4, 8.26, 0.36, 2.44, 0.09, '#dedbd0')
    for (const x of [41.1, 44.7]) {
      box(x, 0.74, 8.21, 1.51, 1.78, 0.14, '#678693')
      box(x, 2.5, 8.15, 1.69, 0.095, 0.2, '#849da6')
      box(x, 0.76, 8.11, 1.54, 0.074, 0.27, '#c3c6bf')
      box(x, 0.8, 8.2, 1.34, 1.63, 0.13, '#ece9de')
      box(x, 0.91, 8.12, 1.11, 1.4, 0.05, '#505655')
      box(x, 0.91, 8.08, 0.06, 1.4, 0.04, '#ece9de')
      box(x, 1.95, 8.08, 1.15, 0.06, 0.04, '#ece9de')
    }
    for (const z of [10.7, 14.1, 18]) {
      box(38.96, 0.92, z, 0.12, 1.37, 0.86, '#e5e3d8')
      box(38.86, 1, z, 0.1, 1.2, 0.7, '#656c68')
      box(38.8, 0.99, z, 0.034, 1.22, 0.045, '#dedacf')
      box(38.8, 1.83, z, 0.034, 0.05, 0.71, '#dedacf')
      box(38.88, 0.9, z, 0.29, 0.07, 1, '#bebbb0')
    }
    box(39, 0, 11.7, 0.17, 2.84, 0.11, '#626365')
    box(37.9, -0.09, 16.3, 2.25, 2.43, 4.4, '#acaaa0')
    face('#955a68', [36.43, 2.26, 14], [39.08, 2.77, 14], [39.08, 2.77, 18.7], [36.43, 2.26, 18.7])
    for (const end of [14.1, 18.5]) {
      face('#acaaa0', [36.78, 2.33, end], [39, 2.33, end], [39, 2.75, end])
    }
    box(36.45, 2.15, 16.35, 0.05, 0.12, 4.7, '#67464e')
    box(36.73, 0.06, 17, 0.15, 2.04, 1.08, '#605e58')
    for (let j = 0; j < 7; j++) {
      box(36.65, 0.11, 16.55 + j * 0.15, 0.035, 1.94, 0.14, '#885664')
    }
    box(39.5, -0.12, 26.7, 5.6, 2.51, 8.6, '#d0cfc3')
    box(39.5, -0.13, 26.7, 5.66, 0.46, 8.66, '#827a6e')
    roof(39.5, 26.7, 5.6, 8.6, 2.47, 1.85, '#565553', '#9e9178')
    box(36.68, 0, 24.8, 0.13, 2.05, 1.43, '#766961')
    for (let j = 0; j < 10; j++) {
      box(36.61, 0.06, 24.17 + 0.14 * j, 0.034, 1.94, 0.132, '#89796b')
    }
    for (const y of [0.34, 1.66]) box(36.57, y, 24.8, 0.052, 0.094, 1.39, '#615649')
    for (const z of [27.1, 29.2]) {
      box(36.67, 1.18, z, 0.1, 0.66, 0.72, '#71736b')
      box(36.61, 1.18, z, 0.04, 0.66, 0.041, '#b5b1a2')
      box(36.6, 1.12, z, 0.16, 0.068, 0.87, '#b5b1a2')
    }
  }

  logHouse()
  westYard()

  function pickets(start: number, end: number, z: number, paint: string) {
    const count = Math.ceil((end - start) / 2.5),
      width = (end - start) / count
    for (let i = 0; i <= count; i++) {
      const x = start + width * i
      box(x, -0.09, z, 0.13, 1.54 + random() * 0.12, 0.13, '#736851')
      if (i === count) break
      for (const y of [0.32, 1.04]) box(x + width / 2, y, z, width, 0.085, 0.06, '#655f52')
      for (let j = 0; j < 15; j++) {
        if (random() < 0.04) continue
        const left = x + (width * j) / 15,
          right = left + 0.1 + random() * 0.019
        const h = 1.23 + 0.14 * random() + 0.07 * Math.sin(left)
        const lean = 0.075 * (random() - 0.5) + 0.08 * Math.sin(1.3 * left)
        const p = z - 0.041,
          skew = 0.056 * (random() - 0.5)
        const worn = random() < 0.19 ? '#847b6e' : paint
        face(worn, [left, 0.05, p], [right, 0.05, p], [right + lean, h, p], [left + lean, h + skew, p])
        if (left < 40) {
          face(
            worn,
            [right, 0.05, p],
            [right, 0.05, p + 0.02],
            [right + lean, h, p + 0.02],
            [right + lean, h, p],
          )
          const t = 0.28 * random()
          face(
            '#575345',
            [left, 0.05, p - 0.003],
            [right, 0.05, p - 0.003],
            [left + lean * t + 0.04, 0.05 + t * h, p - 0.003],
          )
        }
      }
    }
  }

  // October 13 at 457–459 and 544 s. The neighbour's sheet fence
  // meets the last picket, with a narrow concrete toe along the lane.
  // Retain the estimated vehicle entrance beyond the overhanging crown.
  const west = { approx: true, start: 21.48, end: 34, z: frontage.gateZ, bays: 5, ribsPerBay: 15 }
  const span = (west.end - west.start) / west.bays
  for (let i = 0; i <= west.bays; i++) {
    const x = west.start + span * i
    box(x + (i === 0 ? 0.06 : 0), -0.05, west.z + 0.102, 0.075, 1.9, 0.075, '#82786c')
    if (i === west.bays) break
    box(x + span / 2, -0.09, west.z + 0.04, span - 0.004, 0.175, 0.16, '#8f8676')
    // The pale lower rail is visible through the tear. Both rails
    // and the unpainted reverse are visible from the pen in photo 157.
    for (const y of [0.39, 1.51]) {
      box(x + span / 2, y, west.z + 0.038, span, 0.075, 0.054, '#c5bda1')
    }
  }
  pickets(38.3, 61, west.z, '#747662')
  for (const x of [35.08, 37.22]) {
    box(x, 0.07, west.z, 2.12, 1.41, 0.07, '#537463')
    for (let j = -6; j <= 6; j++) {
      box(x + j * 0.16, 0.16, west.z - 0.04, 0.022, 1.24, 0.022, '#476655')
    }
    for (const dx of [-1.03, 1.03]) box(x + dx, 0.08, west.z, 0.048, 1.4, 0.11, '#524e41')
    for (const y of [0.12, 1.42]) box(x, y, west.z, 2.12, 0.054, 0.1, '#446658')
  }
  box(36.15, 0.7, west.z - 0.07, 0.36, 0.054, 0.036, '#6e5345')
  pickets(43, 56, 23.6, '#847966')
  pickets(33, 45, 32.5, '#736558')
  pickets(64, 99, -16.2, '#796e60')

  // The remaining roof clusters follow site.png, including the long driveway
  // to the two coloured roofs well behind the row of roadside houses.
  for (const [x, z, w, d, wall, paint] of [
    [68, 0, 7.4, 10.1, '#c7b398', '#66655e'],
    [75, 22, 5.1, 9, '#a08b76', '#787875'],
    [83, 14, 6.7, 10.8, '#c7b8a0', '#766762'],
    [106, 3, 8, 12, '#b5a396', '#77665e'],
    [-110, 85, 12.3, 13.2, '#c6b9a2', '#58575c'],
    [-124, 85, 6.8, 11.3, '#b9a995', '#975150'],
    [-120, 101, 5, 17.6, '#a8a49b', '#828683'],
    [-125, -4, 7.4, 13.4, '#b5a28d', '#67615d'],
    [-171, 6, 12.1, 9.7, '#c5b89f', '#b6b5ab'],
    [-195, 4, 8.2, 10.2, '#c0b098', '#74736e'],
    [-212, 10, 5.7, 11.3, '#928372', '#776760'],
  ] as const) {
    const h = w < 6 ? 2.35 : 3
    box(x, -0.23, z, w, h + 0.23, d, wall)
    roof(x, z, w, d, h, w * 0.3, paint)
    if (w < 6) continue
    for (const side of [-1, 1]) {
      const cx = x + side * w * 0.24,
        cz = z - d / 2
      box(cx, 0.76, cz, 1.45, 1.64, 0.1, '#d7d4c0')
      box(cx, 0.87, cz, 1.23, 1.43, 0.13, '#414b4b')
    }
  }
  // October 13 at 478 and 544 s. The first two sheets buckle out
  // towards the verge. Trace the jagged opening at each rib and keep
  // the crushed remnant attached to the foot of the first sheet.
  const metalStart = indices.length
  const pitch = span / west.ribsPerBay
  const torn = [0.82, 0.78, 0.8, 0.74, 0.8, 0.77, 0.95, 0.84, 0.88, 0.91, 0.97, 1.07, 1.12, 1.08, 0.93]
  const remnant = [0.75, 0.68, 0.57, 0.49, 0.47, 0.5, 0.45, 0.48]
  const profile = [
    [0, 0],
    [0.72, 0],
    [0.79, -0.02],
    [0.93, -0.02],
  ]
  function edge(i: number) {
    const rib = Math.floor(i / profile.length)
    const [offset, depth] = profile[i % profile.length]
    const u = rib + offset
    const x = west.start + u * pitch
    const curl = Math.max(0, 1 - u / west.ribsPerBay)
    const top = 1.94 - 0.09 * curl ** 4 - 0.35 * Math.max(0, 1 - Math.abs(u - 38) / 1.3)
    const point = (y: number, bend = 0): Point => [x + 0.028 * curl ** 2 * y, y, west.z + depth - bend]
    const lip = (heights: number[]) =>
      point(
        heights[Math.min(rib, heights.length - 1)] + 0.068 * (weather() - 0.5),
        0.012 + 0.12 * curl * Math.min(1, u * 0.5) * weather(),
      )
    return {
      foot: point(0.115),
      low: lip(remnant),
      high: lip(torn),
      head: point(top, 0.014 * curl ** 2),
    }
  }
  // Opposite winding gives the red paint and pale backing their own
  // normals without spacing the surfaces apart.
  function sheet(a: Point, b: Point, c: Point, d: Point) {
    face('#ab514f', a, b, c, d)
    face('#bcbdba', a, d, c, b)
  }
  let a = edge(0)
  for (let i = 0; i < west.bays * west.ribsPerBay * profile.length; i++) {
    const b = edge(i + 1)
    if (i < (remnant.length - 1) * profile.length) sheet(a.foot, a.low, b.low, b.foot)
    if (i < (torn.length - 1) * profile.length) sheet(a.high, a.head, b.head, b.high)
    else sheet(a.foot, a.head, b.head, b.foot)
    a = b
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  geometry.addGroup(0, timberEnd, 0)
  geometry.addGroup(timberEnd, metalStart - timberEnd, 1)
  geometry.addGroup(metalStart, indices.length - metalStart, 2)
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.userData.approx = true
  return followStreet(geometry)
}
