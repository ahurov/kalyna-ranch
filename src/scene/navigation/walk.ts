import { assembleScene, baseScene, pathSegments } from '../../model/index.ts'
import { yardSegments, type YardId } from '../../model/yard.ts'
import { highwayHeight } from '../road/highway.ts'
import { logHouseTrees } from '../surroundings/woodland.ts'
import { terrainSampler } from '../terrain/layout.ts'
import { planting } from '../trees/grow.ts'

const terrain = terrainSampler(baseScene.site)
const radius = 0.24

function grounded(x: number, z: number) {
  return { x, y: 1.62 + Math.max(terrain(x, z).height, highwayHeight(x, z)), z }
}

export function createWalker(
  preset: string,
  removed: readonly YardId[],
  modelVisible: boolean,
  variantsVisible = true,
) {
  const scene = assembleScene(baseScene, preset)
  const existing = scene.selection.fence === 'baseline'
  const footprints = modelVisible ? scene.buildings.flatMap((b) => b.parts) : []
  const walls: { x: number; z: number; dx: number; dz: number; lengthSq: number; r: number }[] = []

  // Rounded ends let the walker slip past a gatepost. A zero-length wall is a disc.
  function wall(x: number, z: number, endX: number, endZ: number, thickness = 0.04) {
    const dx = endX - x
    const dz = endZ - z
    walls.push({ x, z, dx, dz, lengthSq: dx * dx + dz * dz || 1, r: radius + thickness })
  }

  for (const { x, z, w, d } of footprints) {
    wall(x, z, x + w, z)
    wall(x, z + d, x + w, z + d)
    wall(x, z, x, z + d)
    wall(x + w, z, x + w, z + d)
  }
  if (modelVisible) {
    const well = scene.site.well
    wall(well.x, well.z, well.x, well.z, well.radius)
    // Follow each planted stem up to its first fork, using the midpoint
    // of grow()'s variable trunk radii for ordinary fruit trees.
    for (const group of [...planting.groups, logHouseTrees.rows]) {
      for (const [x, z, scale, dx, dz, habit] of group) {
        const stout = habit === 'split' || habit === 'road'
        const trunk = habit === 'young' ? 0.082 : stout ? 0.172 : 0.154
        wall(x, z, x + dx * scale, z + dz * scale, trunk * scale)
      }
    }
    // Approximate the inverted barrow's wide tray and narrow projecting wheel
    // separately using the bounds of wheelbarrow.glb at (6.88, 0, 1.42).
    wall(7.15, 1.42, 7.52, 1.42, 0.31)
    wall(7.52, 1.42, 8.04, 1.42, 0.09)
    for (const { id, a, b } of yardSegments(existing)) {
      if (!removed.includes(id)) wall(...a, ...b)
    }
    // Approximate footprints of the tarp and hanging laundry.
    if (!removed.includes('wood')) wall(11.9, 1.4, 11.8, 2.65, 0.44)
    if (!removed.includes('laundry')) {
      wall(8.58, 4.56, 8.58, 4.56, 0.16)
      wall(10.46, 7.32, 10.69, 7.66, 0.16)
    }
  }
  for (const { id, path, layer } of scene.objects) {
    if (layer === 'model' ? !modelVisible : !variantsVisible) continue
    const east = id === 'fence-east'
    const side = east || id === 'fence-west'
    for (const [i, { a, b, length }] of pathSegments(path).entries()) {
      if (id === 'street-gate') {
        // The 1.05 m wicket swings inward. Both vehicle leaves are shut.
        const [x, z] = a
        wall(x + 1.05, z, ...b)
        wall(x + 0.08, z, x + 0.02, z + 0.97)
        wall(x - 3.29, z - 0.35, x - 0.97, z - 0.35, 0.12)
        continue
      }
      // Match the first missing mesh span and the trimmed sides in Fence.tsx.
      const start = east && i === 0 ? 1.55 / length : 0
      const front = side && !existing ? -16.1 : -Infinity
      const z = Math.max(a[1], front)
      wall(a[0] + start * (b[0] - a[0]), z + start * (b[1] - z), b[0], Math.max(b[1], front))
    }
  }

  function contact(x: number, z: number) {
    for (const w of walls) {
      const u = x - w.x
      const v = z - w.z
      const t = Math.max(0, Math.min(1, (u * w.dx + v * w.dz) / w.lengthSq))
      const nx = u - w.dx * t
      const nz = v - w.dz * t
      const d2 = nx * nx + nz * nz
      if (d2 < w.r * w.r) return { nx, nz, d2, r: w.r }
    }
  }

  function clear(x: number, z: number) {
    return (
      !footprints.some((p) => x >= p.x && x <= p.x + p.w && z >= p.z && z <= p.z + p.d) && !contact(x, z)
    )
  }

  // A flight or design change can leave the eye inside overlapping solids.
  // Search outwards only on placement, retaining every unobstructed view exactly.
  function place(x: number, z: number) {
    if (clear(x, z)) return grounded(x, z)
    for (let i = 1; ; i++) {
      for (let j = 0; j < 32; j++) {
        const angle = (j * Math.PI) / 16
        const px = x + 0.05 * i * Math.cos(angle)
        const pz = z + 0.05 * i * Math.sin(angle)
        if (clear(px, pz)) return grounded(px, pz)
      }
    }
  }

  function move(x: number, z: number, dx: number, dz: number) {
    if (!clear(x, z)) return place(x, z)
    // Stay on the near side even across a dropped frame. Project only the
    // penetrating component back out, retaining travel along the wall.
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (radius / 2)))
    for (let i = 0; i < steps; i++) {
      let px = x + dx / steps
      let pz = z + dz / steps
      let hit = contact(px, pz)
      for (let j = 0; hit && j < 6; j++) {
        const push = (hit.r + 1e-6) / Math.sqrt(hit.d2) - 1
        px += hit.nx * push
        pz += hit.nz * push
        hit = contact(px, pz)
      }
      if (hit) break
      x = px
      z = pz
    }
    return grounded(x, z)
  }
  return { place, move }
}
