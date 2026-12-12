import { useEffect, useMemo } from 'react'
import { Color, DoubleSide, Vector3 } from 'three'
import type { Season } from '../../model/daylight.ts'
import type { Site } from '../../model/index.ts'
import { useStore } from '../../state/store.ts'
import { randomStream } from '../random.ts'
import { terrainSampler } from '../terrain/layout.ts'
import { offset, ShrubGeometry } from './geometry.ts'

type Habit = 'currant' | 'rose' | 'cane'
type Plant = [
  x: number,
  z: number,
  height: number,
  spread: number,
  stems: number,
  autumnRetention: number,
  habit: Habit,
]

// IMG_3777, IMG_3780, IMG_3788 and the rear walk at 20–35 s, 53–79 s,
// 121–136 s and 164–188 s. Species and warm season growth are inferred.
const planting: { approx: true; marker: [number, number]; plants: Plant[] } = {
  approx: true,
  marker: [-6.29, 13.76],
  plants: [
    [7.37, 14.75, 1.52, 0.85, 26, 0.095, 'currant'],
    [3.1, 14.57, 0.91, 0.64, 23, 0.005, 'currant'],
    [-1.28, 13.61, 1.35, 0.86, 25, 0.04, 'currant'],

    [-6.96, 13.98, 0.56, 0.25, 13, 0.68, 'rose'],
    [-7.29, 13.14, 0.53, 0.21, 8, 0.73, 'rose'],
    [-6.89, 12.78, 0.44, 0.18, 6, 0.72, 'rose'],
    [-10.31, 13.24, 0.72, 0.33, 10, 0.42, 'rose'],
    [-10.18, 14.04, 0.48, 0.17, 4, 0.32, 'rose'],
    [-10.59, 16.56, 0.53, 0.19, 6, 0.43, 'rose'],
    [-10.76, 19.53, 0.41, 0.18, 5, 0.23, 'rose'],

    // Low broken line along the far edge of the darker plot.
    [-3.92, 35.24, 0.83, 0.47, 15, 0.046, 'currant'],
    [-4.72, 34.78, 0.98, 0.58, 19, 0.052, 'currant'],
    [-5.06, 33.33, 0.69, 0.44, 12, 0.02, 'currant'],
    [-6.26, 34.04, 0.94, 0.48, 14, 0.028, 'currant'],
    [-5.99, 32.6, 0.96, 0.55, 16, 0.036, 'currant'],
    [-7.14, 31.93, 0.82, 0.48, 13, 0.02, 'currant'],
    [-8.54, 30.38, 0.72, 0.44, 12, 0.014, 'currant'],
    [-9.12, 29.8, 0.6, 0.33, 10, 0.018, 'currant'],

    // Narrow strip running from the pole towards the compost.
    [13.98, 23.59, 1.14, 0.36, 7, 0.22, 'cane'],
    [14.07, 22.79, 1.33, 0.39, 9, 0.46, 'cane'],
    [14.26, 21.95, 1.17, 0.35, 8, 0.33, 'cane'],
    [14.3, 21.17, 1.24, 0.38, 8, 0.53, 'cane'],
    [14.23, 20.48, 0.85, 0.29, 5, 0.4, 'cane'],
    [14.04, 19.83, 0.72, 0.23, 3, 0.45, 'cane'],
    [14.8, 23.45, 1.24, 0.46, 6, 0.45, 'cane'],
    [14.87, 22.32, 1.32, 0.44, 5, 0.3, 'cane'],
    [14.79, 21.66, 1.08, 0.32, 4, 0.18, 'cane'],
    [15.5, 21.92, 1.02, 0.37, 4, 0.21, 'cane'],
    [16.21, 21.65, 0.81, 0.28, 3, 0.13, 'cane'],
  ],
}

function grow(site: Site, season: Season, november: boolean) {
  const bed = new ShrubGeometry()
  const sample = terrainSampler(site)
  function root(x: number, z: number) {
    return new Vector3(x, sample(x, z).height - 0.036, z)
  }

  function plant([x, z, height, spread, stems, retention, habit]: Plant) {
    const base = root(x, z)
    const seed = Math.round(17329 * x + 3741 * z)
    const wood = randomStream(seed)
    const leaves = randomStream(seed + 570)
    const buds = randomStream(seed + 904)
    const shoots = randomStream(seed + 511)
    const flowers = randomStream(seed + 892)
    const cane = habit === 'cane'
    const rose = habit === 'rose'
    const autumn = november ? retention : Math.min(0.95, retention + (rose ? 0.12 : cane ? 0.25 : 0.28))
    const density = { winter: 0, spring: 0.65, summer: 0.98, autumn }[season]
    const leafSize = (rose ? 0.05 : cane ? 0.098 : 0.082) * (season === 'spring' ? 0.79 : 1)
    const green = new Color(rose ? '#365633' : season === 'spring' ? '#729336' : '#4b732f')
    const pale = new Color(rose ? '#799555' : '#a0b253')
    if (season === 'autumn' && !rose) {
      green.set(november ? '#93913d' : cane ? '#537238' : '#787735')
      pale.set(november ? '#e3cb61' : '#c7b54e')
      const litter = randomStream(seed + 431)
      for (let i = 0; i < stems * (november ? 5 : 3); i++) {
        const p = offset(base, litter() * Math.PI * 2, spread * (0.27 + litter() * 1.3), 0)
        p.y = sample(p.x, p.z).height + 0.006
        const ochre = pale.clone().lerp(new Color('#735136'), litter())
        const span = 0.043 + 0.041 * litter()
        bed.leaf(p, litter() * Math.PI * 2, span, 0.002, span * 0.37, ochre)
      }
    }

    function cluster(p: Vector3, direction: number, vigor = 1) {
      if (buds() >= density * vigor) return
      const color = green.clone().lerp(pale, leaves() ** 2)
      const pitch = leaves() - 0.68
      const tip = rose ? offset(p, direction, 0.031, pitch * 0.023) : p
      if (rose) bed.stem([p, tip], 0.0015, 0.001, green)
      for (let j = 0; j < 3; j++) {
        const a = direction + (j - 1) * (0.82 + leaves() * 0.56)
        const length = leafSize * (0.69 + leaves() * 0.58) * (j === 1 ? 1.1 : 0.89)
        const rise = length * (pitch + leaves() * 0.8 - 0.41)
        bed.leaf(
          j === 1 ? tip : p,
          a,
          length,
          rise,
          length * (rose ? 0.33 : 0.41),
          color.clone().multiplyScalar(0.78 + leaves() * 0.37),
          rose || cane,
        )
      }
    }

    for (let i = 0; i < stems; i++) {
      const angle = i * 2.4 + wood() * 0.61
      const outward = Math.sqrt(wood())
      const reach = outward * spread
      const rise = height * (0.76 + wood() * 0.44 - outward ** 3 * (cane ? 0.24 : 0.51))
      const radius = (cane ? 0.006 : rose ? 0.006 : 0.013) * (0.68 + wood() * 0.63)
      const bark = new Color(rose ? '#545133' : cane ? '#684635' : '#51443a').multiplyScalar(
        0.57 + wood() * 1.07,
      )
      const foot = cane ? 0.63 : 0.17
      const path = [offset(base, angle, reach * foot, 0)]
      const sweep = (wood() - 0.5) * (cane ? 1.7 : 1.26)
      const curve = (shoots() - 0.38) * 0.45
      const segments = rose ? 5 : 7
      for (let j = 1; j <= segments; j++) {
        const t = j / segments
        const arc = Math.sin(Math.PI * t)
        const bend = angle + t * sweep + curve * arc + (wood() - 0.5) * 0.18
        const run = foot + (1 - foot) * t + arc * curve * 0.47
        path.push(offset(base, bend, reach * run, rise * t + reach * arc * 0.12))
      }
      bed.stem(path, radius, 0.002, bark)

      // Short pruned wood and crossing, low lateral branches visible against
      // the ground beneath the three bushes immediately behind the house.
      if (habit === 'currant' && z < 16) {
        const a = angle + 1.8 * shoots() - 0.9
        const cut = shoots() < 0.34
        const length = spread * (cut ? 0.17 : 0.36 + shoots() * 0.42)
        const knee = offset(path[1], a, length * 0.44, length * 0.11)
        const tip = offset(knee, a + shoots() - 0.5, length * 0.57, length * (0.15 + shoots() * 0.54))
        bed.stem([path[1], knee, tip], radius * 0.82, cut ? 0.006 : 0.002, bark)
        if (!cut) {
          cluster(tip, a)
          for (let k = 0; k < 3; k++) {
            const node = knee.clone().lerp(tip, k * 0.37)
            const side = a + (k % 2 ? 1 : -1) * (0.74 + shoots())
            const fork = offset(node, side, length * 0.34, length * (shoots() - 0.17) * 0.58)
            bed.stem([node, fork], 0.0036, 0.0011, bark)
            cluster(fork, side)
          }
        }
      }

      // Side shoots follow alternate buds. Older wood is bare near the root.
      for (let j = cane ? 4 : 2; j <= segments; j++) {
        const a = angle + (j % 2 ? 1 : -1) * (0.52 + wood() * 1.34)
        const vigor = j < segments - 1 ? 0.78 : 1.23
        cluster(path[j], a, vigor)
        if (j === segments || wood() < 0.21) continue
        const length = height * (0.1 + wood() * 0.13)
        const lift = length * (wood() + 0.15)
        const elbow = offset(path[j], a, length * 0.49, lift * (shoots() - 0.12))
        const end = offset(elbow, a + wood() - 0.5, length * 0.46, lift * (shoots() + 0.08))
        bed.stem([path[j], elbow, end], radius * 0.44, 0.0014, bark)
        cluster(elbow, a)
        cluster(end, a + 0.41)
        if (habit === 'currant' && wood() < 0.65) {
          const fork = offset(elbow, a + 1.56, length * 0.45, length * (0.1 + shoots() * 0.63))
          bed.stem([elbow, fork], 0.0029, 0.0012, bark)
          cluster(fork, a + 1.56)
        }
      }

      if (rose && (season === 'summer' || season === 'autumn')) {
        const spray = x > -8 && z > 13.5
        const chance = season === 'summer' ? 0.91 : spray ? 0.81 : 0.32
        if (flowers() < chance || (i === 0 && stems > 5)) {
          const pink = new Color(spray ? '#bd3678' : '#870e43').lerp(
            new Color(spray ? '#f68dc5' : '#cf236e'),
            flowers(),
          )
          const size = 0.024 + 0.017 * flowers()
          bed.rose(path[segments], angle, size, pink)
          if (flowers() < (spray ? 0.65 : 0.32)) {
            const bud = offset(path[segments], angle + 1.64, size * 1.73, size * (flowers() - 0.6))
            bed.stem([path[segments - 1], bud], 0.0023, 0.0016, bark)
            bed.rose(bud, angle + 1.64, size * 0.66, pink)
          }
        }
      }
    }
  }

  for (const p of planting.plants) plant(p)
  bed.marker(root(...planting.marker))

  // The gaps either side of the marker are filled with clipped brown canes.
  const dry = randomStream(1214)
  for (const [x, z] of [
    [-6.14, 14.14],
    [-6.5, 13.56],
    [-6.72, 13.32],
    [-6.04, 14.53],
  ]) {
    for (let i = 0; i < 6; i++) {
      const a = dry() * Math.PI * 2
      const p = root(x + dry() * 0.14, z + dry() * 0.13)
      const length = 0.17 + dry() * 0.39
      const stalk = new Color('#6f5740').lerp(new Color('#b3a387'), dry())
      const bend = offset(p, a, 0.044, length * 0.58)
      const end = offset(bend, a + dry(), 0.047, length * 0.42)
      bed.stem([p, bend, end], 0.0052, 0.002, stalk)
      bed.stem([bend, offset(bend, a + 2, 0.06, 0.07)], 0.0023, 0.001, stalk)
      if (dry() < (november ? 0.17 : 0.64) && season !== 'winter') {
        const color = new Color(season === 'autumn' ? '#ac953f' : '#597634')
        bed.leaf(end, a, 0.057, -0.023, 0.021, color, true)
        bed.leaf(end, a + 2.65, 0.052, 0.008, 0.021, color, true)
      }
    }
  }

  // Two staggered rows of separately rooted yellowing canes and a marker.
  const random = randomStream(3780)
  for (const z of [9.41, 10.66]) {
    for (let i = 0; i < 7; i++) {
      const x = (z < 10 ? -7.18 : -6.89) - i * 0.61 + 0.12 * random()
      plant([x, z + random() * 0.32, 0.58 + random() * 0.35, 0.2, 3, 0.58, 'cane'])
    }
  }
  const stake = root(-7.45, 10.15)
  bed.stem([stake, offset(stake, 0.9, 0.04, 0.82)], 0.023, 0.019, new Color('#91816b'))
  return bed.finish()
}

export function Shrubs({ season, site }: { season: Season; site: Site }) {
  const november = useStore((s) => s.dateTime.slice(5, 7) === '11')
  const geometry = useMemo(() => grow(site, season, november), [site, season, november])
  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <mesh name="shrubs" geometry={geometry} castShadow receiveShadow raycast={() => null}>
      <meshLambertMaterial vertexColors side={DoubleSide} />
    </mesh>
  )
}
