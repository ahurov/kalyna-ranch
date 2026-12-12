import { useEffect, useMemo } from 'react'
import { DoubleSide } from 'three'
import type { Season } from '../../model/daylight.ts'
import { foliage, grow, planting } from './grow.ts'
import { barkMap, shootMap } from './textures.ts'

export function Trees({ season }: { season: Season }) {
  const groups = useMemo(() => planting.groups.map(grow), [])
  const bark = useMemo(() => barkMap(), [])
  const leaves = useMemo(() => shootMap(), [])
  const crowns = useMemo(() => groups.map((group) => foliage(group.shoots, season)), [groups, season])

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
      {groups.map(({ wood }, index) => (
        <mesh key={wood.uuid} geometry={wood} castShadow receiveShadow>
          <meshStandardMaterial map={bark} vertexColors roughness={1} bumpMap={bark} bumpScale={0.014} />
          {crowns[index] && (
            <mesh geometry={crowns[index]} castShadow receiveShadow>
              <meshLambertMaterial
                map={leaves}
                vertexColors
                side={DoubleSide}
                alphaTest={0.38}
                alphaToCoverage
              />
            </mesh>
          )}
        </mesh>
      ))}
    </group>
  )
}
