import type { Site } from '../../model/index.ts'

function smooth(a: number, b: number, x: number) {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

function band(x: number, lo: number, hi: number, feather: number) {
  return smooth(-feather, feather, Math.min(x - lo, hi - x))
}

// Estimated from IMG_3741–48 and IMG_3776–86. The gate opens onto two wheel
// tracks. The path from the wicket veers into the more heavily worn one.
export const garden = { left: -13, right: 7, front: 14.5, back: 24, aisle: -4.9, approx: true }

function wear(x: number, z: number) {
  if (z < -21 || z > 37 || x < 4 || x > 21) return 0
  const center =
    8.4 +
    0.8 * smooth(-16, 0, z) +
    2.4 * smooth(-1, 7, z) +
    1.2 * smooth(8, 13, z) -
    5.8 * smooth(19, 34, z)
  const offset = Math.abs(x - center - 0.12 * Math.sin(z * 1.4))
  const track = Math.abs(offset - 0.78)
  const drive = (1 - smooth(0.06, 0.56, track)) * 0.67 + 0.29 * (1 - smooth(1.1, 1.8, offset))
  const walk = Math.abs(x - 6.38 - 2.1 * smooth(-16.5, -8, z))
  const yard = band(x, 7.3, 14.6, 1.25) * band(z, 0.2, 12.8, 2.4)
  const gap = band(x, 12, 19, 0.8) * band(z, 3.9, 5.6, 0.8)
  return Math.max(
    drive * band(z, -20, 7, 1.5),
    (1 - smooth(0.14, 0.77, walk)) * band(z, -20, -2, 1.8),
    0.9 * yard,
    0.84 * gap,
    (1 - smooth(0.17, 0.88, offset)) * band(z, 2, 34, 2),
  )
}

function beds(x: number, z: number) {
  const { left, right, front, back, aisle } = garden
  return (
    band(x, left, right, 0.34) * band(z, front, back, 0.39) * smooth(0.27, 0.68, Math.abs(x - aisle))
  )
}

export function grassCover(x: number, z: number) {
  if (z >= 49.2 || (z >= -25.2 && z <= -19)) return 0
  return 1 - Math.max(beds(x, z), smooth(0.16, 0.91, wear(x, z)))
}

// Signed horizontal distance to the surveyed field margins, including
// the jog in the west boundary. Keep the narrow unploughed headland.
function fieldMargin(points: Site['parcels'][number]['boundary'], x: number, z: number) {
  let lo = Infinity,
    hi = -Infinity
  for (let i = 0; i < points.length; i++) {
    const [a, b] = points[i],
      [c, d] = points[(i + 1) % points.length]
    if (b > z === d > z) continue
    const edge = a + ((c - a) * (z - b)) / (d - b)
    lo = Math.min(lo, edge)
    hi = Math.max(hi, edge)
  }
  return Math.min(x - lo, hi - x)
}

export function terrainSampler(site: Site) {
  const field = site.parcels.find((p) => p.kind === 'field')?.boundary
  const { z: start, d } = site.road.rect
  return (x: number, z: number) => {
    const road = band(z + 0.041 * Math.sin(x * 0.81), start, start + d, 0.27)
    const path = wear(x, z)
    const bed = beds(x, z)
    const farm = field && z > 48 ? smooth(0, 1, fieldMargin(field, x, z)) : 0
    const ridge = bed * Math.cos((z - garden.front - 0.61 + 0.032 * Math.sin(x * 1.8)) * 5.29)
    const ground =
      0.011 * Math.sin(1.23 * x + z) * Math.sin(2.71 * z - x) +
      0.006 * Math.sin(7 * x + 3 * z) +
      0.008 * Math.sin(1.85 * z - 0.4 * x)
    const height =
      (1 - road) * (ground + 0.045 * ridge - 0.016 * path) +
      road * (0.033 - 0.004 * (z - start - d / 2) ** 2)
    return { height, path, road, cultivated: bed + farm, ridge }
  }
}
