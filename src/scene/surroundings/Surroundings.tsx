import { useEffect, useMemo } from 'react'
import { DoubleSide } from 'three'
import type { Season } from '../../model/daylight.ts'
import { neighbours } from './neighbours.ts'
import { treeAtlas, woodland } from './woodland.ts'

export function Surroundings({ season }: { season: Season }) {
  const buildings = useMemo(() => neighbours(), [])
  const trees = useMemo(() => woodland(), [])
  const atlas = useMemo(() => treeAtlas(season), [season])
  useEffect(() => () => atlas.dispose(), [atlas])
  useEffect(
    () => () => {
      buildings.dispose()
      trees.dispose()
    },
    [buildings, trees],
  )

  return (
    <group name="surroundings" userData={{ approx: true }}>
      <mesh geometry={buildings} castShadow receiveShadow>
        <meshLambertMaterial vertexColors side={DoubleSide} />
      </mesh>
      <mesh geometry={trees} castShadow receiveShadow>
        <meshLambertMaterial
          map={atlas}
          vertexColors
          side={DoubleSide}
          alphaTest={0.27}
          alphaToCoverage
        />
      </mesh>
    </group>
  )
}
