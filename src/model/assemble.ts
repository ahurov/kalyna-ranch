import { pathLength } from './geometry.ts'
import { BASELINE } from './schema.ts'
import type { Building, SceneBase, SceneObject, Site } from './schema.ts'

export type ResolvedObject = SceneObject & {
  /** Existing objects use the model layer. Proposed objects use the variants layer. */
  layer: 'model' | 'variants'
  zoneId: string | null
  variantId: string | null
}

export interface Quantity {
  objectId: string
  label: SceneObject['label']
  zoneId: string | null
  lengthM: number
  areaM2: number
  /** Null when no unit price is available. */
  cost: number | null
}

export interface ResolvedScene {
  presetId: string
  /** zoneId → variantId */
  selection: Record<string, string>
  site: Site
  buildings: Building[]
  objects: ResolvedObject[]
  /** Quantities for proposed objects only. */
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

/** Apply a preset without mutating the base scene. */
export function assembleScene(base: SceneBase, presetId: string): ResolvedScene {
  const overrides = base.presets[presetId]
  if (!overrides) {
    throw new Error(`Unknown preset ${presetId}`)
  }

  const objects: ResolvedObject[] = base.objects.map((object) => ({
    ...object,
    layer: 'model',
    zoneId: null,
    variantId: null,
  }))
  const selection: Record<string, string> = {}

  for (const zone of base.zones) {
    const variantId = overrides[zone.id] ?? BASELINE
    selection[zone.id] = variantId
    const variant = zone.variants.find((v) => v.id === variantId)
    if (!variant) {
      throw new Error(`Preset ${presetId} references missing variant ${variantId} in zone ${zone.id}`)
    }
    for (const object of variant.objects) {
      objects.push({
        ...object,
        layer: variant.id === BASELINE ? 'model' : 'variants',
        zoneId: zone.id,
        variantId: variant.id,
      })
    }
  }

  return {
    presetId,
    selection,
    site: base.site,
    buildings: base.buildings,
    objects,
    quantities: objects.filter((o) => o.layer === 'variants').map(quantify),
  }
}
