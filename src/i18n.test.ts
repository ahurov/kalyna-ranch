import { describe, expect, it } from 'vitest'
import { formatArea, formatNumber, messages } from './i18n.ts'
import { LocalizedText } from './model/schema.ts'
import { useStore } from './state/store.ts'

describe('language support', () => {
  it('defaults to English and changes language independently of the scene', () => {
    const initial = useStore.getState()
    expect(initial.language).toBe('en')
    try {
      initial.setLanguage('uk')
      expect(useStore.getState()).toEqual({ ...initial, language: 'uk' })
    } finally {
      initial.setLanguage(initial.language)
    }
  })

  it('provides the same controls in both languages', () => {
    expect(Object.keys(messages.uk).sort()).toEqual(Object.keys(messages.en).sort())
  })

  it('requires both translations for a scene label', () => {
    expect(LocalizedText.safeParse({ en: 'Yard' }).success).toBe(false)
    expect(LocalizedText.safeParse({ en: ' ', uk: 'Двір' }).success).toBe(false)
  })

  it('formats decimal separators and area units for each language', () => {
    expect(formatNumber('en', 40.88, 2)).toBe('40.88')
    expect(formatNumber('uk', 40.88, 2)).toBe('40,88')
    expect(formatArea('en', 81.76, 1)).toBe('81.8\u00a0m²')
    expect(formatArea('uk', 81.76, 1)).toBe('81,8\u00a0м²')
  })
})
