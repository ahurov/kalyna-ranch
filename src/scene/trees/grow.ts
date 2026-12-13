import { streetGrade, frontage } from '../terrain/frontage.ts'
import { randomStream } from '../random.ts'
import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three'
import type { Season } from '../../model/daylight.ts'
import { penTree, type Break } from './pen.ts'

type Habit =
  | 'road'
  | 'bench'
  | 'shed'
  | 'field'
  | 'crooked'
  | 'pollard'
  | 'silver'
  | 'young'
  | 'stump'
  | 'eastArch'
  | 'westArch'
  | 'split'
type Tree = [x: number, z: number, scale: number, leanX: number, leanZ: number, habit?: Habit]

// Ground intersections estimated from IMG_3773 (99–127s) and IMG_3803
// (35–36s, 93s, 151–188s, 234s). Crown dimensions and bends from stills.
export const planting: { approx: true; groups: Tree[][] } = {
  approx: true,
  groups: [
    [
      [3.66, -15.02, 1.24, -0.13, 0.02, 'bench'],
      [4.91, -8.84, 0.85, 0, 0, 'crooked'],
      [-1.04, -3.38, 0.95, -0.5, 0.05],
      [-1.73, -9, 0.75, -0.06, 0.08, 'young'],
      [-1.99, -14.68, 0.5, -0.24, 0.08, 'stump'],
      [-7.65, -14.89, 0.92, 0.21, -0.06, 'silver'],
      [-5.2, -6, 1.02, -0.28, 0.12],
      [-10.85, -2.1, 0.78, 0.06, 0.2, 'young'],
    ],
    [
      // 20261102_144428–144520 and IMG_3773 at 109, 117, 123, 126 and 145 s.
      // For these traced trunks, scale controls the crown and lean the walk bounds.
      [19.1, -8.55, 1.47, -0.1, 0.1, 'road'],
      [19.02, -2.24, 1.52, -0.24, -0.08, 'shed'],
      [12.9, -3.98, 1.15, -0.06, 0, 'pollard'],
      [frontage.treeX, -16.65, 1.65, 0.1, -0.27, 'road'],
    ],
    [
      [-0.13, 21.01, 1.02, -0.15, -0.1, 'pollard'],
      [-12.8, 18.9, 0.94, -0.66, 0.09],
      [-11.7, 28.2, 0.85, -0.31, 0, 'pollard'],
      [-8.3, 26.7, 0.72, 0.03, -0.06, 'young'],
      [-11.6, 35.8, 1.09, 0.1, -0.05],
      [-9.2, 32.6, 0.69, -0.15, 0.12, 'young'],
      [-3.57, 33.72, 1.03, 0.09, 0.09, 'eastArch'],
    ],
    [
      [0.3, 29.1, 1.04, 0.05, 0.13, 'silver'],
      [1.4, 34.89, 1.12, -0.13, 0.03, 'westArch'],
      [4.7, 28.7, 0.93, -0.21, 0.14],
      [7.81, 35.36, 0.7, -0.09, 0.02, 'young'],
      [11.71, 34.55, 1.05, 0.01, 0.09, 'split'],
      [19.33, 24.7, 1.15, -0.38, -0.13],
      [19.35, 30.4, 1.17, 0.12, 0],
      [19.02, 35.95, 0.92, -0.22, -0.14],
      [11.6, 29.58, 0.32, 0, 0, 'stump'],
      [6.74, 38.84, 1.14, -0.07, 0.03, 'pollard'],
      [19.75, 39.44, 0.91, -0.16, 0.03],
    ],
    [
      // IMG_3795 and rays from IMG_3803 at 210, 214, 222, 224, 226 and 228 s.
      [13.34, 43.01, 0.84, -0.18, 0.58, 'young'],
      [13.79, 49.03, 1.16, 0.15, -0.14],
      [11.97, 49.96, 1.35, 0.04, 0, 'field'],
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
const paleWood = new Color('#f0e8d6')
const moss = new Color('#546035')
const radial = (angle: number, y: number, r: number) =>
  new Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r)

type Shoot = {
  start: Vector3
  axis: Vector3
  treeTone: number
  apple?: 'red' | 'gold'
  leafDrop?: 'early' | 'late'
}

export function grow(rows: Tree[]) {
  const wood = new Batch()
  const seams: number[] = []
  const shoots: Shoot[] = []
  for (const [x, z, scale, dx, dz, habit] of rows) {
    const random = randomStream(Math.round((x + 20) * 893 + z * 101))
    const twigs = randomStream(Math.round((x + 8) * 415 + z * 537))
    const detail = randomStream(Math.round((x + 30) * 127 + z * 1309))
    const grain = randomStream(Math.round((x + 18) * 739 + z * 163))
    const knots = randomStream(Math.round(x * 1777 + z * 753))
    // 20261102_144510. Both tall trees have dropped their leaves while
    // the pollard over the corrugated roof still has a green crown.
    const gate = habit === 'road' && z < -16
    const earlyDrop = habit === 'shed' || (habit === 'road' && !gate)
    const lateDrop = gate || habit === 'bench' || (habit === 'pollard' && z < 0)
    const leafDrop = earlyDrop ? 'early' : lateDrop ? 'late' : undefined
    const treeTone = gate
      ? 0.75
      : habit === 'bench'
        ? 0.69 + random() * 0.14
        : lateDrop
          ? 0.99
          : random()
    const bark = new Color(habit === 'silver' ? '#c0c1c8' : '#787681').multiplyScalar(
      0.81 + random() * 0.37,
    )
    if (earlyDrop) bark.set(habit === 'shed' ? '#bdbbb7' : '#9e9793')
    const lichen = new Color('#9b9e89')
    const newWood = new Color('#705966').lerp(bark, 0.27)
    const weathered = new Color('#c3bfb8')
    const heartwood = new Color('#cea681')
    const young = habit === 'young'
    const pruned = habit === 'pollard'
    const arch = habit === 'eastArch' || habit === 'westArch'
    const droop = young || pruned ? 0.08 : arch ? 0.45 : detail() * 0.52
    // Gold fruit in the street tree (IMG_3773 at 88 s) and the split garden tree.
    const gold =
      habit === 'crooked' || (z < -15 && x < 6) || (pruned && z < 0) || (young && x > 0 && z < 40)
    const apple = gold ? 'gold' : young && z > 40 ? 'red' : undefined

    // Shared rings at bends keep the silhouette continuous and taper to each fork.
    function limb(points: Vector3[], radii: number[], sides: number, jitter = random, end?: Break) {
      let side = new Vector3(1, 0, 0)
      let length = 0
      const offset = jitter()
      const stride = sides > 4 ? sides + 1 : sides
      const coarse = sides >= 14
      // Round branches with short quadratic arcs, leaving the six-sided roots angular.
      const cut = end !== undefined || (sides >= 7 && points.length === 2)
      const inserted = sides >= 7 || sides === 5 ? new Set<Vector3>() : undefined
      if (inserted) {
        points = points.slice()
        radii = radii.slice()
        for (let i = points.length - 2; i > 0; i--) {
          const p = points[i]
          const incoming = points[i - 1].clone().sub(p)
          const outgoing = points[i + 1].clone().sub(p)
          const a = incoming.length()
          const b = outgoing.length()
          const r = radii[i]
          // The middle of the arc is displaced by d/4 times the sum
          // of the two unit directions. Keep the joint under the bark.
          const cosine = incoming.dot(outgoing) / (a * b)
          if (cosine < -0.96) continue
          const turn = Math.sqrt(2 + 2 * cosine)
          const d = Math.min(a * 0.4, b * 0.4, (r * scale * 2.1) / turn)
          if (d < r * scale * 0.6) continue
          const entry = p.clone().addScaledVector(incoming, d / a)
          const exit = p.clone().addScaledVector(outgoing, d / b)
          inserted.add(entry)
          inserted.add(exit)
          points.splice(i, 1, entry, entry.clone().lerp(exit, 0.5).lerp(p, 0.5), exit)
          radii.splice(i, 1, r + (radii[i - 1] - r) * (d / a), r * 1.1, r + (radii[i + 1] - r) * (d / b))
        }
        // Short sawn arms swell near the base, narrowing toward the cut.
        if (points.length === 2) {
          const shoulder = points[0].clone().lerp(points[1], 0.44)
          shoulder.y += radii[0] * scale * 0.24
          inserted.add(shoulder)
          points.splice(1, 0, shoulder)
          radii.splice(1, 0, radii[0] * 0.91)
          radii[0] *= 1.18
        }
        // Fill the crown of the trunk between diverging arms. Keep the
        // exposed split and snapped tops open to show their pruning wounds.
        if (sides === 13 && !end) {
          const top = points[points.length - 1]
          const r = radii[radii.length - 1]
          const collar = top.clone().add(new Vector3(0, r * scale * 0.72, 0))
          inserted.add(collar)
          points.push(collar)
          radii.push(r * 0.72)
        }
      }
      for (let i = 0; i < points.length; i++) {
        const here = points[i]
        const prev = points[i - 1] ?? here
        const axis = (points[i + 1] ?? here).clone().sub(prev).normalize()
        if (Math.abs(side.dot(axis)) > 0.999) {
          if (Math.abs(axis.z) < 0.9) side.set(0, 0, 1)
          else side.set(1, 0, 0)
        }
        side = side.projectOnPlane(axis).normalize()
        const across = new Vector3().crossVectors(axis, side)
        length += here.distanceTo(prev)
        const v = length * (coarse ? 0.59 : 1) + offset
        // A swollen limb may be wider than the wood carrying it. Round
        // its underside into the joint so there is no open tube at eye level.
        if (i === 0 && sides >= 7 && here.y > base.y) {
          const heel = wood.positions.length / 3
          const distance = radii[0] * scale * 0.72
          wood.vertex(here.clone().addScaledVector(axis, -distance), bark, 0.5, v - distance)
          for (let j = 0; j < sides; j++) wood.indices.push(heel, heel + j + 2, heel + j + 1)
        }
        const first = wood.positions.length / 3
        const tip = i === points.length - 1
        // Fine lateral shoots taper to one vertex. Keep the twigs in the wood batch.
        if (tip && radii[i] === 0) {
          wood.vertex(here, newWood, 0.5, v)
          for (let j = 0; j < sides; j++) {
            wood.indices.push(first - stride + j, first - stride + ((j + 1) % stride), first)
          }
          break
        }
        const tone = radii[i] < 0.013 ? newWood : bark
        // Extra rings must never advance the tree's layout or bark streams.
        const extra = inserted?.has(here)
        const variation = extra ? knots : jitter
        const stain =
          sides > 4 ? tone.clone().lerp(lichen, (extra ? knots() : grain()) ** 3 * 0.45) : tone
        if (stride > sides) seams.push(first, first + sides)
        const phase = offset * tau + length * 0.86
        let seamRadius = 0
        for (let j = 0; j < stride; j++) {
          const angle = (j * tau) / sides
          const ridge = coarse ? Math.sin(angle * 9 + phase * 1.4) : 0
          // Broad ridges follow the grain up the trunk and into the fork.
          let radius = seamRadius
          if (j !== sides) {
            const shape =
              sides >= 7
                ? 0.95 +
                  0.1 * variation() +
                  0.08 * Math.cos(angle * 3 + phase) +
                  0.05 * Math.sin(angle * 2 - phase)
                : 0.91 + 0.18 * variation()
            radius = radii[i] * scale * (shape + ridge * 0.036)
          }
          if (j === 0) seamRadius = radius
          const pt = here
            .clone()
            .addScaledVector(side, radius * Math.cos(angle))
            .addScaledVector(across, radius * Math.sin(angle))
          if (end === 'snapped' && tip) {
            pt.addScaledVector(axis, radius * (Math.sin(angle) * 0.6 + Math.cos(3 * angle) * 0.38))
          }
          if (end === 'sawn' && tip && coarse) {
            // Two different cutting heights meet in a ragged strip on the
            // shed side of the stump (20261102_144412 and 144439).
            const step = pt.z > here.z ? 0.047 + 0.022 * Math.cos(angle * 11) : -0.016
            pt.addScaledVector(axis, step)
          }
          const split = habit === 'split' && sides === 13 && j >= 9 && j <= 10
          const color = split ? paleWood : end && tip ? weathered : stain
          if (coarse) {
            const patch = Math.max(0, Math.cos(angle * 2 - phase) + 0.3 * ridge) ** 2
            const growth = gate ? 0.52 : 0.21
            const tint = color
              .clone()
              .multiplyScalar(0.94 + 0.2 * ridge)
              .lerp(moss, growth * patch)
            const repeat = habit === 'shed' ? 3 : sides >= 24 ? 2 : 1
            wood.vertex(pt, tint, (repeat * j) / sides, v)
          } else {
            wood.vertex(pt, color, j / sides, v)
          }
          if (i > 0 && j < sides) {
            const a = first + j
            const b = first + ((j + 1) % stride)
            wood.indices.push(a - stride, b - stride, a, b - stride, b, a)
          }
        }
        if (tip && (radii[i] > 0.018 || sides === 5)) {
          // Recess the exposed centre of old pruning wounds and snapped leaders.
          const center = first + stride
          const depth = end === 'sawn' ? 0 : cut ? -0.33 : 0.51
          const point = here.clone().addScaledVector(axis, seamRadius * depth)
          // Project the sawn end onto a separate disc. Reusing the bark UVs
          // pinches the whole circumference into a stripe across the cut.
          wood.vertex(point, cut ? heartwood : stain, 0.5, cut ? v : v + seamRadius)
          if (cut) {
            const rim = heartwood.clone().lerp(weathered, 0.47).multiplyScalar(0.72)
            for (let j = 0; j < sides; j++) {
              const edge = new Vector3().fromArray(wood.positions, (first + j) * 3)
              const local = edge.clone().sub(here)
              wood.vertex(edge, rim, 0.5 + local.dot(side), v + local.dot(across))
            }
          }
          const ring = cut ? center + 1 : first
          for (let j = 0; j < sides; j++) wood.indices.push(center, ring + j, ring + ((j + 1) % sides))
        }
      }
    }

    const base = new Vector3(x, habit === 'field' ? 0.45 : streetGrade(x, z), z)
    if (habit === 'road' || habit === 'shed' || (habit === 'pollard' && z < 0)) {
      // Trace the lower stem in metres, independently of the crown scale and seed.
      penTree(
        habit,
        base,
        (path, radii, sides, end) => {
          limb(
            path,
            radii.map((r) => r / scale),
            sides,
            knots,
            end,
          )
        },
        branch,
      )
      continue
    }
    function trunkPoint(y: number, xOffset = 0, zOffset = 0) {
      return base.clone().addScaledVector(new Vector3(dx * y + xOffset, y, dz * y + zOffset), scale)
    }
    // Pale trunk at the leaning east pickets, 3773 at 65–76 s.
    const corner = habit === 'silver' && z < 0
    const fork = trunkPoint(young ? 1.12 : arch ? 0.83 : (corner ? 1.78 : 0.88) + random() * 0.37, 0.04)
    const sweep = grain() * 0.18 - 0.09
    const trunk = [
      trunkPoint(-0.06),
      trunkPoint(0.21, sweep * 0.32),
      trunkPoint(0.6, sweep, 0.13 * grain() - 0.065),
      fork,
    ]
    const stout = habit === 'split'
    const thickness = young ? 0.082 : stout ? 0.172 : (corner ? 0.162 : 0.122) + 0.064 * random()
    limb(
      trunk,
      [1.42, 1.04, 0.94, arch ? 0.69 : 0.92].map((n) => n * thickness),
      13,
      random,
      habit === 'stump' || habit === 'crooked' || habit === 'split' ? 'snapped' : undefined,
    )
    for (let i = 0; i < 6; i++) {
      const angle = ((i + knots() * 0.62) * tau) / 6
      const root = thickness * (0.63 + knots() * 0.6)
      const toe = radial(angle + knots() * 0.57 - 0.28, -0.06, thickness + root * 2)
      limb(
        [
          trunk[1],
          base.clone().addScaledVector(radial(angle, 0.04, thickness * 1.3), scale),
          base.clone().addScaledVector(toe, scale),
        ],
        [root * 0.65, root * 0.55, 0.023],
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
      limb([fork, trunkPoint(1.43, 0.16, 0.12)], [0.135, 0.1], 8, random, 'snapped')
    }
    const turn = random() * tau
    const leaders = pruned ? 2 : young ? 4 : 5 + Math.floor(detail() * 3)
    // Older wood carries short fruiting spurs as well as longer, bent growth.
    // Keep these on a separate stream so fine detail never moves the scaffold.
    function spray(root: Vector3, stem: Vector3, angle: number, radius = 0.0084) {
      const curl = twigs() * tau
      const length = scale * (0.55 + 0.68 * twigs())
      const vertical = twigs() < 0.29 + droop ? -0.28 : 0.23
      const elbow = root.clone().addScaledVector(stem, 0.31 + twigs() * 0.29)
      const tip = elbow
        .clone()
        .addScaledVector(stem, 0.24 + twigs() * 0.41)
        .addScaledVector(radial(curl, vertical, 0.14), length * 0.6)
      limb([root, elbow, tip], [radius, radius * 0.67, 0], 3, twigs)
      const buds = 1 + Math.floor(twigs() * 2)
      for (let k = 0; k < buds; k++) {
        const outer = k % 2 === 0
        const start = outer ? elbow : root
        const origin = start.clone().lerp(outer ? tip : elbow, twigs() * 0.87)
        const side = angle + k * 2.4 + twigs()
        const spur = radial(side, vertical * twigs() + twigs() * 0.16 - 0.08, 0.07 + twigs() * 0.16)
        const end = origin
          .clone()
          .addScaledVector(stem, 0.06 + twigs() * 0.43)
          .addScaledVector(spur, length)
        limb([origin, end], [radius * (0.41 + twigs() * 0.27), 0], 3, twigs)
      }
    }

    function branch(
      start: Vector3,
      angle: number,
      rise: number,
      reach: number,
      level: number,
      support = Infinity,
    ) {
      const end = start.clone().addScaledVector(radial(angle, rise, reach), scale)
      const bend = start
        .clone()
        .lerp(end, 0.34 + 0.3 * random())
        .addScaledVector(
          radial(angle + 1.57, random() - 0.36, random() - 0.5),
          scale * 0.56 ** level * 0.51,
        )
      const girth = young ? 0.043 : earlyDrop || gate ? 0.069 : 0.098
      const r = Math.min(support, girth * 0.46 ** level * (0.74 + 0.47 * detail()))
      let crook: Vector3 | undefined
      if (level === 0) {
        const knee = start
          .clone()
          .lerp(bend, 0.47)
          .addScaledVector(radial(angle + 1.57, detail() - 0.5, detail() - 0.5), scale * 0.21)
        crook = bend
          .clone()
          .lerp(end, 0.58)
          .addScaledVector(radial(angle + 1.57, twigs() - 0.45, twigs() - 0.5), scale * 0.19)
        limb([start, knee, bend, crook, end], [r * 1.26, r * 0.91, r * 0.78, r * 0.58, r * 0.39], 8)
      } else {
        limb([start, bend, end], [r, r * 0.68, r * 0.39], level === 1 ? 5 : 4)
      }
      if (level > 0 && twigs() < 0.83) {
        const side = angle + (twigs() < 0.5 ? -1 : 1) * (0.65 + twigs())
        const stem = radial(side, 0.55 * twigs() - droop, 0.18 + twigs() * 0.27)
        spray(start.clone().lerp(bend, 0.29 + twigs() * 0.67), stem.multiplyScalar(scale), side)
      }
      if (level === 2) {
        for (let i = 0; i < 3; i++) {
          const t = i === 1 ? 0.17 + detail() * 0.61 : i / 2
          const foot = bend.clone().lerp(end, t)
          const axis = radial(
            angle + random() * 3.8 - 1.9,
            random() * 0.58 - 0.13 - droop * 0.35,
            0.18 + 0.19 * random(),
          )
          // Spend the former tip ring's three samples on shoot variation,
          // keeping the next branch on the same seed sequence.
          axis.multiplyScalar(0.89 + 0.22 * random())
          const radius = Math.min(0.007 + random() * 0.002, r * (0.68 - t * 0.29))
          const bud = radius * (0.6 + 0.28 * random())
          const tip = foot.clone().addScaledVector(axis, scale)
          limb([foot, tip], [radius, 0], 3)
          const side = angle + 3.6 * twigs() - 1.8
          const origin = foot.clone().lerp(tip, 0.19 + twigs() * 0.68)
          const stem = radial(side, twigs() * 0.59 - 0.21 - droop * 0.41, twigs() * 0.25 + 0.09)
            .multiplyScalar(scale)
            .addScaledVector(axis, scale * 0.45)
          spray(origin, stem, side, bud)
          shoots.push({ start: foot, axis: axis.multiplyScalar(scale), treeTone, apple, leafDrop })
        }
        return
      }
      const count = pruned && level === 0 ? 2 : 2 + Math.floor(detail() * 3)
      const side = detail() < 0.5 ? -1 : 1
      for (let j = 0; j < count; j++) {
        const leader = j === count - 1
        // Attach the lateral to the actual crook. A chord from bend to end
        // can pass several centimetres outside the curved parent.
        const t = leader ? 1 : (j + 0.64 * random()) / (count - 1)
        let origin = end
        if (!leader) {
          if (!crook) origin = bend.clone().lerp(end, t)
          else if (t < 0.58) origin = bend.clone().lerp(crook, t / 0.58)
          else origin = crook.clone().lerp(end, (t - 0.58) / 0.42)
        }
        const parent = r * (0.39 + (level ? 0.29 : 0.39) * (1 - t))
        const lateral = side * (j % 2 ? -1 : 1) * (0.56 + detail() * 1.08)
        const direction = angle + (leader ? 0 : lateral) + random() * 0.85 - 0.42
        const vertical = (0.22 + random() * 1.12) * (level ? 0.62 : 1) - droop * detail()
        const spread = (0.43 + random() * 0.73) * (level ? 0.66 : 1)
        branch(origin, direction, vertical, spread, level + 1, leader ? parent : parent * 0.82)
      }
    }
    if (habit === 'split') {
      // IMG_3803 at 238.8 s. The scar faces the field. A single slanting
      // scaffold survives above the break, with a few narrow water shoots.
      const shoulder = trunkPoint(1.74, 0.27)
      const broken = trunkPoint(2.38, 0.32, -0.08)
      limb([trunk[2], fork, shoulder, broken], [0.115, 0.128, 0.136, 0.101], 9, random, 'snapped')
      limb([fork, trunkPoint(1.38, -0.17)], [0.088, 0.061], 7, random, 'snapped')
      branch(shoulder, 0.18, 0.88, 0.77, 1)
      branch(shoulder, 3.03, 0.64, 0.89, 1)
      branch(broken, 4.79, 1.23, 0.47, 1)
      branch(broken, 1.72, 1.31, 0.38, 1)
      branch(fork, 0.31, 0.68, 1.04, 2)
      continue
    }
    if (arch) {
      // IMG_3803 at 174–176 s. Opposing curved limbs over the walk, with
      // pendant growth below their crests and low branches to the outside.
      const east = habit === 'eastArch'
      const inward = east ? 0.14 : 3.37
      const outward = inward + Math.PI
      const elbow = crown.clone().addScaledVector(radial(inward, 0.62, 0.23), scale)
      const crest = crown.clone().addScaledVector(radial(inward, 1.08, 1.07), scale)
      const tip = crown.clone().addScaledVector(radial(inward, 0.94, 1.78), scale)
      const curve = crown.clone().addScaledVector(radial(inward, 0.96, 0.65), scale)
      limb([crown, elbow, curve, crest, tip], [0.109, 0.089, 0.078, 0.061, 0.035], 9)
      branch(elbow, inward + 0.92, 1.39, 0.63, 0)
      branch(crest, inward - 0.75, 0.72, 0.61, 1)
      branch(tip, inward, 0.22, 0.54, 1)
      branch(tip, inward + 1.5, 0.43, 0.66, 1)
      for (let j = 0; j < 15; j++) {
        const point = j < 7 ? curve.clone().lerp(crest, twigs()) : crest.clone().lerp(tip, twigs())
        const stem = radial(twigs() * tau, -0.2 - 0.52 * twigs(), 0.22)
        spray(point, stem, inward)
      }
      branch(trunk[2], outward, east ? 0.88 : 0.67, 1.51, 0)
      branch(crown, outward + 1.32, 1.58, 0.68, 0)
      branch(crown, outward - 1.16, 1.87, 0.83, 0)
      continue
    }
    if (habit === 'field') {
      // IMG_3799–3800. A narrow upright leader, a long bough above the
      // turned soil and short downward fruiting spurs along its underside.
      const high = trunkPoint(2.37, 0.14)
      const low = trunkPoint(1.82, 0.09)
      limb([crown, low, high], [0.118, 0.099, 0.087], 10)
      branch(crown, 2.19, 0.63, 1.52, 0)
      branch(low, 5.21, 0.82, 0.86, 0)
      branch(high, 0.53, 1.12, 0.24, 0)
      branch(high, 4.83, 0.94, 0.46, 0)
      branch(high, 2.45, 0.47, 0.42, 1)
      const elbow = crown.clone().addScaledVector(radial(2.32, 0.41, 0.65), scale)
      const tip = elbow.clone().addScaledVector(radial(2.17, -0.06, 0.93), scale)
      limb([crown, elbow, tip], [0.063, 0.042, 0.021], 7)
      branch(tip, 2.39, -0.24, 0.36, 1)
      branch(elbow, 1.57, 0.55, 0.46, 1)
      branch(low, 5.63, 0.43, 1.18, 0)
      branch(high, 3.15, 0.68, 0.8, 1)
      for (let i = 0; i < 13; i++) {
        spray(
          elbow.clone().lerp(tip, twigs()),
          radial(twigs() * tau, -0.12 - 0.43 * twigs(), 0.28),
          2.32,
        )
      }
      continue
    }
    if (young && z > 40) {
      // Low, fruit-bearing fork leaning away from the cut stalks in IMG_3795.
      branch(trunk[2], 2.07, 1.03, 1.21, 0)
      branch(crown, 2.38, 1.92, 0.43, 0)
      branch(crown, 4.61, 1.16, 0.67, 0)
      branch(crown, 0.57, 1.43, 0.77, 0)
      branch(trunk[2], 3.48, 0.83, 0.29, 1)
      continue
    }
    for (let i = 0; i < leaders; i++) {
      const angle = turn + (tau * i) / leaders + 0.4 * random()
      const spread = pruned ? 0.84 : i === 0 ? 0.22 : 0.74 + 0.7 * random()
      const origin =
        i === 0 || habit === 'crooked' ? crown : trunk[2].clone().lerp(crown, 0.22 + 0.78 * random())
      branch(origin, angle, (pruned ? 1.95 : 1.31) + random() - spread * 0.47, spread, 0)
      if (!young && (pruned || detail() < 0.32)) {
        const cut = origin.clone().lerp(crown, detail() * 0.6)
        const stub = radial(angle + 0.56, 0.1 + detail() * 0.38, 0.2 + detail() * 0.23)
        limb(
          [cut, cut.clone().addScaledVector(stub, scale)],
          pruned ? [0.115, 0.087] : [0.072, 0.041],
          7,
          detail,
          detail() < 0.5 ? 'snapped' : undefined,
        )
      }
    }
    if (habit === 'bench') {
      // The fruit tree hangs over the number plate and the eastern end
      // of the bench in the October walk at 470, 542 and 547 s.
      branch(crown, 5.38, 0.45, 1.64, 0)
      branch(crown, 4.13, 0.65, 1.34, 0)
      branch(crown, 6.14, 0.58, 1.51, 0)
      branch(crown, 5.79, 0.24, 1.17, 1)
    }
  }
  const geometry = wood.geometry()
  // Duplicated UV edges need a common normal to avoid a stripe down each limb.
  const normals = geometry.getAttribute('normal')
  const normal = new Vector3()
  const other = new Vector3()
  for (let i = 0; i < seams.length; i += 2) {
    const a = seams[i]
    const b = seams[i + 1]
    normal.fromBufferAttribute(normals, a).add(other.fromBufferAttribute(normals, b)).normalize()
    normals.setXYZ(a, normal.x, normal.y, normal.z)
    normals.setXYZ(b, normal.x, normal.y, normal.z)
  }
  return { wood: geometry, shoots }
}

export function foliage(shoots: Shoot[], season: Season, november: boolean) {
  const leaves = new Batch()
  const random = randomStream(9381)
  // October photos 138 and 141 show green, ochre and nearly bare trees side by side.
  const palettes = {
    spring: ['#789441', '#a4b84d', '#c9db83'],
    summer: ['#435b35', '#637b37', '#a4af51'],
    autumn: ['#ad542c', '#e2bc44', '#6e843b'],
    winter: ['#392e32', '#463737', '#393235'],
  }
  const leavesPalette = palettes[season].map((c) => new Color(c))
  const twigPalette = palettes.winter.map((c) => new Color(c))
  const latePalette = ['#c27a37', '#a0a84d', '#425f36'].map((c) => new Color(c))
  for (const { start, axis, treeTone, apple, leafDrop } of shoots) {
    const bare = season === 'winter' || (november && leafDrop === 'early')
    const green = season === 'autumn' && leafDrop === 'late'
    const palette = bare ? twigPalette : green ? latePalette : leavesPalette
    const tone = apple === 'red' ? 0.96 : treeTone
    const density = bare
      ? 1
      : { spring: 0.65, summer: 1, autumn: green ? 0.93 : 0.08 + tone * 0.72 }[season]
    const shootTone = tone * 0.76 + random() * 0.24
    const count = bare ? 3 : 4
    for (let i = 0; i < count; i++) {
      const angle = random() * tau
      const along = axis
        .clone()
        .normalize()
        .add(radial(angle, random() - 0.66, 1.12))
        .normalize()
      const across = radial(angle + 1.57, random() * 1.8 - 0.9, 1)
        .cross(along)
        .normalize()
      const size = (0.51 + random() * 0.4) * (bare ? 0.75 : season === 'spring' ? 0.82 : 1)
      const base = start.clone().addScaledVector(axis, (i + random()) / count)
      const hue = (shootTone * 0.78 + random() * 0.22) * 2
      const index = Math.floor(hue)
      const color = palette[index]
        .clone()
        .lerp(palette[index + 1], hue - index)
        .multiplyScalar(0.76 + random() * 0.56)
      if (random() > density) continue
      const tile = bare ? 2 + Math.floor(random() * 2) : 0
      const n = leaves.positions.length / 3
      for (const v of [0, 1]) {
        for (const u of [0, 1]) {
          const p = base
            .clone()
            .addScaledVector(along, size * (v - 0.04))
            .addScaledVector(across, size * (u - 0.5) * (bare ? 0.57 : 1))
          // Reverse the UVs on alternate sprays to vary the side shoots.
          const side = i % 2 ? 1 - u : u
          leaves.vertex(p, color, bare ? (tile + side) / 4 : side / 2, v)
        }
      }
      leaves.indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
    }
  }
  return leaves.geometry()
}

// A few fruit persist into the bare November comparison views (IMG_3738, IMG_3795).
export function apples(shoots: Shoot[], late: boolean) {
  const fruit = new Batch()
  const random = randomStream(523)
  for (const { start, axis, apple } of shoots) {
    if (!apple) continue
    const retain = random()
    const center = start.clone().addScaledVector(axis, 0.3 + 0.67 * random())
    const radius = 0.029 + random() * 0.013
    const skin = new Color(apple === 'gold' ? '#ddd267' : '#ae2420').lerp(
      new Color(apple === 'gold' ? '#bf9239' : '#df5131'),
      random(),
    )
    if (retain > (late ? 0.16 : 0.32) * (apple === 'gold' ? 0.62 : 1)) continue
    center.y -= radius * 0.86
    const first = fruit.positions.length / 3
    const sides = 7
    for (const [height, width] of [
      [-0.82, 0.46],
      [-0.23, 0.92],
      [0.42, 1],
      [0.86, 0.52],
    ]) {
      const ring = fruit.positions.length / 3
      for (let i = 0; i < sides; i++) {
        const p = center.clone().addScaledVector(radial((tau * i) / sides, height, width), radius)
        fruit.vertex(p, skin, 0, 0)
        const a = ring + i
        const b = ring + ((i + 1) % sides)
        if (ring > first) fruit.indices.push(a - sides, a, b - sides, b - sides, a, b)
        if (i > 1 && height < -0.8) fruit.indices.push(ring, a - 1, a)
        if (i > 1 && height > 0.8) fruit.indices.push(ring, a, a - 1)
      }
    }
  }
  return fruit.geometry()
}
