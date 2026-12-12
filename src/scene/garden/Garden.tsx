import { useEffect, useMemo } from 'react'
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Vector3 } from 'three'
import type { Season } from '../../model/daylight.ts'
import type { Site } from '../../model/index.ts'
import { useStore } from '../../state/store.ts'
import { randomStream } from '../random.ts'
import { terrainSampler } from '../terrain/layout.ts'
import { garden, gardenMask } from './layout.ts'

const tau = Math.PI * 2

// A single indexed mesh for leaves, petioles, old cut stems and clods.
// Broad leaves widen towards the tip, then turn down over the other leaves.
class Foliage {
  positions: number[] = []
  colors: number[] = []
  indices: number[] = []

  vertex(x: number, y: number, z: number, color: Color, shade: number) {
    this.positions.push(x, y, z)
    this.colors.push(color.r * shade, color.g * shade, color.b * shade)
  }

  blade(
    p: Vector3,
    angle: number,
    length: number,
    rise: number,
    bend: number,
    width: number,
    hue: Color,
    narrow = false,
  ) {
    const i = this.positions.length / 3
    const dx = Math.cos(angle),
      dz = Math.sin(angle)
    const edge = (u: number, v: number, w: number, tint: number) => {
      this.vertex(
        p.x + dx * length * u - dz * width * w,
        p.y + v,
        p.z + dz * length * u + dx * width * w,
        hue,
        tint,
      )
    }
    const start = narrow ? 0.68 : 0.09
    edge(0, 0, -start, 0.54)
    edge(0, 0, start, 0.6)
    edge(0.52, rise * 0.52 + bend, -1, 0.94)
    edge(0.59, rise * 0.59 + bend + width * 0.35, 1, 1.1)
    const end = narrow ? 0.54 : 0.76
    edge(0.81, rise * 0.81 + bend * 0.61, -end, 0.94)
    edge(0.85, rise * 0.85 + bend * 0.5 - width * 0.26, end, 0.82)
    edge(1, rise, -0.08, 1.02)
    this.indices.push(
      i,
      i + 1,
      i + 2,
      i + 2,
      i + 1,
      i + 3,
      i + 2,
      i + 3,
      i + 4,
      i + 4,
      i + 3,
      i + 5,
      i + 4,
      i + 5,
      i + 6,
    )
  }

  stem(p: Vector3, q: Vector3, angle: number, width: number, color: Color) {
    const i = this.positions.length / 3
    const x = width * Math.sin(angle),
      z = width * Math.cos(angle)
    this.vertex(p.x + x, p.y, p.z - z, color, 0.7)
    this.vertex(p.x - x, p.y, p.z + z, color, 0.83)
    this.vertex(q.x, q.y, q.z, color, 1)
    this.indices.push(i, i + 1, i + 2)
  }

  clod(p: Vector3, angle: number, radius: number, height: number, color: Color) {
    const i = this.positions.length / 3
    const x = radius * Math.cos(angle),
      z = radius * Math.sin(angle)
    this.vertex(p.x + x, p.y, p.z + z, color, 0.88)
    this.vertex(p.x - z * 0.69, p.y, p.z + x * 0.69, color, 0.96)
    this.vertex(p.x - x, p.y, p.z - z, color, 0.78)
    this.vertex(p.x + z * 0.81, p.y, p.z - x * 0.81, color, 1.06)
    this.vertex(p.x + x * 0.28, p.y + height, p.z + z * 0.24, color, 1)
    this.indices.push(i + 1, i, i + 4, i + 2, i + 1, i + 4, i + 3, i + 2, i + 4, i, i + 3, i + 4)
  }

  geometry() {
    const mesh = new BufferGeometry()
    mesh.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    mesh.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    mesh.setIndex(this.indices)
    mesh.computeVertexNormals()
    return mesh
  }
}

function growGarden(site: Site, season: Season, november: boolean) {
  const plants = new Foliage()
  const sample = terrainSampler(site)
  const root = (x: number, z: number) => new Vector3(x, sample(x, z).height - 0.006, z)
  const winter = season === 'winter'
  const autumn = season === 'autumn'
  const summer = season === 'summer'
  const fresh = new Color(november ? '#b1bf78' : '#9dbb58')
  const green = new Color(november ? '#7b8e52' : '#59813b')
  const dry = new Color('#a18d64'),
    rust = new Color(november ? '#60443b' : '#783e34')

  // IMG_3776 and IMG_3785–86. The low greens broaden into two lobes
  // beside the path and narrow halfway along the bed towards the bucket.
  const greens = randomStream(4632)
  function rosette(x: number, z: number, radius: number, hue: Color) {
    const p = root(x, z)
    const start = greens() * tau
    for (let i = 0; i < 7; i++) {
      const size = radius * (0.68 + greens() * 0.52)
      const color = hue.clone().multiplyScalar(0.76 + greens() * 0.49)
      plants.blade(
        p,
        start + 2.4 * i + greens() * 0.32,
        size * (0.7 + 0.066 * i),
        size * (0.95 - 0.127 * i),
        size * 0.29,
        size * (0.19 + greens() * 0.135),
        color,
      )
    }
  }

  const bed = garden.greens
  if (!winter) {
    for (let i = 0; i < 1720; i++) {
      const x = bed.left + greens() * (bed.right - bed.left)
      const z = bed.front + greens() * (bed.back - bed.front)
      const waist = Math.exp(-((x - 4.12) ** 2) / 4.8)
      const front = bed.front + 0.15 * Math.sin(x * 2.44) + 0.91 * waist
      const back = bed.back + 0.12 * Math.cos(x * 2.15) - waist * 0.12
      const gap = Math.sin(x * 4 - z * 5) * Math.cos(8 * z + 0.46 * x)
      const seam = Math.abs(z - 17.48 + 0.15 * Math.sin(x))
      const margin = Math.min(z - front, back - z, x - bed.left, bed.right - x)
      if (margin < 0.13 * gap || gap > 0.84 || seam < 0.09 * Math.cos(2.62 * x)) continue
      const size = (summer ? 0.166 : autumn ? 0.125 : 0.087) * (0.69 + greens() * 0.6 - 0.18 * gap)
      rosette(x, z, size, green.clone().lerp(fresh, 0.24 + greens() * 0.62 - 0.12 * gap))
    }
    // In the growing seasons the cleared rows beside the shrubs and
    // beyond the strawberry patch carry larger, blue-green leaves.
    if (!autumn) {
      const crop = new Color('#587f4b')
      for (let row = 0; row < 8; row++) {
        for (let x = -9.35; x < -3.95; x += 0.39) {
          if (greens() < 0.08) continue
          rosette(
            x + greens() * 0.11,
            26.24 + row * 0.61 + greens() * 0.09,
            summer ? 0.275 : 0.118,
            crop.clone().lerp(green, greens() * 0.63),
          )
        }
      }
      for (let x = 1.46; x < 7.16; x += 0.38) {
        rosette(x, 15.55 + greens() * 0.16, summer ? 0.232 : 0.103, crop)
      }
    }
  }

  // IMG_3784. A few isolated runners at the near end, then close ranks
  // of trifoliate leaves with red and ochre outer leaflets after frost.
  const berry = randomStream(50831)
  const patch = garden.strawberry
  const cool = new Color(november ? '#4c593c' : '#405f36')
  for (let row = 0; row < 10; row++) {
    for (let t = patch.front; t < patch.back; t += 0.205) {
      const x =
        patch.right -
        (row * (patch.right - patch.left)) / 9 +
        (berry() - 0.5) * 0.45 +
        0.11 * Math.sin(t * 1.6 + row * 0.8)
      const z = t + berry() * 0.21
      const fringe = z < 18.6 + 0.61 * Math.cos(x * 2.4) + 0.52 * Math.sin(x * 1.3)
      if (berry() < (fringe ? 0.69 : 0.073)) continue
      const p = root(x, z)
      const radius =
        (winter ? 0.078 : summer ? 0.148 : 0.124) * (0.65 + berry() * 0.6) * (fringe ? 0.73 : 1)
      const start = berry() * tau
      for (let n = 0; n < 6; n++) {
        const angle = start + n * 2.4 + 0.46 * berry()
        const r = radius * (0.51 + 0.13 * n)
        const h = radius * (1.07 - n * 0.137 + 0.18 * berry()) * (november ? 0.55 : 1)
        const q = new Vector3(x + r * Math.cos(angle), p.y + h, z + r * Math.sin(angle))
        const aged =
          berry() < (winter ? 0.94 : november ? 0.57 + 0.09 * n : autumn ? 0.1 + 0.08 * n : 0.033)
        const hue = aged ? rust.clone().lerp(dry, berry()) : cool.clone().lerp(green, berry() * 0.57)
        plants.stem(p, q, angle, 0.004, hue)
        for (let j = -1; j <= 1; j++) {
          const l = radius * (0.42 + berry() * 0.29)
          plants.blade(
            q,
            angle + j * 0.94,
            l,
            l * (berry() - 0.56),
            0.16 * l,
            0.37 * l,
            hue.clone().multiplyScalar(0.64 + berry() * 0.64),
          )
        }
      }
    }
  }

  // Tall sword-shaped leaves punctuate both ends of the strip. The
  // centre of each fan remains upright as the older tips fold outwards.
  const edge = randomStream(7741)
  const olive = new Color('#6a793f'),
    straw = new Color('#c7b784')
  function fan(x: number, z: number, size: number) {
    const p = root(x, z)
    for (let i = 0; i < 13; i++) {
      const f = i / 13
      const hue = olive.clone().lerp(straw, edge() * (winter ? 1 : autumn ? 0.71 : 0.17))
      plants.blade(
        p,
        i * 2.4 + edge(),
        size * (0.06 + f * 0.44),
        size * (1.05 - f * 0.97) * (0.73 + edge() * 0.45),
        size * f * 0.32,
        0.009 + 0.014 * edge(),
        hue,
        true,
      )
    }
  }
  const [ix, iz] = garden.iris
  fan(ix, iz, winter ? 0.21 : 0.55)
  fan(ix + 0.13, iz, winter ? 0.16 : 0.42)
  for (let i = 0; i < 17; i++) {
    fan(
      5.5 + 0.32 * (i % 9) + edge() * 0.18,
      19.68 + Math.floor(i / 9) * 0.45 + edge() * 0.18,
      (winter ? 0.18 : 0.45) + edge() * 0.21,
    )
  }
  for (let i = 0; i < 185; i++) {
    const p = root(0.58 + edge() * 1.36, 19.92 + edge() * 0.96)
    const h = (autumn || winter ? 0.24 : 0.44) * (edge() + 0.23)
    plants.blade(
      p,
      edge() * tau,
      edge() * h * 0.72,
      h,
      0.024,
      0.013,
      autumn || winter ? dry.clone().lerp(straw, edge()) : olive,
      true,
    )
  }

  // IMG_3784 and the return past the shower at 264 s. The cut stalks
  // beside the roses are taller than the few shoots left in the bare soil.
  const remnants = randomStream(68921)
  if (autumn || winter) {
    const earthStem = new Color('#625541')
    for (let i = 0; i < 38; i++) {
      const p = root(-6.97 + remnants() * 1.15, 13.55 + remnants() * 1.17)
      const angle = remnants() * tau
      const height = 0.07 + remnants() ** 2 * 0.41
      const tint = dry.clone().lerp(earthStem, remnants())
      const q = new Vector3(
        p.x + Math.cos(angle) * height * 0.21,
        p.y + height,
        p.z + Math.sin(angle) * height * 0.21,
      )
      plants.stem(p, q, angle, 0.005, tint)
      plants.stem(p, q, angle + Math.PI / 2, 0.004, tint)
      plants.blade(q.lerp(p, 0.36), angle + 1, 0.038, 0.033, 0.012, 0.006, tint, true)
    }

    // IMG_3803, 174–188 s. Wet leaves gather in patches in the cleared
    // rows and around the tree, with a few uncut stems between them.
    const litter = randomStream(3803174)
    const brown = new Color('#533e35'),
      buff = new Color('#b79b76')
    for (let i = 0; i < 360; i++) {
      const x = -10.8 + litter() * 9.2
      const z = patch.back + litter() * (35.5 - patch.back)
      if (gardenMask(x, z) < litter() * 0.8) continue
      const count = 3 + Math.floor(litter() * (z > 30 ? 17 : 9))
      for (let j = 0; j < count; j++) {
        const p = root(x + (litter() - 0.5) * 1.12, z + (litter() - 0.5) * 1.12)
        p.y += 0.014
        const length = 0.05 + 0.055 * litter()
        plants.blade(
          p,
          litter() * tau,
          length,
          0.003,
          length * 0.12,
          length * 0.33,
          brown.clone().lerp(buff, litter() ** 1.6),
        )
      }
      if (litter() > 0.18) continue
      const p = root(x, z)
      for (let j = 0; j < 4; j++) {
        const angle = litter() * tau
        const h = 0.075 + litter() ** 2 * 0.32
        const q = new Vector3(x + Math.cos(angle) * h * 0.52, p.y + h, z + Math.sin(angle) * h * 0.52)
        const hue = earthStem.clone().lerp(dry, litter())
        plants.stem(p, q, angle, 0.006, hue)
        plants.stem(p, q, angle + Math.PI / 2, 0.005, hue)
      }
    }
  }
  if (!winter) {
    for (let i = 0; i < 220; i++) {
      const x = -9.5 + remnants() * 20
      const z = 13.1 + remnants() * 7.8
      if (gardenMask(x, z) < 0.49 || (x < bed.right && z > bed.front && z < bed.back)) continue
      rosette(x, z, 0.019 + remnants() * 0.042, cool.clone().lerp(green, remnants()))
    }
  }

  // Damp turned earth, most visible on the approach from the shower.
  const clod = randomStream(87832)
  const earth = new Color('#493e36'),
    sand = new Color('#948470')
  for (let i = 0; i < 3900; i++) {
    const x = i < 800 ? 7.6 + clod() * 3.2 : -10 + clod() * 20.7
    const z = i < 800 ? 15 + clod() * 4.5 : 13.55 + clod() * 18
    if (gardenMask(x, z) < 0.7) continue
    const p = root(x, z)
    const size = 0.012 + clod() ** 2 * 0.045
    const color = earth.clone().lerp(sand, clod() ** 1.6)
    plants.clod(p, clod() * tau, size, size * (0.34 + clod() * 0.47), color)
  }
  return plants.geometry()
}

export function Garden({ season, site }: { season: Season; site: Site }) {
  const november = useStore((s) => s.dateTime.slice(5, 7) === '11')
  const geometry = useMemo(() => growGarden(site, season, november), [site, season, november])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} castShadow receiveShadow raycast={() => null}>
      <meshStandardMaterial vertexColors side={DoubleSide} roughness={0.92} />
    </mesh>
  )
}
