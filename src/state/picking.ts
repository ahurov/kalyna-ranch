import { create } from 'zustand'
import type { YardId } from '../model/yard.ts'

export type EditId = YardId | 'street' | 'trim'

interface Picking {
  enabled: boolean
  hovered: EditId | null
  overList: EditId | null
  selected: EditId | null
  setEnabled: (enabled: boolean) => void
  setHovered: (hovered: EditId | null) => void
  setOverList: (overList: EditId | null) => void
  select: (id: EditId | null) => void
}

// Pointer hints and the selected object are local to this viewer, never a design change.
export const usePicking = create<Picking>()((set) => ({
  enabled: true,
  hovered: null,
  overList: null,
  selected: null,
  setEnabled: (enabled) => set({ enabled, hovered: null, overList: null }),
  setHovered: (hovered) => set({ hovered }),
  setOverList: (overList) => set({ overList }),
  select: (selected) => set({ selected, hovered: null, overList: null }),
}))
