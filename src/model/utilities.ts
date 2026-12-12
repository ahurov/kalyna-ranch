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

// IMG_3786–89 and 3803 at 138, 154 and 248 s. The line passes behind
// the shower, but the pole itself stands beyond the compost bed.
export const power = {
  approx: true,
  pole: [16.3, 7.46, 23.54] as Vec3,
  oldPost: [16.63, 2.33, 23.12] as Vec3,
  // Eastern support visible at 146 s. Western spacing extrapolated.
  adjacent: [
    [-31, 7.43, 26.03],
    [59, 7.48, 21.32],
  ] as Vec3[],
  // IMG_3775. The attachment of the drop is obscured by the eaves.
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

// Three dark leaning posts (IMG_3789, 3792–93). A slack pale cord is
// visible between two of them. Its purpose is uncertain.
export const orchardPosts = {
  approx: true,
  posts: [
    { base: [11.38, -0.12, 24.84], tip: [11.46, 1.61, 24.72] },
    { base: [8.06, -0.12, 22.33], tip: [7.8, 1.53, 22.2] },
    { base: [6.52, -0.12, 25.28], tip: [6.59, 1.64, 25.35] },
  ] as { base: Vec3; tip: Vec3 }[],
}
