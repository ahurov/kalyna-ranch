import { useEffect, useMemo } from 'react'
import { Color, DoubleSide, Vector3 } from 'three'
import type { Season } from '../../model/daylight.ts'
import type { Site } from '../../model/index.ts'
import { useStore } from '../../state/store.ts'
import { randomStream } from '../random.ts'
import { offset, ShrubGeometry } from '../shrubs/geometry.ts'
import { terrainSampler } from '../terrain/layout.ts'

import { bed } from './front.ts'

function grow(site: Site, season: Season, november: boolean) {
  const mesh = new ShrubGeometry()
  const sample = terrainSampler(site)
  const root = (x: number, z: number) => new Vector3(x, sample(x, z).height - 0.025, z)
  for (const [x, z, height, lean, radius] of bed.stakes) {
    const foot = root(x, z)
    const head = foot.clone().add(new Vector3(lean, height + 0.025, -0.023))
    const collar = head.clone().lerp(foot, 0.045)
    mesh.stem([foot, collar], radius, radius, new Color('#534637'))
    mesh.stem([collar, head], radius, radius * 0.91, new Color('#79634c'))
  }

  const wood = randomStream(1713773)
  const foliage = randomStream(8842)
  const bark = new Color('#544539')
  const green = new Color(season === 'spring' ? '#73953e' : '#517132')
  const pale = new Color(season === 'autumn' ? '#d5ba55' : '#9da848')
  function shoot(base: Vector3, angle: number, reach: number, rise: number, cane: boolean) {
    const mid = offset(base, angle + 0.21, reach * 0.52, rise * 0.36)
    const tip = offset(base, angle, reach, rise)
    mesh.stem([base, mid, tip], cane ? 0.006 : 0.009, 0.002, bark)
    const density = { winter: 0, spring: 0.62, summer: 1, autumn: november ? (cane ? 0.2 : 0) : 0.78 }[
      season
    ]
    for (let j = 0; j < 5; j++) {
      const bud = mid.clone().lerp(tip, j / 5)
      const a = angle + 2.4 * j
      const twig = offset(bud, a, wood() * 0.13 + 0.04, rise * (0.16 + wood() * 0.3))
      mesh.stem([bud, twig], 0.003, 0.001, bark)
      for (let k = 0; k < 6; k++) {
        if (foliage() > density) continue
        const p = twig.clone().lerp(bud, k / 7)
        const size = 0.054 + foliage() * 0.057
        const color = green.clone().lerp(pale, november ? 0.83 : foliage() ** 2)
        mesh.leaf(p, a + k * 2.4, size, (foliage() - 0.58) * size, size * 0.35, color, true)
      }
    }
  }

  const trunk = root(bed.sapling[0], bed.sapling[1])
  const axis = Array.from({ length: 11 }, (_, i) => offset(trunk, i * 0.21, i * 0.009, i * 0.206))
  mesh.stem(axis, 0.028, 0.004, bark)
  for (let i = 3; i <= 9; i++) {
    shoot(axis[i], i * 2.4, 0.67 - i * 0.043, 0.39 + wood() * 0.32, false)
  }
  for (let i = 0; i < 7; i++) {
    const p = root(0.31 + wood() * 0.31, -7.79 - wood() * 0.63)
    shoot(p, i * 2.4, 0.08 + wood() * 0.24, 0.44 + wood() * 0.45, true)
  }

  const litter = randomStream(13139)
  const brown = new Color('#684d34'),
    straw = new Color('#bea359')
  for (let i = 0; i < (season === 'autumn' ? 166 : 43); i++) {
    const x = bed.x + (litter() - 0.5) * 1.88,
      z = bed.z + (litter() - 0.5) * 6.4
    const p = root(x, z)
    p.y += 0.041
    mesh.leaf(
      p,
      litter() * 6.28,
      0.047 + litter() * 0.056,
      0.003,
      0.029,
      brown.clone().lerp(straw, litter() ** 2),
    )
  }
  return mesh.finish()
}

export function FrontBed({ season, site }: { season: Season; site: Site }) {
  const november = useStore((s) => s.dateTime.slice(5, 7) === '11')
  const geometry = useMemo(() => grow(site, season, november), [site, season, november])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} castShadow receiveShadow raycast={() => null}>
      <meshStandardMaterial vertexColors side={DoubleSide} roughness={0.94} />
    </mesh>
  )
}
