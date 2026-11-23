import { create } from 'zustand'
import { presetIds, viewIds } from '../model/index.ts'
import type { LayerId } from '../model/index.ts'
import { parseQuery, toQuery } from './url.ts'
import type { UrlState } from './url.ts'

interface Store extends UrlState {
  /** Растёт при каждом выборе ракурса: повторный клик снова запускает перелёт. */
  viewNonce: number
  setPreset: (preset: string) => void
  setView: (view: string) => void
  toggleLayer: (layer: LayerId) => void
  setDateTime: (dateTime: string) => void
}

const urlOptions = { presets: presetIds, views: viewIds }
const hasWindow = typeof window !== 'undefined'

export const useStore = create<Store>()((set) => ({
  ...parseQuery(hasWindow ? window.location.search : '', urlOptions),
  viewNonce: 0,
  setPreset: (preset) => {
    if (presetIds.includes(preset)) set({ preset })
  },
  setView: (view) => {
    if (viewIds.includes(view)) set((s) => ({ view, viewNonce: s.viewNonce + 1 }))
  },
  toggleLayer: (layer) => set((s) => ({ layers: { ...s.layers, [layer]: !s.layers[layer] } })),
  setDateTime: (dateTime) => set({ dateTime }),
}))

if (hasWindow) {
  const writeUrl = (state: Store) => {
    const query = toQuery(state)
    if (query !== window.location.search) {
      window.history.replaceState(null, '', window.location.pathname + query)
    }
  }
  writeUrl(useStore.getState())
  useStore.subscribe(writeUrl)
}
