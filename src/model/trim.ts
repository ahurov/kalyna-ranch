import type { LocalizedText } from './schema.ts'

interface TrimFinish {
  label: LocalizedText
  /** Null leaves the underlying masonry exposed. */
  face: string | null
  recess: string | null
}

// The returns and lower course have a darker coat than the raised ornament.
export const trimFinishes = {
  blue: { label: { en: 'Existing blue', uk: 'Наявний синій' }, face: '#147ac5', recess: '#144683' },
  oxblood: { label: { en: 'Oxblood', uk: 'Бордовий' }, face: '#822737', recess: '#521c29' },
  oxide: { label: { en: 'Oxide red', uk: 'Оксидно-червоний' }, face: '#b3422e', recess: '#782c22' },
  pine: { label: { en: 'Pine green', uk: 'Хвойний зелений' }, face: '#285246', recess: '#18362f' },
  sage: { label: { en: 'Sage', uk: 'Шавлієвий' }, face: '#93a18b', recess: '#627360' },
  ivory: { label: { en: 'Warm ivory', uk: 'Слонова кістка' }, face: '#f2e5ca', recess: '#c3af8f' },
  brick: { label: { en: 'Raw brick', uk: 'Нефарбована цегла' }, face: null, recess: null },
} satisfies Record<string, TrimFinish>

export type TrimId = keyof typeof trimFinishes
export const trimIds = Object.keys(trimFinishes) as TrimId[]
