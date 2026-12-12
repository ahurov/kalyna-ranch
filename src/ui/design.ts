import { messages, type Language } from '../i18n.ts'
import { yardOptions } from '../model/yard.ts'
import type { EditId } from '../state/picking.ts'
import { useStore } from '../state/store.ts'

export function editName(id: EditId, language: Language) {
  if (id === 'street') return messages[language].preset
  if (id === 'trim') return messages[language].trim
  return yardOptions[id].label[language]
}

export function useChangeCount() {
  return useStore((s) => s.removed.length + Number(s.trim !== 'blue') + Number(s.preset !== 'baseline'))
}
