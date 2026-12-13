import { lane, streetGrade } from '../terrain/frontage.ts'
import { drainage } from './drainage.ts'
import { roadSkew } from '../terrain/context.ts'
import { Color, Vector3 } from 'three'
import { Batch, Builder } from '../house/batch.ts'
import { randomStream } from '../random.ts'
import { screens } from './barrier.ts'

// Estimated from the divided road in site.png, the embankment in photo_175
// and the view past the birch in IMG_3736 / IMG_3773 at 141.5 seconds.
// Keep stations local to the straight road so all layers can be aligned together.
const extent = 450
const grade = 0.9
const crest = grade - 0.12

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
      [28.1, crest, '#83824d'],
      [28.9, grade, '#757c48'],
      [29.52, grade, '#767745'],
      [29.69, grade, '#89867a'],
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
      [40.64, grade, '#615c4d'],
      [40.88, grade + 0.035, '#827c4e'],
      [42.25, grade + 0.08, '#737843'],
      [43.62, grade + 0.035, '#827c4e'],
      [43.86, grade, '#615c4d'],
      [44, grade, edge],
    ],
    6,
    0.26,
  )
}

// October 442, 450 and 458 s. The near lip of the ditch is intermittently
// kerbed. Its opposite side slopes up to the noise barrier's concrete plinth.
const bank: Section[] = [
  [23.78, -0.045, '#8b7857'],
  [24.01, 0.014, '#828042'],
  [24.16, -0.045, '#676e37'],
  [24.42, -0.205, '#4b5331'],
  [24.71, -0.255, '#535a33'],
  [25.06, -0.161, '#505f2e'],
  [25.54, 0.018, '#606f39'],
  [26.18, 0.247, '#77843e'],
  [26.8, 0.496, '#72823e'],
  [27.36, 0.67, '#747e3e'],
  [27.89, 0.764, '#80884a'],
  [28.1, crest, '#959164'],
]

// Undulate the toe where it runs into the existing road camber. Sample
// the same cross section for roots so the clumps follow each hollow.
function bankPoint(x: number, j: number) {
  const [d, h] = bank[j]
  const toe = Math.min(1, Math.max(0, (d - lane.kerb) * 1.8), Math.max(0, 27.6 - d))
  const wander = 0.1 * Math.sin(x * 0.54) + 0.054 * Math.sin(x * 2.79) + 0.025 * Math.cos(x * 7.7)
  const weight = Math.sin(((d - bank[0][0]) * Math.PI) / (28.1 - bank[0][0]))
  const y = h + weight * (0.058 * Math.sin(x * 0.87 + d) + 0.024 * Math.cos(x * 2.47 - d * 3))
  const depth = d + toe * wander
  return { y: y + streetGrade(x, roadSkew * x - depth), depth }
}

// Approximate the running surface for free-flight clearance. Use the same
// stations as the visible bank and the actual skew of the road.
export function highwayHeight(x: number, z: number) {
  const depth = roadSkew * x - z
  if (Math.abs(x) > extent || depth < bank[0][0] || depth > 57.5) return -Infinity
  if (depth >= 55.3) return 0.97 - 1.05 * ((depth - 55.3) / 2.2)
  if (depth >= 54.5) return grade + (0.97 - grade) * ((depth - 54.5) / 0.8)
  if (depth >= 28.9) return grade
  if (depth >= 28.1) return crest + (grade - crest) * ((depth - 28.1) / 0.8)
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
}

// Clusters of broken aggregate along the two asphalt margins. Keep the
// chips embedded in the crown used by terrainSampler, inside its feather.
function looseStone(batch: Batch) {
  const random = randomStream(167)
  for (let patch = 0; patch < 108; patch++) {
    const centre = random() * 44 - 21
    const side = random() < 0.5 ? 1 : -1
    const offset = lane.halfWidth - 0.1 + random() * 0.36
    for (let i = 0; i < 11; i++) {
      const x = centre + random() * 1.26 - 0.63
      const d = side * (offset + random() * 0.37 - 0.19)
      const z = d + lane.center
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

// The two roundels flanking the carriageway in the October walk at 452 s.
export const speedSigns = [
  [-22.1, grade + 2.17, -29.06],
  [-34.8, grade + 2.17, -41.65],
] as const

function rails(model: Builder) {
  // The near W-section stands off its posts on brackets. At 529 s the
  // rear face has a rounded central ridge, tucked lips and exposed bolts.
  for (const [depth, sign, left, right] of [
    [29.83, 1, -208, 350],
    [41.2, -1, -extent, extent],
    [43.3, 1, -extent, extent],
  ]) {
    const profile: Section[] = [
      [depth, grade + 0.4, '#7e8384'],
      [depth + sign * 0.08, grade + 0.46, '#9fa3a3'],
      [depth + sign * 0.08, grade + 0.49, '#999d9f'],
      [depth + sign * 0.01, grade + 0.54, '#acaeae'],
      [depth + sign * 0.01, grade + 0.58, '#a2a8a9'],
      [depth + sign * 0.08, grade + 0.63, '#888d8e'],
      [depth + sign * 0.08, grade + 0.66, '#929699'],
      [depth, grade + 0.72, '#9da3a5'],
    ]
    strip(model.batch('metal'), left, right, profile, 8, 0.13)
    for (let x = left; x < right; x += 2) {
      if (Math.abs(x) >= 65 && (x - left) % 4) continue
      const bracket = depth < 30 && Math.abs(x) < 65
      const v = -depth + sign * (bracket ? 0.28 : 0.06)
      model.box([x, grade + 0.31, v], [0.122, 0.62, 0.112], '#93999a', 'metal')
      if (bracket) {
        model.box([x, grade + 0.56, v - 0.137], [0.09, 0.094, 0.29], '#afb3b4', 'metal')
        model.box([x, grade + 0.57, v + 0.06], [0.024, 0.024, 0.015], '#686867', 'metal')
        model.box([x + 1, grade + 0.56, -depth], [0.038, 0.018, 0.031], '#717574', 'metal')
      }
    }
  }

  // The gap in the median lighting is visible through the bare posts.
  // Keep the approximate aerial spacing on either approach.
  for (let x = -408; x < extent; x += 52) {
    if (x > -44 && x < 112) continue
    const z = -42.25
    const zinc = '#969997'
    const top = grade + 13.4
    model.beam([x, grade, z], [x, top, z], 0.165, zinc, 'metal', true)
    model.box([x, grade + 0.53, z], [0.29, 1.06, 0.29], '#737673', 'metal')
    for (const s of [-1, 1]) {
      model.beam([x, top, z], [x, top + 0.28, z + s * 0.76], 0.085, zinc, 'metal', true)
      model.box([x, top + 0.3, z + s * 1.03], [0.26, 0.12, 0.72], '#727a7e', 'metal')
      model.box([x, top + 0.23, z + s * 1.03], [0.23, 0.04, 0.63], '#dddcd4', 'painted')
    }
  }
  for (const [x, y, z] of speedSigns) {
    model.beam([x, grade, z], [x, y, z], 0.064, '#939998', 'metal', true)
  }
}

// Slender utility poles and a small flag against the far trees (531–539 s).
function farShoulder(model: Builder) {
  const z = -57.2
  for (let x = -142; x <= 162; x += 38) {
    model.box([x, 3.16, z], [0.18, 6.5, 0.18], '#bdb7a6', 'stone')
    if (x >= 162) break
    for (let j = 0; j < 8; j++) {
      const y = (t: number) => 6.22 - 0.86 * Math.sin((Math.PI * t) / 8)
      const u = x + (38 * j) / 8
      model.beam([u, y(j), z], [u + 38 / 8, y(j + 1), z], 0.021, '#474740', 'metal')
    }
  }
  const paint = model.batch('painted')
  const x = 34
  model.beam([x, 0, z], [x, 3.45, z], 0.045, '#aca897', 'metal', true)
  for (const [stripe, tint] of ['#ebc52f', '#306bb4'].entries()) {
    const color = new Color(tint)
    for (let j = 0; j <= 8; j++) {
      const t = j / 8
      const y = 2.65 + stripe * 0.36 - 0.29 * t + 0.045 * Math.sin(t * 9)
      const v = z + 0.088 * Math.sin(t * 11)
      const k = paint.vertex(new Vector3(x - t, y, v), color, t, y)
      paint.vertex(new Vector3(x - t, y + 0.36, v), color, t, y + 0.36)
      if (j) paint.quad(k - 2, k - 1, k + 1, k)
    }
  }
}

export function highway() {
  const model = new Builder()
  pavement(model)
  verges(model)
  drainage(model)
  looseStone(model.batch('stone'))
  screens(model, grade)
  rails(model)
  farShoulder(model)
  return Array.from(model.batches, ([finish, batch]) => ({ finish, geometry: batch.geometry() }))
}
