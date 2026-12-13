import { followStreet, streetGrade } from '../terrain/frontage.ts'
import {
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  Matrix4,
  SRGBColorSpace,
  Vector3,
} from 'three'
import type { Season } from '../../model/daylight.ts'
import { randomStream } from '../random.ts'
import { laneZ, roadSkew } from '../terrain/context.ts'
import type { planting } from '../trees/grow.ts'

// IMG_3773 at 42–48 s. The first stem doubles back, the slender one
// leans towards the roof and the broken fork stands clear of the gable.
export const logHouseTrees: { approx: true; rows: (typeof planting.groups)[number] } = {
  approx: true,
  rows: [
    [-13.4, -10.3, 0.91, -0.53, -0.03, 'crooked'],
    [-15.47, -12.1, 1.16, 0.03, 0.04, 'shed'],
    [-17.6, -10.9, 1.01, -0.26, -0.09, 'young'],
    [-22.4, -15.5, 1.18, -0.26, 0.01, 'split'],
  ],
}

const cells = 4
const size = 384

// Each tile is a single spray, attached at bottom centre. The outer twigs
// stay put as buds open and the leaves fall. Last row includes pine boughs.
export function treeAtlas(season: Season) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * cells
  const ctx = canvas.getContext('2d')!
  const palette = {
    spring: ['#616d38', '#879844', '#a7b95a', '#c0c878'],
    summer: ['#344326', '#4c5f2e', '#72853e', '#96a54f'],
    autumn: ['#683e28', '#905a25', '#b6782d', '#dba844'],
    winter: [],
  }[season]
  for (let tile = 0; tile < 15; tile++) {
    const pine = tile >= 12
    // Fruit trees are seen against the sky through several overlapping
    // sprays. Keep their outer forks airy, even after mip filtering.
    const orchard = tile < 8
    const tones = pine
      ? ['#25392d', '#344b3a', '#455b42', '#60744e']
      : orchard && season === 'autumn' && tile % 2
        ? ['#404424', '#64662b', '#898336', '#bba645']
        : palette
    const random = randomStream(623 + tile * 71)
    const leaf = randomStream(117 + tile)
    const segments: number[][] = []
    let extent = 0,
      height = 0
    function fork(x: number, y: number, angle: number, length: number, depth: number) {
      const dx = length * Math.sin(angle),
        dy = length * Math.cos(angle)
      extent = Math.max(extent, Math.abs(x + dx))
      height = Math.max(height, y + dy)
      segments.push([x, y, x + dx, y + dy, depth])
      if (!depth) return
      for (let i = -1; i <= 1; i++) {
        const t = i === 0 ? 1 : 0.35 + 0.65 * random()
        const a = angle * 0.78 + i * (0.39 + 0.64 * random()) + 0.52 * (random() - 0.5)
        fork(x + dx * t, y + dy * t, a, length * (0.46 + random() * 0.38), depth - 1)
      }
    }
    fork(0, 0, random() * 0.29 - 0.145, 1, orchard ? 5 : 6)
    ctx.save()
    ctx.translate(size * ((tile % cells) + 0.5), size * (1 + Math.floor(tile / cells)) - 3)
    ctx.scale(1, -1)
    ctx.beginPath()
    ctx.rect(-size / 2 + 5, 0, size - 10, size - 9)
    ctx.clip()
    const sx = (size / 2 - 24) / extent,
      sy = (size - 28) / height
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#574d42'
    const density = pine ? 18 : { spring: 7, summer: 13, autumn: tile % 6, winter: 0 }[season]
    for (const [x, y, X, Y, depth] of segments) {
      ctx.lineWidth = pine
        ? 1.1 + 0.38 * 1.79 ** depth
        : orchard
          ? 0.32 + 0.39 * 1.94 ** depth
          : 0.54 + 0.33 * 1.83 ** depth
      // Several leafless sprays overlap when looking along the lane.
      // Keep daylight between their outer twigs through the winter.
      if (orchard && season === 'winter') ctx.lineWidth *= 0.56
      ctx.beginPath()
      ctx.moveTo(x * sx, y * sy)
      ctx.lineTo(X * sx, Y * sy)
      ctx.stroke()
      if (depth) continue
      const tone = (Y / height) * 1.6 + leaf() * 2.5 - 0.75
      for (let i = 0; i < density * (orchard ? 2 : 1); i++) {
        ctx.fillStyle = tones[Math.max(0, Math.min(3, Math.floor(tone + leaf())))]
        const r = 1.2 + leaf() * 3.2
        ctx.beginPath()
        ctx.ellipse(
          X * sx + leaf() * 32 - 16,
          Y * sy + leaf() * 36 - 18,
          r,
          0.59 * r,
          leaf() * Math.PI,
          0,
          Math.PI * 2,
        )
        ctx.fill()
      }
    }
    ctx.restore()
  }
  // At the far field edge a whole clump is only 6–15 pixels high.
  // Keep overlapping brush opaque where mipmaps lose individual twigs.
  const brush = randomStream(791)
  ctx.save()
  ctx.translate(3 * size, 3 * size)
  ctx.scale(size, size)
  ctx.beginPath()
  ctx.rect(0.02, 0.02, 0.96, 0.65)
  ctx.clip()
  const tones = {
    spring: ['#454834', '#646d42'],
    summer: ['#323822', '#495532'],
    autumn: ['#3d312c', '#615143'],
    winter: ['#362f2d', '#50463f'],
  }[season]
  for (let i = 0; i < 220; i++) {
    const x = 0.09 + brush() * 0.82
    const y = 0.68 - brush() * (0.52 - 1.4 * (x - 0.54) ** 2)
    const r = 0.018 + 0.09 * brush()
    ctx.fillStyle = tones[brush() > 0.35 + y * 0.8 ? 1 : 0]
    ctx.beginPath()
    ctx.ellipse(x, y, r * 0.63, r, brush() - 0.5, 0, 2 * Math.PI)
    ctx.fill()
  }
  ctx.restore()
  // Solid patch sampled by the timber in the same draw call.
  ctx.fillStyle = '#fff'
  ctx.fillRect(3.3 * size, 3.7 * size, size * 0.4, size * 0.3)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 2
  return map
}

type Habit = 'fruit' | 'whitewashed' | 'hazel' | 'scrub' | 'deciduous' | 'pine' | 'brush'

function isFruitTree(habit: Habit) {
  return habit === 'fruit' || habit === 'whitewashed'
}

// Grow unit-height models once, then vary the dimensions and aspect in
// each stand. A spray bends out of the plane of its neighbours, so even
// directly overhead the crown has an irregular, overlapping silhouette.
function sapling(habit: Habit, seed: number) {
  const random = randomStream(seed)
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  function vertex(p: Vector3, color: Color, u = 0.875, v = 0.0375) {
    positions.push(p.x, p.y, p.z)
    colors.push(color.r, color.g, color.b)
    uv.push(u, v)
  }
  const bark = new Color('#514639')
  function limb(a: Vector3, b: Vector3, r: number, end: number, sides: number, color = bark) {
    const axis = b.clone().sub(a).normalize()
    const right = axis
      .clone()
      .cross(new Vector3(1, 0, 0))
      .normalize()
    const forward = axis.clone().cross(right)
    const base = positions.length / 3
    for (let i = 0; i < sides; i++) {
      const angle = (i * 2 * Math.PI) / sides
      const normal = right
        .clone()
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(forward, Math.sin(angle))
      const tone = color.clone().multiplyScalar(0.7 + 0.6 * random())
      vertex(a.clone().addScaledVector(normal, r), tone)
      vertex(b.clone().addScaledVector(normal, end), tone)
      const j = base + 2 * i,
        k = base + 2 * ((i + 1) % sides)
      indices.push(j, k, j + 1, j + 1, k, k + 1)
    }
  }
  const pine = habit === 'pine',
    near = isFruitTree(habit),
    hazel = habit === 'hazel',
    scrub = habit === 'scrub' || hazel
  function spray(root: Vector3, angle: number, reach: number, lift: number, width: number) {
    const tile = pine
      ? 12 + Math.floor(random() * 3)
      : near || hazel
        ? Math.floor(random() * 8)
        : 8 + Math.floor(random() * 4)
    const start = positions.length / 3
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const tilt = (random() - 0.5) * width * (pine ? 0.31 : 0.56)
    const tone = new Color().setScalar(0.68 + root.y * 0.47 + random() * 0.26)
    for (const u of [-0.5, 0, 0.5]) {
      for (const v of [0, 1]) {
        const d = v * reach - Math.abs(u) * width * 0.34
        vertex(
          new Vector3(
            root.x + c * d - s * u * width,
            root.y + lift * v + tilt * u,
            root.z + s * d + c * u * width,
          ),
          tone,
          ((tile % cells) + 0.5 + u * 0.99) / cells,
          1 - (Math.floor(tile / cells) + 0.995 - v * 0.99) / cells,
        )
      }
    }
    for (const n of [start, start + 2]) indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
  }

  if (habit === 'brush') {
    const tone = new Color('#ffffff')
    for (const angle of [0, Math.PI / 2]) {
      const n = positions.length / 3
      for (const x of [-0.5, 0.5]) {
        for (const y of [0, 1]) {
          vertex(
            new Vector3(x * Math.cos(angle), y * 1.07 - 0.065, x * Math.sin(angle)),
            tone,
            0.875 + x * 0.25,
            0.08 + y * 0.17,
          )
        }
      }
      indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
    }
    return geometry()
  }

  const foot = new Vector3(0, -0.035, 0)
  const tip = new Vector3(random() * 0.12 - 0.06, near ? 0.54 : 0.83, random() * 0.12 - 0.06)
  const crotch = foot.clone().lerp(tip, 0.44)
  if (near) {
    crotch.x += 0.025
    crotch.z -= 0.013
    const base = habit === 'whitewashed' ? new Color('#c9c4b4') : bark
    limb(foot, crotch, 0.024, 0.019, 6, base)
    limb(crotch, tip, 0.019, 0.01, 5)
  } else if (!scrub) {
    limb(foot, tip, 0.016, 0.004, 3)
  }
  const count = near ? 7 : pine || hazel ? 10 : scrub ? 6 : 8
  for (let i = 0; i < count; i++) {
    const t = i / count,
      angle = 2.4 * i + 0.6 * random()
    const spread = (0.37 + random() * 0.23) * (1 - (pine ? 0.74 : 0.52) * t ** 2)
    if (hazel) {
      // Shorter outer sprays fill the base along the verge.
      spray(foot, angle, 0.51 - 0.32 * t, 0.24 + 0.86 * t, 0.64 + random() * 0.28)
    } else if (scrub) {
      // Coppice shoots start together at ground level, without a clean
      // length of trunk showing between the crown and the field.
      spray(foot, angle, spread, 0.58 + t * 0.45, 0.52 + random() * 0.3)
    } else if (near) {
      const root = crotch.clone().lerp(tip, t)
      const joint = root
        .clone()
        .add(
          new Vector3(
            Math.cos(angle) * spread * 0.45,
            0.11 + random() * 0.16,
            Math.sin(angle) * spread * 0.45,
          ),
        )
      limb(root, joint, 0.01, 0.004, 4)
      for (const offset of [-0.58, 0.58]) {
        spray(
          joint,
          angle + offset,
          spread * (0.34 + random() * 0.46),
          (1 - joint.y) * (0.4 + 0.61 * random()),
          0.28 + random() * 0.25,
        )
      }
      if (habit === 'whitewashed' && i < 4) {
        // Lower boughs arch out over the sheet fence.
        const end = joint.clone().add(new Vector3(0.16 * Math.cos(angle), 0.05, 0.16 * Math.sin(angle)))
        limb(joint, end, 0.005, 0.003, 4)
        for (const turn of [-0.49, 0, 0.49]) {
          const rise = (turn === 0 ? 1 : -1) * (0.16 + 0.13 * random())
          spray(end, angle + turn, 0.16 + 0.13 * random(), rise, 0.39)
        }
      }
    } else {
      const root = foot.clone().lerp(tip, 0.36 + 0.64 * t)
      spray(
        root,
        angle,
        spread,
        pine ? 0.065 + random() * 0.15 : (1 - root.y) * (0.57 + random() * 0.41),
        spread * (1.22 + random() * 0.61),
      )
    }
  }
  if (!scrub) spray(tip, random() * 6.28, 0.09, 1 - tip.y, near ? 0.43 : 0.3)
  return geometry()

  function geometry() {
    const result = new BufferGeometry()
    result.setAttribute('position', new Float32BufferAttribute(positions, 3))
    result.setAttribute('color', new Float32BufferAttribute(colors, 3))
    result.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    result.setIndex(indices)
    result.computeVertexNormals()
    return result
  }
}

// Approximate stands traced from the two satellite scales. Width is the
// horizontal scale of a unit crown, independent of the tree's height.
export function woodland() {
  const random = randomStream(3452)
  const patches = new Map<string, { habit: Habit; matrices: number[]; tones: number[] }>()
  const matrix = new Matrix4()
  const tone = new Color()
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []

  // Concentrate occlusion at the stem, with a much softer skirt out to
  // the drip line. Distant trunks merge with their own understorey.
  function contact(x: number, z: number, width: number) {
    const base = positions.length / 3
    positions.push(x, 0.029, z)
    colors.push(0, 0, 0, 0.36)
    for (let i = 0; i < 9; i++) {
      const a = (i * Math.PI * 2) / 9
      const dx = Math.cos(a) * width,
        dz = Math.sin(a) * width
      positions.push(x + dx * 0.11, 0.029, z + dz * 0.11, x + dx * 0.5, 0.029, z + dz * 0.5)
      colors.push(0, 0, 0, 0.135, 0, 0, 0, 0)
      const j = base + 1 + 2 * i,
        k = base + 1 + 2 * ((i + 1) % 9)
      indices.push(base, k, j, j, k, j + 1, j + 1, k, k + 1)
    }
  }

  function plant(habit: Habit, x: number, z: number, h: number, width: number) {
    const lane = laneZ(x, z)
    // High fruit-tree forks can overhang the verge by the log house.
    const clearance = width * (isFruitTree(habit) ? 0.38 : habit === 'hazel' ? 0.57 : 0.8)
    if (lane > -58 - clearance && lane < -19 + clearance) return
    const near = Math.hypot(x, z - 10) < 65
    const region = near ? 'yards' : lane < -58 ? 'south' : x > 0 ? 'west' : 'east'
    const key = region + '-' + habit
    let batch = patches.get(key)
    if (!batch) {
      batch = { habit, matrices: [], tones: [] }
      patches.set(key, batch)
    }
    matrix.makeRotationY(random() * Math.PI * 2)
    matrix.scale(new Vector3(width, h, width * (0.76 + random() * 0.36)))
    matrix.setPosition(x, streetGrade(x, z), z)
    batch.matrices.push(...matrix.elements)
    const tint = random() - 0.5
    tone.setRGB(1 + tint * 0.36, 1, 0.94 - tint * 0.44).multiplyScalar(0.68 + 0.56 * random())
    batch.tones.push(tone.r, tone.g, tone.b)
    if (near) contact(x, z, width)
  }

  // IMG_3726, 3797 and the street walk. Larger limbs behind the log house,
  // short abandoned orchard runs and a few isolated trees in the west yard.
  for (const [x, z, h, width] of [
    [-22.4, 1.7, 8.6, 7],
    [-25.7, 4, 10, 7.4],
    [-21.1, 8.4, 6, 4.9],
    [-23.5, 15.1, 5.2, 5],
    [-32.1, -8, 9, 8.4],
    [-30.6, -0.1, 7.4, 8.5],
    [26.5, -8.4, 6.5, 6],
    [31.2, -4.1, 6, 5],
    [26.9, 4.8, 8.1, 7.8],
    [29.3, 17.6, 5, 5.8],
    [26, 23.8, 6.4, 6.1],
    [32.3, 31, 6, 6.7],
  ])
    plant('fruit', x, z, h, width)

  // Broken strips follow field margins and old fence lines. Correlate
  // height along each strip so adjacent crowns form uneven groups.
  function belt(
    x: number,
    z: number,
    endX: number,
    endZ: number,
    depth: number,
    count: number,
    height: number,
    pines = 0,
  ) {
    const dx = endX - x,
      dz = endZ - z,
      length = Math.hypot(dx, dz)
    const phase = random() * 6.28
    for (let i = 0; i < count; i++) {
      const t = (i + random()) / count
      const wave = Math.sin(t * length * 0.12 + phase)
      const across = depth * (random() - 0.5 + wave * 0.1)
      const h = height * (0.64 + 0.51 * random() + 0.15 * wave)
      const pine = random() < pines
      const habit = pine ? 'pine' : height < 5 ? 'scrub' : 'deciduous'
      const width = h * (pine ? 0.42 + random() * 0.17 : height < 5 ? 1.36 : 0.57 + random() * 0.33)
      plant(habit, x + dx * t - (dz * across) / length, z + dz * t + (dx * across) / length, h, width)
    }
  }

  // Small groups of suckers around a taller core. The outer shoots
  // thin out close to the ground at the ragged edge of each clump.
  function thicket(x: number, z: number, rx: number, rz: number, height: number, count: number) {
    const phase = random() * Math.PI * 2
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(i / count),
        a = phase + i * 2.4 + random() * 0.48
      const h = height * (0.84 + random() * 0.32) * (1 - 0.63 * r * r)
      plant('scrub', x + rx * r * Math.cos(a), z + rz * r * Math.sin(a), h, h * (1.12 + random() * 0.56))
    }
  }

  // IMG_3803 at 69–81 s and 166 s. Broken brush behind the east fence,
  // a few smaller tangles beyond the opposite row of fruit trees.
  thicket(-23, 6, 1.8, 3, 2.7, 5)
  thicket(-20.8, 14, 1.5, 4, 3.9, 8)
  thicket(-20.1, 20, 1.5, 3.7, 3.1, 6)
  thicket(-19.5, 28.5, 1.5, 3.2, 2.3, 5)
  thicket(-19.8, 31.4, 1.4, 1.5, 1.2, 3)
  thicket(24.8, 16, 1.9, 4.7, 3.4, 7)
  thicket(23.5, 25.8, 1.8, 3.2, 2.3, 5)
  thicket(24.6, 34, 2, 4, 2.7, 6)
  thicket(22.2, 39, 1, 1.4, 1.1, 3)

  belt(-38, -9, -31, 31, 9, 14, 8)
  belt(-54, 34, -28, 28, 7, 12, 5.8)
  belt(-47, 3, -99, 9, 16, 24, 10)
  belt(-60, -9, -103, -6, 7, 11, 6)
  belt(-79, 22, -100, 41, 10, 13, 8)
  belt(-98, 39, -99, 77, 8, 13, 9)
  belt(-96, 71, -96, 108, 5, 9, 11)
  belt(-138, -8, -128, 63, 11, 22, 8)
  belt(-149, 26, -258, 34, 17, 48, 10)
  belt(-221, -2, -309, 12, 14, 37, 11)
  belt(28, 35, 54, 40, 5, 10, 5.5)
  belt(55, -10, 59, 26, 9, 17, 9)
  belt(61, 33, 96, 48, 12, 16, 8)
  belt(76, -9, 97, -2, 8, 9, 7)
  belt(120, 5, 300, -4, 13, 60, 11)
  belt(111, 39, 220, 65, 15, 47, 12)

  // Tall, mostly evergreen forest on the far side of the divided road.
  // Leave the eastern junction open and stagger the depths of the clearings.
  belt(-283, -64, 296, -84, 12, 212, 15, 0.67)
  belt(-260, -87, 310, -107, 33, 494, 21, 0.86)
  belt(-292, -126, 281, -146, 45, 385, 20, 0.91)
  belt(-216, -74, 210, -89, 13, 194, 6.4, 0.16)
  belt(-305, -120, -317, -220, 24, 62, 17, 0.62)

  // IMG_3799 looks through low, discontinuous scrub to a mixed skyline.
  // The western woodland projects farther into the meadow. The diagonal
  // eastern belt follows the side road out into the fields.
  belt(158, 113, 211, 129, 9, 21, 9)
  belt(185, 120, 230, 235, 38, 128, 16, 0.35)
  belt(230, 235, 280, 430, 48, 149, 19, 0.46)
  belt(280, 430, 290, 545, 46, 57, 19, 0.51)
  belt(-375, 0, -130, 520, 15, 198, 11.5)

  // IMG_3803 at 194–216 s. Leave the northern pasture open. Isolated
  // scrub in the meadow stays low, with taller growth along the distant
  // woodland edge and the diagonal track visible in the wider aerial.
  thicket(139, 184, 10, 6, 3.8, 11)
  thicket(101, 211, 6, 5, 2.2, 7)
  thicket(56, 275, 5, 4, 1.7, 5)
  thicket(-29, 297, 5, 3, 2.1, 6)
  thicket(-82, 247, 6, 6, 2.4, 7)
  thicket(-121, 291, 9, 6, 2.9, 8)
  belt(157, 126, 183, 229, 14, 36, 4.4)
  belt(187, 235, 215, 344, 21, 34, 4.8)
  belt(-252, 221, -123, 495, 13, 67, 4.3)
  belt(-105, 463, -37, 424, 26, 26, 8.5)
  belt(-41, 437, 74, 471, 32, 36, 7)
  belt(60, 468, 181, 410, 44, 47, 10)

  // The orchard renderer handles these trunks. Retain their ground
  // contacts and the four random draws per former woodland instance
  // so the scrub and distant field margins stay in place.
  for (const [x, z, scale] of logHouseTrees.rows) {
    contact(x, z, scale * 4.8)
    for (let i = 0; i < 4; i++) random()
  }
  plant('scrub', -23.7, -15, 3.6, 3.7)
  thicket(-23.4, -15.1, 1.7, 0.75, 2.1, 7)

  // Back the sparse crowns with scrub along the same aerial boundaries.
  // The west edge comes forward, leaving the long view up the field clear.
  function brushLine(x: number, z: number, endX: number, endZ: number, height: number) {
    const length = Math.hypot(endX - x, endZ - z)
    for (let d = 0; d < length; d += 1.5 + random() * 2.4) {
      const t = d / length
      const h = height * (0.63 + random() * 0.46 + 0.13 * Math.sin(d * 0.16))
      plant(
        'brush',
        x + t * (endX - x) + random() * 9 - 4.5,
        z + t * (endZ - z) + random() * 9 - 4.5,
        h,
        7 + random() * 8,
      )
    }
  }
  brushLine(158, 113, 212, 133, 5.3)
  brushLine(184, 120, 230, 235, 8.2)
  brushLine(230, 235, 280, 430, 12)
  brushLine(280, 430, 181, 410, 10)
  brushLine(181, 410, 74, 471, 10)
  brushLine(74, 471, -37, 424, 8.5)
  brushLine(-37, 424, -138, 463, 9)
  brushLine(-138, 463, -304, 148, 8)

  // The low forest fringe hides the far shoulder under the pine crowns.
  // Leave a few gaps between the clumps along the nearer house fronts.
  brushLine(-162, -64, 156, -75, 4.9)
  brushLine(-141, -75, 142, -84, 6.1)
  for (const [x, z, height] of [
    [-43, -7, 4.6],
    [-58, -10, 2.8],
    [-83, -8, 4.3],
    [-99, -6, 3.5],
    [57, -8, 3.8],
    [70, -10, 2.7],
    [86, -8, 3.6],
  ])
    thicket(x, z, 7.2, 2.8, height, 11)

  // IMG_3803 at 206.5–225.1 s. The taller crowns sit back from the
  // west pickets. The last tangle drops away at the field corner.
  // Append after the existing stands to preserve their seeded placement.
  const headland = {
    approx: true,
    clumps: [
      [24.2, 39.8, 1.9, 2.6, 3.4, 8],
      [27.6, 43.3, 2.1, 3.2, 4.1, 9],
      [22.7, 45.7, 1.5, 2.5, 2.6, 6],
      [25.1, 48.7, 2.1, 2.7, 3.7, 8],
      [22.4, 50.9, 1.1, 1.6, 1.9, 4],
    ],
    trees: [
      [28.7, 41.5, 6.4, 6.2],
      [26.3, 46.5, 7.1, 5.4],
    ],
  } as const
  for (const [x, z, rx, rz, h, count] of headland.clumps) thicket(x, z, rx, rz, h, count)
  for (const [x, z, h, width] of headland.trees) plant('deciduous', x, z, h, width)

  // October 13 at 457–459, 479, 489 and 514 s, and photo 157.
  // Limewash stops at the first forks in the adjoining orchard.
  // The tree leaning over the red panels hides part of the entrance.
  for (const [x, z, h, width] of [
    [24.6, -12.6, 5.5, 5.8],
    [29.8, -11.9, 6.2, 5.9],
    [31.6, -16.1, 6.4, 8.7],
    [34.4, -7.2, 5.6, 5.1],
    [25, -2.8, 4.7, 5.6],
  ])
    plant('whitewashed', x, z, h, width)
  thicket(25.2, -16.4, 1.1, 0.38, 1.24, 7)
  thicket(32.6, -15, 1.2, 0.54, 3.2, 6)
  thicket(28, -9.9, 1.6, 0.75, 1.3, 5)

  // The lane remains open beside the log house (445–452 s).
  // Farther along, ragged crowns and low suckers follow the verge
  // towards the two vanishing points. Keep clear of driveway mouths.
  for (const [x, h, width] of [
    [-30, 8.1, 8.6],
    [-38, 6.4, 7.2],
    [-45, 8.8, 8.6],
    [41, 7.8, 8.9],
    [48, 6.7, 7.5],
    [57, 7.1, 7.5],
  ]) {
    const z = Math.max(-16.6, roadSkew * x - 15.2)
    plant('fruit', x, z, h, width)
    thicket(x, z - 0.4, 2.9, 0.89, 3.5, 7)
  }
  for (const [start, end] of [
    [-52, -106],
    [-144, -285],
    [67, 164],
    [177, 290],
  ]) {
    const a = roadSkew * start
    const b = roadSkew * end
    const count = Math.round(Math.abs(start - end) / 5)
    belt(start, a - 11, end, b - 11, 5, count, 8.4)
    belt(start, a - 15.1, end, b - 15.1, 2, count, 3.1)
  }

  // At 450 s the first low, spreading shrubs start beyond the open
  // pull-off. Stagger the taller stems towards the old house.
  for (const [x, lane, h, width] of [
    [-17.8, -17.6, 1, 1.8],
    [-18.2, -18.2, 0.52, 1.3],
    [-19.1, -16.8, 2.1, 3.2],
    [-20.3, -17.8, 1.45, 2],
    [-21.1, -18.2, 0.84, 1.36],
    [-22.9, -17.1, 3.1, 3.1],
    [-24.2, -17.9, 1.3, 1.75],
    [-26.6, -16.8, 2.6, 3.7],
    [-27.1, -18.1, 1.13, 1.48],
    [-30.2, -17.5, 2.1, 2.5],
    [-37.6, -16.9, 2.4, 3.3],
    [-39.3, -17.4, 1.7, 2.4],
    [-44.3, -17.2, 3.4, 2.9],
    [-50.2, -16.5, 3.2, 4],
    [33.3, -14.3, 3.9, 4.2],
    [41.7, -16.8, 2.7, 3.5],
    [45.3, -17.6, 1.8, 2.4],
  ])
    plant('hazel', x, lane + roadSkew * x, h, width)

  const contacts = new BufferGeometry()
  contacts.setAttribute('position', new Float32BufferAttribute(positions, 3))
  contacts.setAttribute('color', new Float32BufferAttribute(colors, 4))
  contacts.setIndex(indices)
  followStreet(contacts)
  const stands = Array.from(patches, ([name, patch], i) => ({
    name,
    geometry: sapling(patch.habit, 174 + 823 * i),
    matrices: new InstancedBufferAttribute(new Float32Array(patch.matrices), 16),
    colors: new InstancedBufferAttribute(new Float32Array(patch.tones), 3),
    near: name.startsWith('yards'),
  }))
  return { stands, contacts }
}
