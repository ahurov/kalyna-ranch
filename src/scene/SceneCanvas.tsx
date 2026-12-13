import { Interior } from './interior/Interior.tsx'
import { FrontBed } from './garden/FrontBed.tsx'
import { Garden } from './garden/Garden.tsx'
import { GardenProps } from './gardenprops/GardenProps.tsx'
import { Shrubs } from './shrubs/Shrubs.tsx'
import { Windfalls } from './details/Windfalls.tsx'
import { Canvas, useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Matrix4, Mesh } from 'three'
import { seasonOf } from '../model/daylight.ts'
import { assembleScene, baseScene } from '../model/index.ts'
import { useEffectiveDesign, useStore } from '../state/store.ts'
import { MapTracker } from './MapTracker.tsx'
import { CameraRig } from './CameraRig.tsx'
import { DesignPicker } from './DesignPicker.tsx'
import { Daylight } from './Daylight.tsx'
import { Fence } from './Fence.tsx'
import { Site } from './Site.tsx'
import { PhotographicPass } from './PhotographicPass.tsx'
import { ParcelGuide } from './ParcelGuide.tsx'
import { Groundcover } from './groundcover/Groundcover.tsx'
import { House } from './house/House.tsx'
import { Outbuildings } from './outbuildings/Outbuildings.tsx'
import { Surroundings } from './surroundings/Surroundings.tsx'
import { Trees } from './trees/Trees.tsx'
import { Utilities } from './utilities/Utilities.tsx'
import { Field } from './field/Field.tsx'
import { Road } from './road/Road.tsx'
import { roadSkew } from './terrain/context.ts'
import { Yard } from './yard/Yard.tsx'

declare global {
  interface Window {
    /** scripts/shots.ts waits for the renderer to warm up before each screenshot. */
    __sceneReady?: boolean
  }
}

const roadTransform = new Matrix4().makeShear(0, roadSkew, 0, 0, 0, 0)
const WARMUP_FRAMES = 2
const existing = assembleScene(baseScene, 'baseline')

function FrameCounter() {
  const frames = useRef(0)
  const viewNonce = useStore((s) => s.viewNonce)
  useLayoutEffect(() => {
    frames.current = 0
    window.__sceneReady = false
  }, [viewNonce])
  useFrame(({ invalidate }) => {
    frames.current++
    if (frames.current < WARMUP_FRAMES) invalidate()
    else window.__sceneReady = true
  })
  return null
}

// Begin fetching before the procedural scene is built.
useGLTF.preload('/models/wheelbarrow.glb')

function Wheelbarrow() {
  const { scene } = useGLTF('/models/wheelbarrow.glb')
  const prop = useMemo(() => {
    const model = scene.clone()
    model.traverse((part) => {
      if (part instanceof Mesh) part.castShadow = part.receiveShadow = true
    })
    return model
  }, [scene])
  return <primitive object={prop} position={[6.88, 0, 1.42]} />
}

export function SceneCanvas() {
  const { preset, removed } = useEffectiveDesign()
  const layers = useStore((s) => s.layers)
  const mode = useStore((s) => s.mode)
  const overlay = mode === 'overlay'
  const season = useStore((s) => seasonOf(s.dateTime))
  const bare = useStore((s) => s.dateTime.slice(5, 10) >= '11-10' && s.dateTime.slice(5, 10) < '12-01')
  const existingFront = overlay || preset === 'baseline'
  const scene = useMemo(() => assembleScene(baseScene, preset), [preset])

  const divider = removed.includes('garden') ? (overlay ? 'ghost' : 'removed') : 'existing'
  const fences = overlay ? existing.objects : scene.objects
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.5]}
      gl={{ antialias: false }}
      frameloop="demand"
      camera={{ fov: 50, near: 0.055, far: 600, position: [0, 60, -40] }}
    >
      <Daylight />

      <group name="layer-model" visible={layers.model}>
        <Wheelbarrow />
        <Site
          site={scene.site}
          season={season}
          fences={fences}
          woodpile={overlay || !removed.includes('wood')}
          lateAutumn={bare}
          pen={overlay || !removed.includes('pen')}
        />
        <Surroundings season={bare ? 'winter' : season} />
        <group matrix={roadTransform} matrixAutoUpdate={false}>
          <Road season={season} />
        </group>
        <Field season={season} />
        <FrontBed season={season} site={scene.site} />
        <Garden season={season} site={scene.site} />
        <GardenProps season={season} site={scene.site} />
        <Shrubs season={season} site={scene.site} />
        <Windfalls season={bare ? 'winter' : season} site={scene.site} bench={existingFront} />
        <Groundcover season={season} lateAutumn={bare} />
        <Trees season={bare ? 'winter' : season} />
        <Yard site={scene.site} existing={existingFront} removed={removed} overlay={overlay} />
        <Interior />
        <House buildings={scene.buildings} />
        <Outbuildings buildings={scene.buildings} />
        <Utilities site={scene.site} highlight={mode === 'utilities'} />
        {fences
          .filter((o) => o.layer === 'model')
          .map((o) => (
            <Fence key={o.id} fence={o} existingFront={existingFront} divider={divider} />
          ))}
      </group>

      <group name="layer-variants" visible={layers.variants}>
        {scene.objects
          .filter((o) => o.layer === 'variants')
          .map((o) => (
            <Fence key={o.id} fence={o} overlay={overlay} />
          ))}
      </group>

      {layers.parcels &&
        scene.site.parcels.map((parcel) => <ParcelGuide key={parcel.id} parcel={parcel} />)}
      <CameraRig />
      <MapTracker />
      <DesignPicker />
      <PhotographicPass />
      <FrameCounter />
    </Canvas>
  )
}
