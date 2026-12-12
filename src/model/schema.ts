import { z } from 'zod'

/**
 * Right-handed coordinates in metres, Y up.
 * The origin is the ground-level corner facing the road farthest from the entrance.
 * +X runs along the facade toward the entrance. +Z runs away from the road.
 */

export const LocalizedText = z.object({ en: z.string().trim().min(1), uk: z.string().trim().min(1) })
export type LocalizedText = z.infer<typeof LocalizedText>

export const LAYER_IDS = ['model', 'proxy', 'utilities', 'variants', 'parcels'] as const
export type LayerId = (typeof LAYER_IDS)[number]

/** Ground coordinates [x, z]. */
export const Vec2 = z.tuple([z.number(), z.number()])
export type Vec2 = z.infer<typeof Vec2>

export const Vec3 = z.tuple([z.number(), z.number(), z.number()])
export type Vec3 = z.infer<typeof Vec3>

/** Minimum (x, z) corner, width along X and depth along Z. */
export const Rect = z.object({
  x: z.number(),
  z: z.number(),
  w: z.number().positive(),
  d: z.number().positive(),
})
export type Rect = z.infer<typeof Rect>

export const Roof = z.object({
  type: z.enum(['gable', 'dutch-gable']),
  /** Ridge height above the walls. */
  rise: z.number().positive(),
  overhang: z.number().min(0).default(0.3),
  approx: z.boolean().default(false),
})

export const Building = z.object({
  id: z.string(),
  /** Original building identifier on the property plan. */
  letter: z.string(),
  name: LocalizedText,
  kind: z.enum(['house', 'annex', 'porch', 'shed', 'cellar', 'toilet', 'shower']),
  parts: z.array(Rect).min(1),
  /** Wall height above ground. */
  height: z.number().positive(),
  /** True when the height is an estimate pending measurement. */
  heightApprox: z.boolean().default(false),
  roof: Roof.optional(),
  /** Documented footprint area in m² for checking the sum of the parts. */
  declaredArea: z.number().positive().optional(),
  /** True when position or size was estimated visually. */
  approx: z.boolean(),
})
export type Building = z.infer<typeof Building>

export const Fence = z.object({
  type: z.literal('fence'),
  id: z.string(),
  label: LocalizedText,
  path: z.array(Vec2).min(2),
  height: z.number().positive(),
  infill: z.enum(['mesh', 'picket', 'solid', 'slats']),
  color: z.string(),
  postSpacing: z.number().positive().default(2.5),
  /** Unit price per linear metre. Omit to skip the cost calculation. */
  pricePerMeter: z.number().positive().optional(),
  approx: z.boolean().default(false),
})
export type Fence = z.infer<typeof Fence>

export const SceneObject = z.discriminatedUnion('type', [Fence])
export type SceneObject = z.infer<typeof SceneObject>

export const BASELINE = 'baseline'

export const Variant = z.object({
  id: z.string(),
  label: LocalizedText,
  objects: z.array(SceneObject),
})
export type Variant = z.infer<typeof Variant>

export const Zone = z
  .object({
    id: z.string(),
    label: LocalizedText,
    variants: z.array(Variant).min(1),
  })
  .refine((zone) => zone.variants.some((v) => v.id === BASELINE), {
    message: 'Every zone needs a baseline variant',
  })
export type Zone = z.infer<typeof Zone>

export const Parcel = z.object({
  id: z.string(),
  label: LocalizedText,
  /** The yard includes the house. The field lies behind it. */
  kind: z.enum(['yard', 'field']),
  /** The property plan gives centimetres. Cadastral lengths are rounded to metres. */
  source: z.enum(['passport', 'cadastre']),
  /** Recorded area in m². */
  declaredArea: z.number().positive(),
  /** Closed outline with an implicit edge from the last point to the first. */
  boundary: z.array(Vec2).min(3),
  /** Recorded edge i runs from vertex i to the next vertex. */
  declaredEdges: z.array(z.number().positive()),
  /** Edge length tolerance in metres. */
  edgeTolerance: z.number().positive(),
  /** Ground label position. Defaults to the centroid. */
  labelAt: Vec2.optional(),
})
export type Parcel = z.infer<typeof Parcel>

export const Site = z.object({
  /** The first parcel is the yard containing the house. */
  parcels: z.array(Parcel).min(1),
  /** True when the house position within the yard was estimated from the plan. */
  boundaryApprox: z.boolean(),
  /** Degrees from +Z toward north, positive toward −X. Used for solar positioning. */
  northAngle: z.number(),
  northAngleApprox: z.boolean(),
  /** Finished floor height above Y = 0. */
  floorLevel: z.number(),
  road: z.object({ rect: Rect, approx: z.boolean() }),
  well: z.object({
    x: z.number(),
    z: z.number(),
    radius: z.number().positive(),
    height: z.number().positive(),
    depth: z.number().positive(),
    approx: z.boolean(),
  }),
})
export type Site = z.infer<typeof Site>

/** data/base.json contains the parts of the site shared by all presets. */
export const BaseFile = z.object({
  units: z.literal('m'),
  site: Site,
  buildings: z.array(Building),
  /** Existing objects outside the variant zones. */
  objects: z.array(SceneObject),
})

/** data/zones/<zone>/zone.json */
export const ZoneFile = z.object({ label: LocalizedText })

/** data/zones/<zone>/<variant>.json takes its ID from the file name. */
export const VariantFile = Variant.omit({ id: true })

/**
 * Each preset in data/presets.json maps zone IDs to variant IDs.
 * Omitted zones use their baseline variant.
 */
export const Presets = z.record(z.string(), z.record(z.string(), z.string()))

export const SceneBase = BaseFile.extend({ zones: z.array(Zone), presets: Presets })
  .superRefine((base, ctx) => {
    for (const parcel of base.site.parcels) {
      if (parcel.declaredEdges.length !== parcel.boundary.length) {
        ctx.addIssue({ code: 'custom', message: `${parcel.id} has different edge and vertex counts` })
      }
    }
    if (!(BASELINE in base.presets)) {
      ctx.addIssue({ code: 'custom', message: 'Missing baseline preset' })
    }
    for (const [presetId, selection] of Object.entries(base.presets)) {
      for (const zone of base.zones) {
        const variantId = selection[zone.id] ?? BASELINE
        if (!zone.variants.some((v) => v.id === variantId)) {
          ctx.addIssue({
            code: 'custom',
            message: `Preset ${presetId} references missing variant ${variantId} in zone ${zone.id}`,
          })
        }
      }
      for (const zoneId of Object.keys(selection)) {
        if (!base.zones.some((zone) => zone.id === zoneId)) {
          ctx.addIssue({ code: 'custom', message: `Preset ${presetId} references unknown zone ${zoneId}` })
        }
      }
    }
  })
export type SceneBase = z.infer<typeof SceneBase>

export const View = z.object({
  id: z.string(),
  label: LocalizedText,
  position: Vec3,
  target: Vec3,
  /** Optional camera roll for a viewpoint matched to a reference frame. */
  up: Vec3.optional(),
  fov: z.number().positive().default(50),
})
export type View = z.infer<typeof View>

export const Views = z.array(View).min(1)
