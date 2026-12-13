import { Vector3 } from 'three'

export type Break = 'snapped' | 'sawn'
type Ring = [x: number, height: number, z: number, radius: number]
type Limb = (path: Vector3[], radii: number[], sides: number, end?: Break) => void
type Branch = (foot: Vector3, angle: number, rise: number, reach: number, level: number) => void

// Offsets from the estimated planting positions, in metres. Trace the lower
// limbs only, then use the same procedural growth as the rest of the orchard.
export function penTree(habit: 'shed' | 'road' | 'pollard', base: Vector3, limb: Limb, branch: Branch) {
  function stem(sides: number, rings: Ring[], end?: Break) {
    const points = rings.map(([x, y, z]) => new Vector3(x, y, z).add(base))
    limb(
      points,
      rings.map((ring) => ring[3]),
      sides,
      end,
    )
    return points
  }

  if (habit === 'shed') {
    // 20261102_144428 and 144439. Two boles separate just above the
    // leaf litter. The stepped saw cut is on the nearer of the two.
    stem(
      32,
      [
        [-0.03, -0.11, -0.04, 0.44],
        [-0.11, 0.26, -0.09, 0.36],
        [-0.21, 0.55, -0.11, 0.35],
        [-0.33, 0.94, -0.1, 0.32],
        [-0.38, 1.27, -0.13, 0.27],
        [-0.45, 1.58, -0.15, 0.22],
        [-0.54, 1.83, -0.17, 0.204],
      ],
      'sawn',
    )
    const far = stem(24, [
      [0.23, -0.12, 0.19, 0.36],
      [0.25, 0.32, 0.22, 0.26],
      [0.48, 0.79, 0.38, 0.224],
      [0.63, 1.23, 0.54, 0.201],
      [0.7, 1.95, 0.66, 0.18],
      [0.67, 2.86, 0.76, 0.15],
      [0.66, 3.51, 0.87, 0.126],
      [0.57, 4.35, 0.92, 0.105],
    ])
    const near = stem(24, [
      [-0.26, 0.8, -0.1, 0.23],
      [-0.22, 1.38, -0.17, 0.216],
      [-0.13, 1.84, -0.27, 0.199],
      [0.05, 2.37, -0.43, 0.173],
      [0.29, 3.3, -0.72, 0.157],
      [0.51, 4.13, -0.99, 0.124],
      [0.54, 4.67, -1.1, 0.104],
    ])
    // The short, sawn spur projecting over the door in IMG_3761.
    const spur = stem(
      10,
      [
        [0.67, 2.86, 0.76, 0.104],
        [0.3, 3.06, 0.93, 0.085],
        [0.06, 3.22, 1.02, 0.048],
      ],
      'sawn',
    )
    branch(far[6], 2.34, 1.27, 1.07, 0)
    branch(far[7], 1.73, 1.48, 0.4, 0)
    branch(far[7], 0.42, 0.93, 1.05, 0)
    branch(near[4], 5.14, 0.82, 1.21, 0)
    branch(near[5], 3.21, 0.95, 1.19, 0)
    branch(near[6], 4.1, 1.34, 0.67, 0)
    branch(near[6], 5.84, 0.88, 0.97, 0)
    branch(spur[1], 2.98, 0.24, 0.51, 1)
    branch(near[4], 3.84, -0.22, 0.96, 1)
    return
  }

  if (habit === 'pollard') {
    // IMG_3762 and IMG_3773 at 126–131 s. The fork begins just above
    // the corrugated shelter. The tall arm doubles back past an old cut.
    stem(20, [
      [0, -0.08, 0, 0.24],
      [-0.06, 0.71, 0, 0.19],
      [-0.06, 1.29, 0, 0.21],
    ])
    const left = stem(
      14,
      [
        [-0.06, 1.25, 0, 0.158],
        [0.44, 1.52, -0.28, 0.121],
        [0.68, 1.8, -0.64, 0.1],
        [0.56, 2.31, -0.91, 0.082],
        [0.34, 2.86, -1.16, 0.061],
      ],
      'snapped',
    )
    const right = stem(
      14,
      [
        [-0.06, 1.25, 0, 0.167],
        [-0.57, 1.7, 0.18, 0.133],
        [-0.92, 2.05, 0.41, 0.121],
        [-1.02, 2.68, 0.61, 0.105],
        [-1.16, 3.02, 0.63, 0.091],
        [-1.55, 3.28, 0.64, 0.067],
        [-1.56, 3.77, 0.71, 0.05],
      ],
      'snapped',
    )
    stem(
      9,
      [
        [-1.16, 3.02, 0.63, 0.074],
        [-1.16, 3.53, 0.71, 0.042],
      ],
      'snapped',
    )
    branch(left[4], 2.7, 0.83, 0.31, 1)
    branch(left[3], 4.6, 0.53, 0.38, 2)
    branch(right[6], 3.1, 0.98, 0.24, 1)
    branch(right[4], 1.5, 0.48, 0.52, 2)
    return
  }

  // 20261102_144510, IMG_3758–60 and October at 492–516 s. A curving
  // stem beside the cut rounds and a lower, mossy V above the pickets.
  const gate = base.z < -16
  const trunk: Ring[] = gate
    ? [
        [0, -0.12, 0, 0.35],
        [0.03, 0.38, -0.08, 0.261],
        [0.09, 0.78, -0.16, 0.236],
        [0.14, 1.12, -0.32, 0.23],
        [0.18, 1.47, -0.43, 0.254],
      ]
    : [
        [0, -0.12, 0, 0.363],
        [-0.05, 0.39, 0.03, 0.304],
        [-0.16, 0.83, 0.09, 0.297],
        [-0.18, 1.36, 0.13, 0.266],
        [-0.09, 1.95, 0.05, 0.275],
      ]
  const [x, y, z] = trunk[4]
  // Keep the inner leader continuous through the broad saddle of the fork.
  const inside = stem(28, [
    ...trunk,
    [x - 0.08, y + 0.55, z + 0.27, 0.182],
    [x + 0.03, y + 1.14, z + 0.53, 0.166],
    [x + 0.06, y + 1.73, z + 0.71, 0.137],
  ])
  const outside = stem(18, [
    [x, y - 0.1, z, 0.196],
    [x + 0.1, y + 0.34, z - 0.24, 0.171],
    [x + 0.28, y + 0.72, z - 0.51, 0.15],
    [x + 0.45, y + 1.03, z - 0.97, 0.124],
    [x + 0.55, y + 1.41, z - 1.22, 0.099],
  ])
  if (gate) {
    // Recessed pruning scar turned towards the wicket in the October close-up.
    stem(12, [
      [x + 0.28, y + 0.72, z - 0.51, 0.113],
      [x + 0.104, y + 0.8, z - 0.47, 0.09],
    ])
  } else {
    stem(
      11,
      [
        [-0.12, 1.77, 0, 0.13],
        [-0.18, 2.32, -0.46, 0.084],
      ],
      'snapped',
    )
  }
  branch(outside[3], 4.45, 0.67, 1.24, 0)
  branch(outside[4], 5.72, 1.23, 0.91, 0)
  branch(outside[4], 3.34, 1.02, 0.96, 0)
  branch(inside[6], 2.84, 1.21, 1.32, 0)
  branch(inside[7], 0.51, 1.54, 0.73, 0)
  branch(inside[7], 1.68, 1.66, 0.97, 0)
  branch(inside[6], gate ? 2.83 : 1.9, gate ? 0.34 : -0.24, 1.12, 1)
  branch(outside[2], gate ? 4.23 : 3.39, gate ? 0.48 : -0.39, 0.78, 1)
  if (gate) {
    // October 458 and 542 s. The low spray over the western pickets
    // leaves a narrow view through to the roof of Е above the blue gate.
    branch(outside[3], 3.46, 0.18, 1.27, 0)
    branch(outside[2], 3.87, 0.19, 1.12, 0)
    branch(inside[6], 2.87, 0.28, 1.45, 0)
    branch(inside[6], 3.12, -0.1, 1.31, 1)
  }
}
