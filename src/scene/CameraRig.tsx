import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { MathUtils, Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'
import { views } from '../model/index.ts'
import { useStore } from '../state/store.ts'

const FLIGHT_SECONDS = 0.9

interface Flight {
  fromPosition: Vector3
  fromTarget: Vector3
  fromFov: number
  toPosition: Vector3
  toTarget: Vector3
  toFov: number
  t: number
}

interface Controls {
  target: Vector3
  update: () => void
}

/** Ставит камеру в сохранённый ракурс: при загрузке сразу, дальше перелётом. */
export function CameraRig() {
  const viewId = useStore((s) => s.view)
  const viewNonce = useStore((s) => s.viewNonce)
  const get = useThree((s) => s.get)
  const controls = useThree((s) => s.controls) as Controls | null
  const invalidate = useThree((s) => s.invalidate)

  const flight = useRef<Flight | null>(null)
  const placed = useRef(false)

  useEffect(() => {
    const view = views.find((v) => v.id === viewId)
    if (!view || !controls) return

    const camera = get().camera as PerspectiveCamera
    const toPosition = new Vector3(...view.position)
    const toTarget = new Vector3(...view.target)

    if (placed.current) {
      flight.current = {
        fromPosition: camera.position.clone(),
        fromTarget: controls.target.clone(),
        fromFov: camera.fov,
        toPosition,
        toTarget,
        toFov: view.fov,
        t: 0,
      }
    } else {
      placed.current = true
      camera.position.copy(toPosition)
      controls.target.copy(toTarget)
      camera.fov = view.fov
      camera.updateProjectionMatrix()
      controls.update()
    }
    invalidate()
  }, [viewId, viewNonce, get, controls, invalidate])

  useFrame((state, delta) => {
    const f = flight.current
    if (!f || !controls) return
    const camera = state.camera as PerspectiveCamera

    // При frameloop="demand" первый кадр после простоя приходит с большой delta.
    f.t = Math.min(1, f.t + Math.min(delta, 0.05) / FLIGHT_SECONDS)
    const k = MathUtils.smootherstep(f.t, 0, 1)

    camera.position.lerpVectors(f.fromPosition, f.toPosition, k)
    controls.target.lerpVectors(f.fromTarget, f.toTarget, k)
    camera.fov = MathUtils.lerp(f.fromFov, f.toFov, k)
    camera.updateProjectionMatrix()
    controls.update()

    if (f.t < 1) invalidate()
    else flight.current = null
  })

  return null
}
