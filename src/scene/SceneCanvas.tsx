import { OrbitControls } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { assembleScene, baseScene } from '../model/index.ts'
import { useStore } from '../state/store.ts'
import { Buildings } from './Buildings.tsx'
import { CameraRig } from './CameraRig.tsx'
import { Fence } from './Fence.tsx'
import { Site } from './Site.tsx'

declare global {
  interface Window {
    /** Счётчик отрисованных кадров: по нему scripts/shots.ts понимает, что сцена готова. */
    __frames?: number
  }
}

const WARMUP_FRAMES = 5

function FrameCounter() {
  useFrame(({ invalidate }) => {
    window.__frames = (window.__frames ?? 0) + 1
    if (window.__frames < WARMUP_FRAMES) invalidate()
  })
  return null
}

export function SceneCanvas() {
  const preset = useStore((s) => s.preset)
  const layers = useStore((s) => s.layers)
  const scene = useMemo(() => assembleScene(baseScene, preset), [preset])

  return (
    <Canvas frameloop="demand" camera={{ fov: 50, near: 0.1, far: 600, position: [0, 60, -40] }}>
      <color attach="background" args={['#cfd9e3']} />
      <ambientLight intensity={1.1} />
      <directionalLight position={[-30, 50, -25]} intensity={2.2} />

      <group name="layer-model" visible={layers.model}>
        <Site site={scene.site} />
        <Buildings buildings={scene.buildings} />
        {scene.objects
          .filter((o) => o.layer === 'model')
          .map((o) => (
            <Fence key={o.id} fence={o} />
          ))}
      </group>

      <group name="layer-variants" visible={layers.variants}>
        {scene.objects
          .filter((o) => o.layer === 'variants')
          .map((o) => (
            <Fence key={o.id} fence={o} />
          ))}
      </group>

      <OrbitControls makeDefault maxPolarAngle={Math.PI / 2 - 0.02} />
      <CameraRig />
      <FrameCounter />
    </Canvas>
  )
}
