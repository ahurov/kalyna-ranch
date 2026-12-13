import { frontage, lane } from '../terrain/frontage.ts'
import { highwayHeight } from '../road/highway.ts'
import { randomStream } from '../random.ts'
import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three'
import type { Season } from '../../model/daylight.ts'
import type { SceneBase } from '../../model/index.ts'
import { laneZ, roadSkew } from '../terrain/context.ts'
import { grassCover, terrainSampler } from '../terrain/layout.ts'
import { planting } from '../trees/grow.ts'

const tau = Math.PI * 2
const palette = {
  spring: ['#576e36', '#adbf62', '#b8aa76'],
  summer: ['#4c602f', '#9eab54', '#c5ae6d'],
  autumn: ['#545b3c', '#909654', '#b4a57a'],
  winter: ['#66593e', '#a89a75', '#aa976c'],
}

// Approximate unmanaged fringe and strips of mown grass from IMG_3773
// at 37–72 s, 104–126 s and the orchard in IMG_3803 at 158–185 s.
const habitat = { approx: true, eastFence: -10, gate: 8.3, frontFence: frontage.gateZ, shedSide: -20.72 }

function clamp(x: number) {
  return Math.max(0, Math.min(1, x))
}

// Interpolate a small repeatable noise table at different scales so gaps,
// variation in blade length and patches of dry straw overlap unevenly.
const noise = Float32Array.from({ length: 4096 }, randomStream(1578))
function patch(x: number, z: number) {
  const ix = Math.floor(x),
    iz = Math.floor(z)
  const at = (i: number, j: number) => noise[(i & 63) + (j & 63) * 64]
  const u = x - ix,
    v = z - iz
  return (
    (at(ix, iz) * (1 - u) + at(ix + 1, iz) * u) * (1 - v) +
    (at(ix, iz + 1) * (1 - u) + at(ix + 1, iz + 1) * u) * v
  )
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

  tile(cell: number) {
    const u = (cell % 4) / 4,
      v = Math.floor(cell / 4) / 4
    this.uvs.push(u, v, u + 0.25, v, u, v + 0.25, u + 0.25, v + 0.25)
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

export function growGroundcover(
  scene: Pick<SceneBase, 'site' | 'buildings'>,
  season: Season,
  lateAutumn = false,
) {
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

  // Trees on the approach and in the orchard have a thinner understory.
  const trees = planting.groups.flat().filter((tree) => tree[5] !== 'stump')
  function understory(x: number, z: number) {
    let amount = 1
    for (const [cx, cz, scale] of trees) {
      if (Math.abs(cz - z) > 3 || Math.abs(cx - x) > 3) continue
      amount = Math.min(amount, ((cx - x) ** 2 + (cz - z) ** 2) / (5 * scale ** 2))
    }
    return amount
  }

  const [green, light, straw] = palette[season].map((value) => new Color(value))
  const random = randomStream(7491)
  const growth = { spring: 0.78, summer: 1, autumn: 0.77, winter: 0.44 }[season]
  const dry = { spring: 0.04, summer: 0.16, autumn: 0.34, winter: 0.9 }[season]
  const bloom = season === 'spring' || season === 'summer'
  const wild = randomStream(884)
  const flowers = ['#f6d140', '#efe9cd', '#b5a4bf'].map((c) => new Color(c))
  const russet = new Color('#735442')
  const shedDryness = lateAutumn ? 0.84 : Math.min(0.84, dry * 1.36)

  function leaf(start: Vector3, angle: number, length: number, rise: number, color: Color) {
    const mid = offset(start, angle, length * 0.45, rise * 0.62 + length * 0.09)
    herbs.quad(
      start,
      offset(mid, angle + 1.57, length * 0.26, length * 0.08),
      offset(mid, angle - 1.57, length * 0.29, 0),
      offset(start, angle, length, rise),
      color.clone().multiplyScalar(0.58),
      color,
    )
  }

  // IMG_3740 and IMG_3803 at 160–187 s. The turf lies over in patches,
  // with fine blades sticking up through it. Approximate individual shoots
  // near the walking route. Reuse the turf roots and leave its seed unchanged.
  const scatter = randomStream(2438)
  const shoots = randomStream(982)
  function tussock(p: Vector3, height: number, drift: number, base: Color, tip: Color) {
    const angle = tau * shoots()
    const parched = shoots() < dry + 0.12
    for (let i = 0; i < 4; i++) {
      const heading = angle + i * 2.4 + shoots() * 0.46
      const h = height * (0.55 + shoots() * 0.68)
      const width = 0.002 + shoots() * 0.003
      const crown = offset(p, heading, shoots() * 0.018, 0)
      const knee = offset(crown, heading, h * 0.21, h * 0.61)
      const end = offset(knee, heading, h * 0.36, h * (shoots() * 0.72 - 0.25))
      const tint = tip.clone().lerp(straw, shoots() * (parched ? 0.94 : 0.19))
      herbs.quad(
        crown,
        offset(knee, heading + 1.57, width, 0),
        offset(knee, heading - 1.57, width, 0),
        offset(end, drift, h * 0.44, 0),
        base,
        tint,
      )
    }
  }

  function stem(p: Vector3, end: Vector3, angle: number, width: number, color: Color) {
    const across = angle + 1.57
    herbs.quad(
      offset(p, across, -width, 0),
      offset(p, across, width, 0),
      offset(end, across, -width * 0.54, 0),
      offset(end, across, width * 0.54, 0),
      color.clone().multiplyScalar(0.51),
      color,
    )
  }

  // Small clover-like sprays at the damp margins of the ruts.
  const runners = randomStream(193)
  function clover(p: Vector3, tip: Color) {
    if (season === 'winter') return
    const angle = tau * runners()
    for (let i = 0; i < 3; i++) {
      const heading = angle + i * 2.4
      const length = (0.015 + runners() * 0.014) * growth
      const node = offset(p, heading, length * 1.6, length * (1.6 + runners()))
      const hue = green.clone().lerp(tip, runners() * 0.82)
      stem(p, node, heading, 0.0013, hue)
      for (let j = 0; j < 3; j++) {
        leaf(node, heading + (j * tau) / 3, length, length * runners() * 0.46, hue)
      }
    }
  }

  // Low plantain-like rosettes among the finer blades. Keep flower colours
  // together in small drifts and let dried heads stand above the long grass.
  function weed(p: Vector3, h: number, tall: number) {
    const radius = (0.055 + wild() * 0.115) * growth
    const hue = green.clone().lerp(light, wild() * 0.63)
    const angle = tau * wild()
    for (let i = 0; i < 6; i++) {
      leaf(
        p,
        angle + i * 2.4 + wild() * 0.41,
        radius * (0.57 + wild() * 0.54),
        radius * (0.18 + wild() * 0.63),
        hue.clone().multiplyScalar(0.7 + wild() * 0.48),
      )
    }
    if (tall > 0.25) {
      // Individual arching blades turn out of the clump at different angles.
      for (let i = 0; i < 5; i++) {
        const azimuth = angle + i * 2.4
        const reach = h * (0.25 + wild() * 0.46)
        const knee = offset(p, azimuth, reach * 0.22, h * (0.39 + wild() * 0.31))
        const tip = offset(knee, azimuth, reach * 0.78, h * (wild() * 0.37 - 0.22))
        const tint = hue.clone().lerp(straw, dry)
        herbs.quad(
          p,
          offset(knee, azimuth + 1.57, 0.006, 0),
          offset(knee, azimuth - 1.57, 0.006, 0),
          tip,
          hue,
          tint,
        )
      }
    }
    if (wild() > (bloom ? 0.28 : 0.09) + tall * 0.36) return
    const head = offset(p, angle, h * (0.18 + wild() * 0.34), h * 0.87 + radius)
    stem(p, head, angle, 0.003, bloom ? hue : straw)
    const color = bloom ? flowers[Math.floor(patch(p.x * 0.31, p.z * 0.31) * 3)] : straw
    for (let i = 0; i < 6; i++) {
      leaf(head, angle + (i * tau) / 6, 0.012 + wild() * 0.014, bloom ? wild() * 0.01 : 0.036, color)
    }
  }

  function sow(count: number, x0: number, z0: number, width: number, depth: number) {
    for (let i = 0; i < count; i++) {
      const x = x0 + random() * width,
        z = z0 + random() * depth
      const apron = clamp((Math.abs(x - habitat.gate) - 1.7) / 1.1)
      const cover = grassCover(x, z) * Math.max(apron, clamp(z - habitat.frontFence + 0.44))
      if (cover <= 0 || occupied(x, z)) continue
      const moist = patch(x * 0.61, z * 0.66)
      const canopy = understory(x, z)
      const local = patch(x * 3 + z, z * 3 - x)
      const mass = clamp(moist * 0.76 + local * 0.89 - 0.33) * (0.48 + 0.52 * canopy)
      if (random() > cover * (0.26 + mass * 1.17)) continue
      const edge = clamp(1 - Math.abs(x - habitat.eastFence + 0.7) * 0.35)
      const east = clamp((habitat.eastFence - x) * 0.6)
      const frontage = clamp(1 - Math.abs(z - habitat.frontFence) * 0.94)
      // IMG_3803 at 174–216 s shows flattened grass to the headland, with
      // occasional longer islands. Retain the rough, tall east boundary.
      const orchard = clamp((z - 22) * 0.19) * patch(x * 0.27, z * 0.37) ** 2
      const rough = clamp((moist + local - 0.91) * 1.5) * canopy
      // IMG_3773 at 42–51 s. The straw bank along the fence breaks up
      // under the fruit trees. Low, green turf leads round the front gable.
      const shed = clamp((-x - 11.3) * 0.65) * clamp((-z - 3) * 0.42)
      const approach = shed * clamp((-z - 12.9 - (x + 20) * 0.23 + local * 0.7) * 0.6)
      // The wire catches a strip of flattened grass near the roadside.
      const wire = clamp((z + 16) * 0.72) * (1 - clamp(-z * 0.4) * (0.81 - rough * 0.42))
      const tall =
        Math.max(
          Math.max(edge, east * 0.58) * wire,
          frontage * 0.34 * apron,
          orchard * (0.27 + 0.36 * rough),
          rough * apron * clamp((-z - 1) * 0.6) * clamp(z + 16) * (x < 6 ? 0.31 : 0),
        ) *
        (1 - shed * (0.89 - rough * 0.79)) *
        (1 - approach * 0.93)
      const size = (0.56 + random() * 0.89) * (0.65 + 0.62 * mass) * (0.46 + 0.54 * cover)
      const cut = Math.max(apron, clamp(z * 0.5))
      const h =
        (0.058 + 0.062 * canopy + tall * 0.54) *
        growth *
        size *
        (0.61 + 0.39 * cut) *
        (1 - shed * (0.52 - 0.44 * rough)) *
        (1 - approach * 0.41)
      // Narrow the sward at worn edges so the broad tufts stay off bare mud.
      const half = (0.205 + 0.11 * tall) * (0.53 + random() * 0.92 + 0.19 * size) * (0.34 + 0.66 * cover)
      const angle = random() * tau
      const { height, path } = sample(x, z)
      const p = new Vector3(x, height - 0.009, z)
      const a = offset(p, angle, -half, 0),
        b = offset(p, angle, half, 0)
      // Follow changes in grade across the verge and the shoulders of ruts.
      a.y = sample(a.x, a.z).height - 0.008
      b.y = sample(b.x, b.z).height - 0.008
      // Lay neighbouring short blades over in loose swathes. Their tips
      // spread across the ground even where little height remains.
      const drift = patch(1.4 * x - 2.5, z * 1.6 + 5) * tau
      const lean = h * ((1 - tall) * Math.sin(drift - angle) * 1.4 + random() - 0.5)
      const c = offset(a, angle + 1.57, lean - h * 0.1, h * (0.57 + random() * 0.78))
      const d = offset(b, angle + 1.57, lean + h * 0.1, h * (0.57 + random() * 0.78))
      const tip = green.clone().lerp(light, 0.18 + random() * 0.46 + local * 0.28)
      const bleach = clamp(dry + 0.48 * tall + (0.47 - moist) * 0.79 - random() * 0.54)
      tip.lerp(straw, bleach)
      const base = green
        .clone()
        .lerp(straw, bleach * 0.33)
        .multiplyScalar(0.79)
      if (shed > 0) {
        const senescent = shed * (1 - approach) * shedDryness
        tip.lerp(russet, senescent * (0.58 + local * 0.42))
        base.lerp(russet, senescent * 0.61)
      }
      const cell = h > 0.19 ? 8 + Math.floor(random() * 7) : Math.floor(random() * 8)
      if (approach === 0 || patch(x * 5, z * 4) > approach * 0.45) {
        grass.quad(a, b, c, d, base, tip)
        grass.tile(cell)
        const orchardWalk = clamp((z - 14) * 0.25) * clamp((41 - z) * 0.35)
        const priority = Math.max(clamp(4 * path), orchardWalk * 0.32)
        if (cover > 0.23 && scatter() < priority * (0.14 + 0.44 * local)) {
          if (moist > 0.55 && scatter() < 0.2) clover(p, tip)
          else tussock(p, Math.min(0.22, h * 1.34), drift, base, tip)
        }
      }
      if (random() < 0.011 + 0.047 * patch(1.1 * x, z) ** 2) weed(p, h, tall)
    }
  }
  sow(33500, -19, -19, 40, 68)
  sow(10400, -8, -16, 23, 16)
  sow(6400, -16, -16, 8, 34)
  sow(5500, -26, -20, 52, 4.5)
  sow(10800, -9, 11.8, 29, 28)
  sow(360, habitat.shedSide + 0.16, -14.8, -19 - habitat.shedSide, 12)

  // Photos 174, 179, 181 and IMG_3773 at 35–54 s. The bank narrows by
  // the roadside. Scattered brown stalks continue among the shed trees.
  const bank = randomStream(179)
  const hay = new Color('#b19b73')
  const ripeness = lateAutumn ? 1 : { spring: 0.26, summer: 0.54, autumn: 0.89, winter: 1 }[season]
  for (let i = 0; i < 4200; i++) {
    const x = habitat.eastFence - bank() * (habitat.eastFence - habitat.shedSide - 0.3)
    const z = -16 + bank() * 19
    const across = habitat.eastFence - x
    const clump = clamp(patch(x * 0.86, z * 0.67) * 1.35 + patch(3 * x, 2 * z) * 0.6 - 0.44)
    const shade = clamp((across - 3.1 + clump) * 0.33)
    const fringe = clamp(Math.min(across * 2, (3 - z) * 0.5, (z + 15.4 - shade * 2.6 + clump) * 0.32))
    const density = fringe * (0.19 + clump) * (1 - shade * 0.39) * grassCover(x, z)
    if (bank() > density || occupied(x, z)) continue

    const ridge = clamp(1 - Math.abs(across - 2.6 + Math.sin(z * 0.81)) * 0.39)
    const h =
      (0.14 + 0.36 * ridge + 0.36 * clump) *
      (0.63 + bank() * 0.61) *
      (0.5 + growth * 0.6) *
      (0.25 + 0.75 * fringe)
    const spread = bank() - 0.5
    const half = 0.23 + bank() * 0.18
    // Nearby tussocks lie over together. Leave occasional upright panicles.
    const heading = tau * patch(x * 0.69 + 4, z * 0.72) + bank() - 0.5
    const upright = bank() < 0.07 + shade * 0.16
    // Keep reclining tufts broad across the direction of fall.
    const angle = upright ? spread * tau : heading + Math.PI / 2 + spread * 1.8
    const a = root(x - half * Math.cos(angle), z - half * Math.sin(angle))
    const b = root(x + half * Math.cos(angle), z + half * Math.sin(angle))
    const lean = h * (upright ? 0.18 : 0.43 + bank() * 0.42)
    const c = offset(a, heading, lean, h * (upright ? 1.14 : 0.62 + bank() * 0.4))
    const d = offset(b, heading, lean, h * (upright ? 1.14 : 0.62 + bank() * 0.4))
    const pale = ripeness * clamp(0.22 + ridge * 0.55 + bank() * 0.32)
    const base = green.clone().lerp(russet, ripeness * (0.3 + shade * 0.6))
    const tip = green
      .clone()
      .lerp(light, 0.24 + clump * 0.63)
      .lerp(hay, pale)
      .lerp(russet, shade * shedDryness)
    grass.quad(a, b, c, d, base, tip)
    grass.tile(upright ? 12 + Math.floor(bank() * 3) : 8 + Math.floor(bank() * 4))
  }

  // October walk, 442–460 s. Follow the cut across the ditch with both
  // ends of each tuft, especially where long grass hangs over the outlet.
  function roadsideRoot(x: number, depth: number) {
    const z = roadSkew * x - depth
    return new Vector3(x, Math.max(highwayHeight(x, z), sample(x, z).height) - 0.016, z)
  }
  const verge = randomStream(450)
  const wetGrass = season === 'autumn' ? new Color('#415d2a') : green
  const blades = season === 'autumn' ? new Color('#82953d') : light
  const shoulder = -lane.center - lane.halfWidth
  for (let i = 0; i < 7900; i++) {
    const x = i < 1650 ? -5 + verge() * 21 : -32 + verge() * 70
    const houseSide = i >= 6450
    if (houseSide && ((x > 3.36 && x < 10.96) || (x > -15.5 && x < -10.5))) continue
    const depth = houseSide
      ? shoulder - 0.09 - verge() * 1.52
      : i < 5400
        ? lane.kerb + 0.04 + verge() * 4.02
        : lane.kerb - 0.06 - verge() ** 2 * 0.17
    const bankSide = depth > lane.kerb
    const clump = patch(x * 1.28, depth * 1.94)
    const moisture = clamp(1 - Math.abs(depth - 24.96) * 0.59)
    const clear = clamp(
      Math.max(Math.abs(x - lane.drain.x) - lane.drain.radius, depth - lane.drain.depth) * 3,
    )
    const tall = bankSide && verge() < 0.06 + 0.11 * clump
    const height =
      (bankSide ? 0.16 + clump * 0.34 + moisture * 0.08 : 0.09 + 0.13 * clump) *
      (0.6 + 0.74 * verge()) *
      (0.32 + 0.83 * growth) *
      (tall ? 1.45 : 1) *
      (0.25 + 0.75 * clear)
    const angle = tau * verge()
    const half = (0.13 + 0.15 * verge()) * (bankSide ? 1 : 0.69)
    const dx = half * Math.cos(angle)
    const dz = half * Math.sin(angle)
    const a = roadsideRoot(x - dx, depth - dz)
    const b = roadsideRoot(x + dx, depth + dz)
    const bend = 3.5 * patch(x, depth * 0.62)
    const lean = height * (tall ? 0.13 : 0.43)
    const base = wetGrass
      .clone()
      .lerp(russet, dry * (1 - moisture))
      .multiplyScalar(0.6 + 0.4 * clump)
    const tip = wetGrass
      .clone()
      .lerp(blades, 0.32 + 0.52 * clump)
      .lerp(hay, dry * (0.96 - moisture * 0.95) * verge())
    grass.quad(a, b, offset(a, bend, lean, height), offset(b, bend, lean, height), base, tip)
    grass.tile(
      tall
        ? 12 + Math.floor(verge() * 3)
        : bankSide
          ? 8 + Math.floor(verge() * 4)
          : Math.floor(verge() * 8),
    )
    if (bankSide && clump > 0.56 && verge() < 0.16) {
      const start = roadsideRoot(x, depth)
      for (let j = 0; j < 6; j++) {
        leaf(
          start,
          angle + j * 2.4,
          height * (0.24 + verge() * 0.4),
          height * (0.21 + verge() * 0.54),
          tip,
        )
      }
    }
  }

  // Damp, curled orchard leaves accumulate under the crowns and at both
  // edges of the approach. Keep individual positions stable across seasons.
  const litter = randomStream(67)
  const dead = ['#493631', '#65483e', '#896145', '#ac915e', '#554138'].map((c) => new Color(c))
  const yellow = ['#c6b551', '#b2ae66', '#dfcd84', '#918b42'].map((c) => new Color(c))
  const amount = { spring: 0.04, summer: 0.015, autumn: lateAutumn ? 1 : 0.48, winter: 0.25 }[season]

  function fallen(x: number, z: number, yellowFraction: number) {
    const keep = litter(),
      angle = tau * litter(),
      tone = litter(),
      curl = litter()
    const size = litter(),
      shape = litter(),
      fade = litter()
    if (keep > amount || occupied(x, z) || laneZ(x, z) < -shoulder - 0.35) return
    const { height, path } = sample(x, z)
    // The footpath is mostly swept clean. Small scraps cling to the mud.
    if (keep > amount * (1 - 0.96 * path ** 2)) return
    const fresh = season === 'autumn' && fade < yellowFraction * (lateAutumn ? 0.22 : 1)
    const tones = fresh ? yellow : dead
    const color = tones[Math.floor(tone * tones.length)].clone().multiplyScalar(0.72 + 0.6 * size)
    const length = (0.038 + (z > 20 ? 0.085 : 0.103) * size) * (1 - path * 0.38)
    const width = length * (0.23 + 0.19 * shape)
    const lift = length * curl * (1 - path)
    const p = new Vector3(x, height + 0.005 + lift * 0.05, z)
    const end = offset(p, angle, length, lift * 0.24)
    const mid = offset(p, angle, length * (0.34 + 0.21 * shape), 0.002)
    const a = offset(mid, angle - 1.57, width, lift * 0.19)
    const b = offset(mid, angle + 1.57, width * 0.89, lift * 0.035)
    const brown = color.clone().multiplyScalar(0.57)
    // One fold for small pieces. Give broad leaves curled shoulders and
    // a second crease near the pointed tip, most visible at the gate.
    if (length < 0.106) {
      herbs.quad(a, p, end, b, brown, color)
    } else {
      const left = offset(a, angle, length * 0.29, -lift * 0.12)
      const right = offset(b, angle, length * 0.21, lift * 0.16)
      herbs.quad(p, a, b, left, brown, color)
      herbs.quad(b, left, right, end, color, brown)
    }
  }

  // Scatter in overlapping pockets, with a loose halo beyond each pile.
  function drift(x: number, z: number, count: number, radius: number, yellowFraction: number) {
    for (let i = 0; i < count; i++) {
      const angle = litter() * tau
      const r = radius * (0.09 + litter() ** 1.4)
      fallen(x + Math.sin(angle) * r, z + Math.cos(angle) * r * 1.31, yellowFraction)
    }
  }

  for (const [cx, cz, scale, , , habit] of trees) {
    const orchard = cz > 20 && cz < 38 && Math.abs(cx) < 13
    for (let i = 0; i < (orchard ? 96 : 41) * scale; i++) {
      const angle = litter() * tau
      const distance = 0.23 + litter() * (orchard ? 2.45 : 3.6) * scale
      drift(
        cx + Math.sin(angle) * distance,
        cz + Math.cos(angle) * distance,
        4 + litter() * 11,
        0.18 + litter() * 0.53,
        habit === 'silver' ? 0.38 : 0.06,
      )
    }
  }
  // IMG_3803 at 174.5 s. Dark windblown litter extends onto the bare
  // end of the beds beside the arched tree, thinning towards the aisle.
  for (let i = 0; i < 188; i++) {
    drift(-3.58 - litter() * 3.2, 28.3 + litter() * 5.7, 16, 0.52, 0.04)
  }

  // IMG_3740 and IMG_3773 at 123.5 s. The wire traps curled leaves
  // along the house side. Paler leaves spread across the opposite verge.
  for (let i = 0; i < 590; i++) {
    const z = -15.86 + litter() * 14.2
    const near = litter() < 0.45
    const x = (near ? 6.05 + 1.92 * litter() ** 1.5 : 8 + 3.04 * litter()) + (z + 16) * 0.05
    const density = (0.42 + patch(x, z * 0.74)) * (0.19 + 0.81 * clamp((-z - 2) / 5))
    drift(x, z, (10 + litter() * 24) * density, 0.15 + litter() * 0.58, near ? 0.21 : 0.48)
  }
  // Windrows against the boards and around the bench in photos 164–168.
  for (let i = 0; i < 144; i++) {
    const west = litter() < 0.58
    const x = west ? 10.1 + litter() * 8.9 : 1.2 + litter() * 4.6
    const z = frontage.gateZ - 0.12 - litter() ** 1.58 * 1.64
    drift(x, z, 7 + 14 * litter(), 0.16 + litter() * 0.21, west ? 0.82 : 0.5)
  }
  // October 450, 458 s. Leaves collect against the crumbling asphalt.
  const street = randomStream(458)
  for (let i = 0; i < 166; i++) {
    const x = i < 90 ? -10 + street() * 15.7 : 10 + street() * 10
    drift(x, roadSkew * x - shoulder + street() ** 2 * 1.64, 10 + street() * 10, 0.45, 0.72)
  }

  // Photos 174 and 181, 144428 and 144520. Dense russet litter below the
  // sawn fork. Thinner drifts at the east shed mix with the remaining stalks.
  const mats = randomStream(328)
  for (let i = 0; i < 2350; i++) {
    const pen = i >= 1050
    const x = pen ? 13.5 + mats() * 7.5 : habitat.shedSide + 0.32 + mats() * 8.4
    const z = pen ? -1.1 - mats() * 10.8 : -15.6 + mats() * 10.4
    const angle = mats() * tau,
      half = 0.21 + mats() * 0.19
    const tone = dead[Math.floor(mats() * 3)]
    const noise = patch(x * 0.94, z * 0.78)
    const density = pen
      ? (0.35 + noise) * (0.56 + 0.65 * clamp((x + z * 0.3 - 13) / 4))
      : noise * clamp((z + 16.2) * 0.61)
    if (pen && i % 3 === 0) drift(x, z, 39 * density, 0.7, 0.018)
    if (!pen && i % 4 === 0) drift(x, z, 9 * density, 0.46, lateAutumn ? 0.04 : 0.27)
    if (mats() > amount * density * 1.58) continue
    const across = angle + Math.PI / 2
    const corner = (u: number, v: number) => {
      const p = offset(new Vector3(x, 0, z), angle, half * u, 0)
      const q = offset(p, across, half * v, 0)
      q.y = sample(q.x, q.z).height + 0.014
      return q
    }
    grass.quad(corner(-1, -1), corner(1, -1), corner(-1, 1), corner(1, 1), tone, tone)
    grass.tile(15)
  }
  if (lateAutumn) {
    const driftSeed = randomStream(3803)
    for (let i = 0; i < 420; i++) {
      const z = 14 + driftSeed() * 24
      const x = -10 + driftSeed() * 22
      if (occupied(x, z) || sample(x, z).cultivated > 0.4) continue
      drift(x, z, 8 + 15 * patch(x, z), 0.66, 0.09)
    }
  }
  return { grass: grass.geometry(), herbs: herbs.geometry() }
}
