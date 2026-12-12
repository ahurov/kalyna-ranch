import type { PerspectiveCamera } from 'three'

type Listener = (camera: PerspectiveCamera) => void
const listeners = new Set<Listener>()
let current: PerspectiveCamera | null = null

export function updateMapCamera(camera: PerspectiveCamera | null) {
  current = camera
  if (camera) for (const listener of listeners) listener(camera)
}

// Opening the map can happen while the on-demand canvas is idle.
export function watchCamera(listener: Listener) {
  listeners.add(listener)
  if (current) listener(current)
  return () => {
    listeners.delete(listener)
  }
}

export function cameraPosition() {
  return current?.position
}
