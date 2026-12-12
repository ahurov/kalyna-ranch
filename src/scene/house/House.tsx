import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { CubeCamera, DoubleSide, WebGLCubeRenderTarget } from 'three'
import type { Mesh } from 'three'
import { trimFinishes } from '../../model/trim.ts'
import { useStore } from '../../state/store.ts'
import { baseScene, type Building } from '../../model/index.ts'
import { Builder, type Finish } from './batch.ts'
import { mainWalls, veranda } from './facade.ts'
import { masonry } from './masonry.ts'
import { houseRoof, leanTo } from './roof.ts'
import { entry } from './entry.ts'

/** Sample the courtyard and garden once per lighting/design change. */
function Glazing() {
  const dateTime = useStore((s) => s.dateTime)
  const preset = useStore((s) => s.preset)
  const mode = useStore((s) => s.mode)
  const layers = useStore((s) => s.layers)
  const trim = useStore((s) => s.trim)
  const matchVeranda = useStore((s) => s.matchVeranda)
  const dirty = useRef(true)
  const camera = useMemo(() => {
    const probe = new CubeCamera(0.15, 260, new WebGLCubeRenderTarget(128))
    probe.position.set(6.95, 1.8, -1.2)
    return probe
  }, [])
  useEffect(() => () => camera.renderTarget.dispose(), [camera])
  useLayoutEffect(() => {
    dirty.current = true
  }, [dateTime, preset, mode, layers, trim, matchVeranda])
  useFrame(({ gl, scene }) => {
    if (!dirty.current || !layers.model) return
    const pane = scene.getObjectByName('house-glass') as Mesh
    pane.visible = false
    camera.update(gl, scene)
    pane.visible = true
    dirty.current = false
  })
  return (
    <meshStandardMaterial
      vertexColors
      side={DoubleSide}
      envMap={camera.renderTarget.texture}
      envMapIntensity={1.2}
      metalness={0.36}
      roughness={0.09}
    />
  )
}

function Surface({ finish, tint = '#ffffff' }: { finish: Finish; tint?: string }) {
  const maps = masonry()
  switch (finish) {
    case 'brick':
    case 'windowPaint':
    case 'windowReturn':
    case 'verandaPaint':
    case 'painted':
      return (
        <meshStandardMaterial
          vertexColors
          roughness={0.94}
          color={tint}
          map={finish === 'brick' ? maps.brick : maps.painted}
          bumpMap={maps.bump}
          bumpScale={finish === 'brick' ? 0.008 : 0.005}
        />
      )
    case 'stone':
    case 'slate':
      return (
        <meshStandardMaterial
          vertexColors
          roughness={0.91}
          map={maps.stone}
          bumpMap={maps.stone}
          bumpScale={0.002}
          side={DoubleSide}
        />
      )
    case 'glass':
      return <Glazing />
    case 'metal':
      return <meshStandardMaterial vertexColors roughness={0.49} metalness={0.24} />
    case 'windowCap':
    case 'windowBase':
    case 'trim':
      return <meshStandardMaterial color={tint} vertexColors roughness={0.74} />
  }
}

export function House({ buildings }: { buildings: Building[] }) {
  const trim = useStore((s) => (s.layers.variants ? s.trim : 'blue'))
  const matchVeranda = useStore((s) => s.matchVeranda)
  const { face, recess } = trimFinishes[trim]
  const paints: Partial<Record<Finish, string | null>> = {
    windowPaint: face,
    windowReturn: recess,
    windowCap: face,
    windowBase: recess,
    verandaPaint: matchVeranda ? face : trimFinishes.blue.face,
  }
  const house = buildings.find((b) => b.id === 'house')
  const annex = buildings.find((b) => b.id === 'annex')
  const porch = buildings.find((b) => b.id === 'porch')
  const meshes = useMemo(() => {
    const model = new Builder()
    const eave = (house?.height ?? 2.7) + baseScene.site.floorLevel
    if (house) {
      mainWalls(model, house.parts[0], eave)
      if (house.roof) houseRoof(model, house.parts[0], eave, house.roof.rise, house.roof.overhang)
    }
    if (annex) {
      const rect = annex.parts[0]
      const door = porch ? porch.parts[0].z + porch.parts[0].d / 2 : rect.z + 2.07
      veranda(model, rect, annex.height, door)
      leanTo(model, rect, annex.height, eave - 0.03)
      entry(model, rect, door, porch)
    }
    return Array.from(model.batches, ([finish, batch]) => ({ finish, geometry: batch.geometry() }))
  }, [house, annex, porch])
  return (
    <group name="house" userData={{ approx: true }}>
      {meshes.map(({ finish, geometry }) => (
        <mesh key={finish} name={`house-${finish}`} geometry={geometry} castShadow receiveShadow>
          {paints[finish] === null ? (
            <Surface key="brick" finish="brick" />
          ) : (
            <Surface finish={finish} tint={paints[finish] ?? undefined} />
          )}
        </mesh>
      ))}
    </group>
  )
}
