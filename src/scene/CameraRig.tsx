import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import type { PerspectiveCamera } from 'three'
import { useEffectiveDesign, useStore } from '../state/store.ts'
import { createRig } from './navigation/rig.ts'
import { createWalker } from './navigation/walk.ts'

export function CameraRig() {
  const get = useThree((s) => s.get)
  const rig = useRef<ReturnType<typeof createRig> | null>(null)
  const navigation = useStore((s) => s.navigation)
  const viewNonce = useStore((s) => s.viewNonce)
  const overlay = useStore((s) => s.mode === 'overlay')
  const layers = useStore((s) => s.layers)
  const { preset, removed } = useEffectiveDesign()
  const walker = useMemo(
    () =>
      navigation === 'walk'
        ? createWalker(
            overlay ? 'baseline' : preset,
            overlay ? [] : removed,
            layers.model,
            layers.variants,
          )
        : null,
    [navigation, overlay, preset, removed, layers.model, layers.variants],
  )

  useLayoutEffect(() => {
    const { camera, gl, scene, invalidate } = get()
    const controller = createRig(camera as PerspectiveCamera, gl.domElement, scene, invalidate)
    rig.current = controller
    return () => {
      controller.dispose()
      rig.current = null
    }
  }, [get])

  useLayoutEffect(() => {
    rig.current?.sync(walker)
  }, [walker, navigation, viewNonce, get])

  useFrame((_, delta) => rig.current?.tick(delta))
  return null
}
