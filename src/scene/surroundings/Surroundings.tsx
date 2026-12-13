import { useEffect, useMemo } from 'react'
import { DoubleSide } from 'three'
import type { Season } from '../../model/daylight.ts'
import { surfaceMap } from '../fence/surfaces.ts'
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
      trees.contacts.dispose()
      trees.stands.forEach(({ geometry }) => geometry.dispose())
    },
    [buildings, trees],
  )

  return (
    <group name="surroundings" userData={{ approx: true }}>
      <mesh geometry={buildings} castShadow receiveShadow>
        <meshLambertMaterial
          attach="material-0"
          map={surfaceMap('timber')}
          vertexColors
          side={DoubleSide}
        />
        <meshLambertMaterial attach="material-1" vertexColors side={DoubleSide} />
        <meshStandardMaterial attach="material-2" vertexColors roughness={0.69} />
      </mesh>
      {trees.stands.map(({ name, geometry, matrices, colors, near }) => (
        <instancedMesh
          key={name}
          name={name}
          args={[geometry, undefined, matrices.count]}
          instanceMatrix={matrices}
          instanceColor={colors}
          castShadow={near}
          receiveShadow={near}
        >
          <meshLambertMaterial map={atlas} vertexColors side={DoubleSide} alphaTest={0.24} />
        </instancedMesh>
      ))}
      <mesh geometry={trees.contacts}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} />
      </mesh>
    </group>
  )
}
