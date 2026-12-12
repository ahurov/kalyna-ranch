import { BASELINE, BaseFile, Presets, SceneBase, VariantFile, ZoneFile } from './schema.ts'
import type { Variant, Zone } from './schema.ts'

const ZONE_FILE = /zones\/([^/]+)\/([^/]+)\.json$/

/**
 * Assemble the scene from the files under data/.
 * zoneFiles maps each path under data/zones/<zone>/ to its JSON content.
 * zone.json describes the zone. Other file names supply variant IDs.
 */
export function loadSceneBase(
  baseFile: unknown,
  zoneFiles: Record<string, unknown>,
  presetsFile: unknown,
): SceneBase {
  const zones = new Map<string, { label?: Zone['label']; variants: Variant[] }>()

  for (const path of Object.keys(zoneFiles).sort()) {
    const match = ZONE_FILE.exec(path)
    if (!match) throw new Error(`Expected zones/<zone>/<variant>.json, got ${path}`)
    const [, zoneId, name] = match
    const zone = zones.get(zoneId) ?? { variants: [] }
    zones.set(zoneId, zone)

    if (name === 'zone') {
      zone.label = ZoneFile.parse(zoneFiles[path]).label
    } else {
      zone.variants.push({ id: name, ...VariantFile.parse(zoneFiles[path]) })
    }
  }

  const zoneList: Zone[] = [...zones].map(([id, zone]) => {
    if (zone.label === undefined) throw new Error(`Missing zone.json for zone ${id}`)
    // Keep baseline first and sort the remaining variants alphabetically.
    const variants = zone.variants.sort(
      (a, b) => Number(b.id === BASELINE) - Number(a.id === BASELINE) || a.id.localeCompare(b.id),
    )
    return { id, label: zone.label, variants }
  })

  return SceneBase.parse({
    ...BaseFile.parse(baseFile),
    zones: zoneList,
    presets: Presets.parse(presetsFile),
  })
}
