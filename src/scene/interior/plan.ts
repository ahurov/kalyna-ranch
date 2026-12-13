import { baseScene } from '../../model/index.ts'

// Outer dimensions and floor level follow the building records. Partitions
// are estimates from the sequence of thresholds and windows in IMG_3720.
// The summer kitchen occupies the first bay of М in IMG_3773 at 180–196 s.
export const interior = {
  approx: true,
  floor: baseScene.site.floorLevel,
  summerFloor: 0.1,
  verandaDoor: 8.7,
  blueDoor: 10.81,
  summerBack: 12.26,
}
export type Axis = 'x' | 'z'
export type Wall = [axis: Axis, line: number, start: number, end: number, door?: number, width?: number]
// Axis runs along the wall. Door centres are in world coordinates.
export const partitions: Wall[] = [
  ['z', 6.72, 6.68, 11.62, interior.verandaDoor, 1.04],
  ['x', 9.89, 6.8, 9.15],
  ['z', 3.39, 4.32, 7.53, 5.86],
  ['z', 3.39, 7.53, 11.6, 8.7],
  ['x', 4.32, 0.2, 6.6, 4.55],
  ['x', 7.53, 0.2, 3.39],
  ['x', 7.53, 3.39, 6.6, 5.56],
  ['x', 9.85, 3.39, 6.6, 5.08],
]
export const perimeter: Wall[] = [
  ['x', 0, 0, 6.8],
  ['z', 0, 0, 11.8],
  ['x', 11.8, 0, 9.31],
  ['z', 6.8, 0, 6.63],
  ['x', 6.63, 6.8, 9.31],
  ['z', 9.31, 6.63, 11.8, interior.verandaDoor, 1.02],
  ['x', 8.78, 14.8, 19.95],
  ['z', 14.8, 8.78, interior.summerBack, interior.blueDoor, 1.02],
  ['z', 19.95, 8.78, interior.summerBack],
  ['x', interior.summerBack, 14.8, 19.95],
]

export function spans([, , start, end, door, width = 1]: Wall): [number, number][] {
  return door == null
    ? [[start, end]]
    : [
        [start, door - width / 2],
        [door + width / 2, end],
      ]
}

// Hinge coordinates for the six open leaves in the walkthrough.
export function openLeaf([axis, k, , , door, width = 1]: Wall) {
  if (door === undefined) return
  const side = k === 9.85 ? 1 : -1
  const hinge = door + (k === 6.72 || k === 7.53 || k === 4.32 ? 1 : -1) * (width / 2 - 0.055)
  const center = k + side * (width / 2 + 0.03)
  const leaf: Wall = [
    axis === 'x' ? 'z' : 'x',
    hinge,
    center - width / 2 + 0.05,
    center + width / 2 - 0.05,
  ]
  return { leaf, side, center }
}

export function indoorFloor(x: number, z: number) {
  if (x >= 0 && x <= 9.31 && z >= (x <= 6.8 ? 0 : 6.63) && z <= 11.8) return interior.floor
  if (x >= 14.8 && x <= 19.95 && z >= 8.78 && z <= interior.summerBack) return interior.summerFloor
}

export function walkLevel(x: number, z: number) {
  if (z >= 8.1 && z <= 9.3 && x > 9.31 && x <= 10.56)
    return interior.floor * Math.min(1, (10.56 - x) / 0.87)
  return indoorFloor(x, z)
}

// Furniture extents also drive walking clearance. [centre X, centre Z, width, depth]
export const furniture = {
  dining: [7.92, 7.46, 1.12, 0.78],
  dresser: [7.15, 7.48, 0.43, 1.13],
  basin: [7.53, 9.54, 0.72, 0.5],
  fridge: [3.83, 9.42, 0.57, 0.63],
  bed: [1.74, 10.89, 2.05, 1.06],
  blueTable: [0.8, 8.43, 0.75, 1.34],
  ladder: [5.87, 10.82, 0.54, 0.48],
  pantry: [4.97, 11.35, 2.82, 0.34],
  hallTable: [6.03, 5.76, 0.8, 1.3],
  wardrobe: [3.92, 6.99, 0.66, 0.79],
  stripeSofa: [1.66, 6.97, 2.03, 0.83],
  ironBed: [1.67, 4.94, 1.98, 0.87],
  greenSofa: [2.52, 0.88, 2.15, 0.91],
  round: [5.22, 2.44, 1.18, 1.18],
  tall: [5.94, 0.68, 0.99, 0.45],
  cabinet: [0.65, 2.53, 0.67, 1.72],
  stove: [15.6, 9.36, 0.68, 0.65],
  workshop: [16.84, 9.49, 1.57, 0.78],
  range: [18.68, 11.64, 1.4, 0.75],
  counter: [16.47, 11.74, 2.0, 0.56],
  cycles: [18.61, 9.58, 1.74, 0.82],
} as const
