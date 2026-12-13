import base from './data/base.json' with { type: 'json' }
import fence from './data/zones/fence/baseline.json' with { type: 'json' }
import { distance } from './geometry.ts'
import type { LocalizedText, Vec2 } from './schema.ts'

export const yardIds = ['garden', 'pen', 'rear', 'laundry', 'wood'] as const
export type YardId = (typeof yardIds)[number]

export const yardOptions: Record<YardId, { label: LocalizedText; view: string }> = {
  garden: { label: { en: 'Front garden fence', uk: 'Огорожа палісадника' }, view: 'house' },
  pen: { label: { en: 'Poultry pen fence', uk: 'Огорожа загону для птиці' }, view: 'pen' },
  rear: { label: { en: 'Rear fence and gate', uk: 'Задня огорожа та хвіртка' }, view: 'passage' },
  laundry: { label: { en: 'Clothesline', uk: 'Мотузка для білизни' }, view: 'court' },
  wood: { label: { en: 'Firewood', uk: 'Дрова' }, view: 'court' },
}

const gateZ = fence.objects.find((object) => object.id === 'street-gate')!.path[0][1]
const yard = base.site.parcels.find((parcel) => parcel.id === 'yard')!
const boundaryZ = Math.min(...yard.boundary.map((point) => point[1]))

// Separate meshes for the orchard wicket (IMG_3782–83) and short rear mesh return.
function branch(id: YardId, a: Vec2, b: Vec2) {
  return { id, a, b, lengthM: distance(a, b), approx: true as const }
}

const [eastX, eastZ] = base.objects.find((object) => object.id === 'fence-east')!.path[1]
export const eastDivider = branch('garden', [eastX, eastZ], [0, 0.1])
export const rearReturn = branch('rear', [12.62, 4.57], [13.83, 4.57])

// Estimated from IMG_3740–47, 3755, 3762 and the rear walk in 3803.
// The plan locates the well and buildings but does not dimension the pen runs.
export function yardRuns(existing: boolean) {
  // Both street dividers start 11 cm inside the gate or proposed fence line.
  const frontZ = existing ? gateZ + 0.11 : (Math.round(boundaryZ * 100) + 11) / 100
  const runs = [
    // Group, start X and Z, end X and Z, height and infill.
    ['garden', 5.75, frontZ, 6.35, -5.1, 1.12, 'orchard'],
    ['garden', 6.35, -5.1, 6.76, -0.04, 1.19, 'moss'],
    ['pen', 11.4, frontZ, 12.22, -6.2, 1.24, 'lane'],
    ['pen', 12.22, -6.2, 12.2, -1.89, 1.42, 'silver'],
    // 20261102_144433, 144510 and 144520. The two free ends face each other
    // across the open path to Е. A low timber rail supports the poultry shelter.
    ['pen', 15.8, -3.4, 12.21, -3.7, 1.01, 'wire'],
    ['pen', 17.95, -3.5, 21.04, -2.48, 1.18, 'slack'],
    ['pen', 12.22, -5.27, 13.62, -5.15, 1.23, 'shelter'],
    ['rear', 13.83, 3.7, 13.79, 5.95, 1.19, 'mesh'],
    // IMG_3803 at 10–14 s. The gate swings into the yard between the annex and М.
    ['rear', 9.31, 11.71, 12.72, 14.24, 1.44, 'boards'],
    ['rear', 13.42, 15.15, 14.8, 16.36, 1.46, 'boards'],
    ['rear', 13.35, 14.2, 13.42, 15.15, 1.35, 'gate'],
  ] as const
  return runs.map(([id, x, z, endX, endZ, h, kind]) => ({
    id,
    x,
    z,
    endX,
    endZ,
    h,
    kind,
    approx: true as const,
    lengthM: distance([x, z], [endX, endZ]),
  }))
}

export type YardRun = ReturnType<typeof yardRuns>[number]

/** Centre lines in plan, including the short branches built separately from the main runs. */
export function yardSegments(existing: boolean) {
  const runs = yardRuns(existing).map(({ id, x, z, endX, endZ }) => branch(id, [x, z], [endX, endZ]))
  return [...runs, eastDivider, rearReturn]
}
