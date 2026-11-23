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
  it('знает пресеты baseline / a / b и ракурсы', () => {
    expect(presetIds).toEqual(['baseline', 'a', 'b'])
    expect(viewIds).toEqual(['top', 'yard', 'road', 'eye'])
  })

  it('baseline: забор как сейчас, всё в слое model', () => {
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

  it('пресет a меняет забор и кладёт его в слой variants', () => {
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

  it('пресет b отличается от a', () => {
    expect(fenceOf('b')[0]).toMatchObject({ id: 'street-slats', infill: 'slats', height: 1.8 })
  })

  it('количества считаются из модели', () => {
    const [q] = assembleScene(baseScene, 'a').quantities
    expect(q.lengthM).toBeCloseTo(40.88, 2)
    expect(q.areaM2).toBeCloseTo(40.88 * 2, 1)
    expect(q.cost).toBeNull()
  })

  it('дом, постройки и боковой забор одинаковы во всех пресетах', () => {
    const scenes = presetIds.map((id) => assembleScene(baseScene, id))
    for (const scene of scenes) {
      expect(scene.buildings).toEqual(scenes[0].buildings)
      expect(scene.objects.filter((o) => o.zoneId === null).map((o) => o.id)).toEqual([
        'fence-east',
        'fence-west',
      ])
    }
  })

  it('не мутирует базу', () => {
    const before = JSON.stringify(baseScene)
    assembleScene(baseScene, 'a')
    assembleScene(baseScene, 'b')
    expect(JSON.stringify(baseScene)).toBe(before)
  })

  it('падает на неизвестном пресете', () => {
    expect(() => assembleScene(baseScene, 'nope')).toThrow(/Неизвестный пресет/)
  })
})

describe('loadSceneBase', () => {
  const base = { units: 'm', site: baseScene.site, buildings: [], objects: [] }
  const variant = { label: 'x', objects: [] }
  const files = {
    './data/zones/terrace/zone.json': { label: 'Терраса' },
    './data/zones/terrace/wood.json': variant,
    './data/zones/terrace/baseline.json': variant,
    './data/zones/terrace/concrete.json': variant,
  }

  it('зона = папка, вариант = файл; baseline первый', () => {
    const scene = loadSceneBase(base, files, { baseline: {} })
    expect(scene.zones).toHaveLength(1)
    expect(scene.zones[0]).toMatchObject({ id: 'terrace', label: 'Терраса' })
    expect(scene.zones[0].variants.map((v) => v.id)).toEqual(['baseline', 'concrete', 'wood'])
  })

  it('зона, не названная в пресете, остаётся в baseline', () => {
    const scene = loadSceneBase(base, files, { baseline: {}, w: {} })
    expect(assembleScene(scene, 'w').selection).toEqual({ terrace: 'baseline' })
  })

  it('отклоняет пресет с несуществующим вариантом или зоной', () => {
    expect(() => loadSceneBase(base, files, { baseline: {}, x: { terrace: 'glass' } })).toThrow()
    expect(() => loadSceneBase(base, files, { baseline: {}, x: { pool: 'baseline' } })).toThrow()
  })

  it('отклоняет зону без baseline или без zone.json', () => {
    const { './data/zones/terrace/baseline.json': _b, ...noBaseline } = files
    const { './data/zones/terrace/zone.json': _z, ...noZone } = files
    expect(() => loadSceneBase(base, noBaseline, { baseline: {} })).toThrow()
    expect(() => loadSceneBase(base, noZone, { baseline: {} })).toThrow()
  })
})

describe('data/base.json против техпаспорта', () => {
  const { site, buildings } = baseScene

  it('два участка: двор и город за ним', () => {
    expect(site.parcels.map((p) => [p.id, p.kind])).toEqual([
      ['yard', 'yard'],
      ['field', 'field'],
    ])
  })

  it('стороны участков совпадают с документами в пределах допуска', () => {
    for (const parcel of site.parcels) {
      pathSegments(parcel.boundary, true).forEach((segment, i) => {
        expect(Math.abs(segment.length - parcel.declaredEdges[i]), `${parcel.id}[${i}]`).toBeLessThan(
          parcel.edgeTolerance,
        )
      })
    }
  })

  it('площади участков сходятся с документами в пределах 0.5%', () => {
    for (const parcel of site.parcels) {
      const area = polygonArea(parcel.boundary)
      expect(Math.abs(area - parcel.declaredArea) / parcel.declaredArea, parcel.id).toBeLessThan(0.005)
    }
  })

  it('город начинается от задней границы двора, забора между ними нет', () => {
    const [yard, field] = site.parcels
    expect(field.boundary).toContainEqual(yard.boundary[3])
    expect(field.boundary).toContainEqual(yard.boundary[4])
    const back = [yard.boundary[3], yard.boundary[4]]
    for (const object of assembleScene(baseScene, 'baseline').objects) {
      const fenced = pathSegments(object.path).some(
        ({ a, b }) => back.includes(a) && back.includes(b),
      )
      expect(fenced, object.id).toBe(false)
    }
  })

  it('дом 6.80 × 11.80 стоит в начале координат', () => {
    const house = buildings.find((b) => b.id === 'house')!
    expect(house.parts).toEqual([{ x: 0, z: 0, w: 6.8, d: 11.8 }])
    expect(house.height).toBe(2.7)
  })

  it('площади построек сходятся с техпаспортом до 0.1 м²', () => {
    for (const building of buildings) {
      const area = building.parts.reduce((sum, part) => sum + rectArea(part), 0)
      expect(Math.abs(area - building.declaredArea!), building.id).toBeLessThan(0.1)
    }
  })

  it('все постройки лежат внутри участка', () => {
    for (const building of buildings) {
      for (const { x, z, w, d } of building.parts) {
        for (const corner of [[x, z], [x + w, z], [x, z + d], [x + w, z + d]] as const) {
          expect(pointInPolygon([corner[0], corner[1]], site.parcels[0].boundary), building.id).toBe(true)
        }
      }
    }
  })

  it('забор по улице в каждом пресете закрывает все 40.88 м', () => {
    for (const presetId of presetIds) {
      const total = fenceOf(presetId).reduce((sum, o) => sum + pathLength(o.path), 0)
      expect(total).toBeCloseTo(40.88, 2)
    }
  })
})

describe('правило: src/model без React и three', () => {
  const sources = import.meta.glob<string>('./*.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
  })

  it('нет импортов react / three', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(3)
    for (const [file, code] of Object.entries(sources)) {
      expect(code, file).not.toMatch(/from\s+['"](react|three|@react-three)/)
    }
  })
})
