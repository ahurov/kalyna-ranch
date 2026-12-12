import { randomStream } from '../random.ts'
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'

function texture(pixels: Uint8ClampedArray, width: number, height: number) {
  const map = new DataTexture(new Uint8Array(pixels.buffer), width, height)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 2
  map.flipY = true
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

// Periodic noise in pixel coordinates. Wrap even when the grain bends across a seam.
function grain(random: () => number, width: number, height: number) {
  const values = Float32Array.from({ length: width * height }, () => random() * 2 - 1)
  return (x: number, y: number) => {
    const u = (x * width) / 512 + width
    const v = (y * height) / 512 + height
    const i = Math.floor(u)
    const j = Math.floor(v)
    const a = i % width
    const b = (i + 1) % width
    const c = (j % height) * width
    const d = ((j + 1) % height) * width
    const t = u - i
    const top = values[c + a] * (1 - t) + values[c + b] * t
    const bottom = values[d + a] * (1 - t) + values[d + b] * t
    return top + (bottom - top) * (v - j)
  }
}

export function barkMap() {
  const random = randomStream(913)
  const bend = grain(random, 12, 8)
  const ripple = grain(random, 45, 38)
  const scales = grain(random, 39, 11)
  const flakes = grain(random, 115, 28)
  const fibres = grain(random, 248, 62)
  const colonies = grain(random, 15, 10)
  const speckle = grain(random, 87, 91)
  const pixels = new Uint8ClampedArray(512 * 512 * 4)
  for (let y = 0, i = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++, i += 4) {
      const dust = random() - 0.5
      const spots = speckle(x, y)
      const u = x + bend(x, y) * 8 + ripple(x, y) * 3 + spots * 1.3 + dust
      const plate = scales(u, y)
      const flake = flakes(u, y)
      const fibre = fibres(u, y)
      // Fissures follow the broken boundaries of neighbouring plates. The
      // same relief drives the material's bump map as the sun moves.
      const edge = Math.abs(plate + flake * 0.28 + fibre * 0.11)
      const crack = Math.max(0, 1 - edge * 6)
      const wood = 177 + plate * 24 + flake * 36 + fibre * 32 + dust * 34 - crack * 81
      const growth = colonies(x, y) + spots * 0.34 + dust * 0.37
      const moss = Math.max(0, Math.min(1, (growth - 0.33) * 3))
      const lichen = Math.max(0, Math.min(1, (growth - 0.69) * 6))
      const tone = wood * (1 - lichen * 0.65) + lichen * (146 + spots * 21)
      pixels[i] = tone + 6 - moss * 24
      pixels[i + 1] = tone - 2 - moss * 7
      pixels[i + 2] = tone - 12 - moss * 43 + lichen * 16
      pixels[i + 3] = 255
    }
  }
  const map = texture(pixels, 512, 512)
  map.wrapS = map.wrapT = RepeatWrapping
  return map
}

/** A short leafy shoot. Local +Y on each card runs from the wood to the tip. */
export function shootMap() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.scale(2, 2)
  ctx.lineCap = 'round'
  const random = randomStream(137)
  const tones = ['#c1c7ae', '#bbb996', '#d3dfc2', '#e8e9cc', '#aebbaa', '#f3edc0']
  function leaf(x: number, y: number, angle: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(0.48 + random() * 0.83, 0.62 + random() * 0.56)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -6)
    ctx.strokeStyle = '#ae965e'
    ctx.lineWidth = 1.24
    ctx.stroke()
    ctx.translate(0, -5)
    const tip = (random() - 0.5) * 12
    const mid = tip * 0.38
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(-11, -3, mid - 12, -17, tip - 3, -27)
    ctx.lineTo(tip, -32)
    ctx.bezierCurveTo(mid + 13, -21, 12, -5, 0, 0)
    ctx.fillStyle = tones[Math.floor(random() * tones.length)]
    ctx.fill()
    ctx.clip()
    // A paler half, a bent midrib and fine veins on each side of the fold.
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(0, -16, tip, -32)
    ctx.strokeStyle = '#fff7c687'
    ctx.lineWidth = 0.86
    ctx.stroke()
    ctx.lineTo(18, -28)
    ctx.lineTo(16, 0)
    ctx.fillStyle = '#fffed732'
    ctx.fill()
    ctx.lineWidth = 0.55
    ctx.strokeStyle = '#f8ffd360'
    ctx.beginPath()
    for (let j = 1; j <= 4; j++) {
      const start = tip * (j / 6.4) ** 2
      for (const side of [-1, 1]) {
        ctx.moveTo(start, -5 * j)
        ctx.quadraticCurveTo(start + 5 * side, -5 * j - 2, mid + 9 * side, -5 * j - 8)
      }
    }
    ctx.stroke()
    ctx.fillStyle = '#77533469'
    for (let j = 0; j < 3; j++) {
      ctx.beginPath()
      ctx.arc(random() * 18 - 9, -random() * 26, random() ** 2 * 1.6, 0, 2 * Math.PI)
      ctx.fill()
    }
    ctx.restore()
  }

  // Draw wood first so the branching points remain exact and near leaves
  // can overlap stems. Both seasons meet the branch at v = 0.04.
  const leaves: [number, number, number][] = []
  function sprig(x: number, y: number, angle: number, length: number, count: number) {
    for (let i = 0; i < count; i++) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      const direction = angle + (random() - 0.5) * 0.48
      x += (length / count) * Math.sin(direction)
      y -= (length / count) * Math.cos(direction)
      ctx.lineTo(x, y)
      ctx.strokeStyle = '#997451'
      ctx.lineWidth = 1.2 + 1.8 * (1 - i / count)
      ctx.stroke()
      const spread = i === count - 1 ? 0.16 : 0.36 + random() * 1.68
      leaves.push([x, y, angle + (i % 2 ? -spread : spread)])
    }
  }
  ctx.beginPath()
  ctx.moveTo(128, 246)
  ctx.lineTo(126, 214)
  ctx.lineTo(131, 174)
  ctx.lineTo(120, 116)
  ctx.strokeStyle = '#805e45'
  ctx.lineWidth = 3.7
  ctx.stroke()
  sprig(126, 214, -1.04, 97, 12)
  sprig(126, 214, 0.71, 126, 15)
  sprig(131, 174, -0.81, 120, 14)
  sprig(131, 174, -0.39, 127, 14)
  sprig(120, 116, 0.72, 88, 11)
  sprig(120, 116, 0.02, 73, 9)
  for (const [x, y, angle] of leaves) leaf(x, y, angle)

  const winter = randomStream(137)
  ctx.strokeStyle = '#fff'
  function twig(x: number, y: number, angle: number, length: number, depth: number, root: number) {
    const steps = depth * 3 + 3
    for (let i = 0; i < steps; i++) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      angle = (depth === 2 ? angle * 0.45 : angle) + (winter() - 0.5) * 0.42
      x += (length / steps) * Math.sin(angle)
      y -= (length / steps) * Math.cos(angle)
      if (Math.abs(x - root) > 57 || y < 6) return
      ctx.lineTo(x, y)
      ctx.lineWidth = (1.5 + depth * 1.34) * (1 - (0.62 * i) / steps)
      ctx.stroke()
      if (depth && i < steps - 1 && winter() < 0.83) {
        const spread = (i % 2 ? -1 : 1) * (0.32 + winter() * 0.83)
        twig(x, y, angle + spread, length * (0.11 + winter() * 0.21), depth - 1, root)
      }
    }
  }
  for (const root of [320, 448]) twig(root, 246, 0, 227, 2, root)

  // Canvas discards RGB at zero alpha. Restore the local tint before filtering
  // so the transparent texels do not create black rims in distant mip levels.
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]) continue
    const leafy = (i / 4) % canvas.width < canvas.width / 2
    data[i] = leafy ? 205 : 255
    data[i + 1] = leafy ? 210 : 255
    data[i + 2] = leafy ? 180 : 255
  }
  return texture(data, canvas.width, canvas.height)
}
