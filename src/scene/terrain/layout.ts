import { ditchCut, frontage, streetGrade } from './frontage.ts'
import { poultryCover } from '../yard/pen.ts'
import { frontBedMask } from '../garden/front.ts'
import { gardenMask, gardenRidge } from '../garden/layout.ts'
import { wear } from './yard.ts'
import { fieldSample } from '../field/layout.ts'
import { laneZ } from './context.ts'
import type { Site } from '../../model/index.ts'

function smooth(a: number, b: number, x: number) {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return u * u * (3 - 2 * u)
}

function band(x: number, lo: number, hi: number, feather: number) {
  return smooth(-feather, feather, Math.min(x - lo, hi - x))
}

export function grassCover(x: number, z: number) {
  if (z >= 49.2 || laneZ(x, z) < -19) return 0
  const farm = z >= 36 ? fieldSample(x, z).cultivated : 0
  const fan = smooth(frontage.gateZ, -19.1, z)
  const apron =
    smooth(frontage.gateZ + 0.2, frontage.gateZ - 0.35, z) *
    band(x, 5.8 - 2.4 * fan, 10 + 0.8 * fan, 0.27)
  return (
    1 -
    Math.max(
      apron,
      farm,
      poultryCover(x, z),
      frontBedMask(x, z),
      gardenMask(x, z),
      smooth(0.16, 0.91, wear(x, z)),
    )
  )
}

export function terrainSampler(site: Site) {
  const { z: start, d } = site.road.rect
  return (x: number, z: number) => {
    const lane = laneZ(x, z)
    const road = band(lane + 0.041 * Math.sin(x * 0.81), start, start + d, 0.27)
    const path = wear(x, z)
    const bed = gardenMask(x, z)
    const farm = z >= 36 && z <= 122 && x >= -20 && x <= 31 ? fieldSample(x, z) : null
    const ridge = gardenRidge(x, z, bed)
    const ground =
      0.011 * Math.sin(1.23 * x + z) * Math.sin(2.71 * z - x) +
      0.006 * Math.sin(7 * x + 3 * z) +
      0.008 * Math.sin(1.85 * z - 0.4 * x)
    const height =
      streetGrade(x, z) -
      ditchCut(-lane) +
      (1 - road) * (ground + (farm?.height ?? 0) + 0.045 * ridge - 0.016 * path) +
      road * (0.033 - 0.004 * (lane - start - d / 2) ** 2)
    return { height, path, road, cultivated: bed + (farm?.cultivated ?? 0), ridge }
  }
}
