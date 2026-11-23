import { LAYER_IDS } from '../model/schema.ts'
import type { LayerId } from '../model/schema.ts'

export type Layers = Record<LayerId, boolean>

export interface UrlState {
  preset: string
  view: string
  layers: Layers
  /** Локальные дата и время, 'YYYY-MM-DDTHH:mm'. */
  dateTime: string
}

export interface UrlOptions {
  presets: string[]
  views: string[]
}

/** splat / proxy / utilities пока не реализованы, поэтому выключены. */
export const DEFAULT_LAYERS: Layers = {
  splat: false,
  model: true,
  proxy: false,
  utilities: false,
  variants: true,
}

export const DEFAULT_DATE_TIME = '2026-06-21T12:00'

const DATE_TIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

export function parseQuery(search: string, { presets, views }: UrlOptions): UrlState {
  const params = new URLSearchParams(search)

  const preset = params.get('preset')
  const view = params.get('view')
  const time = params.get('t')
  const layersParam = params.get('layers')

  let layers = { ...DEFAULT_LAYERS }
  if (layersParam !== null) {
    const enabled = new Set(layersParam.split(','))
    layers = Object.fromEntries(LAYER_IDS.map((id) => [id, enabled.has(id)])) as Layers
  }

  return {
    preset: preset !== null && presets.includes(preset) ? preset : presets[0],
    view: view !== null && views.includes(view) ? view : views[0],
    layers,
    dateTime: time !== null && DATE_TIME_RE.test(time) ? time : DEFAULT_DATE_TIME,
  }
}

/** Значения по умолчанию в URL не пишутся (кроме preset и view). */
export function toQuery(state: UrlState): string {
  const parts = [`preset=${state.preset}`, `view=${state.view}`]
  if (LAYER_IDS.some((id) => state.layers[id] !== DEFAULT_LAYERS[id])) {
    parts.push(`layers=${LAYER_IDS.filter((id) => state.layers[id]).join(',')}`)
  }
  if (state.dateTime !== DEFAULT_DATE_TIME) {
    parts.push(`t=${state.dateTime}`)
  }
  return `?${parts.join('&')}`
}
