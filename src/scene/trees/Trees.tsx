import { useEffect, useMemo } from 'react'
import { DoubleSide } from 'three'
import type { Season } from '../../model/daylight.ts'
import { useStore } from '../../state/store.ts'
import { logHouseTrees } from '../surroundings/woodland.ts'
import { apples, foliage, grow, planting } from './grow.ts'
import { barkMap, shootMap } from './textures.ts'

export function Trees({ season }: { season: Season }) {
  const groups = useMemo(() => [...planting.groups, logHouseTrees.rows].map(grow), [])
  const bark = useMemo(() => barkMap(), [])
  const leaves = useMemo(() => shootMap(), [])
  const crowns = useMemo(() => groups.map((group) => foliage(group.shoots, season)), [groups, season])
  // SceneCanvas uses winter branches for the late autumn walkthrough.
  const november = useStore((s) => s.dateTime.slice(5, 7) === '11')
  const fruit = useMemo(
    () =>
      season === 'autumn' || november
        ? apples(
            groups.flatMap((group) => group.shoots),
            november,
          )
        : null,
    [groups, season, november],
  )
  useEffect(() => () => fruit?.dispose(), [fruit])

  useEffect(
    () => () => {
      groups.forEach((group) => group.wood.dispose())
      bark.dispose()
      leaves.dispose()
    },
    [groups, bark, leaves],
  )
  useEffect(() => () => crowns.forEach((crown) => crown?.dispose()), [crowns])

  return (
    <group name="trees">
      {fruit && (
        <mesh geometry={fruit} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.55} />
        </mesh>
      )}
      {groups.map(({ wood }, index) => (
        <mesh key={wood.uuid} geometry={wood} castShadow receiveShadow>
          <meshStandardMaterial map={bark} vertexColors roughness={1} bumpMap={bark} bumpScale={0.014} />
          {crowns[index] && (
            <mesh geometry={crowns[index]} castShadow receiveShadow>
              <meshLambertMaterial
                map={leaves}
                vertexColors
                side={DoubleSide}
                alphaTest={season === 'winter' ? 0.16 : 0.34}
                alphaToCoverage
              />
            </mesh>
          )}
        </mesh>
      ))}
    </group>
  )
}
