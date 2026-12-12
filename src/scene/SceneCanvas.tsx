import { Canvas, useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { useMemo, useRef } from 'react'
import { Mesh } from 'three'
import { seasonOf } from '../model/daylight.ts'
import { assembleScene, baseScene } from '../model/index.ts'
import { useStore } from '../state/store.ts'
import { CameraRig } from './CameraRig.tsx'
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
import { Yard } from './yard/Yard.tsx'

declare global {
  interface Window {
    /** scripts/shots.ts waits for the renderer to warm up before each screenshot. */
    __sceneReady?: boolean
  }
}

const WARMUP_FRAMES = 2
const existing = assembleScene(baseScene, 'baseline')

function FrameCounter() {
  const frames = useRef(0)
  useFrame(({ invalidate }) => {
    frames.current++
    if (frames.current < WARMUP_FRAMES) invalidate()
    else window.__sceneReady = true
  })
  return null
}

function Wheelbarrow() {
  const { scene } = useGLTF('/models/wheelbarrow.glb')
  const prop = useMemo(() => {
    const model = scene.clone()
    model.traverse((part) => {
      if (part instanceof Mesh) part.castShadow = part.receiveShadow = true
    })
    return model
  }, [scene])
  return <primitive object={prop} position={[6.82, 0, 4.05]} />
}

export function SceneCanvas() {
  const preset = useStore((s) => s.preset)
  const layers = useStore((s) => s.layers)
  const mode = useStore((s) => s.mode)
  const overlay = mode === 'overlay'
  const season = useStore((s) => seasonOf(s.dateTime))
  const bare = useStore((s) => s.dateTime.slice(5, 10) >= '11-10' && s.dateTime.slice(5, 10) < '12-01')
  const scene = useMemo(() => assembleScene(baseScene, preset), [preset])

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
        <Site site={scene.site} season={season} />
        <Surroundings season={bare ? 'winter' : season} />
        <Groundcover season={season} />
        <Trees season={bare ? 'winter' : season} />
        <Yard site={scene.site} />
        <Wheelbarrow />
        <House buildings={scene.buildings} />
        <Outbuildings buildings={scene.buildings} />
        <Utilities site={scene.site} highlight={mode === 'utilities'} />
        {(overlay ? existing : scene).objects
          .filter((o) => o.layer === 'model')
          .map((o) => (
            <Fence key={o.id} fence={o} />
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
      <PhotographicPass />
      <FrameCounter />
    </Canvas>
  )
}
