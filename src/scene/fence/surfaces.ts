import { randomStream } from '../random.ts'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

function canvas(width: number, height: number) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c.getContext('2d')!
}

// Tileable value noise. Stretch the lattice along the timber grain.
function noise(width: number, height: number, random: () => number) {
  const values = Float32Array.from({ length: width * height }, () => random() - 0.5)
  return (u: number, v: number) => {
    const x = u * width
    const y = v * height
    const i = Math.floor(x)
    const j = Math.floor(y)
    const a = (i + width) % width
    const b = (a + 1) % width
    const row = (j % height) * width
    const next = ((j + 1) % height) * width
    const t = x - i
    const p = values[row + a] * (1 - t) + values[row + b] * t
    const q = values[next + a] * (1 - t) + values[next + b] * t
    return p + (q - p) * (y - j)
  }
}

function weathering(paint: boolean) {
  const random = randomStream(3773)
  const broad = noise(paint ? 8 : 32, 5, random)
  const medium = noise(paint ? 76 : 160, paint ? 26 : 9, random)
  const fine = noise(256, paint ? 200 : 38, random)
  const size = 512
  const ctx = canvas(size, size)
  const pixels = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      const i = (y * size + x) * 4
      const cloud = broad(u, v)
      const s = paint ? u : u + cloud * 0.006
      const streak = medium(s, v)
      const grain = fine(s, v)
      const grit = random() - 0.5
      if (paint) {
        // Islands of old pale primer, chipped enamel and small spots of oxide.
        const wear = cloud + streak * 0.68 + grain * 0.78 + grit * 0.26 + v * 0.36
        const rust = wear > 1.11
        const fade = (wear > 0.51 ? 34 : 0) + wear * 31 + grit * 31
        pixels.data[i] = rust ? 92 : 29 + fade * 1.45
        pixels.data[i + 1] = rust ? 56 : 106 + fade
        pixels.data[i + 2] = rust ? 32 : 183 + fade * 0.45
      } else {
        const tone = 205 + cloud * 86 + streak * 85 + grain * 112 + grit * 64
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = tone
      }
      pixels.data[i + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  if (!paint) {
    // Splits following the fibres.
    for (let i = 0; i < 220; i++) {
      const x = random() * size
      const y = random() * size
      ctx.fillStyle = 'rgba(33,26,21,0.39)'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + 1.2, y + 10)
      ctx.lineTo(x - random() * 3, y + random() * 114)
      ctx.fill()
    }
  }
  return ctx
}

function chainLink() {
  const ctx = canvas(128, 128)
  ctx.strokeStyle = '#938977'
  ctx.lineWidth = 5
  for (let i = -128; i <= 128; i += 128) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i + 128, 128)
    ctx.moveTo(i, 128)
    ctx.lineTo(i + 128, 0)
    ctx.stroke()
  }
  return ctx
}

function address() {
  // Physical lettering on the enamel plate in IMG_3722.
  const ctx = canvas(480, 288)
  ctx.fillStyle = '#e4e7dc'
  ctx.fillRect(0, 0, 480, 288)
  ctx.strokeStyle = '#92704e'
  ctx.lineWidth = 7
  ctx.strokeRect(0, 0, 480, 288)
  ctx.fillStyle = '#191d25'
  ctx.textAlign = 'center'
  ctx.font = 'bold 32px sans-serif'
  ctx.fillText('В У Л И Ц Я', 240, 43)
  ctx.font = 'bold 44px sans-serif'
  ctx.fillText('К И Ї В С Ь К А', 240, 105)
  ctx.font = 'bold 158px sans-serif'
  ctx.fillText('2 2', 240, 253)
  return ctx
}

const patterns = { timber: () => weathering(false), enamel: () => weathering(true), chainLink, address }
export type Finish = keyof typeof patterns | 'steel'
const textures = new Map<Finish, CanvasTexture>()

export function surfaceMap(finish: Finish) {
  if (finish === 'steel') return null
  const cached = textures.get(finish)
  if (cached) return cached
  const texture = new CanvasTexture(patterns[finish]().canvas)
  texture.colorSpace = SRGBColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 4
  textures.set(finish, texture)
  return texture
}
