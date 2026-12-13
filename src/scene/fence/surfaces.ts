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

// Two atlas rows, street above yard. Both run left to right from the street
// so the rust at a weld lines up on the two faces of each leaf.
export const gateAtlas = { width: 1536, leaf: 512, wicket: 320 }

// Approximate exposed undercoat on the two leaves, from top left to bottom
// right in IMG_3722. Large intact patches are separate from the fine flakes.
const exposed = [
  [8, 8, 8, 9, 9, 9, 4, 3, 4, 2, 1, 1, 0],
  [7, 7, 5, 4, 3, 5, 3, 4, 2, 1, 1, 0, 0],
  [7, 6, 3, 2, 3, 4, 3, 2, 2, 1, 1, 3, 4],
  [8, 4, 7, 4, 5, 6, 3, 2, 1, 3, 2, 5, 4],
  [8, 8, 7, 6, 6, 6, 5, 5, 5, 6, 6, 5, 5],
  [9, 8, 8, 8, 9, 8, 6, 6, 7, 6, 5, 2, 1],
  [9, 9, 8, 8, 8, 9, 6, 6, 6, 4, 4, 3, 5],
  [8, 9, 9, 9, 8, 9, 8, 8, 6, 6, 6, 6, 6],
]

function undercoat(u: number, v: number) {
  const x = u * (exposed[0].length - 1)
  const y = v * (exposed.length - 1)
  const i = Math.floor(x)
  const j = Math.floor(y)
  const top = exposed[j]
  const bottom = exposed[j + 1]
  const a = top[i] + (top[i + 1] - top[i]) * (x - i)
  const b = bottom[i] + (bottom[i + 1] - bottom[i]) * (x - i)
  return (a + (b - a) * (y - j)) / 9
}

function enamel() {
  const random = randomStream(3722)
  const { width, leaf, wicket } = gateAtlas
  const ctx = canvas(width, leaf * 2)
  const pixels = ctx.createImageData(width, leaf * 2)
  const broad = noise(29, 8, random)
  const flakes = noise(192, 38, random)
  const flecks = noise(524, 134, random)
  const streaks = noise(710, 17, random)
  const blisters = noise(170, 93, random)
  for (let y = 0; y < leaf; y++) {
    const v = y / leaf
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const u = x / width
      const post = x >= leaf * 2 + wicket
      const grain = random() - 0.5
      const fine = flecks(u, v)
      const drift = broad(u, v)
      const runs = streaks(u, v)
      const chips = flakes(u + fine * 0.0026, v) + fine * 0.71 + grain * 0.26
      const cap = post && v < 0.125
      const coverage = post
        ? 0.04 + 0.21 * v
        : x < leaf * 2
          ? undercoat(x / (leaf * 2), v)
          : 0.1 + v * 0.42 + 0.21 * (1 - (x - leaf * 2) / wicket)
      const wear = coverage + drift * 0.48 + chips * 0.79 + runs * 0.18
      const pale = Math.min(1, Math.max(0, (wear - 0.43) * 8))
      const grit = grain * (post ? 78 : 29) + fine * 22 + runs * 14 + drift * 19
      const rust = Math.max(1 - v * 92, 1 - (1 - v) * 16) + chips * 0.62 + drift * 0.32
      const spot = blisters(u, v) + fine * 0.58 + grain * 0.33
      if (post && spot + drift * 0.36 > (cap ? 0.19 : 0.55)) {
        // Chipped concrete visible on the crowns and arrises, October 484 s.
        pixels.data[i] = 155 + grit
        pixels.data[i + 1] = 151 + grit
        pixels.data[i + 2] = 137 + grit
      } else if (!post && (rust > 0.65 || spot + wear * 0.31 > 0.99)) {
        pixels.data[i] = 113 + grit
        pixels.data[i + 1] = 81 + grit
        pixels.data[i + 2] = 60 + grit
      } else {
        // October 462–466 and 542 s show chalky blue on both leaves.
        // Keep the stronger blue islands visible in the damp IMG_3722.
        const faded = pale * (post ? 0.65 : 1)
        pixels.data[i] = (post ? 65 : 86) + faded * 56 + grit
        pixels.data[i + 1] = (post ? 135 : 145) + faded * 29 + grit
        pixels.data[i + 2] = 195 + faded * 8 + grit
      }
      pixels.data[i + 3] = 255

      // October 431–436 s. The reverse is deep blue, with rust around the
      // upper crossbar by the wicket and exposed grey primer at the foot.
      const back = i + width * leaf * 4
      const patch = Math.max(0, 1 - ((x - 816) / 260) ** 2 - ((y - 91) / 135) ** 2)
      const peel = spot + chips * 0.43 + drift * 0.24 + patch * 0.44
      if (peel > 0.8 || rust > 0.73) {
        pixels.data[back] = 156 + grit + drift * 73
        pixels.data[back + 1] = 84 + grit + drift * 44
        pixels.data[back + 2] = 42 + grit
      } else {
        const primer = Math.min(1, Math.max(0, (v - 0.84) * 7 + peel + drift * 0.68))
        pixels.data[back] = 44 + primer * 106 + grit
        pixels.data[back + 1] = 86 + primer * 75 + grit
        pixels.data[back + 2] = 141 + primer * 22 + grit
      }
      pixels.data[back + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  // Pits along the welds and oxide runs beneath the deeper scars, photo 166.
  const scars = [
    [24, 294, 13],
    [31, 345, 6],
    [61, 61, 6],
    [154, 195, 5],
    [204, 261, 13],
    [228, 236, 9],
    [231, 73, 9],
    [266, 398, 9],
    [292, 431, 7],
    [386, 67, 7],
    [452, 204, 7],
    [452, 289, 7],
    [470, 15, 6],
    [660, 47, 9],
    [802, 61, 4],
    [968, 142, 12],
    [939, 435, 7],
  ]
  for (let i = 0; i < 460; i++) {
    const seam = [98, 512, 926][i % 3]
    const x = i < 160 ? seam + (random() - 0.5) * 10 : random() * (leaf * 2 + wicket)
    scars.push([x, random() * leaf, 0.5 + random() ** 6 * 3.6])
  }
  for (const [x, y, r] of scars) {
    for (let k = 0; k < 14; k++) {
      const dx = (random() - 0.5) * r
      const dy = (random() - 0.5) * r
      ctx.fillStyle = '#9b541720'
      ctx.fillRect(x + dx, y + dy, 0.9 + random(), r * (1 + random() * 3.2))
      ctx.fillStyle = k < 5 ? '#ad5b2a88' : '#55291ee3'
      ctx.beginPath()
      ctx.arc(x + dx, y + dy, r * (k < 5 ? 0.77 : 0.38), 0, Math.PI * 2)
      ctx.fill()
    }
  }
  return ctx
}

function timber() {
  const random = randomStream(3773)
  const broad = noise(32, 5, random)
  const medium = noise(160, 9, random)
  const fine = noise(256, 38, random)
  const size = 512
  const ctx = canvas(size, size)
  const pixels = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    const v = y / size
    for (let x = 0; x < size; x++) {
      const u = x / size
      const i = (y * size + x) * 4
      const cloud = broad(u, v)
      const s = u + cloud * 0.012
      const streak = medium(s, v)
      const grain = fine(s, v)
      const grit = random() - 0.5
      const fibre = Math.sin(s * 1410 + streak * 5) * 12
      const tone = 201 + cloud * 105 + streak * 96 + grain * 115 + grit * 66 + fibre
      pixels.data[i] = tone - 7
      pixels.data[i + 1] = tone + 1
      pixels.data[i + 2] = tone + 11
      pixels.data[i + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  // Dark branch cores surrounded by fine ovals in the silvered grain.
  for (let i = 0; i < 15; i++) {
    const x = 18 + random() * 476
    const y = 24 + random() * 464
    const radius = 2 + random() * 5
    for (let ring = 0; ring < 5; ring++) {
      ctx.beginPath()
      ctx.ellipse(x, y, radius + ring * 2, radius + ring * 3, 0.08, 0, Math.PI * 2)
      ctx.fillStyle = '#413128bd'
      ctx.strokeStyle = ring % 2 ? '#ffead151' : '#452d2173'
      if (!ring) ctx.fill()
      else ctx.stroke()
    }
  }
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
  return ctx
}

function chainLink() {
  const ctx = canvas(128, 128)
  // Preserve zinc colour in the transparent texels when mipmapping.
  // Fully transparent canvas pixels otherwise filter towards black.
  ctx.fillStyle = 'rgba(233,234,230,0.012)'
  ctx.fillRect(0, 0, 128, 128)
  ctx.lineWidth = 4.9
  ctx.lineJoin = 'round'
  // Two bent strands hooked around their neighbours at the neck of each diamond.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = side === 1 ? '#fffefa' : '#e1e4db'
    for (const x of [0, 128]) {
      ctx.beginPath()
      ctx.moveTo(x + side * 4, -4)
      ctx.lineTo(x - side * 3, 6)
      ctx.lineTo(x + side * 67, 58)
      ctx.lineTo(x + side * 61, 70)
      ctx.lineTo(x - side * 3, 122)
      ctx.lineTo(x + side * 4, 132)
      ctx.stroke()
    }
  }
  return ctx
}

function address() {
  // Physical lettering on the enamel plate in IMG_3722.
  const ctx = canvas(480, 288)
  ctx.fillStyle = '#e4e7dc'
  ctx.fillRect(0, 0, 480, 288)
  const random = randomStream(3723)
  for (let i = 0; i < 1600; i++) {
    const x = random() * 480
    const y = random() * 288
    const edge = Math.min(x, 480 - x, y, 288 - y)
    ctx.fillStyle = edge < 7 ? '#98501c80' : '#b69d7630'
    ctx.fillRect(x, y, 1 + random() * 3, edge < 15 ? random() * 22 : 1)
  }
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

const patterns = { timber, enamel, chainLink, address }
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
