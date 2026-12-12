import { randomStream } from '../random.ts'
import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three'
import type { Season } from '../../model/daylight.ts'
import type { SceneBase } from '../../model/index.ts'
import { garden, grassCover, terrainSampler } from '../terrain/layout.ts'
import { planting } from '../trees/grow.ts'

const tau = Math.PI * 2
const palette = {
  spring: ['#658d37', '#bed86b', '#b8aa69'],
  summer: ['#56742d', '#a4ba52', '#d3bd69'],
  autumn: ['#5a702e', '#acaf54', '#ccb575'],
  winter: ['#756142', '#afa47a', '#c2ab79'],
}

// The currant-like bushes run parallel to the rear wall in IMG_3776–79.
// IMG_3785–86 show one strip of greens surviving the autumn harvest.
const plantingPlan = {
  approx: true,
  shrubs: [
    [5.6, 13.9],
    [3.1, 14.1],
    [0.4, 14],
    [-2.6, 14.1],
    [-5.8, 13.7],
    [-8.4, 14.1],
  ],
  lateRow: 2,
}

class Batch {
  positions: number[] = []
  colors: number[] = []
  indices: number[] = []
  uvs: number[] = []

  quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, base: Color, tip: Color) {
    const i = this.positions.length / 3
    this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z)
    this.colors.push(
      base.r,
      base.g,
      base.b,
      base.r,
      base.g,
      base.b,
      tip.r,
      tip.g,
      tip.b,
      tip.r,
      tip.g,
      tip.b,
    )
    this.indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  }

  geometry() {
    const geometry = new BufferGeometry()
    geometry.setIndex(this.indices)
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    if (this.uvs.length) geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2))
    geometry.computeVertexNormals()
    return geometry
  }
}

function offset(p: Vector3, angle: number, length: number, rise: number) {
  return new Vector3(p.x + length * Math.cos(angle), p.y + rise, p.z + length * Math.sin(angle))
}

export function growGroundcover(scene: Pick<SceneBase, 'site' | 'buildings'>, season: Season) {
  const grass = new Batch(),
    herbs = new Batch()
  const sample = terrainSampler(scene.site)
  const feet = scene.buildings.flatMap((building) => building.parts)
  function occupied(x: number, z: number) {
    return feet.some((r) => x >= r.x && z >= r.z && x <= r.x + r.w && z <= r.z + r.d)
  }
  function root(x: number, z: number) {
    return new Vector3(x, sample(x, z).height - 0.009, z)
  }

  const [green, light, straw] = palette[season].map((value) => new Color(value))
  const random = randomStream(7491)
  const growth = { spring: 0.78, summer: 1, autumn: 0.87, winter: 0.43 }[season]
  const dry = { spring: 0.07, summer: 0.16, autumn: 0.34, winter: 0.87 }[season]

  // Concentrate detail along the entry, at the front wall and in the
  // orchard aisle. The meadow is taller in undisturbed patches.
  function sow(count: number, x0: number, z0: number, width: number, depth: number) {
    for (let i = 0; i < count; i++) {
      const x = x0 + random() * width,
        z = z0 + random() * depth
      const cover = grassCover(x, z)
      const patch = 0.5 + Math.sin(x * 2.4 + z) * 0.26 + Math.sin(x - z * 3.8) * 0.23
      if (random() > cover * (0.52 + 0.59 * patch) || occupied(x, z)) continue
      const p = root(x, z)
      const size = (0.11 + 0.193 * random()) * (0.62 + patch * 0.75) * (0.35 + 0.65 * cover)
      const h = size * 0.88 * growth * (z > 24 || x < -8 ? 1.4 : 1)
      const angle = random() * tau
      const half = size * 0.62
      const head = offset(p, angle + 1.57, h * (random() - 0.5) * 0.6, h)
      const tip = green.clone().lerp(light, random() * 0.91)
      if (random() < dry) tip.lerp(straw, 0.72)
      const base = tip.clone().multiplyScalar(0.26)
      grass.quad(
        offset(p, angle, -half, 0),
        offset(p, angle, half, 0),
        offset(head, angle, -half, 0),
        offset(head, angle, half, 0),
        base,
        tip,
      )
      const cell = Math.floor(random() * 8) + (h > 0.23 ? 8 : 0)
      const u = (cell % 4) / 4,
        v = Math.floor(cell / 4) / 4
      grass.uvs.push(u, v, u + 0.25, v, u, v + 0.25, u + 0.25, v + 0.25)
    }
  }
  sow(19500, -19, -19, 40, 68)
  sow(20400, -3, -17, 17, 20)
  sow(7800, 0, -7, 8, 7)
  sow(5400, -9, 11.8, 20, 16)

  // A folded leaf with its widest section slightly behind the midpoint.
  function leaf(start: Vector3, angle: number, length: number, rise: number, color: Color) {
    const mid = offset(start, angle, length * 0.45, rise * 0.62 + length * 0.09)
    herbs.quad(
      start,
      offset(mid, angle + 1.57, length * 0.26, length * 0.04),
      offset(mid, angle - 1.57, length * 0.29, 0),
      offset(start, angle, length, rise),
      color.clone().multiplyScalar(0.58),
      color,
    )
  }

  // Separate seed streams keep each planting fixed as the crops change.
  const litter = randomStream(67)
  const dead = ['#765139', '#b88a43', '#a3642e', '#d2ad50', '#5e422e'].map((c) => new Color(c))
  const amount = { spring: 30, summer: 18, autumn: 310, winter: 124 }[season]
  for (const [cx, cz, scale] of planting.groups.flat()) {
    for (let i = 0; i < amount * scale; i++) {
      const angle = litter() * tau,
        distance = 0.23 + litter() * 3.9
      const x = cx + Math.sin(angle) * distance,
        z = cz + Math.cos(angle) * distance
      if (occupied(x, z) || z < -18.9) continue
      const p = root(x, z)
      p.y += 0.012 + 0.012 * litter()
      leaf(
        p,
        tau * litter(),
        0.049 + litter() * 0.075,
        0.014 * litter(),
        dead[Math.floor(litter() * dead.length)],
      )
    }
  }

  const beds = randomStream(884)
  function rosette(p: Vector3, radius: number, hue: Color) {
    for (let i = 0; i < 8; i++) {
      const length = radius * (0.54 + beds() * 0.58)
      leaf(
        p,
        i * 2.4 + beds() * 0.58,
        length,
        radius * (0.18 + beds() * 0.72),
        hue.clone().multiplyScalar(0.61 + beds() * 0.65),
      )
    }
  }

  for (let i = 0; i < 820; i++) {
    const x = -4 + beds() * 20,
      z = -16 + beds() * 31
    if (occupied(x, z) || grassCover(x, z) < 0.02) continue
    rosette(root(x, z), (0.04 + beds() * 0.14) * growth, green)
  }
  if (season !== 'winter') {
    for (let row = 0; row < 8; row++) {
      const late = row === plantingPlan.lateRow
      if (!late && season === 'autumn') continue
      const radius = late ? 0.21 : season === 'spring' ? 0.112 : 0.29
      const hue = new Color(late ? '#95c447' : row % 2 ? '#69893b' : '#608545')
      for (let x = garden.left + 0.36; x < garden.right - 0.3; x += late ? 0.082 : 0.33) {
        if (Math.abs(x - garden.aisle) < 0.74 || beds() < 0.08) continue
        const z = garden.front + 0.61 + row * 1.188 + (beds() - 0.5) * (late ? 0.66 : 0.19)
        rosette(root(x, z), radius * (0.73 + beds() * 0.5), hue)
      }
    }
  }

  const wood = new Color('#594331')
  const cane = randomStream(9717)
  const foliage = randomStream(908)
  const bushColor = season === 'autumn' ? new Color('#d0b848') : green
  for (const [x, z] of plantingPlan.shrubs) {
    const origin = root(x, z)
    const height = 0.71 + cane() * 0.54
    for (let stem = 0; stem < 29; stem++) {
      const angle = tau * cane(),
        spread = cane()
      let p = offset(origin, angle, spread * 0.12, 0)
      for (let i = 0; i < 5; i++) {
        const end = offset(p, angle + cane() - 0.5, spread * 0.12, height * (0.14 + cane() * 0.095))
        const width = 0.011 - 0.0017 * i
        herbs.quad(
          offset(p, angle, -width, 0),
          offset(p, angle, width, 0),
          offset(end, angle, -width * 0.76, 0),
          offset(end, angle, width * 0.76, 0),
          wood,
          wood,
        )
        p = end
        if (i < 1 || season === 'winter' || (season === 'autumn' && foliage() < 0.8)) continue
        for (let j = 0; j < 5; j++) {
          leaf(
            p,
            tau * foliage(),
            0.071 + foliage() * 0.106,
            foliage() * 0.13 - 0.041,
            bushColor.clone().multiplyScalar(0.55 + foliage() * 0.83),
          )
        }
      }
    }
  }
  return { grass: grass.geometry(), herbs: herbs.geometry() }
}
