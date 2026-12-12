import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  Matrix4,
  Vector3,
} from 'three'
import type { Season } from '../../model/daylight.ts'
import { baseScene } from '../../model/index.ts'
import { randomStream } from '../random.ts'
import { terrainSampler } from '../terrain/layout.ts'
import { field, rowShift } from './layout.ts'

// A loose spray of folded leaves with a few taller seed spikes. The roots
// spread over a patch so that even sparse edges don't read as single plants.
function spray() {
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const random = randomStream(30031)
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4
    const dx = Math.cos(a)
    const dz = Math.sin(a)
    const r = 0.035 + random() * 0.16
    const spike = i === 0
    const h = spike ? 0.8 + random() * 0.2 : 0.28 + random() * 0.43
    const lean = spike ? 0.08 : 0.11 + random() * 0.13
    const k = positions.length / 3
    function point(reach: number, y: number, width: number, tone: number) {
      positions.push(dx * (r + reach) - dz * width, y, dz * (r + reach) + dx * width)
      colors.push(tone, tone, tone)
    }
    const width = spike ? 0.008 : 0.017 + random() * 0.013
    point(0, 0, -width, 0.34)
    point(0, 0, width, 0.34)
    if (i < 3) {
      const bend = spike ? h * 0.83 : h * 0.78
      point(lean * 0.38, bend, -width * 0.6, 0.96)
      point(lean * 0.38, bend, width * 0.6, 0.96)
      point(lean, h, 0, 1.28)
      indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
      if (spike) {
        point(lean * 0.59, h * 0.91, -0.014, 1.52)
        point(lean * 0.59, h * 0.91, 0.014, 1.52)
        indices.push(k + 2, k + 3, k + 5, k + 5, k + 3, k + 6, k + 5, k + 6, k + 4)
      } else {
        indices.push(k + 2, k + 3, k + 4)
      }
    } else {
      point(lean, h, 0, 1.11)
      indices.push(k, k + 1, k + 2)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

const palette = {
  autumn: ['#848944', '#dfbf80', 1],
  winter: ['#8c8056', '#c2a880', 0.59],
  spring: ['#789339', '#c3b575', 0.72],
  summer: ['#86933f', '#ddbd65', 1.17],
} as const

// Estimated extents and heights from IMG_3797–3800. Beyond the seedlings
// there's standing hay. On the opposite side most of the field is cut,
// with a narrow straw lip and green regrowth just past the mound.
export function verge(season: Season) {
  const random = randomStream(18204)
  const sample = terrainSampler(baseScene.site)
  const matrices: number[] = []
  const tones: number[] = []
  const transform = new Matrix4()
  const scale = new Vector3()
  const [green, straw, growth] = palette[season]
  const fresh = new Color(green)
  const dry = new Color(straw)
  const color = new Color()
  for (let i = 0; i < 6250; i++) {
    const hay = i < 4100
    const mound = i >= 5600
    const z = mound ? 47 + random() * 5.6 : (hay ? 38 : 46) + random() ** 1.55 * 49
    const offset = mound ? 1 + random() * 4.6 : 0.16 + random() ** 1.28 * (hay ? 11 : 1.34)
    const x = rowShift(z) + (hay ? field.low - offset : field.high + offset)
    const patch = 0.5 + 0.29 * Math.sin(x * 1.3 + z * 0.72) + 0.21 * Math.sin(x * 0.51 - z * 1.1)
    // Regrowth on the cut side is low and patchy down to the furrow.
    const tall = hay ? Math.min(1, offset * 0.85) * (0.16 + patch) : 0
    const height = (0.071 + 0.43 * tall + patch * 0.18) * (0.51 + 0.84 * random())
    const width = (0.44 + 0.62 * random()) * (hay ? 1.25 : 0.66)
    const cured = hay ? 0.48 + patch * 0.48 : patch * 0.41 + (mound || z < 51 ? 0 : 0.18)
    color
      .copy(fresh)
      .lerp(dry, cured)
      .multiplyScalar(0.56 + 0.68 * random())
    tones.push(color.r, color.g, color.b)
    transform.makeRotationY(random() * Math.PI * 2)
    transform.scale(scale.set(width, height * growth, width))
    transform.setPosition(x, sample(x, z).height - 0.035, z)
    matrices.push(...transform.elements)
  }
  return {
    geometry: spray(),
    matrices: new InstancedBufferAttribute(new Float32Array(matrices), 16),
    colors: new InstancedBufferAttribute(new Float32Array(tones), 3),
  }
}
