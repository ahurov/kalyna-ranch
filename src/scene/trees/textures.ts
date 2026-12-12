import { randomStream } from '../random.ts'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

function surface(size: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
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
  ctx.fillStyle = '#a59b8c'
  ctx.fillRect(0, 0, 512, 512)
  // Short overlapping scales with longer fissures along the grain.
  for (let i = 0; i < 14000; i++) {
    const x = random() * 512
    const y = random() * 512
    const h = random() ** 3 * 70 + 2
    const w = random() * Math.min(8, h / 4)
    const bend = (random() - 0.5) * h * 0.33
    ctx.fillStyle = ['#463828', '#ece4d9', '#261f19', '#766958', '#cac9b4'][i % 5]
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
  const map = texture(ctx)
  map.wrapS = map.wrapT = RepeatWrapping
  return map
}

/** A short leafy shoot. Local +Y on each card runs from the wood to the tip. */
export function shootMap() {
  const ctx = surface(256)
  const random = randomStream(137)
  function sprig(x: number, y: number, angle: number, length: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.fillStyle = '#67513c'
    ctx.fillRect(-1, -length, 2, length)
    for (let i = 0; i < 13; i++) {
      ctx.save()
      ctx.translate(0, (-length * (i + 1)) / 13)
      ctx.rotate((i % 2 ? -1 : 1) * (0.32 + random() * 1.75))
      ctx.scale(0.55 + random() * 0.55, 0.65 + random() * 0.48)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(-12, -7, -10, -23, 0, -33)
      ctx.bezierCurveTo(12, -20, 11, -4, 0, 0)
      ctx.fillStyle = ['#b3bd93', '#f2f0cb', '#d7dfbc', '#f2f5e4', '#a4ae96'][Math.floor(random() * 5)]
      ctx.fill()
      ctx.strokeStyle = '#f4f1bf85'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(0, -27)
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()
  }
  sprig(128, 246, -0.06, 198)
  sprig(124, 176, -0.79, 111)
  sprig(126, 208, 0.71, 132)
  sprig(120, 121, 0.64, 90)
  sprig(126, 219, -1.1, 91)
  return texture(ctx)
}
