import { describe, expect, it } from 'vitest'
import { LocalizedText, viewIds } from './index.ts'
import { yardIds, yardOptions, yardRuns, yardSegments } from './yard.ts'

describe('yard options', () => {
  it('uses unique filename-safe IDs, bilingual names and saved comparison views', () => {
    expect(Object.keys(yardOptions)).toEqual(yardIds)
    for (const id of yardIds) {
      expect(id).toMatch(/^[a-z]+$/)
      const { label, view } = yardOptions[id]
      expect(LocalizedText.parse(label)).toEqual(label)
      expect(viewIds).toContain(view)
    }
  })

  it('keeps the estimated fence runs in construction order and includes the rear gate', () => {
    const runs = yardRuns(true)
    expect(runs.map((run) => run.id)).toEqual([
      'garden',
      'garden',
      'pen',
      'pen',
      'pen',
      'pen',
      'pen',
      'rear',
      'rear',
      'rear',
      'rear',
    ])
    expect(runs.every((run) => run.approx && run.h > 0 && run.lengthM > 0)).toBe(true)
    expect(runs.at(-1)).toMatchObject({ kind: 'gate', endX: 13.42, endZ: 15.15 })
  })

  it('moves only the street ends when the fence moves to the parcel boundary', () => {
    const existing = yardRuns(true)
    const proposed = yardRuns(false)
    for (const [i, run] of existing.entries()) {
      if (run.kind === 'orchard' || run.kind === 'lane') {
        expect(run.z).toBeCloseTo(-17.24)
        expect(proposed[i].z).toBeCloseTo(-15.99)
        expect(proposed[i]).toEqual({ ...run, z: proposed[i].z, lengthM: proposed[i].lengthM })
      } else {
        expect(proposed[i]).toEqual(run)
      }
    }
  })

  it('leaves the passage to Е open between the two ends of the pen wire', () => {
    const pen = yardRuns(true).filter((run) => run.id === 'pen')
    expect(pen.find((run) => run.kind === 'wire')).toMatchObject({ x: 15.8, z: -3.4 })
    expect(pen.find((run) => run.kind === 'slack')).toMatchObject({ x: 17.95, z: -3.5 })
    expect(pen.every(({ x, endX }) => Math.max(x, endX) <= 15.8 || Math.min(x, endX) >= 17.95)).toBe(
      true,
    )
    expect(pen.find((run) => run.kind === 'shelter')).toMatchObject({ x: 12.22, endX: 13.62 })
  })

  it.each([
    [true, 26.8315, 23.6421],
    [false, 25.5832, 22.396],
  ] as const)('measures slanted runs in plan with existing frontage %s', (existing, garden, pen) => {
    const runs = yardSegments(existing)
    const length = (id: string) =>
      runs.filter((run) => run.id === id).reduce((sum, run) => sum + run.lengthM, 0)
    expect(length('garden')).toBeCloseTo(garden, 4)
    expect(length('pen')).toBeCloseTo(pen, 4)
    expect(length('rear')).toBeCloseTo(10.4943, 4)
  })
})
