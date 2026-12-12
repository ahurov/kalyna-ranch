import { useFrame } from '@react-three/fiber'
import { useLayoutEffect } from 'react'
import type { PerspectiveCamera } from 'three'
import { updateMapCamera } from './mapCamera.ts'

export function MapTracker() {
  useFrame(({ camera }) => updateMapCamera(camera as PerspectiveCamera))
  useLayoutEffect(() => () => updateMapCamera(null), [])
  return null
}
