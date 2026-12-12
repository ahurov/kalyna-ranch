// Estimated XZ from IMG_3773 at 13.2, 24, 82.1 and 86.3 s. The ends
// nearest the pickets are less certain than the two stakes by the canes.
export const bed = {
  approx: true,
  x: 0.54,
  z: -10.48,
  halfWidth: 0.8,
  halfLength: 3.15,
  sapling: [-6.68, -9.95],
  // X, Z, exposed height, lean in X, radius
  stakes: [
    [0.09, -7.51, 0.74, -0.072, 0.032],
    [1.13, -7.68, 0.41, 0.023, 0.022],
    [-0.03, -13.35, 0.61, 0.014, 0.014],
    [0.99, -13.18, 0.48, -0.029, 0.016],
  ],
}

export function frontBedMask(x: number, z: number) {
  const dx = x - bed.x,
    dz = z - bed.z
  if (Math.abs(dx) > 1.2 || Math.abs(dz) > 3.5) return 0
  const side = bed.halfWidth - Math.abs(dx - 0.034 * dz)
  const d = Math.min(side, bed.halfLength - Math.abs(dz))
  const t = Math.min(1, Math.max(0, 0.5 + d * 3.5))
  return t * t * (3 - 2 * t)
}

export const gardenSoil = /* glsl */ `
  {
    vec2 localBed = p - vec2(${bed.x}, ${bed.z});
    float side = ${bed.halfWidth} - abs(localBed.x - .034 * localBed.y);
    float margin = min(side, ${bed.halfLength} - abs(localBed.y));
    float bare = smoothstep(-.15,.15,margin + .52 * edge);
    vec3 loam = vec3(.077,.057,.046) * max(.29,1. + .9 * mottle + .61 * clod.a + .67 * fine.b);
    grass = mix(grass, loam, bare);
  }
`
