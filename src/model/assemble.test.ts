import { describe, expect, it } from 'vitest'
import {
  assembleScene,
  baseScene,
  pathLength,
  pathSegments,
  pointInPolygon,
  polygonArea,
  presetIds,
  loadSceneBase,
  rectArea,
  viewIds,
} from './index.ts'

const fenceOf = (presetId: string) =>
  assembleScene(baseScene, presetId).objects.filter((o) => o.zoneId === 'fence')

describe('assembleScene', () => {
  it('lists the available presets and views', () => {
    expect(presetIds).toEqual(['baseline', 'a', 'b'])
    expect(viewIds).toEqual([
      'house',
      'facade',
      'path',
      'gate',
      'road',
      'entrance',
      'lane',
      'east',
      'west',
      'verge',
      'motorway',
      'highway',
      'corner',
      'loghouse',
      'pen',
      'court',
      'eye',
      'porch',
      'kitchen',
      'veranda',
      'entry',
      'pantry',
      'blue',
      'hall',
      'bedroom',
      'living',
      'summer',
      'passage',
      'garden',
      'beds',
      'orchard',
      'return',
      'field',
      'headland',
      'yard',
      'aerial',
      'top',
      'village',
    ])
  })

  it('keeps the existing fence and all other objects in the model layer for baseline', () => {
    const scene = assembleScene(baseScene, 'baseline')
    expect(scene.selection).toEqual({ fence: 'baseline' })
    expect(fenceOf('baseline').map((o) => o.id)).toEqual([
      'street-n3-east',
      'street-gate',
      'street-n3-west',
    ])
    expect(scene.objects.every((o) => o.layer === 'model')).toBe(true)
    expect(scene.quantities).toEqual([])
  })

  it('replaces the fence in preset A and adds it to the variants layer', () => {
    const fence = fenceOf('a')
    expect(fence).toHaveLength(1)
    expect(fence[0]).toMatchObject({
      id: 'street-profile',
      infill: 'solid',
      height: 2,
      layer: 'variants',
      variantId: 'a',
    })
  })

  it('uses slats in preset B', () => {
    expect(fenceOf('b')[0]).toMatchObject({ id: 'street-slats', infill: 'slats', height: 1.8 })
  })

  it('derives quantities from the model', () => {
    const [q] = assembleScene(baseScene, 'a').quantities
    expect(q.lengthM).toBeCloseTo(40.88, 2)
    expect(q.areaM2).toBeCloseTo(40.88 * 2, 1)
    expect(q.cost).toBeNull()
  })

  it('preserves buildings and side fences in every preset', () => {
    const scenes = presetIds.map((id) => assembleScene(baseScene, id))
    for (const scene of scenes) {
      expect(scene.buildings).toEqual(scenes[0].buildings)
      expect(scene.objects.filter((o) => o.zoneId === null).map((o) => o.id)).toEqual([
        'fence-east',
        'fence-west',
      ])
    }
  })

  it('leaves the base scene unchanged', () => {
    const before = JSON.stringify(baseScene)
    assembleScene(baseScene, 'a')
    assembleScene(baseScene, 'b')
    expect(JSON.stringify(baseScene)).toBe(before)
  })

  it('rejects unknown presets', () => {
    expect(() => assembleScene(baseScene, 'nope')).toThrow(/Unknown preset/)
  })
})

describe('loadSceneBase', () => {
  const base = { units: 'm', site: baseScene.site, buildings: [], objects: [] }
  const terrace = { en: 'Terrace', uk: 'Тераса' }
  const variant = { label: terrace, objects: [] }
  const files = {
    './data/zones/terrace/zone.json': { label: terrace },
    './data/zones/terrace/wood.json': variant,
    './data/zones/terrace/baseline.json': variant,
    './data/zones/terrace/concrete.json': variant,
  }

  it('maps directories to zones and files to variants with baseline first', () => {
    const scene = loadSceneBase(base, files, { baseline: {} })
    expect(scene.zones).toHaveLength(1)
    expect(scene.zones[0]).toMatchObject({ id: 'terrace', label: terrace })
    expect(scene.zones[0].variants.map((v) => v.id)).toEqual(['baseline', 'concrete', 'wood'])
  })

  it('uses baseline for zones omitted from the preset', () => {
    const scene = loadSceneBase(base, files, { baseline: {}, w: {} })
    expect(assembleScene(scene, 'w').selection).toEqual({ terrace: 'baseline' })
  })

  it('rejects presets referencing missing variants or zones', () => {
    expect(() => loadSceneBase(base, files, { baseline: {}, x: { terrace: 'glass' } })).toThrow()
    expect(() => loadSceneBase(base, files, { baseline: {}, x: { pool: 'baseline' } })).toThrow()
  })

  it('rejects a zone without baseline or zone.json', () => {
    const { './data/zones/terrace/baseline.json': _b, ...noBaseline } = files
    const { './data/zones/terrace/zone.json': _z, ...noZone } = files
    expect(() => loadSceneBase(base, noBaseline, { baseline: {} })).toThrow()
    expect(() => loadSceneBase(base, noZone, { baseline: {} })).toThrow()
  })
})

describe('base.json against property records', () => {
  const { site, buildings } = baseScene

  it('contains a yard and a field behind it', () => {
    expect(site.parcels.map((p) => [p.id, p.kind])).toEqual([
      ['yard', 'yard'],
      ['field', 'field'],
    ])
  })

  it('matches recorded parcel edge lengths within tolerance', () => {
    for (const parcel of site.parcels) {
      pathSegments(parcel.boundary, true).forEach((segment, i) => {
        expect(Math.abs(segment.length - parcel.declaredEdges[i]), `${parcel.id}[${i}]`).toBeLessThan(
          parcel.edgeTolerance,
        )
      })
    }
  })

  it('matches recorded parcel areas within 0.5%', () => {
    for (const parcel of site.parcels) {
      const area = polygonArea(parcel.boundary)
      expect(Math.abs(area - parcel.declaredArea) / parcel.declaredArea, parcel.id).toBeLessThan(0.005)
    }
  })

  it('shares an unfenced boundary between the rear of the yard and the field', () => {
    const [yard, field] = site.parcels
    expect(field.boundary).toContainEqual(yard.boundary[3])
    expect(field.boundary).toContainEqual(yard.boundary[4])
    const back = [yard.boundary[3], yard.boundary[4]]
    for (const object of assembleScene(baseScene, 'baseline').objects) {
      const fenced = pathSegments(object.path).some(({ a, b }) => back.includes(a) && back.includes(b))
      expect(fenced, object.id).toBe(false)
    }
  })

  it('places the 6.80 × 11.80 m house at the origin', () => {
    const house = buildings.find((b) => b.id === 'house')!
    expect(house.parts).toEqual([{ x: 0, z: 0, w: 6.8, d: 11.8 }])
    expect(house.height).toBe(2.7)
  })

  it('matches recorded building footprints within 0.1 m²', () => {
    for (const building of buildings) {
      const area = building.parts.reduce((sum, part) => sum + rectArea(part), 0)
      expect(Math.abs(area - building.declaredArea!), building.id).toBeLessThan(0.1)
    }
  })

  it('keeps all buildings inside the yard', () => {
    for (const building of buildings) {
      for (const { x, z, w, d } of building.parts) {
        for (const corner of [
          [x, z],
          [x + w, z],
          [x, z + d],
          [x + w, z + d],
        ] as const) {
          expect(pointInPolygon([corner[0], corner[1]], site.parcels[0].boundary), building.id).toBe(
            true,
          )
        }
      }
    }
  })

  it('distinguishes the existing fence from the full surveyed frontage in both proposals', () => {
    const east = assembleScene(baseScene, 'baseline').objects.find((o) => o.id === 'fence-east')!
    expect(fenceOf('baseline')[0].path[0]).toEqual(east.path[0])
    for (const presetId of presetIds) {
      const total = fenceOf(presetId).reduce((sum, o) => sum + pathLength(o.path), 0)
      expect(total).toBeCloseTo(presetId === 'baseline' ? 31.48 : 40.88, 2)
    }
  })
})

describe('model independence', () => {
  const sources = import.meta.glob<string>('./*.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
  })

  it('keeps React and Three.js imports out of src/model', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(3)
    for (const [file, code] of Object.entries(sources)) {
      expect(code, file).not.toMatch(/from\s+['"](react|three|@react-three)/)
    }
  })
})
