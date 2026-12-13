import { useEffect, useMemo } from 'react'
import { DoubleSide, MeshLambertMaterial, MeshStandardMaterial } from 'three'
import type { Season } from '../../model/daylight.ts'
import { useStore } from '../../state/store.ts'
import { logHouseTrees } from '../surroundings/woodland.ts'
import { apples, foliage, grow, planting } from './grow.ts'
import { barkMap, shootMap } from './textures.ts'

export function Trees({ season }: { season: Season }) {
  const groups = useMemo(() => [...planting.groups, logHouseTrees.rows].map(grow), [])
  // Keep independent bounds for camera and shadow culling, but let Three
  // draw the stands together without rebinding identical materials.
  const bark = useMemo(() => {
    const map = barkMap()
    return new MeshStandardMaterial({
      map,
      vertexColors: true,
      roughness: 1,
      bumpMap: map,
      bumpScale: 0.014,
    })
  }, [])
  const leaves = useMemo(() => shootMap(), [])
  const bare = season === 'winter'
  const shoots = useMemo(
    () =>
      new MeshLambertMaterial({
        map: leaves,
        vertexColors: true,
        side: DoubleSide,
        alphaTest: bare ? 0.16 : 0.34,
        alphaToCoverage: true,
      }),
    [leaves, bare],
  )
  // SceneCanvas uses winter branches for the late autumn walkthrough.
  const november = useStore((s) => s.dateTime.slice(5, 7) === '11')
  const crowns = useMemo(
    () => groups.map((group) => foliage(group.shoots, season, november)),
    [groups, season, november],
  )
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
      bark.map?.dispose()
      bark.dispose()
      leaves.dispose()
    },
    [groups, bark, leaves],
  )
  useEffect(() => () => shoots.dispose(), [shoots])
  useEffect(() => () => crowns.forEach((crown) => crown?.dispose()), [crowns])

  return (
    <group name="trees">
      {fruit && (
        <mesh geometry={fruit} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.55} />
        </mesh>
      )}
      {groups.map(({ wood }, index) => (
        <mesh key={wood.uuid} geometry={wood} material={bark} castShadow receiveShadow>
          <mesh geometry={crowns[index]} material={shoots} castShadow receiveShadow />
        </mesh>
      ))}
    </group>
  )
}
