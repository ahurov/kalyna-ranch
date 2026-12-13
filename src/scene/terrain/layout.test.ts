import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { assembleScene, baseScene, views } from '../../model/index.ts'
import { field, fieldSample, frontEdge, rowShift } from '../field/layout.ts'
import { highwayHeight } from '../road/highway.ts'
import { frontage, lane, streetGrade } from './frontage.ts'
import { roadSkew } from './context.ts'
import { groundTiles } from './ground.ts'
import { grassCover, terrainSampler } from './layout.ts'

const { site } = baseScene
const sample = terrainSampler(site)

describe('cultivated field', () => {
  it('follows the long cadastral edge but stops short of the rear boundary', () => {
    // The surveyed 71 m edge runs 9.27 m across the site over 70.39 m in Z.
    expect(rowShift(119.53) - rowShift(49.137)).toBeCloseTo(9.27, 0)
    for (const z of [50, 85, 115]) {
      const edge = field.low + rowShift(z)
      expect(sample(edge - 1, z).cultivated).toBe(0)
      expect(sample(edge + 1, z).cultivated).toBe(1)
    }
    expect(sample(5, field.rear - 1).cultivated).toBe(1)
    expect(sample(5, field.rear + 1).cultivated).toBe(0)
  })

  it.each([-10, 0, 6])('replaces grass with soil across the angled headland at X=%i', (x) => {
    const edge = frontEdge(x)
    expect(sample(x, edge - 1).cultivated).toBe(0)
    expect(grassCover(x, edge - 1)).toBeGreaterThan(0.5)
    expect(sample(x, edge + 1).cultivated).toBe(1)
    expect(grassCover(x, edge + 1)).toBe(0)
  })

  it('has a drainage channel and a separate wheel rut below the rising field', () => {
    const edge = frontEdge(0)
    const height = (distance: number) => fieldSample(0, edge + distance).height
    expect(height(0)).toBeLessThan(Math.min(height(-1), height(1)) - 0.03)
    // Search a strip so the curved track can move without pinning its exact centre.
    const rut = Math.min(...Array.from({ length: 21 }, (_, i) => height(1 + i / 10)))
    expect(rut).toBeLessThan(Math.min(height(1), height(3.5)) - 0.02)
    expect(sample(0, edge + 15).height).toBeGreaterThan(sample(0, edge + 1).height + 0.04)
  })

  it('raises the orchard tree above the uncultivated margin', () => {
    // IMG_3803 places the tree base near (12, 0.45, 50).
    const tree = sample(12, 50)
    expect(tree.cultivated).toBe(0)
    expect(tree.height).toBeGreaterThan(Math.max(sample(12, 45).height, sample(12, 55).height) + 0.3)
  })
})

describe('service lane', () => {
  it('keeps the estimated gate ahead of the surveyed frontage', () => {
    const current = assembleScene(baseScene, 'baseline').objects
    const gate = current.find((o) => o.id === 'street-gate')!
    const east = current.find((o) => o.id === 'street-n3-east')!
    const west = current.find((o) => o.id === 'street-n3-west')!
    expect(gate.approx).toBe(true)
    expect(east.path.at(-1)).toEqual(gate.path[0])
    expect(west.path[0]).toEqual(gate.path[1])
    for (const [, z] of gate.path) expect(z).toBe(frontage.gateZ)
    for (const variant of ['a', 'b']) {
      const proposed = assembleScene(baseScene, variant).objects.find((o) => o.zoneId === 'fence')!
      for (const [, z] of proposed.path) {
        expect(z).toBe(site.parcels[0].boundary[0][1])
        expect(z).toBeGreaterThan(frontage.gateZ)
      }
    }
  })

  it('dips at the last east pickets and levels out beyond the log shed', () => {
    expect(streetGrade(-10, -17.06)).toBeCloseTo(-0.55)
    expect(streetGrade(-24, -17)).toBeGreaterThan(streetGrade(-10, -17))
  })

  it('runs down from the house and comes back up to the highway bank', () => {
    expect(streetGrade(0, 0)).toBe(0)
    expect(streetGrade(7, frontage.gateZ)).toBeCloseTo(-frontage.fall)
    expect(sample(7, -5).height).toBeGreaterThan(sample(7, -11).height)
    expect(sample(7, -11).height).toBeGreaterThan(sample(7, -16).height)
    for (const x of [-16, 0, 16]) {
      const y = (depth: number) => highwayHeight(x, roadSkew * x - depth)
      expect(y(22.1)).toBe(-Infinity)
      expect(y(25.6)).toBeLessThan(y(27.08))
      expect(y(27.08)).toBeLessThan(y(28.1))
      expect(y(28.1)).toBeCloseTo(y(42) - 0.12)
      expect(y(28.9)).toBeCloseTo(y(42))
      expect(y(54.5)).toBeGreaterThan(y(57))
    }
  })

  it('leaves the drain open and the ditch below both shoulders', () => {
    const { x, depth, radius } = lane.drain
    const z = roadSkew * x - depth
    const floor = highwayHeight(x, z)
    expect(sample(x, z).height).toBeLessThan(floor)
    expect(floor).toBeLessThan(streetGrade(x, z) - radius)
    expect(floor).toBeLessThan(highwayHeight(x, roadSkew * x - lane.kerb))
    expect(floor).toBeLessThan(highwayHeight(x, z - 0.8))
  })

  it('keeps the staked bed and poultry soil clear of lawn tufts', () => {
    expect(grassCover(0.52, -10)).toBe(0)
    expect(grassCover(14, -9)).toBe(0)
    expect(grassCover(-4, -8)).toBeGreaterThan(0.8)
  })

  it.each([-35, 35])('keeps both road edges and the crown on the rotated axis at X=%i', (x) => {
    const { z, d } = site.road.rect
    const start = z + roadSkew * x
    const centre = start + d / 2
    expect(sample(x, start - 0.6).road).toBe(0)
    expect(sample(x, start + d + 0.6).road).toBe(0)
    for (const inside of [start + 0.6, start + d - 0.6]) {
      expect(sample(x, inside).road).toBe(1)
      expect(grassCover(x, inside)).toBe(0)
      expect(sample(x, centre).height).toBeGreaterThan(sample(x, inside).height)
    }
  })
})

describe('ground surface', () => {
  it.each(views)('has finite terrain under the $id camera and target', ({ position, target }) => {
    for (const [x, , z] of [position, target]) {
      expect(Object.values(sample(x, z)).every(Number.isFinite)).toBe(true)
      const cover = grassCover(x, z)
      expect(cover).toBeGreaterThanOrEqual(0)
      expect(cover).toBeLessThanOrEqual(1)
    }
    expect(sample(position[0], position[2]).height).toBeLessThan(position[1])
  })

  it('covers the grid once with bounded tiles sharing upward normals and terrain channels', () => {
    const tiles = groundTiles(site)
    const { position, normal, terrain } = tiles[0].attributes
    expect(position.count).toBeGreaterThan(0)
    expect(terrain.itemSize).toBe(4)
    for (const attribute of [position, normal, terrain]) {
      expect(attribute.count).toBe(position.count)
      expect(attribute.array.every(Number.isFinite)).toBe(true)
    }
    expect(normal.array.every((value, i) => i % 3 !== 1 || value > 0)).toBe(true)
    // The first X repeats at the beginning of the next row.
    const width = position.array.findIndex((x, i) => i > 0 && i % 3 === 0 && x === position.getX(0)) / 3
    const coverage = new Uint8Array((width - 1) * (position.count / width - 1))
    const point = new Vector3()
    expect(tiles.some((tile) => tile.boundingSphere!.radius < 20)).toBe(true)
    for (const tile of tiles) {
      expect(tile.attributes.position).toBe(position)
      expect(tile.attributes.normal).toBe(normal)
      expect(tile.attributes.terrain).toBe(terrain)
      const indices = tile.index!.array
      expect(
        indices.every((i) => {
          point.fromBufferAttribute(position, i)
          return (
            tile.boundingBox!.containsPoint(point) && tile.boundingSphere!.distanceToPoint(point) <= 1e-9
          )
        }),
      ).toBe(true)
      for (let i = 0; i < indices.length; i += 6) {
        const a = indices[i]
        const cell = [a, a + width, a + width + 1, a + width + 1, a + 1, a]
        if (a % width === width - 1 || cell.some((v, j) => indices[i + j] !== v)) {
          throw new Error('Invalid ground cell')
        }
        coverage[a - Math.floor(a / width)]++
      }
      tile.dispose()
    }
    expect(coverage.every((count) => count === 1)).toBe(true)
  })
})
