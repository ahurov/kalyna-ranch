import { BASELINE, BaseFile, Presets, SceneBase, VariantFile, ZoneFile } from './schema.ts'
import type { Variant, Zone } from './schema.ts'

const ZONE_FILE = /zones\/([^/]+)\/([^/]+)\.json$/

/**
 * Собирает базу сцены из файлов data/.
 * zoneFiles: путь → содержимое для всех data/zones/<зона>/*.json;
 * zone.json описывает зону, остальные файлы — её варианты (имя файла = id варианта).
 */
export function loadSceneBase(
  baseFile: unknown,
  zoneFiles: Record<string, unknown>,
  presetsFile: unknown,
): SceneBase {
  const zones = new Map<string, { label?: string; variants: Variant[] }>()

  for (const path of Object.keys(zoneFiles).sort()) {
    const match = ZONE_FILE.exec(path)
    if (!match) throw new Error(`Файл вне структуры zones/<зона>/<вариант>.json: ${path}`)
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
    if (zone.label === undefined) throw new Error(`У зоны ${id} нет zone.json`)
    // baseline всегда первый, остальные по алфавиту.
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
