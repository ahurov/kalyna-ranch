// Ground projections of IMG_3803 at 41–62, 93, 138–145 and 160–188 s.
// The outer edges under the trees and the seasonal planting are estimates.
export const garden = {
  approx: true,
  aisle: -3.28,
  greens: { left: -2.8, right: 7.6, front: 16.2, back: 18.9 },
  strawberry: { left: -9.44, right: -3.96, front: 15.28, back: 25.72 },
  iris: [-2.42, 19.42],
}

function fade(lo: number, hi: number, x: number) {
  const u = Math.max(0, Math.min(1, (x - lo) / (hi - lo)))
  return u * u * (3 - 2 * u)
}

// The trodden grass between the beds continues past the cut stump. Beyond
// the strawberry rows the turned earth flares out under the apple trees.
export function gardenMask(x: number, z: number) {
  if (x < -13 || x > 11.5 || z < 8 || z > 36) return 0
  const ripple = 0.085 * Math.sin(3.1 * x + z) + 0.055 * Math.sin(4.6 * z - x)
  const cane = Math.min(x + 11.44, -6.32 - x, z - 8.53, 11.75 - z)
  const canes = fade(-0.26, 0.26, cane + ripple)
  if (z < 11) return canes

  const aisle = garden.aisle + 0.057 * Math.sin(z * 0.94) + 0.032 * (z - 17)
  const front = 14.04 + 0.075 * x + 0.22 * Math.sin(x * 0.91)
  const near = Math.min(
    x - aisle - 0.36,
    10.81 - x,
    z - front - 0.83 * fade(7.6, 10.4, x),
    22.54 - z - 1.3 * fade(1, 6, x) - 1.48 * fade(8.2, 9.4, x) + 0.35 * Math.sin(1.6 * x),
  )
  // The outer edge skirts the roses, then widens again beside the orchard.
  const far = Math.min(
    aisle - x - 0.36 + 0.81 * fade(25, 30, z),
    x + 9.47 + 0.088 * (z - 14) + 0.31 * Math.cos(1.12 * z),
    z - front + 0.65 * fade(5, 7, -x),
    32.46 - z - 0.21 * (x + 5) + 0.48 * Math.sin(x * 2),
  )
  const fringe = 0.32 + 0.3 * fade(19, 26, z) + 0.22 * (1 - fade(14, 16, z))
  // At 174.5 and 187.8 s the grass passes beside the forked trunk,
  // leaving a tongue of exposed ground beneath it and the currants.
  const orchard = 2.32 - Math.hypot((x + 4.91) * 0.78, (z - 31.55) * 0.68)
  const soil = fade(-fringe, fringe, Math.max(near, far, orchard) + ripple)
  const wear =
    0.32 *
    fade(13.2, 15, z) *
    (1 - fade(24, 28, z)) *
    (1 - fade(0.02, 0.42, Math.abs(x - aisle - ripple)))
  return Math.max(soil, wear, canes)
}

export function gardenRidge(x: number, z: number, mask = gardenMask(x, z)) {
  if (!mask) return 0
  const rough = 0.17 * Math.sin(x * 6.7 + z * 4) * Math.cos(8.2 * z - 3 * x)
  const greens = fade(15.95, 16.45, z) * (1 - fade(18.62, 19, z)) * (1 - fade(7.5, 8, x))
  const bank =
    x < garden.aisle
      ? 0.13 * Math.cos((x + 3.97 + 0.11 * Math.sin(z * 1.6)) * 10.4)
      : greens * (0.52 + 0.25 * Math.cos((z + 0.05 * Math.sin(x * 1.54)) * 7.35))
  return mask * (bank + rough - 0.14)
}

// IMG_3776 shows wet, lighter compacted earth beside the shower. Across
// the footpath the dug soil is darker and broken up by plant debris.
export const gardenSurface = /* glsl */ `
  if (p.y > 8. && p.y < 36. && p.x > -13. && p.x < 11.5) {
    float compacted = smoothstep(6.8, 9.12, p.x + edge * 1.7)
                    * (1. - smoothstep(18.8, 20., p.y + edge));
    float fragments = smoothstep(.21,.41, fine.a + .32 * clod.g + .19 * fine.b);
    vec3 humus = mix(vec3(.094,.078,.066), vec3(.139,.119,.101), compacted);
    float litter = smoothstep(18.,21., p.y + 2. * edge);
    soil = mix(humus, vec3(.232,.164,.097), (.41 + .4 * litter) * fragments);
    soil *= max(.35, 1. + .67 * mottle + .56 * clod.a + .36 * fine.b + .12 * masks.w);
    float aisle = (1. - smoothstep(.3,.74,abs(p.x + 3.28 - .032*(p.y-17.) + edge)))
                * smoothstep(13.,15.,p.y) * (1. - smoothstep(25.,28.,p.y));
    grass = mix(grass, tip * vec3(.68,1.1,.6), .51 * aisle);
  }
`
