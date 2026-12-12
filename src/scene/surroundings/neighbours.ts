import { randomStream } from '../random.ts'
import { BufferGeometry, Color, Float32BufferAttribute } from 'three'

type Point = [number, number, number]

// Context only. The low timber structure east of the garden is visible
// in IMG_3724–27 and the pale west cottage behind the trees in IMG_3757–60.
// More distant roofs across the lane stand in for partially obscured forms.
export function neighbours() {
  const random = randomStream(798)
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  function face(color: string, a: Point, b: Point, c: Point, d?: Point) {
    const n = positions.length / 3
    const shade = new Color(color).multiplyScalar(0.85 + 0.25 * random())
    for (const point of d ? [a, b, c, d] : [a, b, c]) {
      positions.push(...point)
      colors.push(shade.r, shade.g, shade.b)
    }
    indices.push(n, n + 1, n + 2)
    if (d) indices.push(n, n + 2, n + 3)
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    const a = x - w / 2,
      b = x + w / 2,
      l = z - d / 2,
      r = z + d / 2,
      t = y + h
    face(color, [a, y, l], [a, t, l], [b, t, l], [b, y, l])
    face(color, [b, y, r], [b, t, r], [a, t, r], [a, y, r])
    face(color, [a, y, r], [a, t, r], [a, t, l], [a, y, l])
    face(color, [b, y, l], [b, t, l], [b, t, r], [b, y, r])
    face(color, [a, t, l], [a, t, r], [b, t, r], [b, t, l])
  }
  function cottage(x: number, z: number, width: number, depth: number, wall: string, roof: string) {
    const shed = width < 6,
      y = shed ? 2.1 : 2.95
    box(x, -0.1, z, width, y + 0.1, depth, wall)
    box(x, -0.05, z, width + 0.08, 0.4, depth + 0.08, '#65615a')
    box(x, y - 0.15, z, width + 0.55, 0.17, depth + 0.55, '#453d36')
    const w = width / 2 + 0.32,
      d = depth / 2 + 0.32
    const a: Point = [x - w, y, z - d],
      b: Point = [x + w, y, z - d]
    const c: Point = [x + w, y, z + d],
      e: Point = [x - w, y, z + d]
    const peak = y + width * (shed ? 0.26 : 0.36)
    const left: Point = [x, peak, z - d + w * 0.77],
      right: Point = [x, peak, z + d - w * 0.77]
    face(roof, a, left, b)
    face(roof, c, right, e)
    face(roof, a, e, right, left)
    face(roof, b, left, right, c)
    if (shed) {
      box(x, 0.03, z - depth / 2, 1.28, 1.88, 0.08, '#42392f')
      for (let i = 0.45; i < y - 0.1; i += 0.19)
        box(x, i, z, width + 0.04, 0.027, depth + 0.04, '#50463a')
      return
    }
    box(x + 0.96, y, z, 0.49, peak - y + 0.43, 0.61, '#8b6150')
    for (const sign of [-1, 1]) {
      for (const offset of [-1, 1]) {
        const cx = x + offset * width * 0.24,
          cz = z + (sign * depth) / 2
        box(cx, 0.84, cz, 1.36, 1.56, 0.09, '#d7d4c0')
        box(cx, 0.95, cz, 1.15, 1.33, 0.11, '#39434a')
        box(cx, 0.95, cz, 0.07, 1.33, 0.13, '#d7d4c0')
      }
    }
  }
  cottage(-24.8, -7, 4.8, 6, '#817363', '#4f504a')
  cottage(32, 2, 8, 12, '#c9bdae', '#875d55')
  cottage(38, 19, 5, 8, '#9c9689', '#595c5b')
  cottage(-43, 13, 7, 10, '#ac8570', '#565552')
  cottage(-19, -48, 7.6, 11, '#c6bba5', '#676465')
  cottage(14, -51, 8, 12, '#b6a48f', '#625453')
  cottage(46, -44, 5, 7, '#837564', '#525557')

  function fence(start: number, end: number, z: number, color: string) {
    for (let x = start; x < end; x += 2.42) {
      box(x, -0.05, z, 0.13, 1.63, 0.13, '#72695a')
      for (const y of [0.25, 1.02]) box(x + 1.21, y, z, 2.42, 0.095, 0.06, '#655c50')
      for (let i = 0; i < 16; i++) {
        const left = x + i * 0.151,
          right = left + 0.105 + random() * 0.03
        const h = 1.28 + 0.17 * random() + 0.06 * Math.sin(x)
        const lean = 0.08 * (random() - 0.5),
          p = z + 0.045
        face(color, [left, 0.04, p], [right, 0.04, p], [right + lean, h, p], [left + lean, h + 0.016, p])
      }
    }
  }
  fence(21.9, 43, -15.7, '#897e68')
  fence(-47, -31, -16, '#76746b')
  fence(-53, -27, -28, '#817d72')
  fence(-22, 6, -28.6, '#797467')
  fence(11, 49, -28.4, '#747672')
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
