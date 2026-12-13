import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat } from 'three'
import { pathSegments, type Building, type Site, type Fence } from '../../model/index.ts'
import { fieldSample } from '../field/layout.ts'
import { planting } from '../trees/grow.ts'

// Cover the street trees through the orchard mound at 6.25 cm per texel.
const x0 = -16
const z0 = -20
const spanX = 40
const spanZ = 76
const density = 16
const width = spanX * density
const height = spanZ * density

export function groundContact(
  buildings: Building[],
  site: Site,
  fences: readonly Fence[],
  woodpile: boolean,
  pen: boolean,
) {
  const data = new Uint8Array(width * height)

  // Distance to a rectangle for foundations or to a disk for trunk flares.
  // Combine with max so adjoining parts never leave a seam at a shared wall.
  function stamp(x: number, z: number, w: number, d: number, radius: number, reach: number, weight = 1) {
    const pad = radius + reach
    const left = Math.max(0, Math.floor((x - pad - x0) * density))
    const right = Math.min(width, Math.ceil((x + w + pad - x0) * density))
    const top = Math.max(0, Math.floor((z - pad - z0) * density))
    const bottom = Math.min(height, Math.ceil((z + d + pad - z0) * density))
    for (let row = top; row < bottom; row++) {
      const pz = z0 + (row + 0.5) / density
      const dz = Math.max(z - pz, pz - z - d, 0)
      for (let col = left; col < right; col++) {
        const px = x0 + (col + 0.5) / density
        const dx = Math.max(x - px, px - x - w, 0)
        const distance = Math.max(0, Math.sqrt(dx * dx + dz * dz) - radius)
        if (distance >= reach) continue
        const falloff = (1 - distance / reach) ** 3
        const coverage = pz >= 36 ? 1 - fieldSample(px, pz).cultivated : 1
        const index = row * width + col
        data[index] = Math.max(data[index], Math.round(255 * falloff * coverage * weight))
      }
    }
  }

  for (const building of buildings) {
    for (const { x, z, w, d } of building.parts) {
      stamp(x, z, w, d, 0, Math.min(3.8, building.height * 1.32))
    }
  }
  stamp(site.well.x, site.well.z, 0, 0, site.well.radius, 1.33)
  // Main woodpile, poultry shed landing and storage at the rear gate.
  if (woodpile) stamp(12.24, 2.22, 1.22, 1.75, 0, 1.46)
  if (pen) stamp(12.2, -5.25, 1.45, 1.05, 0, 0.84, 0.78)
  // Loose logs and the wrapped stack stay when the enclosure comes down.
  stamp(14.42, -5.3, 1.13, 0.79, 0, 0.42, 0.54)
  stamp(13.9, -1.65, 2.5, 0.97, 0, 0.75, 0.72)
  stamp(9.64, 11.62, 2.55, 0.83, 0, 1.08)
  // The amount of blocked skylight changes with the selected street fence.
  for (const fence of fences) {
    if (fence.infill === 'mesh') continue
    const weight = fence.infill === 'solid' ? 0.96 : 0.7
    for (const { a, b, length } of pathSegments(fence.path)) {
      const steps = Math.ceil(length * 5)
      for (let j = 0; j <= steps; j++) {
        const x = a[0] + ((b[0] - a[0]) * j) / steps
        const z = a[1] + ((b[1] - a[1]) * j) / steps
        if (fence.id === 'street-gate' && x < a[0] + 1.05) continue
        stamp(x, z, 0, 0, 0.06, fence.height * 0.73, weight)
      }
    }
    if (fence.id === 'street-gate') {
      const [x, z] = fence.path[0]
      stamp(x - 3.21, z - 0.47, 2.18, 0.24, 0, 0.5, 0.8)
    }
  }
  for (const group of planting.groups) {
    for (const [x, z, scale, , , habit] of group) {
      const radius = (habit === 'young' ? 0.1 : 0.24) * scale
      stamp(x, z, 0, 0, radius, 6 * radius)
      if (habit !== 'stump') stamp(x, z, 0, 0, radius, 4.9 * scale, 0.61)
    }
  }

  const texture = new DataTexture(data, width, height, RedFormat)
  texture.generateMipmaps = true
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}

// Insert after aomap_fragment. Attenuate skylight only, with a soft border
// to prevent coarse mip levels from extending past the property.
export const contactIndirect = /* glsl */ `
  vec2 contactPos = p - vec2(${x0}.0, ${z0}.0);
  vec2 contactSpan = vec2(${spanX}.0, ${spanZ}.0);
  vec2 border = min(contactPos, contactSpan - contactPos);
  float contact = texture2D(contactMap, contactPos / contactSpan).r
                * smoothstep(0., 1., min(border.x, border.y));
  reflectedLight.indirectDiffuse *= 1. - .63 * contact;
  // Wet patches reflect more of the sky at a grazing angle. Attenuate
  // near walls and trunks, using the same skylight as the rest of the scene.
  #if NUM_HEMI_LIGHTS > 0
    float grazing = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
    float fresnel = .021 + .979 * pow(grazing, 5.);
    float film = smoothstep(.55, .97, yardWet);
    // The thin water surface is smoother than the surrounding grit.
    // Use the unperturbed slope for the broad sky reflection there.
    float poolAngle = 1. - clamp(dot(nonPerturbedNormal, normalize(vViewPosition)), 0., 1.);
    float poolFresnel = .021 + .979 * pow(poolAngle, 5.);
    reflectedLight.indirectDiffuse *= 1. - .36 * film - .08 * standingWater;
    reflectedLight.indirectSpecular += hemisphereLights[0].skyColor * (1. - .82 * contact)
      * (.16 * fresnel * film + .16 * poolFresnel * standingWater);
  #endif
`
