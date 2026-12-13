import type { Kit } from './kit.ts'
import { furniture as f } from './plan.ts'

// IMG_3765–71 and 3773 at 179–196 seconds. Two bicycles stand between
// the low workbench and the shelf on the back wall.
export function summer(m: Kit) {
  const chalk = '#e3dfcf',
    soot = '#322f2e',
    iron = '#686362'
  const [x, z] = f.stove
  m.round([x, 0.493, z], [0.65, 0.79, 0.62], chalk)
  m.box([x, 0.445, z + 0.316], [0.54, 0.41, 0.025], soot)
  m.box([x, 0.45, z + 0.336], [0.44, 0.31, 0.018], '#464044')
  m.box([x, 0.674, z + 0.37], [0.57, 0.036, 0.046], iron)
  m.box([x, 1.1, z - 0.29], [0.656, 0.451, 0.044], chalk)
  for (let j = -2; j <= 2; j++) m.ball([x + j * 0.104, 0.796, z + 0.321], [0.031, 0.029, 0.027], soot)
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const u = x + 0.153 * a,
        v = z + 0.15 * b
      m.cylinder(u, 0.903, v, 0.065, 0.033, soot)
      m.ring([u, 0.921, v], 0.116, iron, [Math.PI / 2, 0, 0])
      for (const s of [-1, 1])
        m.beam([u - 0.084, 0.927, v + s * 0.084], [u + 0.084, 0.927, v - s * 0.084], 0.013, soot)
    }
  const [u, v, w, d] = f.workshop
  for (const a of [-1, 1])
    for (const b of [-1, 1]) m.box([u + a * 0.68, 0.49, v + b * 0.31], [0.064, 0.79, 0.062], '#58402b')
  m.box([u, 0.9, v], [w, 0.07, d], '#886541')
  m.box([u, 0.39, v], [1.42, 0.04, d - 0.08], '#73543e')
  m.clutter(u, 0.935, v + 0.16, 1.25, 0.17, 6)
  m.clutter(u, 0.42, v, 1.18, 0.32, 5)
  for (let i = 0; i < 3; i++) {
    const y = 1.12 + i * 0.27
    m.box([17.34, y, 9.325], [0.661, 0.033, 0.342], '#a47c54')
    m.clutter(17.33, y + 0.017, 9.36, 0.56, 0.11, 4)
  }
  for (let i = 0; i < 2; i++) {
    const cx = 18.59 + i * 0.165,
      cz = 9.422 + i * 0.422
    const frame = i ? '#93493a' : '#5b6761'
    for (const sign of [-1, 1]) {
      const a = cx + sign * 0.536
      m.ring([a, 0.452, cz], 0.333, soot)
      m.ring([a, 0.452, cz], 0.311, '#aaa391')
      for (let j = 0; j < 18; j++) {
        const angle = (Math.PI * j) / 9
        m.beam(
          [a, 0.452, cz],
          [a + Math.sin(angle) * 0.305, 0.452 + Math.cos(angle) * 0.305, cz],
          0.004,
          iron,
        )
      }
      m.beam([a, 0.452, cz], [cx - 0.057, 0.394, cz], 0.025, frame, 'metal', true)
      m.beam([a, 0.452, cz], [a - sign * 0.128, 0.972, cz], 0.033, frame, 'metal', true)
    }
    m.beam([cx - 0.54, 0.45, cz], [cx - 0.155, 0.887, cz], 0.026, frame)
    m.beam([cx - 0.149, 0.954, cz], [cx - 0.057, 0.394, cz], 0.036, frame)
    m.beam([cx - 0.13, 0.87, cz], [cx + 0.426, 0.892, cz], 0.034, frame)
    m.beam([cx + 0.426, 0.86, cz], [cx - 0.057, 0.394, cz], 0.031, frame)
    m.beam([cx + 0.407, 0.97, cz - 0.183], [cx + 0.407, 0.97, cz + 0.183], 0.021, iron)
    m.round([cx - 0.152, 0.978, cz], [0.248, 0.076, 0.154], soot)
    m.ring([cx - 0.057, 0.394, cz + 0.052], 0.097, iron)
  }
  for (const rect of [f.range, f.counter]) {
    const [a, b, width, depth] = rect
    m.box([a, 0.49, b], [width, 0.78, depth], chalk)
    m.box([a, 0.888, b], [width + 0.027, 0.051, depth + 0.018], '#bdb7a8')
    m.clutter(a, 0.916, b, width * 0.88, 0.26, 7)
    for (let j = 0; j < 6; j++)
      m.round(
        [a - 0.43 + j * 0.161, 0.989 + (j % 3) * 0.042, b - 0.06],
        [0.29, 0.16, 0.251],
        m.shade(['#756554', '#e2dac3', '#57585a'][j % 3]),
        [0.33, j, 0.13],
      )
  }
  // At 190 s the bag handles loop over the shelf and a flue rises
  // from the whitewashed rear corner of the cooker.
  for (const [z, paint] of [
    [9.85, '#513d49'],
    [10.93, '#ac6346'],
  ] as const) {
    for (const s of [-1, 1]) m.beam([19.45, 1.995, z], [19.37, 1.74, z + s * 0.059], 0.019, paint)
    m.ball([19.37, 1.707, z], [0.076, 0.118, 0.09], paint)
    m.round([19.36, 1.635, z], [0.136, 0.097, 0.177], paint, [0.19, 0, 0.13])
  }
  m.box([19.227, 1.581, 11.93], [0.341, 1.61, 0.411], chalk)
  m.box([19.227, 2.306, 11.93], [0.388, 0.135, 0.46], chalk)
  m.round([18.53, 1.049, 11.966], [0.458, 0.324, 0.026], iron, [0.24, 0, 0])
  m.round([18.53, 1.051, 11.941], [0.415, 0.272, 0.017], soot, [0.24, 0, 0])
  m.round([18.87, 1.084, 11.522], [0.306, 0.172, 0.239], '#8d382e', [0, -0.17, 0.32])
  m.box([18.68, 0.59, 11.257], [0.49, 0.34, 0.022], soot)
  m.box([18.68, 0.28, 11.253], [0.31, 0.155, 0.022], iron)
  m.box([19.56, 1.98, 10.34], [0.28, 0.055, 1.97], '#75583d')
  for (let j = 0; j < 5; j++)
    m.pot(19.55, 2.018, 9.7 + j * 0.28, 0.068, 0.143, j % 2 ? chalk : '#985444')
  m.beam([17.6, 0.1, 11.85], [17.86, 2.07, 12.09], 0.032, '#906f46', 'trim', true)
  // Crates on the bench, shelving and concrete floor.
  for (const [x, y, z] of [
    [16.88, 0.941, 9.66],
    [17.34, 1.68, 9.351],
    [16.83, 0.105, 9.86],
  ]) {
    m.box([x, y, z], [0.528, 0.022, 0.347], soot)
    for (const s of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        const h = y + 0.034 + row * 0.059
        m.box([x, h, z + s * 0.167], [0.539, 0.024, 0.019], soot)
        m.box([x + s * 0.259, h, z], [0.021, 0.024, 0.346], soot)
      }
      for (let j = -5; j <= 5; j++)
        m.box([x + j * 0.05, y + 0.111, z + s * 0.169], [0.013, 0.22, 0.019], soot)
    }
    m.clutter(x, y + 0.011, z, 0.467, 0.076, 3)
  }
  for (let i = 0; i < 4; i++) m.cylinder(16.267, 0.975 + 0.018 * i, 9.59, 0.123, 0.021, chalk)
  m.pot(16.04, 0.108, 10.082, 0.106, 0.121, chalk)
  m.pot(16.642, 0.106, 11.236, 0.152, 0.267, '#418170')
  m.pot(17.048, 0.106, 11.292, 0.145, 0.229, '#cec2a9')
  m.pot(16.03, 0.105, 11.191, 0.145, 0.28, '#b8b7b1')
  m.pot(19.25, 0.11, 10.59, 0.137, 0.268, '#53785d')
}
