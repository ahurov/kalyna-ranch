import { describe, expect, it } from 'vitest'
import { walkLevel } from '../interior/plan.ts'
import { baseScene, views } from '../../model/index.ts'
import { highwayHeight } from '../road/highway.ts'
import { terrainSampler } from '../terrain/layout.ts'
import { createWalker } from './walk.ts'

const walker = createWalker('baseline', [], true)
describe('grounded walking', () => {
  it('keeps saved positions and tracks the verge, highway and garden at eye height', () => {
    const ground = terrainSampler(baseScene.site)
    const designs = [walker, createWalker('a', [], true), createWalker('baseline', [], false)]
    for (const {
      position: [x, , z],
    } of views) {
      const groundY = Math.max(ground(x, z).height, highwayHeight(x, z))
      for (const [index, design] of designs.entries()) {
        const y = 1.62 + (index === 2 ? groundY : (walkLevel(x, z) ?? groundY))
        expect(design.place(x, z), [x, z].join(',')).toEqual({ x, y, z })
      }
    }
  })

  it('relocates obstructed and overlapping starts once', () => {
    for (const [x, z] of [
      [2.5, 0.88],
      [6.8, 10],
      [12.2, -1.2],
      [13.35, 14.2],
    ]) {
      const p = walker.place(x, z)
      expect(Math.hypot(x - p.x, z - p.z)).toBeGreaterThan(0.2)
      expect(walker.place(p.x, p.z)).toEqual(p)
    }
    expect(walker.place(3, 6)).toEqual({ x: 3, y: 2.02, z: 6 })
  })

  it('blocks the mesh next to the last east picket at 3773 @ 66.7', () => {
    expect(walker.move(-11, -16.36, 3, 0).x).toBeLessThan(-10)
    expect(walker.move(-9, -16.36, -3, 0).x).toBeGreaterThan(-10)
  })

  it('follows both walkthroughs through the actual doorways', () => {
    for (const path of [
      [
        [11.2, 8.7],
        [9.7, 8.7],
        [8, 8.7],
        [5.08, 8.7],
        [5.08, 10.62],
        [5.08, 8.7],
        [2.35, 8.7],
        [5.49, 8.7],
        [5.49, 7.04],
        [4.77, 6.12],
        [4.77, 5.86],
        [2.2, 5.86],
        [4.55, 5.86],
        [4.55, 3.61],
      ],
      [
        [12.9, 10.81],
        [15.44, 10.81],
        [17.33, 10.49],
      ],
    ]) {
      let p = walker.place(path[0][0], path[0][1])
      for (const [x, z] of path.slice(1)) {
        p = walker.move(p.x, p.z, x - p.x, z - p.z)
        expect(p.x, [x, z].join(',')).toBeCloseTo(x)
        expect(p.z, [x, z].join(',')).toBeCloseTo(z)
        expect(p.y).toBeCloseTo(x > 12 ? 1.72 : 2.02)
      }
    }
  })

  it('slides along the facade and stops at the well even on large steps', () => {
    const p = walker.move(1, -3, 4, 20)
    expect(p.x).toBeCloseTo(5)
    expect(p.z).toBeCloseTo(-0.28)
    expect(walker.move(9, -1.2, 12, 0).x).toBeCloseTo(11.46)
  })

  it('walks from the street through both open wickets to the rear', () => {
    let p = walker.place(6.5, -20)
    for (const [x, z] of [
      [6.5, -16],
      [9, -10],
      [10, 0],
      [11.5, 6],
      [13.03, 12],
      [13.03, 20],
    ]) {
      p = walker.move(p.x, p.z, x - p.x, z - p.z)
      expect(p.x).toBeCloseTo(x)
      expect(p.z).toBeCloseTo(z)
    }
    expect(walker.move(8, -20, 0, 7).z).toBeLessThan(-17.35)
  })

  it('avoids orchard and gate trunks and the barrow only when the model is visible', () => {
    const hidden = createWalker('baseline', [], false)
    for (const [x, z] of [
      [4.7, 28.7],
      [13.65, -16.65],
      [7.35, 1.42],
      [8, 1.42],
    ]) {
      const p = walker.place(x, z)
      expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(0.3)
      expect(walker.move(x, z + 1.5, 0, -1.5).z).toBeGreaterThan(z + 0.3)
      expect(hidden.place(x, z)).toMatchObject({ x, z })
      expect(hidden.move(x, z + 1.5, 0, -1.5).z).toBeCloseTo(z)
    }
    expect(walker.move(8.5, -0.5, 0, 4).z).toBeCloseTo(3.5)
    expect(walker.move(5.6, 27, 0, 4).z).toBeCloseTo(31)
  })

  it('keeps the fork, shed door and covered stack when the pen is removed', () => {
    const open = createWalker('baseline', ['pen'], true)
    for (const [x, z] of [
      [19.02, -2.24],
      [16.9, -1.265],
      [15.05, -1.45],
    ]) {
      const p = open.place(x, z)
      expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(0.24)
    }
  })

  it('follows active fence designs and layer visibility', () => {
    expect(createWalker('a', [], true).move(6.4, -19, 0, 5).z).toBeLessThan(-16.1)
    expect(createWalker('b', [], true, false).move(6.4, -19, 0, 5).z).toBeCloseTo(-14)
    expect(createWalker('baseline', [], false).move(3, -2, 0, 8).z).toBeCloseTo(6)
  })

  it('opens the orchard-to-house divider with the front garden fence', () => {
    const edited = createWalker('baseline', ['garden'], true)
    expect(walker.move(-4.7, -1, 0, 4).z).toBeLessThan(1.075)
    expect(edited.move(-4.7, -1, 0, 4).z).toBeCloseTo(3)
    expect(edited.move(-4.7, -1, -10, 0).x).toBeGreaterThan(-10)
  })

  it('opens the short mesh return with the rear fence', () => {
    const edited = createWalker('baseline', ['rear'], true)
    expect(walker.move(13, 4, 0, 1).z).toBeLessThan(4.57)
    expect(edited.move(13, 4, 0, 1).z).toBeCloseTo(5)
  })

  it('opens the space left by each removed object', () => {
    const paths = [
      ['garden', 9, -10, 3],
      ['pen', 10, -10, 15],
      ['rear', 11.5, 13, 9],
      ['wood', 10, 2, 13],
      ['laundry', 8, 4.56, 10],
    ] as const
    for (const [id, x, z, endX] of paths) {
      const edited = createWalker('baseline', [id], true)
      expect(walker.move(x, z, endX - x, 0).x).not.toBeCloseTo(endX)
      expect(edited.move(x, z, endX - x, 0).x).toBeCloseTo(endX)
    }
  })
})
