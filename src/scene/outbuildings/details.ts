import type { Workshop } from './surfaces.ts'

// Estimated from 3803 frames 190–285. Limewash remains between the bricks,
// with a ragged upper edge on the side facing the passage.
export function brickwork(s: Workshop, start: number, end: number, height: number, worn = false) {
  const palette = ['#b17055', '#c38466', '#ae6652', '#c9987d', '#b98067']
  for (let row = 0; row < Math.floor(height / 0.08); row++) {
    const y = row * 0.08 + 0.04
    for (let a = start - (row % 2) * 0.13; a < end; a += 0.26) {
      const left = Math.max(a, start)
      const right = Math.min(a + 0.26, end)
      const span = right - left
      if (span < 0.04) continue
      const cover = Math.sin(6 * a + y) * 0.11 + Math.cos(8 * y - a * 3) * 0.08
      if (worn && y > height - 0.08 + cover * 0.5 + s.random() * 0.06) continue
      const rubbed = s.random() + cover + (worn ? 0.24 : 0) + Math.max(0, 0.62 - y)
      if (rubbed > 1.08) continue
      const width = (span - 0.012) * (rubbed > 0.76 ? 0.44 + s.random() * 0.53 : 1)
      const color = rubbed > 0.7 ? '#d4b9a1' : palette[Math.floor(s.random() * palette.length)]
      s.box(
        [-0.003 - s.random() * 0.003, y, left + span / 2 + (span - width) * (s.random() - 0.5)],
        [0.012, 0.056 + s.random() * 0.015, width],
        color,
        'lime',
        [(s.random() - 0.5) * 0.065, 0, 0],
      )
    }
  }
}

export function ladder(s: Workshop, z: number) {
  const tilt = -Math.atan2(0.43, 2.06)
  for (const side of [-1, 1])
    s.box([-0.25, 1.02, z + 0.158 * side], [0.068, 2.105, 0.044], '#695f50', 'wood', [0, 0, tilt])
  for (let i = 0; i < 7; i++) {
    const y = 0.225 + 0.285 * i
    const x = -0.295 - (y - 1.02) * Math.tan(tilt)
    s.box([x, y, z], [0.032, 0.054, 0.376 + s.random() * 0.03], i % 3 ? '#857c68' : '#666658', 'wood', [
      s.random() * 0.034 - 0.017,
      0,
      tilt,
    ])
    for (const side of [-1, 1])
      s.box([x - 0.017, y, z + side * 0.158], [0.008, 0.012, 0.012], '#443b2f', 'iron')
  }
}

// Approximate arrangement in 3754–55 and 3773 at 176 s. Two baskets sit
// side by side, with another propped against the wall above their rims.
export function basketStand(s: Workshop) {
  s.box([-0.39, 0.695, 3.34], [0.72, 0.05, 1.42], '#b7ab99')
  for (const x of [-0.68, -0.1])
    for (const z of [2.72, 3.96]) s.pipe([x, 0.33, z], 0.017, 0.69, '#624b3d')
  s.basket([-0.45, 0.766, 3.16], 0.265, -0.65, 0.32, '#68513e')
  s.basket([-0.47, 0.737, 3.72], 0.25, -1.23, 0.13, '#806c52')
  s.basket([-0.24, 0.93, 3.49], 0.245, -1.7, 0.24, '#72543d')
  s.pipe([-0.21, 0.796, 2.78], 0.078, 0.15, '#dddacf')

  // A lighter willow basket on the short square stool by the kitchen.
  s.box([-0.76, 0.514, 1.35], [0.43, 0.056, 0.43], '#c0a999')
  for (const x of [-0.91, -0.61])
    for (const z of [1.2, 1.5]) s.box([x, 0.24, z], [0.043, 0.5, 0.043], '#a5937d')
  s.basket([-0.76, 0.542, 1.35], 0.241, -1.06, 0, '#a28967')
  washTub(s)
}

// Approximate enamel tub and loose panel from IMG_3753–54. The panel
// leans toward the stool, with the blue fitting facing the canopy end.
function washTub(s: Workshop) {
  const enamel = '#edece3'
  s.box([-0.74, 0.06, 0.67], [0.6, 0.15, 0.74], '#918777', 'iron')
  for (const side of [-1, 1]) {
    const x = -0.74 + side * 0.29
    const z = 0.67 + side * 0.36
    s.box([x, 0.48, 0.67], [0.02, 0.76, 0.74], enamel, 'iron')
    s.box([-0.74, 0.48, z], [0.56, 0.76, 0.02], enamel, 'iron')
    s.pipe([x, 0.86, 0.67], 0.015, 0.75, enamel, true)
    s.box([-0.74, 0.86, z], [0.56, 0.028, 0.03], enamel, 'iron')
  }
  s.box([-0.74, 1.12, 0.67], [0.59, 0.55, 0.024], '#c8c6bd', 'iron', [0.22, 0, 0])
  s.box([-0.74, 1.376, 0.778], [0.59, 0.018, 0.105], enamel, 'iron', [0.22, 0, 0])
  s.pipe([-0.74, 1.15, 0.66], 0.043, 0.039, '#49808c', true)
  s.pipe([-0.74, 1.15, 0.64], 0.023, 0.026, '#797167', true)
  s.box([-1.042, 0.84, 0.683], [0.006, 0.012, 0.15], '#a05937', 'iron', [-0.31, 0, 0])
  s.box([-1.106, 0.375, 0.93], [0.036, 0.78, 0.04], '#78604c', 'wood', [-0.12, 0, -0.13])

  // Follow the jacket over the rim in narrow strips with an uneven hem.
  for (let i = 0; i < 20; i++) {
    const z = 0.104 + i * 0.025
    const fold = 0.023 * Math.sin(i * 1.4) + 0.014 * Math.cos(i * 0.59)
    const top = 0.995 + fold - 1.3 * (z - 0.35) ** 2
    const hem = 0.32 + 0.09 * Math.cos(i * 0.4) + fold
    const profile = [
      [-0.52, 0.86],
      [-0.83, top],
      [-1.03, top - 0.025],
      [-1.11 + fold, 0.83],
      [-1.13 + fold, 0.61],
      [-1.08 + fold, hem],
    ]
    for (let j = 1; j < profile.length; j++) {
      const [x, y] = profile[j - 1]
      const [dx, dy] = [profile[j][0] - x, profile[j][1] - y]
      s.box([x + dx / 2, y + dy / 2, z], [Math.hypot(dx, dy) + 0.014, 0.046, 0.026], '#776692', 'lime', [
        0,
        0,
        Math.atan2(dy, dx),
      ])
    }
  }
  // The two sleeves hang at different angles and narrow toward their cuffs.
  for (let i = 0; i < 7; i++) {
    const t = i / 6
    const width = 0.123 + 0.057 * Math.sin(0.7 + t * 2.55)
    const x = -1.075 - 0.131 * Math.sin(1.9 * t)
    s.box(
      [x, 0.956 - 0.338 * t, 0.35 - 0.035 * t],
      [0.077, 0.078, width],
      i === 6 ? '#75628f' : '#8c79aa',
      'lime',
      [0.1, 0, -0.65 * Math.cos(1.9 * t)],
    )
    s.box(
      [x + 0.038, 0.91 - 0.32 * t, 0.493 + 0.209 * t],
      [0.075, 0.083, width * 0.85],
      i === 6 ? '#6f5e88' : '#83709e',
      'lime',
      [-0.57, 0, -0.65 * Math.cos(1.9 * t)],
    )
  }
}

// Folded shower screen facing the outhouse. Narrow chords keep the uneven
// hem and the folds within the existing material batches.
export function curtain(s: Workshop, width: number, height: number) {
  const top = height - 0.13
  for (const z of [0.034, width - 0.034])
    s.box([-0.041, height / 2, z], [0.095, height, 0.083], '#403936')
  s.box([-0.048, height - 0.061, width / 2], [0.08, 0.12, width - 0.08], '#69635b')
  s.pipe([-0.09, top, width / 2], 0.012, width, '#382f29', true)
  const fold = (t: number) => -0.11 - 0.026 * Math.sin(17 * t) - 0.012 * Math.cos(35 * t)
  const pitch = (width - 0.146) / 36
  for (let i = 0; i < 36; i++) {
    const a = fold(i / 36)
    const b = fold((i + 1) / 36)
    if (i % 5 === 0)
      s.box(
        [(a - 0.09) / 2, top, 0.073 + i * pitch],
        [Math.abs(a + 0.09) + 0.007, 0.018, 0.013],
        '#65554b',
        'iron',
      )
    const hem = 0.15 + 0.044 * Math.sin(0.3 * i) + 0.017 * Math.cos(i)
    s.box(
      [(a + b) / 2, (top + hem) / 2, 0.073 + (i + 0.5) * pitch],
      [0.004, top - hem, Math.hypot(b - a, pitch) + 0.002],
      '#aaa7af',
      'lime',
      [0, Math.atan2(b - a, pitch), 0],
    )
  }
  for (let i = 0; i < 3; i++)
    s.box([-0.132, 0.033, 0.2 + i * 0.3], [0.32, 0.089, 0.21], i ? '#726353' : '#b8a688', 'lime', [
      0,
      s.random() * 0.24,
      0,
    ])
}
