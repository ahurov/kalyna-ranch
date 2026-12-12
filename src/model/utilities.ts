import type { Vec3 } from './schema.ts'

// Positions are photo estimates throughout. The two gas runs stop at the
// veranda walls. Nothing in the survey establishes an interior route.
export const gas = {
  approx: true,
  // IMG_3739 and 3744. Riser beside the garden fence to the yard elevation.
  riser: [
    [6.56, 0, -0.17],
    [6.56, 3.08, -0.17],
    [6.92, 3.08, -0.17],
    [6.92, 2.68, -0.17],
    [6.92, 2.68, 6.53],
    [6.92, 2.26, 6.53],
    [6.92, 2.26, 6.63],
  ] as Vec3[],
  // IMG_3748 and 3751–52. Across the court and around the canopy of М.
  crossing: [
    [9.31, 2.35, 8.07],
    [14.26, 2.35, 8.07],
    [14.26, 2.35, 8.61],
    [14.26, 1.94, 8.61],
    [16.19, 1.94, 8.61],
    [16.19, 1.94, 8.78],
  ] as Vec3[],
  support: [12.72, 2.35, 8.07] as Vec3,
}

// IMG_3755, 3775 and 3786. Four wires cross the orchard behind the
// shower. The attachment of the service drop is obscured by the eaves.
export const power = {
  approx: true,
  pole: [10.24, 6.17, 21.45] as Vec3,
  meter: [
    [4.75, 3.1, 11.884],
    [5.25, 2.58, 11.85],
    [5.25, 1.55, 11.87],
  ] as Vec3[],
  shed: [
    [9.31, 2.5, 11.61],
    [14.8, 2.41, 15.52],
  ] as Vec3[],
}
