import type { Parcel } from '../model/index.ts'

/** Цвет земли по типу участка: двор — газон, город — пашня. */
export const PARCEL_COLORS: Record<Parcel['kind'], string> = {
  yard: '#7f9c5c',
  field: '#c9ab6e',
}
