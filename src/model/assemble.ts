import { pathLength } from './geometry.ts'
import { BASELINE } from './schema.ts'
import type { Building, ClipBox, SceneBase, SceneObject, Site } from './schema.ts'

export type ResolvedObject = SceneObject & {
  /** Существующее рисуется в слое model, новое — в слое variants. */
  layer: 'model' | 'variants'
  zoneId: string | null
  variantId: string | null
}

export interface Quantity {
  objectId: string
  label: string
  zoneId: string | null
  lengthM: number
  areaM2: number
  /** null, если у объекта нет цены. */
  cost: number | null
}

export interface ResolvedScene {
  presetId: string
  /** zoneId → variantId */
  selection: Record<string, string>
  site: Site
  buildings: Building[]
  objects: ResolvedObject[]
  clipBoxes: ClipBox[]
  /** Количества по новым объектам (слой variants). */
  quantities: Quantity[]
}

export function quantify(object: ResolvedObject): Quantity {
  const lengthM = pathLength(object.path)
  return {
    objectId: object.id,
    label: object.label,
    zoneId: object.zoneId,
    lengthM,
    areaM2: lengthM * object.height,
    cost: object.pricePerMeter === undefined ? null : lengthM * object.pricePerMeter,
  }
}

/** Собирает сцену из базы и пресета. Базу не меняет. */
export function assembleScene(base: SceneBase, presetId: string): ResolvedScene {
  const overrides = base.presets[presetId]
  if (!overrides) {
    throw new Error(`Неизвестный пресет: ${presetId}`)
  }

  const objects: ResolvedObject[] = base.objects.map((object) => ({
    ...object,
    layer: 'model',
    zoneId: null,
    variantId: null,
  }))
  const clipBoxes: ClipBox[] = []
  const selection: Record<string, string> = {}

  for (const zone of base.zones) {
    const variantId = overrides[zone.id] ?? BASELINE
    selection[zone.id] = variantId
    const variant = zone.variants.find((v) => v.id === variantId)
    if (!variant) {
      throw new Error(`Пресет ${presetId}: в зоне ${zone.id} нет варианта ${variantId}`)
    }
    for (const object of variant.objects) {
      objects.push({
        ...object,
        layer: variant.id === BASELINE ? 'model' : 'variants',
        zoneId: zone.id,
        variantId: variant.id,
      })
    }
    clipBoxes.push(...variant.clipBoxes)
  }

  return {
    presetId,
    selection,
    site: base.site,
    buildings: base.buildings,
    objects,
    clipBoxes,
    quantities: objects.filter((o) => o.layer === 'variants').map(quantify),
  }
}
