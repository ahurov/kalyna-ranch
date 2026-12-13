import { Color, Vector3 } from 'three'
import type { Builder } from '../house/batch.ts'
import { randomStream } from '../random.ts'

// 20261013_143753, 423–428 s. Projecting the posts past the 4.1 m gate
// puts the first surviving upper panel just west of the wicket. Count bays
// from that post in both directions, including the gaps (438–458, 522 s).
const barrier = { approx: true, firstX: 8.25, pitch: 3, z: -28.5 }
const { z, pitch } = barrier
const steel = '#a6adb0'
const rubber = '#414342'

function inserts(bay: number) {
  const bare = (bay >= -10 && bay < 0 && bay !== -4) || bay === 4
  return {
    lower: !bare && bay !== 3 && bay !== 5,
    acrylic: !bare && bay !== 0 && bay !== 5 && bay !== 6,
    upper: bare || [-4, 12, 14, 15].includes(bay) ? 0 : bay === 1 || bay === -13 ? 0.5 : 1,
    rail: !bare || (bay >= -7 && bay <= -3),
  }
}

// A strip of concrete continues below the lost panels. At 528–529 s
// the H sections sit on wider pads with four anchors and short clamps.
function upright(model: Builder, x: number, base: number) {
  const mid = base + 1.5
  if (Math.abs(x) > 64) {
    model.box([x, mid, z], [0.145, 3, 0.16], steel, 'metal')
    return
  }
  model.box([x, base - 0.13, z], [0.46, 0.26, 0.46], '#a69e8b', 'stone')
  model.box([x, base + 0.009, z], [0.29, 0.018, 0.29], '#898786', 'metal')
  model.box([x, mid, z], [0.012, 3, 0.16], '#949b9d', 'metal')
  for (const sign of [-1, 1]) {
    model.box([x, mid, z + sign * 0.085], [0.14, 3, 0.012], steel, 'metal')
    if (Math.abs(x) > 26) continue
    for (const side of [-1, 1]) {
      const u = x + side * 0.109
      const v = z + sign * 0.106
      model.box([u, base + 0.039, v], [0.024, 0.048, 0.024], '#705e4e', 'metal')
      model.box([u, base + 0.028, v], [0.042, 0.021, 0.042], '#898884', 'metal')
    }
    for (let row = 0; row < 3; row++) {
      const y = base + row + 0.5
      const out = z + sign * 0.056
      model.box([x, y, out], [0.112, 0.96, 0.006], '#9da3a5', 'metal')
      for (let k = -2; k <= 2; k++) {
        model.box([x, y + k * 0.204, out], [0.134, 0.019, 0.019], '#525456', 'metal')
      }
    }
  }
}

// Each half-height cassette has three shallow folds and a wider locking
// lip. Share vertical rain streaks across the folds and dirty the sill.
function cassette(
  model: Builder,
  x: number,
  bottom: number,
  lower: boolean,
  tint: Color,
  random: () => number,
) {
  const face = model.batch('slate')
  model.box(
    [x + pitch / 2, bottom + 0.25, z - 0.006],
    [2.97, 0.5, 0.076],
    '#' + tint.getHexString(),
    'slate',
  )
  if (Math.abs(x) > 54) return
  const dirt = new Color('#978c73')
  // At grazing angles along the lane the small bevels are subpixel.
  // Retain the painted seams on a flat face beyond the frontage.
  const near = Math.abs(x - barrier.firstX) < 18
  const spans = near ? 10 : 1
  const streak = Array.from({ length: spans + 1 }, () => random() ** 4)
  for (let row = 0; row < 3; row++) {
    const lift = bottom + 0.15 * row
    const shade = tint.clone().multiplyScalar(0.96 + random() * 0.07)
    for (let col = 0; col <= spans; col++) {
      const u = x + 0.04 + (col * 2.92) / spans
      const wear = streak[col] * 0.13 + (lower ? 0.34 - 0.1 * row : 0)
      const color = shade.clone().lerp(dirt, wear)
      // Recessed seams between folds, rounded returns along the lower edge.
      for (const [dy, out, tone] of [
        [0, 0.045, 0.5],
        [0.009, 0.055, 0.97],
        [0.023, 0.056, 1],
        [0.145, 0.056, 1],
        [0.15, 0.045, 0.76],
      ]) {
        const y = lift + dy
        const point = new Vector3(u, y, z + (near ? out : 0.055))
        const k = face.vertex(point, color.clone().multiplyScalar(tone), u, y)
        if (col > 0 && dy > 0) face.quad(k - 6, k - 1, k, k - 5)
      }
    }
  }
  model.box([x + 1.5, bottom + 0.475, z + 0.046], [2.92, 0.05, 0.034], '#c7c7bf', 'slate')
}

// The first pale bay above the drain has irregular dark chips in a band
// close to the foot and a few smaller marks on the top cassette (526 s).
function chips(model: Builder, base: number) {
  const random = randomStream(1026)
  const face = model.batch('slate')
  for (const [u, lift, r] of [
    [0.62, 0.18, 0.008],
    [0.65, 0.16, 0.011],
    [0.7, 0.2, 0.009],
    [0.75, 0.21, 0.016],
    [0.84, 0.32, 0.009],
    [1.14, 0.2, 0.009],
    [1.24, 0.22, 0.031],
    [0.89, 2.61, 0.018],
    [2.35, 2.22, 0.013],
    [2.52, 2.26, 0.018],
    [1.6, 2.39, 0.009],
  ]) {
    const x = barrier.firstX + u
    const y = base + lift
    const shade = new Color('#413a31')
    const a = face.vertex(new Vector3(x, y, z + 0.057), shade, x, y)
    for (let i = 0; i <= 8; i++) {
      const angle = (i * Math.PI) / 4
      const dx = Math.cos(angle) * r * (0.65 + random() * 0.55)
      const dy = Math.sin(angle) * r * 0.68
      face.vertex(new Vector3(x + dx, y + dy, z + 0.059), shade, x + dx, y + dy)
      if (i > 0 && i % 2 === 0) face.quad(a, a + i - 1, a + i, a + i + 1)
    }
  }
}

export function screens(model: Builder, grade: number) {
  const random = randomStream(147)
  const glass = model.batch('glass')
  const base = grade + 0.08
  for (let bay = -72; bay <= 114; bay++) {
    const x = barrier.firstX + pitch * bay
    upright(model, x, base)
    if (bay === 114) break
    const mid = x + pitch / 2
    model.box(
      [mid, base - 0.156, z],
      [2.996, 0.276, 0.18],
      random() < 0.4 ? '#948e81' : '#a6a292',
      'stone',
    )
    const { lower, acrylic, upper, rail } = inserts(bay)
    const tint = new Color('#dadad3').multiplyScalar(0.93 + random() * 0.11)
    if (lower) {
      cassette(model, x, base, true, tint, random)
      cassette(model, x, base + 0.5, false, tint, random)
    }
    for (let lift = 0; lift < upper; lift += 0.5) {
      cassette(model, x, base + 2 + lift, false, tint, random)
    }
    if (Math.abs(x) < 65) {
      if (lower || acrylic) model.box([mid, base + 1, z], [2.9, 0.03, 0.134], rubber, 'metal')
      if (rail) model.box([mid, base + 2, z], [2.9, 0.037, 0.129], rubber, 'metal')
      // The thin wire spans even the last two open bays beside the drain.
      if (!rail) model.beam([x, base + 2, z], [x + pitch, base + 2, z], 0.005, rubber, 'metal')
    }
    if (!acrylic) continue
    const clear = new Color('#f3f4f4')
    const stained = tint.clone().lerp(new Color('#938c7e'), 0.14 + random() * 0.15)
    const spans = Math.abs(x) < 36 ? 20 : 1
    for (let i = 0; i <= spans; i++) {
      const u = x + (pitch * i) / spans
      const streak = stained.clone().multiplyScalar(1 - 0.15 * random() ** 4)
      const k = glass.vertex(new Vector3(u, base + 1, z), streak, u, 0)
      glass.vertex(new Vector3(u, base + 2, z), clear, u, 1)
      if (i) glass.quad(k - 2, k, k + 1, k - 1)
    }
  }
  chips(model, base)
}
