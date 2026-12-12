import { randomStream } from '../random.ts'
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'

// A 3.12 m square tile. Running bond with variable joints, fired clay, lime
// deposits and chips. The relief is shared by exposed and painted masonry.
export const tileSize = 3.12
export const brickSize = { length: tileSize / 12, height: tileSize / 40 }

function texture(bytes: Uint8ClampedArray, size: number, color = true) {
  const map = new DataTexture(new Uint8Array(bytes.buffer), size, size)
  if (color) map.colorSpace = SRGBColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

function generate() {
  const random = randomStream(3739)
  const size = 1024
  const clay = new Uint8ClampedArray(size * size * 4)
  const paint = new Uint8ClampedArray(clay.length)
  const relief = new Uint8ClampedArray(clay.length)
  const grain = new Uint8ClampedArray(clay.length)
  const noise = new Float32Array(size * size)
  for (let step = 1; step <= 128; step *= 2) {
    const side = size / step
    const values = Float32Array.from({ length: side * side }, () => random() - 0.5)
    for (let y = 0; y < size; y++) {
      const v = (y % step) / step
      const top = Math.floor(y / step) * side
      const bottom = (top + side) % values.length
      for (let x = 0; x < size; x++) {
        const u = (x % step) / step
        const a = Math.floor(x / step)
        const b = (a + 1) % side
        noise[y * size + x] +=
          (1 - v) * ((1 - u) * values[top + a] + u * values[top + b]) +
          v * ((1 - u) * values[bottom + a] + u * values[bottom + b])
      }
    }
  }
  const bricks = Array.from({ length: 40 * 12 }, () => ({
    tone: (random() - 0.5) * 50 - (random() < 0.09 ? 52 : 0),
    warmth: (random() - 0.5) * 30,
    wear: random() ** 5,
    joint: random() * 0.07,
  }))
  for (let i = 0; i < noise.length; i++) {
    const n = noise[i]
    const fleck = (random() - 0.5) * 25
    const v = ((Math.floor(i / size) * 40) / size + 40 + n * 0.044) % 40
    const row = Math.floor(v)
    const u = (((i % size) * 12) / size + (row % 2) * 0.5 + n * 0.02 + 12) % 12
    const col = Math.floor(u)
    const brick = bricks[row * 12 + col]
    const next = bricks[row * 12 + ((col + 1) % 12)]
    const dx = Math.min(u - col - brick.joint + 0.035, col + 0.965 + next.joint - u) * 3.33
    const dy = Math.min(v - row, row + 1 - v)
    const edge = Math.min(dx, dy, (dx + dy) * 0.58) + fleck * 0.0019
    const face = Math.min(1, Math.max(0, (edge - 0.05) * 21))
    const dust = brick.wear * Math.max(0, n + 0.4) * 48
    const change = brick.tone + n * 13 + fleck + dust
    const j = 4 * i
    const mortar = 177 + n * 12 + fleck
    clay[j] = mortar * (1 - face) + face * (163 + change)
    clay[j + 1] = (mortar - 12) * (1 - face) + face * (98 + change + brick.warmth)
    clay[j + 2] = (mortar - 22) * (1 - face) + face * (80 + change + brick.warmth * 0.7)
    const lime = 238 + n * 8 + fleck * 0.45 - 17 * (1 - face)
    const height = 72 + Math.min(1, Math.max(0, edge * 8)) * 117 + n * 16 + fleck
    const mineral = 207 + n * 23 + fleck * 1.65
    for (let k = j; k < j + 3; k++) {
      grain[k] = mineral
      paint[k] = lime
      relief[k] = height
    }
    clay[j + 3] = paint[j + 3] = relief[j + 3] = grain[j + 3] = 255
  }
  return {
    brick: texture(clay, size),
    painted: texture(paint, size),
    bump: texture(relief, size, false),
    stone: texture(grain, size),
  }
}

let maps: ReturnType<typeof generate> | undefined
export function masonry() {
  return (maps ??= generate())
}
