import baseJson from './data/base.json'
import presetsJson from './data/presets.json'
import viewsJson from './data/views.json'
import { loadSceneBase } from './load.ts'
import { Views } from './schema.ts'

export * from './assemble.ts'
export * from './geometry.ts'
export * from './load.ts'
export * from './schema.ts'

// Новый вариант = новый файл в data/zones/<зона>/, подхватывается сам.
const zoneFiles = import.meta.glob('./data/zones/*/*.json', { eager: true, import: 'default' })

export const baseScene = loadSceneBase(baseJson, zoneFiles, presetsJson)
export const views = Views.parse(viewsJson)

export const presetIds = Object.keys(baseScene.presets)
export const viewIds = views.map((v) => v.id)
