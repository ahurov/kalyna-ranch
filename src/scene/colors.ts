import type { Parcel } from '../model/index.ts'

/** Lawn in the yard and tilled soil in the field. */
export const PARCEL_COLORS: Record<Parcel['kind'], string> = {
  yard: '#7f9c5c',
  field: '#c9ab6e',
}
