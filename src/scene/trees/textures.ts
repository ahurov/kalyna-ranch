import { randomStream } from '../random.ts'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

function surface(size: number, width = size) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = size
  return canvas.getContext('2d')!
}

function texture(ctx: CanvasRenderingContext2D) {
  const map = new CanvasTexture(ctx.canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 2
  return map
}

export function barkMap() {
  const ctx = surface(512)
  const random = randomStream(913)
  ctx.fillStyle = '#a39ea0'
  ctx.fillRect(0, 0, 512, 512)
  // Short overlapping scales with longer fissures along the grain.
  for (let i = 0; i < 14000; i++) {
    const x = random() * 512
    const y = random() * 512
    const h = random() ** 3 * 70 + 2
    const w = random() * Math.min(8, h / 4)
    const bend = (random() - 0.5) * h * 0.33
    ctx.fillStyle = ['#3d3431', '#ece4d9', '#231e1e', '#766958', '#cac9bf'][i % 5]
    ctx.globalAlpha = 0.1 + random() * 0.57
    for (const start of y + h > 512 ? [y, y - 512] : [y]) {
      ctx.beginPath()
      ctx.moveTo(x, start)
      ctx.lineTo(x + bend * 0.3 + w, start + h * 0.4)
      ctx.lineTo(x + bend, start + h)
      ctx.lineTo(x + bend * 0.3, start + h * 0.45)
      ctx.fill()
    }
  }
  // Long, interrupted cracks beneath irregular colonies of grey-green lichen.
  // Repeat details crossing either edge so they wrap around the larger trunks.
  function patch(path: Path2D, margin: number, stroke = false) {
    const x = random() * 512
    const y = random() * 512
    const offsets = (n: number) => (n < margin ? [n, n + 512] : n > 512 - margin ? [n, n - 512] : [n])
    for (const u of offsets(x)) {
      for (const v of offsets(y)) {
        ctx.save()
        ctx.translate(u, v)
        if (stroke) ctx.stroke(path)
        else ctx.fill(path)
        ctx.restore()
      }
    }
  }
  ctx.lineJoin = 'round'
  // Uneven islands of moss between plates, strongest on the older bark.
  for (let i = 0; i < 85; i++) {
    const path = new Path2D()
    const span = 6 + random() * 21
    let x = 0
    for (let j = 0; j < 14; j++) {
      x += (random() - 0.5) * span * 0.34
      const y = (j - 7) * span * 0.27
      const radius = span * (0.19 + random() * 0.48)
      path.moveTo(x + radius, y)
      path.arc(x, y, radius, 0, Math.PI * 2)
    }
    ctx.fillStyle = ['#5d6136', '#484336', '#babe96'][i % 3]
    ctx.globalAlpha = 0.11 + 0.25 * random()
    patch(path, span * 3.2)
  }
  ctx.strokeStyle = '#251f19'
  for (let i = 0; i < 250; i++) {
    const path = new Path2D()
    let x = 0
    const step = 1.1 + random() ** 2 * 7
    path.moveTo(0, 0)
    for (let j = 1; j <= 12; j++) {
      x += step * (random() - 0.5)
      path.lineTo(x, step * j)
    }
    ctx.lineWidth = 0.6 + random() * 2
    ctx.globalAlpha = 0.2 + random() * 0.54
    patch(path, step * 12 + 3, true)
  }
  for (let i = 0; i < 120; i++) {
    const path = new Path2D()
    const spread = 4 + random() ** 2 * 18
    for (let j = 0; j < 46; j++) {
      const x = (random() + random() - 1) * spread
      const y = (random() + random() - 1) * spread * 1.45
      const r = 0.4 + random() ** 2 * 3
      path.moveTo(x + r, y)
      path.arc(x, y, r, 0, Math.PI * 2)
    }
    ctx.globalAlpha = 0.19 + random() * 0.42
    ctx.fillStyle = ['#c6ccaf', '#74794b', '#dddbc4'][i % 3]
    patch(path, spread * 1.45 + 4)
  }
  const map = texture(ctx)
  map.wrapS = map.wrapT = RepeatWrapping
  return map
}

/** A short leafy shoot. Local +Y on each card runs from the wood to the tip. */
export function shootMap() {
  const ctx = surface(256, 512)
  const random = randomStream(137)
  function sprig(x: number, y: number, angle: number, length: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.fillStyle = '#72604a'
    ctx.beginPath()
    ctx.moveTo(-1.6, 1)
    ctx.lineTo(1.6, 1)
    ctx.lineTo(0, -length)
    ctx.fill()
    for (let i = 0; i < 13; i++) {
      ctx.save()
      ctx.translate(0, (-length * (i + 1)) / 13)
      ctx.rotate((i % 2 ? -1 : 1) * (0.32 + random() * 1.75))
      ctx.scale(0.51 + random() * 0.78, 0.68 + random() * 0.46)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(-12, -7, -10, -23, 0, -33)
      ctx.bezierCurveTo(12, -20, 11, -4, 0, 0)
      ctx.fillStyle = ['#b3bd93', '#f2f0cb', '#d7dfbc', '#f2f5e4', '#a4ae96'][Math.floor(random() * 5)]
      ctx.fill()
      ctx.strokeStyle = '#f4f1bf72'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(0, -27)
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()
  }
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, 253, 256)
  ctx.clip()
  sprig(128, 246, -0.06, 198)
  sprig(124, 176, -0.79, 111)
  sprig(126, 208, 0.71, 132)
  sprig(121, 121, 0.64, 90)
  sprig(126, 219, -1.1, 91)
  sprig(122, 146, -0.53, 93)
  ctx.restore()
  // Two bare twig fans share the leafy texture and its alpha-to-coverage material.
  ctx.strokeStyle = '#fff'
  ctx.lineCap = 'round'
  function twig(x: number, y: number, angle: number, length: number, depth: number) {
    const steps = depth * 3 + 3
    for (let i = 0; i < steps; i++) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      angle = (depth === 2 ? angle * 0.45 : angle) + (random() - 0.5) * 0.42
      x += (length / steps) * Math.sin(angle)
      y -= (length / steps) * Math.cos(angle)
      ctx.lineTo(x, y)
      ctx.lineWidth = (1.6 + depth * 1.45) * (1 - (0.56 * i) / steps)
      ctx.stroke()
      if (depth && i < steps - 1 && random() < 0.78) {
        const spread = (i % 2 ? -1 : 1) * (0.32 + random() * 0.83)
        twig(x, y, angle + spread, length * (0.11 + random() * 0.21), depth - 1)
      }
    }
  }
  for (const x of [320, 448]) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(x - 60, 4, 120, 248)
    ctx.clip()
    twig(x, 248, 0, 227, 2)
    ctx.restore()
  }
  return texture(ctx)
}
