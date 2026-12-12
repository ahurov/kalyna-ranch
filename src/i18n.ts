import type { LocalizedText } from './model/schema.ts'

export type Language = keyof LocalizedText

export const languages = { en: 'English', uk: 'Українська' } satisfies LocalizedText

export const messages = {
  en: {
    language: 'Language',
    sky: 'Sky',
    sunny: 'Sunny',
    overcast: 'Overcast',
    preset: 'Street fence',
    trim: 'Window trim',
    matchVeranda: 'Match veranda trim',
    showFinish: 'Show the site and proposals to preview the finish.',
    mode: 'View mode',
    realistic: 'Realistic',
    utilities: 'Utilities',
    overlay: 'Overlay',
    seeFence: 'View fence from the road',
    chooseDesign: 'Choose fence A or B to see it over the existing fence.',
    utilityNote: 'Photo estimates · Dashes show inferred sections',
    gas: 'Gas',
    power: 'Electricity',
    water: 'Well',
    spring: 'Spring',
    summer: 'Summer',
    autumn: 'Autumn',
    winter: 'Winter',
    early: 'Early morning',
    morning: 'Morning',
    midday: 'Solar noon',
    afternoon: 'Afternoon',
    late: 'Evening',
    season: 'Season',
    time: 'Time of day',
    date: 'Local date and time',
    sunlight: 'Estimated sun position · Kyiv time',
    hide: 'Hide controls (H)',
    show: 'Show controls (H)',
    previous: 'Previous view',
    next: 'Next view',
    help: 'Camera controls',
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
    sky: 'Небо',
    sunny: 'Сонячно',
    overcast: 'Хмарно',
    language: 'Мова',
    preset: 'Вулична огорожа',
    trim: 'Оздоблення вікон',
    matchVeranda: 'Також змінити колір веранди',
    showFinish: 'Увімкніть наявні об’єкти та пропозиції, щоб побачити оздоблення.',
    mode: 'Режим перегляду',
    realistic: 'Реалістичний',
    utilities: 'Комунікації',
    overlay: 'Накладання',
    seeFence: 'Оглянути огорожу з дороги',
    chooseDesign: 'Виберіть огорожу A або B, щоб накласти її на наявну.',
    utilityNote: 'Оцінки за фото · Пунктиром показано ймовірні ділянки',
    gas: 'Газ',
    power: 'Електрика',
    water: 'Колодязь',
    spring: 'Весна',
    summer: 'Літо',
    autumn: 'Осінь',
    winter: 'Зима',
    early: 'Ранній ранок',
    morning: 'Ранок',
    midday: 'Сонячний полудень',
    afternoon: 'Після обіду',
    late: 'Вечір',
    season: 'Пора року',
    time: 'Час доби',
    date: 'Місцева дата й час',
    sunlight: 'Орієнтовне положення сонця · Київський час',
    hide: 'Сховати керування (H)',
    show: 'Показати керування (H)',
    previous: 'Попередній ракурс',
    next: 'Наступний ракурс',
    help: 'Керування камерою',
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
