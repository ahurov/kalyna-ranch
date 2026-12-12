import { streetGrade } from '../terrain/frontage.ts'
import { roadSkew } from '../terrain/context.ts'
import { Color, Vector3 } from 'three'
import { Batch, Builder } from '../house/batch.ts'
import { randomStream } from '../random.ts'

// Estimated from the divided road in site.png, the embankment in photo_175
// and the view past the birch in IMG_3736 / IMG_3773 at 141.5 seconds.
// Keep stations local to the straight road so all layers can be aligned together.
const extent = 450
const wallZ = -28.5
const grade = 1.05

// Sweep a cross section along X. Positive depth runs away from the lane.
// Vary the vertex colours along each strip, keeping the texture scale in metres.
type Section = [depth: number, height: number, tint: string]

function strip(
  batch: Batch,
  left: number,
  right: number,
  section: Section[],
  step: number,
  variation = 0,
) {
  const random = randomStream(Math.round((left + section[0][0]) * 971))
  const n = section.length
  const count = Math.ceil((right - left) / step)
  for (let i = 0; i <= count; i++) {
    const x = left + ((right - left) * i) / count
    for (let j = 0; j < n; j++) {
      const [depth, y, shade] = section[j]
      const tint = new Color(shade).multiplyScalar(1 + variation * (random() - 0.5))
      const k = batch.vertex(new Vector3(x, y, -depth), tint, x, depth + y)
      if (i && j) batch.quad(k - n - 1, k - 1, k, k - n)
    }
  }
}

function pavement(model: Builder) {
  const ground = model.batch('stone')
  const paint = model.batch('painted')
  const asphalt = '#636260'
  const tyre = '#575655'
  const edge = '#807e77'
  const white = '#ddddd1'
  for (const side of [1, -1]) {
    // Offset from the outside shoulder towards the central reservation.
    const depth = (u: number) => (side === 1 ? 30 : 54.5) + side * u
    const section: Section[] = [
      [0, grade, edge],
      [0.35, grade, '#74736e'],
      [2, grade, asphalt],
    ]
    for (const lane of [2, 5.75]) {
      for (const offset of [1, 2.75]) {
        section.push(
          [lane + offset - 0.4, grade, asphalt],
          [lane + offset, grade, tyre],
          [lane + offset + 0.4, grade, asphalt],
        )
      }
    }
    section.push([9.5, grade, asphalt], [10.5, grade, edge])
    for (const point of section) point[0] = depth(point[0])
    strip(ground, -extent, extent, side === 1 ? section : section.reverse(), 12, 0.16)

    function stripe(u: number, x: number, length: number, width: number) {
      const z = depth(u)
      strip(
        paint,
        x,
        x + length,
        [
          [z - width / 2, grade + 0.009, white],
          [z + width / 2, grade + 0.009, white],
        ],
        6,
        0.25,
      )
    }
    for (const u of [2, 9.5]) stripe(u, -extent, 2 * extent, 0.15)
    for (let x = -extent; x < extent; x += 12) stripe(5.75, x, 3, 0.13)
  }
  strip(
    ground,
    -extent,
    extent,
    [
      [28.1, grade, '#817d69'],
      [29.5, grade, '#99968a'],
      [30, grade, edge],
    ],
    3,
    0.37,
  )
  strip(
    ground,
    -extent,
    extent,
    [
      [40.5, grade, edge],
      [40.9, grade, '#aaa79b'],
      [41, grade + 0.12, '#b6b4ac'],
      [41.25, grade + 0.12, '#909083'],
      [42.25, grade + 0.08, '#797762'],
      [43.25, grade + 0.12, '#909083'],
      [43.5, grade + 0.12, '#b6b4ac'],
      [43.6, grade, '#aaa79b'],
      [44, grade, edge],
    ],
    6,
    0.26,
  )
}

// Short irregular shoulder, then a steeper green bank in 148 and 175.
// Keep the crest fixed where the concrete footing meets the gravel shoulder.
const bank: Section[] = [
  [24.28, -0.052, '#957f60'],
  [24.77, 0.039, '#979365'],
  [25.17, 0.073, '#828753'],
  [25.6, 0.132, '#778353'],
  [26.1, 0.291, '#7e8853'],
  [26.65, 0.553, '#889459'],
  [27.08, 0.759, '#839055'],
  [27.52, 0.947, '#7e8753'],
  [27.89, 1.032, '#868752'],
  [28.1, grade, '#959164'],
]

// Undulate the toe where it runs into the existing road camber. Sample
// the same cross section for roots so the clumps follow each hollow.
function bankPoint(x: number, j: number) {
  const [d, h] = bank[j]
  const toe = Math.max(0, (26.4 - d) / 2.12)
  const wander = 0.19 * Math.sin(x * 0.54) + 0.082 * Math.sin(x * 2.79) + 0.044 * Math.cos(x * 7.7)
  const weight = Math.sin(((d - 24.28) * Math.PI) / (28.1 - 24.28))
  const y = h + weight * (0.058 * Math.sin(x * 0.87 + d) + 0.024 * Math.cos(x * 2.47 - d * 3))
  const depth = d + toe * wander
  return { y: y + streetGrade(x, roadSkew * x - depth), depth }
}

// Approximate the running surface for free-flight clearance. Use the same
// stations as the visible bank and the actual skew of the road.
export function highwayHeight(x: number, z: number) {
  const depth = roadSkew * x - z
  if (Math.abs(x) > extent || depth < 24 || depth > 57.5) return -Infinity
  if (depth >= 28.1) return grade - 1.13 * Math.max(0, (depth - 54.5) / 3)
  let a = bankPoint(x, 0)
  if (depth < a.depth) return -Infinity
  for (let i = 1; i < bank.length; i++) {
    const b = bankPoint(x, i)
    if (depth <= b.depth) return a.y + ((b.y - a.y) * (depth - a.depth)) / (b.depth - a.depth)
    a = b
  }
  return grade
}

function verges(model: Builder) {
  const grass = model.batch('trim')
  const random = randomStream(641)
  const straw = new Color('#d0b779')
  const green = new Color('#6d844e')
  const n = bank.length
  for (let x = -extent; x <= extent; x += x >= -56 && x < 56 ? 0.25 : 2) {
    for (let j = 0; j < n; j++) {
      const { y, depth: d } = bankPoint(x, j)
      const shade = bank[j][2]
      const tint = new Color(shade)
        .lerp(green, 0.21 + 0.21 * Math.sin(x * 1.2 + d * 3))
        .multiplyScalar(0.69 + random() * 0.66)
      const k = grass.vertex(new Vector3(x, y, -d), tint, x + 0.14 * Math.sin(d + x), d + 0.3 * y)
      if (x > -extent && j) grass.quad(k - n - 1, k - 1, k, k - n)
    }
  }
  strip(
    grass,
    -extent,
    extent,
    [
      [54.5, grade, '#928f79'],
      [55.3, 0.97, '#7d8153'],
      [57.5, -0.08, '#736e49'],
    ],
    4,
    0.45,
  )

  // Low, fine, partly laid grass with occasional taller seed heads (175).
  // Let clumps trail off onto the house-side shoulder except at the gate.
  for (let i = 0; i < 4000; i++) {
    const shoulder = i >= 3500
    const x = (random() - 0.5) * (shoulder ? 47 : 88)
    const j = 1 + Math.floor(random() * (n - 2))
    let y: number, z: number
    if (shoulder) {
      if (x > 3.32 && x < 10.94) continue
      z = -19.12 - random() ** 1.8 * 0.45
      y = streetGrade(x, z + roadSkew * x) - 0.023
    } else {
      const root = bankPoint(x, j)
      const next = bankPoint(x, j + 1)
      const t = random()
      y = root.y + t * (next.y - root.y) - 0.028
      z = -root.depth - t * (next.depth - root.depth)
    }
    const patch = Math.sin(x * 1.8 + z * 4) + Math.cos(x * 4.6 - z * 2)
    const weed = patch > 0.89 && random() < 0.38
    const tint = new Color(bank[j][2]).lerp(green, random()).multiplyScalar(0.76 + random() * 0.45)
    const tip = tint.clone().lerp(straw, 0.05 + random() * (weed ? 0.14 : 0.42))
    const height = shoulder
      ? 0.065 + random() * 0.07
      : (weed ? 0.15 : 0.102) + random() * 0.07 + 0.027 * patch
    const bend = Math.sin(x * 1.43 - z * 2) * 1.4
    for (let blade = 0; blade < (weed ? 6 : 4); blade++) {
      const angle = bend + random() * 4 - 2
      const dx = Math.cos(angle)
      const dz = Math.sin(angle)
      const length = height * (0.6 + 0.6 * random())
      const reach = length * (0.46 + random() * 0.85)
      const width = (weed ? 0.012 : 0.006) * (0.64 + random() * 0.74)
      const u = x + random() * 0.084 - 0.042
      const v = z + random() * 0.084 - 0.042
      const a = grass.vertex(new Vector3(u, y, v), tint, u, v)
      const mx = u + dx * reach * 0.34
      const mz = v + dz * reach * 0.34
      const my = y + length * 0.74
      grass.vertex(new Vector3(mx + dz * width, my, mz - dx * width), tint, u + width, v + 0.07)
      grass.vertex(
        new Vector3(u + dx * reach, y + length - reach * 0.21, v + dz * reach),
        tip,
        u,
        v + length,
      )
      grass.vertex(new Vector3(mx - dz * width, my, mz + dx * width), tip, u - width, v + 0.07)
      grass.quad(a, a + 1, a + 2, a + 3)
    }
    if (!weed && patch > 0.2 && random() < 0.18) {
      const h = height * 1.8
      const lean = random() * 0.18 - 0.06
      for (const [base, top, w] of [
        [0, h, 0.003],
        [h, h + 0.064, 0.009],
      ]) {
        const u = x + (lean * base) / h
        const v = x + (lean * top) / h
        const a = grass.vertex(new Vector3(u - w, y + base, z), tip, u, z)
        grass.vertex(new Vector3(u + w, y + base, z), tip, u + w, z)
        grass.vertex(new Vector3(v + w / 2, y + top, z), straw, v + w, z + top)
        grass.vertex(new Vector3(v - w / 2, y + top, z), straw, v, z + top)
        grass.quad(a, a + 1, a + 2, a + 3)
      }
    }
  }
}

// Clusters of broken aggregate along the two asphalt margins. Keep the
// chips embedded in the crown used by terrainSampler, inside its feather.
function looseStone(batch: Batch) {
  const random = randomStream(167)
  for (let patch = 0; patch < 108; patch++) {
    const centre = random() * 44 - 21
    const side = random() < 0.5 ? 1 : -1
    const offset = 2.08 + random() * 0.39
    for (let i = 0; i < 11; i++) {
      const x = centre + random() * 1.26 - 0.63
      const d = side * (offset + random() * 0.37 - 0.19)
      const z = d - 22.1
      const y = streetGrade(x, z + roadSkew * x) + 0.033 - 0.004 * d * d
      const r = 0.008 + random() ** 2 * 0.022
      const tint = new Color('#756e64').multiplyScalar(0.28 + random() * 1.49)
      const a = batch.vertex(new Vector3(x, y + r * 0.49, z), tint, x, z)
      const angle = random() * 6.28
      for (let j = 0; j < 4; j++) {
        const theta = angle + (j * Math.PI) / 2
        const u = x + r * Math.cos(theta)
        const v = z - r * Math.sin(theta) * (0.5 + random() * 0.66)
        batch.vertex(new Vector3(u, y - 0.002, v), tint, u, v)
      }
      batch.quad(a, a + 1, a + 2, a + 3)
      batch.quad(a, a + 3, a + 4, a + 1)
    }
  }
}

function screens(model: Builder) {
  const random = randomStream(147)
  const steel = '#929b9f'
  const panels = model.batch('slate')
  const glass = model.batch('glass')
  const dirt = new Color('#948e79')
  for (let x = -208; x <= 350; x += 3) {
    const centre = x + 1.5
    const near = Math.abs(x) < 64
    const height = 3.6 + random() * 0.04
    // Galvanised H section and the projecting concrete strip visible even
    // under the lost inserts. Keep the thin flanges in the nearby bays.
    model.box([x, grade + height / 2, wallZ], [near ? 0.036 : 0.15, height, 0.17], steel, 'metal')
    if (near) {
      for (const side of [-1, 1]) {
        model.box(
          [x, grade + height / 2, wallZ + side * 0.09],
          [0.16, height, 0.019],
          random() < 0.3 ? '#aeb5b4' : '#bdc3c3',
          'metal',
        )
      }
      model.box([x, grade + 0.08, wallZ], [0.33, 0.16, 0.36], '#85837a', 'stone')
      for (const y of [0.27, 2.36]) {
        model.box([x, grade + y, wallZ + 0.106], [0.053, 0.056, 0.026], '#787c78', 'metal')
      }
    }
    if (x === 350) break
    model.box(
      [centre, grade + 0.045, wallZ],
      [2.998, 0.12, 0.31],
      random() < 0.4 ? '#938f84' : '#a6a394',
      'stone',
    )

    // IMG_3736 and photo_148 show surviving bars roughly two thirds up
    // the exposed posts. Their exact run and the stationing are estimates.
    if ((x >= -28 && x < 14) || x === 26) {
      if (![-28, -25, -13, -10, 2, 11, 26].includes(x)) {
        model.box([centre, grade + 2.4, wallZ], [3, 0.047, 0.062], '#babeba', 'metal')
      }
      continue
    }

    // From the open end in photo_175 the first bay lost its acrylic, the
    // second retains half the upper panel and the fourth lacks its base.
    const tint = new Color('#dbdedb').multiplyScalar(0.87 + random() * 0.16)
    for (const bottom of [0.105, 2.4]) {
      if (x === 23 && bottom < 1) continue
      const h = bottom < 1 ? 1.2 - bottom : x === 17 ? 0.6 : 1.2
      model.box(
        [centre, grade + bottom + h / 2, wallZ],
        [2.94, h, 0.1],
        '#' + tint.getHexString(),
        'slate',
      )
      if (!near) continue
      // Folded horizontal ribs. Follow the same dirt streaks down adjacent
      // folds, with the strongest road splash along the bottom edge.
      const streak = Array.from({ length: 13 }, () => random() ** 4)
      const ribs = Math.round(h / 0.2)
      for (let row = 0; row < ribs; row++) {
        const lift = bottom + (h * row) / ribs
        const fade = 0.95 + 0.08 * random()
        for (let col = 0; col <= 12; col++) {
          const u = x + col * 0.25
          const color = tint
            .clone()
            .multiplyScalar(fade)
            .lerp(dirt, streak[col] * 0.17 + 0.42 * Math.exp(-lift * 3))
          for (const [f, depth] of [
            [0, 0.051],
            [0.13, 0.069],
            [0.91, 0.069],
            [1, 0.051],
          ]) {
            const y = grade + lift + (f * h) / ribs
            const k = panels.vertex(new Vector3(u, y, wallZ + depth), color, u, y)
            if (col && f) panels.quad(k - 5, k - 1, k, k - 4)
          }
        }
      }
    }
    if (x === 14 || x === 29 || x === 32) continue
    const base = tint.clone().lerp(dirt, 0.19 + random() * 0.17)
    const a = glass.vertex(new Vector3(x, grade + 1.2, wallZ), base, x, 0)
    glass.vertex(new Vector3(x + 3, grade + 1.2, wallZ), base, x + 3, 0)
    glass.vertex(new Vector3(x + 3, grade + 2.4, wallZ), tint, x + 3, 1.2)
    glass.vertex(new Vector3(x, grade + 2.4, wallZ), tint, x, 1.2)
    glass.quad(a, a + 1, a + 2, a + 3)
    if (near) {
      for (const y of [1.2, 2.4]) {
        model.box([centre, grade + y, wallZ], [2.91, 0.043, 0.145], steel, 'metal')
      }
    }
  }
}

function rails(model: Builder) {
  // Folded W-section, seen from behind on the nearest shoulder.
  for (const [depth, sign, left, right] of [
    [29.35, 1, -208, 350],
    [41.2, -1, -extent, extent],
    [43.3, 1, -extent, extent],
  ]) {
    const profile: Section[] = [
      [depth, grade + 0.43, '#777e81'],
      [depth + sign * 0.085, grade + 0.5, '#aab1b3'],
      [depth + sign * 0.01, grade + 0.59, '#888f90'],
      [depth + sign * 0.085, grade + 0.68, '#b9bfc0'],
      [depth, grade + 0.75, '#aab0b2'],
    ]
    strip(model.batch('metal'), left, right, profile, 8, 0.13)
    for (let x = left; x < right; x += 2) {
      if (Math.abs(x) >= 65 && (x - left) % 4) continue
      model.box([x, grade + 0.36, -depth + sign * 0.07], [0.11, 0.72, 0.135], '#7e8282', 'metal')
      if (Math.abs(x) < 65 && (x - left) % 4 === 0) {
        model.box([x, grade + 0.59, -depth + sign * 0.005], [0.048, 0.045, 0.024], '#757673', 'metal')
      }
      if (Math.abs(x) < 65 && (x - left) % 12 === 0) {
        model.box([x, grade + 0.73, -depth], [0.1, 0.15, 0.09], '#dfddd2', 'metal')
        model.box([x, grade + 0.76, -depth], [0.102, 0.065, 0.094], '#9f4435', 'metal')
      }
    }
  }

  // The regular T-shaped shadows down the median in the overhead map.
  for (let x = -430; x < extent; x += 52) {
    const z = -42.25
    const zinc = '#969997'
    model.beam([x, grade, z], [x, 11.2, z], 0.165, zinc, 'metal', true)
    model.box([x, grade + 0.53, z], [0.29, 1.06, 0.29], '#737673', 'metal')
    for (const s of [-1, 1]) {
      model.beam([x, 11.15, z], [x, 11.96, z + s * 1.45], 0.085, zinc, 'metal', true)
      model.beam([x, 11.96, z + s * 1.45], [x, 12.04, z + s * 2.22], 0.085, zinc, 'metal', true)
      model.box([x, 12.04, z + s * 2.43], [0.34, 0.14, 0.8], '#727a7e', 'metal')
      model.box([x, 11.96, z + s * 2.43], [0.29, 0.05, 0.65], '#dddcd4', 'painted')
    }
  }
  model.beam([-27, grade, -29.02], [-27, 3.16, -29.02], 0.064, '#939998', 'metal', true)
}

export function highway() {
  const model = new Builder()
  pavement(model)
  verges(model)
  looseStone(model.batch('stone'))
  screens(model)
  rails(model)
  return Array.from(model.batches, ([finish, batch]) => ({ finish, geometry: batch.geometry() }))
}
