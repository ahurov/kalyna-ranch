import { Color, Vector3 } from 'three'
import type { Vec3 } from '../../model/index.ts'
import type { Builder } from '../house/batch.ts'
import { randomStream } from '../random.ts'

// Chamfered precast posts. Vary the aggregate along the faces and corners,
// particularly at the weathered head of the short post in IMG_3789.
export function concrete(b: Builder, [x, height, z]: Vec3, short = false) {
  const batch = b.batch('trim')
  const random = randomStream(Math.round(834 * x))
  const steps = short ? 22 : 32
  const corners = [
    [-1, -0.82],
    [-0.82, -1],
    [0.82, -1],
    [1, -0.82],
    [1, 0.82],
    [0.82, 1],
    [-0.82, 1],
    [-1, 0.82],
  ]
  const rings = Array.from({ length: steps + 1 }, (_, i) => {
    const f = i / steps
    const y = (height + 0.14) * f - 0.14
    const r = short ? 0.094 : 0.123 - f * 0.043
    return corners.map(
      ([dx, dz]) => new Vector3(x + dx * r, y, z + dz * r * 1.12 + (short ? 0.06 * (1 - f) : 0)),
    )
  })
  const cement = new Color(short ? '#b1a99a' : '#b6b6b1')
  for (let j = 0; j < corners.length; j++) {
    const next = (j + 1) % corners.length
    let left = 0,
      right = 0
    for (const [i, ring] of rings.entries()) {
      const stain = short && (i === steps || i === steps - 1) ? 0.6 : 1
      const tint = () => cement.clone().multiplyScalar(stain * (1 - random() * (short ? 0.48 : 0.24)))
      const a = batch.vertex(ring[j], tint(), 0, i)
      const d = batch.vertex(ring[next], tint(), 1, i)
      if (i > 0) batch.quad(left, a, d, right)
      left = a
      right = d
    }
  }
  const cap = rings[steps].map((p) => batch.vertex(p, cement, p.x, p.z))
  batch.quad(cap[0], cap[7], cap[6], cap[1])
  batch.quad(cap[1], cap[6], cap[5], cap[2])
  batch.quad(cap[2], cap[5], cap[4], cap[3])
}
