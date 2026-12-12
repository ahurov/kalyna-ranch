import { randomStream } from '../random.ts'
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
} from 'three'

// UVs in batch.ts are measured in 3.12 m squares. Cover two across so the
// exposed road facade never repeats, keeping the existing lintel alignment.
export const tileSize = 3.12
export const brickSize = { length: tileSize / 12, height: tileSize / 40 }
const columns = 24
const courses = 40
const width = 1536
const height = 768

function texture(bytes: Uint8ClampedArray, color = true) {
  const format = color ? RGBAFormat : RedFormat
  const map = new DataTexture(new Uint8Array(bytes.buffer), width, height, format)
  if (color) map.colorSpace = SRGBColorSpace
  map.repeat.x = 0.5
  map.wrapS = map.wrapT = RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

function smooth(t: number) {
  return t * t * (3 - 2 * t)
}

function saturate(t: number) {
  return Math.min(1, Math.max(0, t))
}

// Periodic value noise. Keep the joint irregularities independent of the
// broader mineral stains and the fine grit in the clay.
function noise(random: () => number, first: number, last: number) {
  const field = new Float32Array(width * height)
  for (let step = first; step <= last; step *= 2) {
    const stride = width / step
    const values = Float32Array.from({ length: field.length / (step * step) }, () => random() - 0.5)
    for (let y = 0; y < height; y++) {
      const v = smooth((y % step) / step)
      const top = Math.floor(y / step) * stride
      const bottom = (top + stride) % values.length
      for (let x = 0; x < width; x++) {
        const u = smooth((x % step) / step)
        const a = Math.floor(x / step)
        const b = (a + 1) % stride
        field[y * width + x] +=
          (1 - v) * ((1 - u) * values[top + a] + u * values[top + b]) +
          v * ((1 - u) * values[bottom + a] + u * values[bottom + b])
      }
    }
  }
  return field
}

function generate() {
  const random = randomStream(3739)
  const clay = new Uint8ClampedArray(width * height * 4)
  const paint = new Uint8ClampedArray(clay.length)
  const relief = new Uint8ClampedArray(width * height)
  const grain = new Uint8ClampedArray(clay.length)
  const grit = noise(random, 1, 4)
  const chips = noise(random, 4, 16)
  const stains = noise(random, 32, 128)
  const bricks = Array.from({ length: courses * columns }, () => ({
    tone: (random() - 0.5) * 44,
    warmth: (random() - 0.5) * 19,
    fired: random() ** 6,
    chalk: random() ** 3,
    joint: (random() - 0.5) * 0.16,
    lean: (random() - 0.5) * 0.03,
    bed: (random() - 0.5) * 0.052,
  }))

  for (let y = 0; y < height; y++) {
    const course = ((y + 0.5) * courses) / height
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const g = grit[i]
      const c = chips[i]
      const s = stains[i]
      const v = (course + courses + s * 0.079 + c * 0.042) % courses
      const row = Math.floor(v)
      const t = v - row
      const u = ((x + 0.5) * columns) / width + (row % 2) * 0.5 + c * 0.016
      // Locate the two actual joints bracketing this point. Both neighbours
      // share the same off-centre, slightly leaning end of each brick.
      const nearest = Math.round(u)
      const joint = bricks[row * columns + (nearest % columns)]
      const col = u < nearest + joint.joint + joint.lean * (t - 0.5) ? nearest - 1 : nearest
      const brick = bricks[row * columns + ((col + columns) % columns)]
      const next = bricks[row * columns + ((col + 1) % columns)]
      const left = u - col - brick.joint - brick.lean * (t - 0.5)
      const right = col + 1 + next.joint + next.lean * (t - 0.5) - u
      const dx = Math.min(left, right) * (brickSize.length / brickSize.height)
      const dy = Math.min(t, 1 - t) + brick.bed
      const chip = Math.max(0, c + g * 0.38 - 0.36)
      const edge = Math.min(dx, dy, (dx + dy) * 0.64 - 0.065) - chip * 0.19 + g * 0.025
      // The mortar laps over the chipped margins, leaving patches of pale
      // residue even on the high parts of the brick (IMG_3739, IMG_3775).
      const face = smooth(saturate((edge - 0.052 + s * 0.026) * 15))

      // IMG_3739. The pale pointing thins out and darkens where the first
      // few courses pick up splash from the ground. Feather across the UV wrap.
      const base = saturate((6.9 - course + s * 2.8 + c) / 3.5) * saturate(course)
      // Powdery deposits below the dentils, especially over worn edges.
      const top = saturate((course - 32 + s * 3 + c) / 4) * saturate(courses - course)
      const fired = brick.fired * (1 - c * 0.54 - s * 0.22)
      const bloom = smooth(saturate((s + c * 0.56 + g * 0.25 - 0.45) * 1.6))
      const chalk = saturate(brick.chalk * (0.36 + c + g * 0.4) + chip * 0.62 + bloom + top * (0.25 + c))
      const tone = brick.tone + c * 12 + g * 11 + s * 9 - base * (26 + c * 18) - top * 11
      const red = 170 + tone - fired * 64
      const green = 110 + tone - fired * 41 + brick.warmth
      const blue = 92 + tone - fired * 28 + brick.warmth * 0.64
      const mortar = 208 + s * 11 + c * 9 + g * 13 - base * (97 + c * 29) - top * (37 + g * 26)
      const pigment = face * (1 - chalk * 0.52)
      const j = i * 4
      clay[j] = mortar + pigment * (red - mortar)
      clay[j + 1] = mortar - 7 + pigment * (green - mortar + 7)
      clay[j + 2] = mortar - 15 + pigment * (blue - mortar + 15)
      const erosion = (base + top) * (1 - face) * 28
      relief[i] = 89 + smooth(saturate(edge * 5.6)) * 86 + g * 11 + c * 11 - chip * 23 - erosion

      // Flakes cluster at damaged edges. Keep the wash nearly neutral so
      // window and veranda colours still follow the selected paint.
      const peel = smooth(saturate((chip + bloom * 0.43 + base * 0.29 - face * 0.34 - 0.56) * 3))
      const wash = 242 + s * 10 + c * 5 + g * 5 - (1 - face) * 11 - base * 24
      paint[j] = wash - peel * 49
      paint[j + 1] = wash - peel * 76
      paint[j + 2] = wash - peel * 87
      const pore = saturate((-g - c * 0.43 - 0.72) * 5)
      const stone = 209 + s * 19 + c * 13 + g * 22 - pore * 35
      grain[j] = grain[j + 1] = grain[j + 2] = stone
      clay[j + 3] = paint[j + 3] = grain[j + 3] = 255
    }
  }
  return {
    brick: texture(clay),
    painted: texture(paint),
    bump: texture(relief, false),
    stone: texture(grain),
  }
}

let maps: ReturnType<typeof generate> | undefined
export function masonry() {
  return (maps ??= generate())
}
