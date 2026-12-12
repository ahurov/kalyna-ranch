import { randomStream } from '../random.ts'
import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, SRGBColorSpace } from 'three'
import type { Season } from '../../model/daylight.ts'

const cells = 3
const size = 512

// Draw a few distinct crowns once, down to the fine twigs visible against the
// sky in IMG_3781 and IMG_3797. Keep the wood identical as the leaves change.
export function treeAtlas(season: Season) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * cells
  const ctx = canvas.getContext('2d')!
  const palette = {
    spring: ['#697846', '#869b4c', '#a3bc59', '#c1c978'],
    summer: ['#354828', '#526633', '#708438', '#93a24f'],
    autumn: ['#64412d', '#8e5d29', '#ba8737', '#d7ae4f'],
    winter: [],
  }[season]
  for (let tile = 0; tile < cells ** 2; tile++) {
    const random = randomStream(623 + tile * 71)
    const leaf = randomStream(117 + tile)
    const segments: number[][] = []
    let extent = 0,
      height = 0
    function fork(x: number, y: number, angle: number, length: number, depth: number) {
      const dx = length * Math.sin(angle),
        dy = length * Math.cos(angle)
      const X = x + dx,
        Y = y + dy
      extent = Math.max(extent, Math.abs(X))
      height = Math.max(height, Y)
      segments.push([x, y, X, Y, depth])
      if (!depth) return
      for (let i = -1; i <= 1; i++) {
        const t = i === 0 ? 1 : 0.4 + 0.6 * random()
        const a = angle * 0.79 + i * (0.33 + 0.57 * random()) + 0.42 * (random() - 0.5)
        fork(x + dx * t, y + dy * t, a, length * (0.49 + random() * 0.33), depth - 1)
      }
    }
    const trunk = 0.52 + random() * 0.73,
      lean = random() * 0.27 - 0.135
    segments.push([0, 0, lean, trunk, 7])
    for (let i = -3; i <= 3; i++) {
      const t = i === 0 ? 1 : 0.56 + random() * 0.44
      fork(lean * t, trunk * t, i * 0.38 + random() * 0.34 - 0.17, 0.64 + random() * 0.48, 5)
    }

    ctx.setTransform(
      1,
      0,
      0,
      -1,
      size * ((tile % cells) + 0.5),
      size * (1 + Math.floor(tile / cells)) - 8,
    )
    const sx = 225 / extent,
      sy = 468 / height
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#51483f'
    for (const [x, y, X, Y, depth] of segments) {
      ctx.lineWidth = 0.84 + 0.29 * 1.78 ** depth
      ctx.beginPath()
      ctx.moveTo(x * sx, y * sy)
      ctx.lineTo(X * sx, Y * sy)
      ctx.stroke()
    }
    const density = { spring: 10, summer: 18, autumn: 2 + tile * 0.46, winter: 0 }[season]
    if (density) {
      for (const [, , x, y, depth] of segments) {
        if (depth) continue
        const tone = (y / height) * 2 + leaf() * 2 - 0.5
        for (let i = 0; i < density; i++) {
          const r = 2 + leaf() * 4
          ctx.fillStyle = palette[Math.max(0, Math.min(3, Math.floor(tone + leaf() - 0.5)))]
          ctx.fillRect(x * sx + leaf() * 32 - 18, y * sy + leaf() * 29 - 18, r, 0.78 * r)
        }
      }
    }
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return map
}

// All planting is off-parcel. Keep the long, open sightline over the field
// and the lower, patchier growth beyond the orchard in IMG_3795–3800.
export function woodland() {
  const random = randomStream(3452)
  const positions: number[] = [],
    colors: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  function tree(x: number, z: number, h: number, width: number, buried = 0.03) {
    const angle = Math.atan2(-x, z - 8) + (random() - 0.5) * 0.78
    const tone = new Color('#ffffff')
      .lerp(new Color('#adb08d'), random())
      .multiplyScalar(0.68 + 0.52 * random())
    const planes = Math.hypot(x, z) > 105 ? 1 : 2
    for (let i = 0; i < planes; i++) {
      const a = angle + (i * Math.PI) / 2
      const tile = Math.floor(random() * cells ** 2)
      const start = positions.length / 3
      // Fold each half of the canopy back a little for oblique views.
      for (const v of [0, 1]) {
        for (const u of [-0.5, 0, 0.5]) {
          const bend = (i ? -1 : 1) * Math.abs(u) * width * 0.39
          positions.push(
            x + width * u * Math.cos(a) - bend * Math.sin(a),
            (v - buried) * h,
            z + width * u * Math.sin(a) + bend * Math.cos(a),
          )
          uv.push(
            ((tile % cells) + 0.5 + 0.98 * u) / cells,
            1 - (Math.floor(tile / cells) + 0.995 - v * 0.99) / cells,
          )
          colors.push(tone.r, tone.g, tone.b)
        }
      }
      for (const n of [start, start + 1]) indices.push(n, n + 1, n + 3, n + 1, n + 4, n + 3)
    }
  }
  // Shelterbelts at different depths. Leave the road corridor unobstructed.
  for (const radius of [104, 157]) {
    for (let s = 0; s < 2 * Math.PI * radius; s += 2 + random() * 3) {
      const a = s / radius,
        r = radius + 22 * random()
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r
      if (Math.abs(z + 22) < 9 || (radius < 150 && z > 54 && x > -54 && x < 63)) continue
      const h = (9 + 3 * Math.sin(a * 9) + random() * 7) * (z > 82 ? 0.67 : 1)
      tree(x, z, h, h * (0.55 + 0.65 * random()), 0.18)
      tree(x + 2, z, 4 + random() * 4, 6 + random() * 5, 0.29)
    }
  }
  function grove(x: number, z: number, dx: number, dz: number, count: number, height: number) {
    for (let i = 0; i < count; i++) {
      const h = height * (0.58 + 0.67 * random())
      tree(
        x + random() * dx,
        z + random() * dz,
        h,
        h * (0.64 + 0.48 * random()),
        height < 5 ? 0.29 : 0.035,
      )
    }
  }
  grove(-74, -85, 152, 26, 78, 13)
  grove(-72, -37, 144, 6, 18, 8)
  grove(-39, -32, 78, 3, 29, 2.7)
  for (const side of [-1, 1]) {
    grove(47 * side, -9, 24 * side, 60, 43, 10)
    grove(25 * side, -13, 10 * side, 7, 6, 7)
    grove(26 * side, 18, 16 * side, 29, 13, 6)
    grove(24 * side, 13, 3 * side, 26, 20, 3.7)
    grove(41 * side, 42, 26 * side, 6, 18, 4)
  }
  grove(-26, -1, 4, 25, 25, 4.8)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
