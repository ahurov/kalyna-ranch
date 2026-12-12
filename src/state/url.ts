import { trimIds, type TrimId } from '../model/trim.ts'
import { yardIds, type YardId } from '../model/yard.ts'
import { LAYER_IDS } from '../model/schema.ts'
import type { LayerId } from '../model/schema.ts'

export type Layers = Record<LayerId, boolean>
export const NAVIGATIONS = ['orbit', 'walk', 'fly'] as const
export type Navigation = (typeof NAVIGATIONS)[number]
export const MODES = ['realistic', 'utilities', 'overlay'] as const
export const SKIES = ['sunny', 'overcast'] as const
export type Sky = (typeof SKIES)[number]
export type Mode = (typeof MODES)[number]

export interface UrlState {
  preset: string
  view: string
  navigation: Navigation
  removed: YardId[]
  mode: Mode
  sky: Sky
  trim: TrimId
  matchVeranda: boolean
  layers: Layers
  /** Local date and time in YYYY-MM-DDTHH:mm format. */
  dateTime: string
}

export interface UrlOptions {
  presets: string[]
  views: string[]
}

/** The dedicated utilities view can also be opened from older layer links. */
export const DEFAULT_LAYERS: Layers = {
  model: true,
  proxy: false,
  utilities: false,
  variants: true,
  parcels: false,
}

export const DEFAULT_DATE_TIME = '2026-10-24T15:06'

export function validDateTime(time: string | null): time is string {
  if (!time || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(time)) return false
  const date = new Date(time + 'Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 16) === time
}

export function canonicalRemoved(ids: readonly string[]): YardId[] {
  return yardIds.filter((id) => ids.includes(id))
}

export function parseQuery(search: string, { presets, views }: UrlOptions): UrlState {
  const params = new URLSearchParams(search)

  const preset = params.get('preset')
  const view = params.get('view')
  const time = params.get('t')
  const layersParam = params.get('layers')

  let layers = { ...DEFAULT_LAYERS }
  if (layersParam !== null) {
    const enabled = new Set(layersParam.split(','))
    // Obsolete layer names fall back to the defaults. An empty list hides all layers.
    if (layersParam === '' || LAYER_IDS.some((id) => enabled.has(id))) {
      layers = Object.fromEntries(LAYER_IDS.map((id) => [id, enabled.has(id)])) as Layers
    }
  }

  return {
    preset: preset !== null && presets.includes(preset) ? preset : presets[0],
    view: view !== null && views.includes(view) ? view : views[0],
    navigation: NAVIGATIONS.find((mode) => mode === params.get('nav')) ?? 'orbit',
    removed: canonicalRemoved(params.getAll('remove').flatMap((value) => value.split(','))),
    trim: trimIds.find((id) => id === params.get('trim')) ?? 'blue',
    matchVeranda: params.get('veranda') !== 'blue',
    sky: SKIES.find((sky) => sky === params.get('sky')) ?? 'sunny',
    mode:
      MODES.find((mode) => mode === params.get('mode')) ??
      (layers.utilities ? 'utilities' : 'realistic'),
    layers,
    dateTime: validDateTime(time) ? time : DEFAULT_DATE_TIME,
  }
}

/** Omit defaults from the URL except for the preset and view. */
export function toQuery(state: UrlState): string {
  const parts = [`preset=${state.preset}`, `view=${state.view}`]
  if (state.navigation !== 'orbit') parts.push(`nav=${state.navigation}`)
  const removed = canonicalRemoved(state.removed)
  if (removed.length) parts.push(`remove=${removed.join(',')}`)
  if (state.sky !== 'sunny') parts.push(`sky=${state.sky}`)
  if (state.trim !== 'blue') parts.push(`trim=${state.trim}`)
  if (!state.matchVeranda) parts.push('veranda=blue')
  if (state.mode !== 'realistic' || state.layers.utilities) parts.push(`mode=${state.mode}`)
  if (LAYER_IDS.some((id) => state.layers[id] !== DEFAULT_LAYERS[id])) {
    parts.push(`layers=${LAYER_IDS.filter((id) => state.layers[id]).join(',')}`)
  }
  if (state.dateTime !== DEFAULT_DATE_TIME) {
    parts.push(`t=${state.dateTime}`)
  }
  return `?${parts.join('&')}`
}
