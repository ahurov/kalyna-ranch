import type { TrimId } from '../model/trim.ts'
import { create } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { YardId } from '../model/yard.ts'
import type { Language } from '../i18n.ts'
import { presetIds, viewIds } from '../model/index.ts'
import type { LayerId } from '../model/index.ts'
import { canonicalRemoved, parseQuery, toQuery, validDateTime } from './url.ts'
import type { Mode, Navigation, Sky, UrlState } from './url.ts'

export const FLY_SPEED_MIN = 0.5
export const FLY_SPEED_MAX = 60

interface Store extends UrlState {
  comparing: boolean
  setComparing: (comparing: boolean) => void
  stick: { x: number; z: number }
  setStick: (x: number, z: number) => void
  setNavigation: (navigation: Navigation) => void
  toggleYard: (id: YardId) => void
  setRemoved: (ids: readonly YardId[]) => void
  resetDesign: () => void
  language: Language
  setLanguage: (language: Language) => void
  /** Free camera speed in m/s. */
  flySpeed: number
  setFlySpeed: (flySpeed: number) => void
  /** Increment on every selection so selecting the same view restarts the flight. */
  viewNonce: number
  setPreset: (preset: string) => void
  setView: (view: string) => void
  setTrim: (trim: TrimId) => void
  setMatchVeranda: (matchVeranda: boolean) => void
  setSky: (sky: Sky) => void
  setMode: (mode: Mode) => void
  toggleLayer: (layer: LayerId) => void
  setDateTime: (dateTime: string) => void
}

const urlOptions = { presets: presetIds, views: viewIds }
const hasWindow = typeof window !== 'undefined'
const LANGUAGE_KEY = 'kalyna-ranch.language'

function initialLanguage(): Language {
  try {
    return hasWindow && window.localStorage.getItem(LANGUAGE_KEY) === 'uk' ? 'uk' : 'en'
  } catch {
    return 'en'
  }
}

type Design = Pick<UrlState, 'preset' | 'removed' | 'trim' | 'matchVeranda'>
const baseline: Design = { preset: 'baseline', removed: [], trim: 'blue', matchVeranda: true }
const initialUrl = parseQuery(hasWindow ? window.location.search : '', urlOptions)

export const useStore = create<Store>()((set) => ({
  ...initialUrl,
  comparing: false,
  setComparing: (comparing) => set({ comparing }),
  stick: { x: 0, z: 0 },
  setStick: (x, z) => set({ stick: { x, z } }),
  setNavigation: (navigation) => set({ navigation, stick: { x: 0, z: 0 } }),
  toggleYard: (id) =>
    set(({ removed }) => ({
      removed: removed.includes(id)
        ? removed.filter((item) => item !== id)
        : canonicalRemoved([...removed, id]),
    })),
  setRemoved: (ids) => set({ removed: canonicalRemoved(ids) }),
  resetDesign: () => set(baseline),
  language: initialLanguage(),
  setLanguage: (language) => {
    set({ language })
    try {
      window.localStorage.setItem(LANGUAGE_KEY, language)
    } catch {
      // The selection still works for this session when storage is blocked.
    }
  },
  viewNonce: 0,
  flySpeed: 6,
  setFlySpeed: (flySpeed) =>
    set({ flySpeed: Math.min(FLY_SPEED_MAX, Math.max(FLY_SPEED_MIN, flySpeed)) }),
  setPreset: (preset) => {
    if (presetIds.includes(preset)) set({ preset })
  },
  setView: (view) => {
    if (viewIds.includes(view)) set((s) => ({ view, viewNonce: s.viewNonce + 1 }))
  },
  toggleLayer: (layer) => set((s) => ({ layers: { ...s.layers, [layer]: !s.layers[layer] } })),
  setTrim: (trim) => set({ trim }),
  setMatchVeranda: (matchVeranda) => set({ matchVeranda }),
  setSky: (sky) => set({ sky }),
  setMode: (mode) => set({ mode }),
  setDateTime: (dateTime) => {
    if (validDateTime(dateTime)) set({ dateTime })
  },
}))

export function effectiveDesign(state: Store): Design {
  if (state.comparing || !state.layers.variants) return baseline
  const { preset, removed, trim, matchVeranda } = state
  return { preset, removed, trim, matchVeranda }
}

export function useEffectiveDesign() {
  return useStore(useShallow(effectiveDesign))
}

if (hasWindow) {
  const writeUrl = (state: Store) => {
    const query = toQuery(state)
    if (query !== window.location.search) {
      window.history.replaceState(null, '', window.location.pathname + query)
    }
  }
  writeUrl(useStore.getState())
  const keys = Object.keys(initialUrl) as (keyof UrlState)[]
  useStore.subscribe((state, previous) => {
    if (keys.some((key) => state[key] !== previous[key])) writeUrl(state)
  })
}
