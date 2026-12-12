import type { LocalizedText } from './model/schema.ts'

export type Language = keyof LocalizedText

export const languages = { en: 'English', uk: 'Українська' } satisfies LocalizedText

export const messages = {
  en: {
    language: 'Language',
    preset: 'Preset',
    baseline: 'Existing',
    view: 'View',
    camera: 'Camera',
    controls: (speed: string) =>
      'Hold the right button to look around and scroll to adjust speed ' +
      `(${speed} m/s). Fly with WASD, move down or up with Q/E and hold Shift to speed up. ` +
      'Drag to orbit. Pan with Shift or the middle button. Scroll to zoom. Press F or double-click to focus.',
    layers: 'Layers',
    model: 'Existing site',
    variants: 'Proposals',
    parcels: 'Parcels',
    quantities: 'Quantities',
    lengthUnit: 'm',
    areaUnit: 'm²',
  },
  uk: {
    language: 'Мова',
    preset: 'Варіант',
    baseline: 'Як зараз',
    view: 'Ракурс',
    camera: 'Камера',
    controls: (speed: string) =>
      'Утримуйте праву кнопку миші для огляду й регулюйте швидкість коліщатком ' +
      `(${speed} м/с). Рух — WASD, вниз і вгору — Q/E, прискорення — Shift. ` +
      'Обертання — ліва кнопка, зсув — середня кнопка або Shift і ліва кнопка, масштаб — коліщатко. ' +
      'Щоб наблизитися до точки, натисніть F або двічі клацніть.',
    layers: 'Шари',
    model: 'Наявні об’єкти',
    variants: 'Пропозиції',
    parcels: 'Ділянки',
    quantities: 'Обсяги робіт',
    lengthUnit: 'пог. м',
    areaUnit: 'м²',
  },
}

export function formatNumber(language: Language, value: number, decimals = 0): string {
  return value.toLocaleString(language, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export function formatArea(language: Language, area: number, decimals = 0): string {
  return `${formatNumber(language, area, decimals)} ${messages[language].areaUnit}`
}
