import { z } from 'zod'

/**
 * Координаты: метры, Y вверх, правая тройка.
 * Начало — угол дома со стороны дороги, дальний от входа, уровень земли.
 * +X вдоль фасадной стены к входу, +Z от дороги вглубь участка.
 */

export const LAYER_IDS = ['splat', 'model', 'proxy', 'utilities', 'variants'] as const
export type LayerId = (typeof LAYER_IDS)[number]

/** Точка на земле: [x, z]. */
export const Vec2 = z.tuple([z.number(), z.number()])
export type Vec2 = z.infer<typeof Vec2>

export const Vec3 = z.tuple([z.number(), z.number(), z.number()])
export type Vec3 = z.infer<typeof Vec3>

/** Прямоугольник на земле: минимальный угол (x, z), w вдоль X, d вдоль Z. */
export const Rect = z.object({
  x: z.number(),
  z: z.number(),
  w: z.number().positive(),
  d: z.number().positive(),
})
export type Rect = z.infer<typeof Rect>

export const Roof = z.object({
  type: z.literal('gable'),
  /** Высота конька над верхом стен. */
  rise: z.number().positive(),
  overhang: z.number().min(0).default(0.3),
  approx: z.boolean().default(false),
})

export const Building = z.object({
  id: z.string(),
  /** Литера по техпаспорту. */
  letter: z.string(),
  name: z.string(),
  kind: z.enum(['house', 'annex', 'porch', 'shed', 'cellar', 'toilet', 'shower']),
  parts: z.array(Rect).min(1),
  /** Высота коробки над землёй. */
  height: z.number().positive(),
  /** true: высота не из таблицы техпаспорта, а оценка — нужен замер. */
  heightApprox: z.boolean().default(false),
  roof: Roof.optional(),
  /** Площадь основы по техпаспорту, м² — для сверки с parts. */
  declaredArea: z.number().positive().optional(),
  /** true: положение/размер сняты со схемы на глаз, а не из размеров. */
  approx: z.boolean(),
})
export type Building = z.infer<typeof Building>

export const Fence = z.object({
  type: z.literal('fence'),
  id: z.string(),
  label: z.string(),
  path: z.array(Vec2).min(2),
  height: z.number().positive(),
  infill: z.enum(['mesh', 'picket', 'solid', 'slats']),
  color: z.string(),
  postSpacing: z.number().positive().default(2.5),
  /** Цена за погонный метр; без неё стоимость не считается. */
  pricePerMeter: z.number().positive().optional(),
  approx: z.boolean().default(false),
})
export type Fence = z.infer<typeof Fence>

export const SceneObject = z.discriminatedUnion('type', [Fence])
export type SceneObject = z.infer<typeof SceneObject>

export const ClipBox = z.object({ min: Vec3, max: Vec3 })
export type ClipBox = z.infer<typeof ClipBox>

export const BASELINE = 'baseline'

export const Variant = z.object({
  id: z.string(),
  label: z.string(),
  objects: z.array(SceneObject),
  /** Какие куски сплата скрыть при этом варианте. */
  clipBoxes: z.array(ClipBox).default([]),
})
export type Variant = z.infer<typeof Variant>

export const Zone = z
  .object({
    id: z.string(),
    label: z.string(),
    variants: z.array(Variant).min(1),
  })
  .refine((zone) => zone.variants.some((v) => v.id === BASELINE), {
    message: 'у зоны должен быть вариант baseline',
  })
export type Zone = z.infer<typeof Zone>

export const Parcel = z.object({
  id: z.string(),
  label: z.string(),
  /** yard — присадибна ділянка с домом; field — сельхозучасток (ОСГ) за ней. */
  kind: z.enum(['yard', 'field']),
  /** Откуда контур: техпаспорт (сантиметры) или кадастр (стороны округлены до метра). */
  source: z.enum(['passport', 'cadastre']),
  /** Площадь по документу, м². */
  declaredArea: z.number().positive(),
  /** Контур, замкнутый (последняя точка соединяется с первой). */
  boundary: z.array(Vec2).min(3),
  /** Длины сторон по документу: declaredEdges[i] — от boundary[i] до boundary[i+1]. */
  declaredEdges: z.array(z.number().positive()),
  /** Допуск сверки сторон, м. */
  edgeTolerance: z.number().positive(),
  /** Где рисовать подпись на земле; по умолчанию центр масс. */
  labelAt: Vec2.optional(),
})
export type Parcel = z.infer<typeof Parcel>

export const Site = z.object({
  /** Участки; первый — двор с домом. */
  parcels: z.array(Parcel).min(1),
  /** Посадка дома внутри двора снята со схемы на глаз. */
  boundaryApprox: z.boolean(),
  /** Угол от +Z до севера, градусы, плюс — в сторону −X (восток). Нужен только солнцу. */
  northAngle: z.number(),
  northAngleApprox: z.boolean(),
  /** Высота чистого пола над Y=0. */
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

/** data/base.json: то, что есть на участке и не зависит от вариантов. */
export const BaseFile = z.object({
  units: z.literal('m'),
  site: Site,
  buildings: z.array(Building),
  /** Существующие объекты вне зон (не меняются вариантами). */
  objects: z.array(SceneObject),
})

/** data/zones/<зона>/zone.json */
export const ZoneFile = z.object({ label: z.string() })

/** data/zones/<зона>/<вариант>.json — id берётся из имени файла. */
export const VariantFile = Variant.omit({ id: true })

/**
 * data/presets.json: пресет → { зона: вариант }.
 * Зоны, которых в пресете нет, остаются в baseline.
 */
export const Presets = z.record(z.string(), z.record(z.string(), z.string()))

export const SceneBase = BaseFile.extend({ zones: z.array(Zone), presets: Presets })
  .superRefine((base, ctx) => {
    for (const parcel of base.site.parcels) {
      if (parcel.declaredEdges.length !== parcel.boundary.length) {
        ctx.addIssue({ code: 'custom', message: `${parcel.id}: declaredEdges и boundary разной длины` })
      }
    }
    if (!(BASELINE in base.presets)) {
      ctx.addIssue({ code: 'custom', message: 'нет пресета baseline' })
    }
    for (const [presetId, selection] of Object.entries(base.presets)) {
      for (const zone of base.zones) {
        const variantId = selection[zone.id] ?? BASELINE
        if (!zone.variants.some((v) => v.id === variantId)) {
          ctx.addIssue({
            code: 'custom',
            message: `пресет ${presetId}: в зоне ${zone.id} нет варианта ${variantId}`,
          })
        }
      }
      for (const zoneId of Object.keys(selection)) {
        if (!base.zones.some((zone) => zone.id === zoneId)) {
          ctx.addIssue({ code: 'custom', message: `пресет ${presetId}: неизвестная зона ${zoneId}` })
        }
      }
    }
  })
export type SceneBase = z.infer<typeof SceneBase>

export const View = z.object({
  id: z.string(),
  label: z.string(),
  position: Vec3,
  target: Vec3,
  fov: z.number().positive().default(50),
})
export type View = z.infer<typeof View>

export const Views = z.array(View).min(1)
