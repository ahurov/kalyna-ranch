import { CylinderGeometry, PlaneGeometry } from 'three'
import type { FenceParts } from './parts.ts'

/** IMG_3721–23 and older photo 166. Local X increases to the left as seen from the road. */
export function streetGate(parts: FenceParts, length: number, height: number, color: string) {
  const wicket = 1.05
  const middle = (wicket + length) / 2
  const oxide = '#603d2d'
  const top = height - 0.1
  for (const x of [0, wicket, length]) {
    parts.box('enamel', '#ffffff', [0.15, height, 0.16], [x, height / 2, 0])
    parts.box('steel', color, [0.09, 0.09, 0.09], [x, height, 0])
    parts.box('enamel', '#ffffff', [0.14, 0.14, 0.145], [x, height + 0.095, 0], [0, 0, Math.PI / 4])
    for (const y of [0.26, top - 0.17]) {
      parts.add(new CylinderGeometry(0.021, 0.021, 0.13, 10), 'steel', oxide, [x, y, 0.087])
    }
  }

  for (const direction of [-1, 1]) {
    const width = middle - wicket - 0.095
    const x = middle + direction * (width / 2 + 0.006)
    parts.box('enamel', '#ffffff', [width, top - 0.085, 0.013], [x, (top + 0.085) / 2, 0])
    for (const y of [0.095, top - 0.01, height - 0.009]) {
      parts.box('steel', '#605852', [width, 0.018, 0.022], [x, y, 0.014])
    }
    for (const edge of [-1, 1]) {
      parts.box(
        'steel',
        color,
        [0.032, top - 0.085, 0.032],
        [x + (edge * (width - 0.032)) / 2, (top + 0.085) / 2, 0.022],
      )
    }
    for (let i = 0; i < 8; i++) {
      const px = x + width * ((i + 0.5) / 8 - 0.5)
      parts.box('steel', color, [0.055, 0.055, 0.016], [px, top + 0.04, 0.013], [0, 0, Math.PI / 4])
    }
    for (let i = 0; i < 26; i++) {
      const radius = 0.004 + parts.random() ** 3 * 0.023
      parts.add(
        new CylinderGeometry(radius, radius, 0.003, 7),
        'steel',
        oxide,
        [x + (parts.random() - 0.5) * (width - 0.06), 0.13 + parts.random() * (top - 0.18), -0.007],
        [Math.PI / 2, 0, 0],
      )
    }
  }

  // The narrow door swings into the garden, alongside the drive.
  const width = wicket - 0.17
  const z = 0.08 + width / 2
  parts.box(
    'enamel',
    '#e3efff',
    [width, top - 0.085, 0.024],
    [0.06, (top + 0.085) / 2, z],
    [0, -Math.PI / 2, 0],
  )
  for (const y of [0.11, top - 0.015]) {
    parts.box('steel', color, [0.032, 0.035, width], [0.036, y, z])
  }
  parts.box('steel', oxide, [0.066, 0.036, 0.115], [0.07, 0.98, z + width / 2 - 0.09])
  parts.add(
    new PlaneGeometry(0.46, 0.28),
    'address',
    '#ffffff',
    [-0.3, 1.27, -0.096],
    [0, Math.PI, -0.035],
  )
  for (const x of [-0.5, -0.1]) {
    parts.add(
      new CylinderGeometry(0.009, 0.009, 0.008, 8),
      'steel',
      oxide,
      [x, 1.27, -0.098],
      [Math.PI / 2, 0, 0],
    )
  }

  // Rough bench with a faded blue back and log supports on the verge.
  const seat = -2.18
  for (const side of [-1, 1]) {
    parts.post(0.146, 0.345, [seat + side * 1.02, 0.173, -0.34], '#998573')
    parts.box(
      'timber',
      '#739799',
      [0.068, 0.99, 0.048],
      [seat + side * 0.73, 0.49, -0.195],
      [0.16, 0, 0],
    )
  }
  parts.box('timber', '#9d9b86', [2.32, 0.042, 0.25], [seat, 0.365, -0.352])
  for (const y of [0.62, 0.835]) {
    parts.box(
      'timber',
      '#819697',
      [2.25, 0.113, 0.036],
      [seat, y, -0.237 + (y - 0.49) * 0.16],
      [0.16, 0, -0.023],
    )
  }
}
