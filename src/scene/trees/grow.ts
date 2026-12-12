import { randomStream } from '../random.ts'
import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three'
import type { Season } from '../../model/daylight.ts'

type Habit = 'crooked' | 'pollard' | 'silver' | 'young' | 'stump'
type Tree = [x: number, z: number, scale: number, leanX: number, leanZ: number, habit?: Habit]

// Ground intersections estimated from IMG_3773 (99–127s) and IMG_3803
// (35–36s, 93s, 151–188s, 234s). Crown dimensions and bends from stills.
export const planting: { approx: true; groups: Tree[][] } = {
  approx: true,
  groups: [
    [
      [4.85, -14.85, 1.24, -0.13, 0.02],
      [5.35, -8.65, 0.85, 0, 0, 'crooked'],
      [1.1, -7.15, 0.95, -0.5, 0.05],
      [0.25, -11.5, 0.75, -0.06, 0.08, 'young'],
      [1.85, -14.15, 0.5, -0.24, 0.08, 'stump'],
      [-5.65, -14.3, 0.92, 0.21, -0.06, 'silver'],
      [-5.2, -6, 1.02, -0.28, 0.12],
      [-10.85, -2.1, 0.78, 0.06, 0.2, 'young'],
    ],
    [
      [16.1, -11.1, 1.47, 0.18, -0.09],
      [16.5, -6.7, 1.4, 0.32, -0.22, 'silver'],
      [11.9, -5.4, 1.15, -0.1, -0.07, 'pollard'],
    ],
    [
      [-0.2, 20.8, 1.02, -0.15, -0.1, 'pollard'],
      [-12.8, 18.9, 0.94, -0.66, 0.09],
      [-11.7, 28.2, 0.85, -0.31, 0, 'pollard'],
      [-8.3, 26.7, 0.72, 0.03, -0.06, 'young'],
      [-3.1, 30.8, 1.04, 0.27, -0.04],
      [-11.6, 35.8, 1.09, 0.1, -0.05],
      [-9.2, 32.6, 0.69, -0.15, 0.12, 'young'],
      [-3.7, 34.5, 1.03, 0.09, 0.09],
    ],
    [
      [0.3, 29.1, 1.04, 0.05, 0.13, 'silver'],
      [0.9, 33.6, 1.12, 0.28, 0.03],
      [4.7, 28.7, 0.93, -0.21, 0.14],
      [7.1, 35, 0.7, -0.46, 0.02, 'young'],
      [11.2, 35.7, 1.05, 0.15, 0.09],
      [19.2, 24.5, 1.15, -0.38, -0.13],
      [18.85, 31.1, 1.17, 0.12, 0],
      [18.6, 36.5, 0.92, -0.22, -0.14],
      [11.4, 31.7, 0.87, 0.1, 0.06, 'pollard'],
    ],
  ],
}

class Batch {
  positions: number[] = []
  colors: number[] = []
  uvs: number[] = []
  indices: number[] = []

  vertex(point: Vector3, color: Color, u: number, v: number) {
    this.positions.push(point.x, point.y, point.z)
    this.colors.push(color.r, color.g, color.b)
    this.uvs.push(u, v)
  }

  geometry() {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2))
    geo.setIndex(this.indices)
    geo.computeVertexNormals()
    return geo
  }
}

const tau = 2 * Math.PI
const radial = (angle: number, y: number, r: number) =>
  new Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r)

type Shoot = { start: Vector3; axis: Vector3; treeTone: number }

export function grow(rows: Tree[]) {
  const wood = new Batch()
  const shoots: Shoot[] = []
  for (const [x, z, scale, dx, dz, habit] of rows) {
    const random = randomStream(Math.round((x + 20) * 893 + z * 101))
    const twigs = randomStream(Math.round((x + 8) * 415 + z * 537))
    const treeTone = random()
    const bark = new Color(habit === 'silver' ? '#fffaf3' : '#857e75').multiplyScalar(
      0.65 + random() * 0.55,
    )
    const young = habit === 'young'
    const pruned = habit === 'pollard'

    // Shared rings at bends keep the silhouette continuous and taper to each fork.
    function limb(points: Vector3[], radii: number[], sides: number, jitter = random) {
      let side = new Vector3(1, 0, 0)
      let length = 0
      const offset = jitter()
      for (let i = 0; i < points.length; i++) {
        const here = points[i]
        const prev = points[i - 1] ?? here
        const axis = (points[i + 1] ?? here).clone().sub(prev).normalize()
        side = side.projectOnPlane(axis).normalize()
        const across = new Vector3().crossVectors(axis, side)
        length += here.distanceTo(prev)
        const first = wood.positions.length / 3
        for (let j = 0; j < sides; j++) {
          const angle = (j * tau) / sides
          const radius = radii[i] * scale * (0.92 + 0.16 * jitter())
          const pt = here
            .clone()
            .addScaledVector(side, radius * Math.cos(angle))
            .addScaledVector(across, radius * Math.sin(angle))
          wood.vertex(pt, bark, j / sides, length + offset)
          if (i > 0) {
            const a = first + j
            const b = first + ((j + 1) % sides)
            wood.indices.push(a - sides, b - sides, a, b - sides, b, a)
          }
        }
        if (i === points.length - 1 && radii[i] > 0.018) {
          for (let j = 2; j < sides; j++) wood.indices.push(first, first + j - 1, first + j)
        }
      }
    }

    const base = new Vector3(x, 0, z)
    function trunkPoint(y: number, xOffset = 0, zOffset = 0) {
      return base.clone().addScaledVector(new Vector3(dx * y + xOffset, y, dz * y + zOffset), scale)
    }
    const fork = trunkPoint(young ? 1.12 : 0.88 + random() * 0.37, 0.04)
    const trunk = [trunkPoint(-0.06), trunkPoint(0.21), trunkPoint(0.6, -0.046, 0.04), fork]
    const thickness = young ? 0.07 : 0.14 + 0.055 * random()
    limb(
      trunk,
      [1.58, 1.07, 0.9, 1.04].map((n) => n * thickness),
      13,
    )
    for (let i = 0; i < 6; i++) {
      const angle = (i * tau) / 6
      limb(
        [
          trunk[1],
          base.clone().addScaledVector(radial(angle, 0.04, thickness * 1.3), scale),
          base.clone().addScaledVector(radial(angle + 0.2, -0.06, thickness * 3), scale),
        ],
        [thickness * 0.65, thickness * 0.55, 0.023],
        6,
      )
    }
    if (habit === 'stump') continue

    let crown = fork
    if (habit === 'crooked') {
      // IMG_3738: a broken central leader with the living side doubling back over it.
      crown = trunkPoint(1.93, 0.04, 0.18)
      limb(
        [trunk[2], trunkPoint(1.08, 0.52), trunkPoint(1.27, 0.57, 0.08), crown],
        [0.129, 0.127, 0.102, 0.096],
        9,
      )
      limb([fork, trunkPoint(1.43, 0.16, 0.12)], [0.105, 0.048], 8)
    }
    const turn = random() * tau
    const leaders = pruned ? 2 : young ? 4 : 6
    function branch(start: Vector3, angle: number, rise: number, reach: number, level: number) {
      const end = start.clone().addScaledVector(radial(angle, rise, reach), scale)
      const bend = start
        .clone()
        .lerp(end, 0.34 + 0.3 * random())
        .addScaledVector(
          radial(angle + 1.57, random() - 0.53, random() - 0.5),
          scale * 0.46 ** level * 0.43,
        )
      const r = (young ? 0.045 : 0.095) * 0.48 ** level
      limb([start, bend, end], [r, r * 0.68, r * 0.38], [9, 5, 4][level])
      if (level === 2) {
        for (let i = 0; i < 3; i++) {
          const foot = bend.clone().lerp(end, i / 2)
          const axis = radial(
            angle + random() * 3.8 - 1.9,
            random() * 0.58 - 0.13,
            0.18 + 0.19 * random(),
          )
          const tip = foot.clone().addScaledVector(axis, scale)
          limb([foot, tip], [0.008, 0.002], 3)
          // The fine forks are most visible against the winter sky. Give them
          // their own seed so refinement never moves the mature branches.
          for (const side of [-1, 1]) {
            const origin = foot.clone().lerp(tip, 0.32 + twigs() * 0.64)
            const fork = origin
              .clone()
              .addScaledVector(axis, (0.18 + twigs() * 0.6) * scale)
              .addScaledVector(
                radial(angle + side * 1.24, twigs() * 0.24 - 0.045, 0.14 * twigs()),
                scale,
              )
            limb([origin, fork], [0.0044, 0.0013], 3, twigs)
          }
          shoots.push({ start: foot, axis, treeTone })
        }
        return
      }
      const count = pruned && level === 0 ? 2 : 3
      for (let j = 0; j < count; j++) {
        const origin = j === 0 ? bend : j === 1 ? bend.clone().lerp(end, 0.36 + 0.62 * random()) : end
        const direction = angle + (j - 1) * 1.16 + random() * 0.85 - 0.42
        const vertical = (0.22 + random() * 1.12) * (level ? 0.62 : 1)
        branch(origin, direction, vertical, (0.43 + random() * 0.73) * (level ? 0.66 : 1), level + 1)
      }
    }
    for (let i = 0; i < leaders; i++) {
      const angle = turn + (tau * i) / leaders + 0.4 * random()
      const spread = pruned ? 0.84 : i === 0 ? 0.22 : 0.74 + 0.7 * random()
      const origin =
        i === 0 || habit === 'crooked' ? crown : trunk[2].clone().lerp(crown, 0.22 + 0.78 * random())
      branch(origin, angle, (pruned ? 1.95 : 1.31) + random() - spread * 0.47, spread, 0)
      if (i % 2 === 0) {
        limb(
          [origin, origin.clone().addScaledVector(radial(angle + 0.56, 0.37, 0.34), scale)],
          [0.069, 0.046],
          7,
        )
      }
    }
  }
  return { wood: wood.geometry(), shoots }
}

export function foliage(shoots: Shoot[], season: Season) {
  if (season === 'winter') return null
  const leaves = new Batch()
  const random = randomStream(9381)
  const palette = {
    spring: ['#8da654', '#bfd277'],
    summer: ['#556f32', '#92a545'],
    autumn: ['#a46526', '#dec251'],
  }[season].map((c) => new Color(c))
  for (const { start, axis, treeTone } of shoots) {
    const density = { spring: 0.72, summer: 1, autumn: 0.12 + treeTone * 0.4 }[season]
    for (let i = 0; i < 4; i++) {
      const angle = random() * tau
      const along = axis
        .clone()
        .normalize()
        .add(radial(angle, random() - 0.43, 0.9))
        .normalize()
      const across = radial(angle + 1.57, 0.8, 1)
        .cross(along)
        .normalize()
      const size = (0.57 + random() * 0.35) * (season === 'spring' ? 0.86 : 1)
      const base = start.clone().addScaledVector(axis, random() * 0.93)
      const color = palette[0]
        .clone()
        .lerp(palette[1], treeTone * 0.56 + random() * 0.44)
        .multiplyScalar(0.65 + random() * 0.72)
      if (random() > density) continue
      const n = leaves.positions.length / 3
      for (const v of [0, 1]) {
        for (const u of [0, 1]) {
          const p = base
            .clone()
            .addScaledVector(along, size * (v - 0.04))
            .addScaledVector(across, size * (u - 0.5))
          leaves.vertex(p, color, u, v)
        }
      }
      leaves.indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
    }
  }
  return leaves.geometry()
}
