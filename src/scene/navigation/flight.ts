import { Box3, Euler, MathUtils, Ray, Vector3 } from 'three'
import type { PerspectiveCamera } from 'three'
import { indoorFloor } from '../interior/plan.ts'
import { baseScene } from '../../model/index.ts'

export interface Flight {
  /** Returns true on arrival. */
  advance(deltaSeconds: number): boolean
}

type Pose = Pick<PerspectiveCamera, 'position' | 'quaternion' | 'fov'>

// Include the entry canopy and allow for pitched roofs missing from the plan.
const roofs = baseScene.buildings.flatMap(({ parts, height, roof, kind }) => {
  const top = kind === 'porch' ? 3 : baseScene.site.floorLevel + height + (roof?.rise ?? 0.9)
  const margin = (roof?.overhang ?? 0.3) + 0.2
  return parts.map(({ x, z, w, d }) => ({
    footprint: new Box3(
      new Vector3(x - margin, 0, z - margin),
      new Vector3(x + w + margin, 0, z + d + margin),
    ),
    clearance: top + 0.8,
  }))
})

/** Find the first and last obstructed points and plan a single, level crossing. */
function crossing(start: Vector3, end: Vector3) {
  const a = start.clone().setY(0)
  const b = end.clone().setY(0)
  const distance = a.distanceTo(b)
  const direction = b.clone().sub(a).normalize()
  const forward = new Ray(a, direction)
  const backward = new Ray(b, direction.clone().negate())
  const hit = new Vector3()
  let lift = 0
  let approach = 1
  let departure = 1
  for (const { footprint, clearance } of roofs) {
    if (distance === 0 || !forward.intersectBox(footprint, hit)) continue
    const near = footprint.containsPoint(a) ? 0 : hit.distanceTo(a) / distance
    if (near > 1 || !backward.intersectBox(footprint, hit)) continue
    const far = footprint.containsPoint(b) ? 0 : hit.distanceTo(b) / distance
    const low = MathUtils.lerp(start.y, end.y, start.y < end.y ? near : 1 - far)
    if (low >= clearance) continue
    lift = Math.max(lift, clearance - low)
    approach = Math.min(approach, near)
    departure = Math.min(departure, far)
  }
  return { lift, approach, departure }
}

// Invert smoothstep so a nearby wall can shorten the horizontal part of the
// flight, leaving time to climb before crossing the eaves.
function travelTime(fraction: number) {
  return 0.5 - Math.sin(Math.asin(1 - 2 * fraction) / 3)
}

export function createFlight(
  camera: PerspectiveCamera,
  destination: Pose,
  floorAt: (x: number, z: number) => number,
  { instant = false, focus = false } = {},
): Flight | null {
  const { position, quaternion, fov } = destination
  const start = camera.position.clone()
  const startFov = camera.fov
  const distance = start.distanceTo(position)
  function arrive() {
    camera.position.copy(position)
    camera.quaternion.copy(quaternion)
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  if (
    instant ||
    // Cut directly between room views instead of crossing the roof.
    (start.y < 2.95 && indoorFloor(start.x, start.z) !== undefined) ||
    (position.y < 2.95 && indoorFloor(position.x, position.z) !== undefined) ||
    (distance === 0 && camera.quaternion.equals(quaternion) && startFov === fov) ||
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    arrive()
    return null
  }

  const from = new Euler().setFromQuaternion(camera.quaternion, 'YXZ')
  const to = new Euler().setFromQuaternion(quaternion, 'YXZ')
  const rotation = from.clone()
  const yaw = MathUtils.euclideanModulo(to.y - from.y + Math.PI, 2 * Math.PI) - Math.PI
  const turn = Math.hypot(yaw, to.x - from.x)
  const { lift, approach, departure } = focus
    ? { lift: 0, approach: 1, departure: 1 }
    : crossing(start, position)
  const duration = Math.min(1.25, 0.56 + 0.07 * Math.sqrt(distance + 2 * lift) + 0.16 * turn)
  // Reserve at least 24% of the clock to gain or lose height, even next to a wall.
  const entry = travelTime(approach)
  const exit = travelTime(departure)
  const delay = Math.max(0, 0.24 - 0.5 * entry)
  const settle = Math.max(0, 0.24 - 0.5 * exit)
  const travel = 1 - delay - settle
  const rise = Math.min(0.45, delay + travel * entry)
  const fall = Math.min(0.45, settle + travel * exit)
  let elapsed = 0

  return {
    advance(deltaSeconds) {
      elapsed += deltaSeconds
      if (elapsed >= duration) {
        arrive()
        return true
      }
      const t = elapsed / duration
      const k = MathUtils.smoothstep(t, 0, 1)
      const arc = MathUtils.smoothstep(t, 0, rise) * MathUtils.smoothstep(1 - t, 0, fall)
      const progress = MathUtils.smoothstep(t, delay, 1 - settle)
      const p = camera.position.lerpVectors(start, position, progress)
      p.y = Math.max(p.y + arc * lift, floorAt(p.x, p.z))
      // Keep the horizon level through large heading changes and look down into the crossing.
      const pitch = MathUtils.lerp(from.x, to.x, k)
      const dip = arc * Math.min(0.3, lift * 0.05) * Math.cos(pitch)
      rotation.set(pitch - dip, from.y + yaw * k, 0)
      camera.quaternion.setFromEuler(rotation)
      camera.fov = MathUtils.lerp(startFov, fov, k)
      camera.updateProjectionMatrix()
      return false
    },
  }
}
