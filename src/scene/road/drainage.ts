import { Color, Vector3 } from 'three'
import type { Builder } from '../house/batch.ts'
import { randomStream } from '../random.ts'
import { roadSkew } from '../terrain/context.ts'
import { lane, streetGrade } from '../terrain/frontage.ts'

// October 442, 450 and 460 s. One visible outlet, with a break in the
// concrete edging, a dropped section to the east and grass in the joints.
export function drainage(model: Builder) {
  const { kerb, drain, gap } = lane
  const random = randomStream(442)
  const stone = model.batch('stone')
  const level = (x: number, depth: number) => streetGrade(x, roadSkew * x - depth)

  function block(x: number, end: number, drop: number) {
    const shade = new Color('#ada897').multiplyScalar(0.76 + 0.32 * random())
    const lean = (random() - 0.5) * 0.025
    const offset = (random() - 0.5) * 0.017
    for (const u of [x, end]) {
      const height = level(u, kerb) + 0.142 + lean * (u - x) - (u === x ? 0 : drop)
      const z = offset - kerb
      const profile = [
        [0.071, -0.35],
        [0.071, -0.018],
        [0.054, 0],
        [-0.059, 0],
        [-0.073, -0.014],
        [-0.073, -0.35],
      ]
      let start = 0
      for (const [i, [dz, dy]] of profile.entries()) {
        const c = shade.clone().multiplyScalar(i === 0 || i === 5 ? 0.41 : 1)
        const k = stone.vertex(new Vector3(u, height + dy, z + dz), c, u, dy - dz)
        if (!i) start = k
        else if (u === end) stone.quad(k - 7, k - 1, k, k - 6)
      }
      stone.quad(start, start + 1, start + 4, start + 5)
      stone.quad(start + 1, start + 2, start + 3, start + 4)
    }
  }
  for (const [left, right] of [
    [gap[0] - 100, gap[0]],
    [gap[1], gap[1] + 100],
  ]) {
    for (let x = left; x < right; x++) {
      if (x > 0 && x < 2) continue
      block(x, x + 0.994, x === gap[0] - 1 ? 0.16 : 0)
    }
  }

  // The exterior and inner bore share a sloped axis. Only the exposed
  // section is modelled, ending inside the bank.
  const { x, depth, radius } = drain
  const y = level(x, depth) - 0.046
  const sections: [number, number, string][] = [
    [1.68, radius, '#777264'],
    [0.025, radius, '#b8b5a5'],
    [0, radius - 0.008, '#999889'],
    [0, radius - 0.027, '#898879'],
    [0.04, radius - 0.029, '#39382e'],
    [0.61, radius - 0.029, '#151610'],
  ]
  for (let i = 0; i <= 30; i++) {
    const a = (i * Math.PI) / 15
    for (const [j, [d, r, tint]] of sections.entries()) {
      const p = new Vector3(x + r * Math.cos(a), y + 0.09 * d + r * Math.sin(a), -depth - d)
      const k = stone.vertex(p, new Color(tint), a * radius, d + r)
      if (i && j) stone.quad(k - sections.length - 1, k - 1, k, k - sections.length)
    }
  }
}
