import { Euler, MathUtils, Matrix4, Quaternion, Vector2, Vector3 } from 'three'
import type { Object3D, PerspectiveCamera } from 'three'
import { views } from '../../model/index.ts'
import { useStore } from '../../state/store.ts'
import { bindControls } from './controls.ts'
import { createFlight, type Flight } from './flight.ts'
import { createPicker, floorAt } from './pick.ts'
import type { createWalker } from './walk.ts'

type Walker = ReturnType<typeof createWalker>
const UP = new Vector3(0, 1, 0)
const LIMIT = Math.PI / 2 - 0.001
const MIN_RADIUS = 0.4
const MAX_RADIUS = 340
const elevated = (p: Vector3) => p.y > floorAt(p.x, p.z) + 8

function aim(position: Vector3, target: Vector3, up = UP) {
  return new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(position, target, up))
}

/** One owner for camera updates and input. The saved target is represented by
 * its depth on the optical axis, so panning naturally moves it with the eye. */
export function createRig(
  camera: PerspectiveCamera,
  element: HTMLElement,
  scene: Object3D,
  invalidate: () => void,
) {
  const pick = createPicker(element, camera, scene)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const eye = camera.position
  const angles = new Euler(0, 0, 0, 'YXZ')
  const axis = new Vector3()
  const forward = new Vector3()
  const right = new Vector3()
  const step = new Vector3()
  const velocity = new Vector3()
  const dolly = new Vector3()
  const orbitTail = new Vector2()
  let radius = 10
  let flight: Flight | null = null
  let walker: Walker | null = null
  let approach: Vector3 | null = null
  let wheel: { x: number; y: number; time: number; point: Vector3 } | null = null
  let lastView = -1
  let lastMode = ''

  function ground(position: Vector3) {
    if (walker) {
      const { x, y, z } = walker.place(position.x, position.z)
      position.set(x, y, z)
    } else {
      position.y = Math.max(position.y, floorAt(position.x, position.z))
    }
  }

  function interrupt() {
    if (flight) {
      flight = null
      ground(eye)
      invalidate()
    }
    approach = null
  }

  function stop() {
    approach = null
    wheel = null
    velocity.setScalar(0)
    dolly.setScalar(0)
    orbitTail.setScalar(0)
  }

  function travel(
    position: Vector3,
    target: Vector3,
    fov: number,
    instant: boolean,
    focus = false,
    up = UP,
  ) {
    radius = Math.max(MIN_RADIUS, position.distanceTo(target))
    const quaternion = aim(position, target, up)
    flight = createFlight(camera, { position, quaternion, fov }, floorAt, { instant, focus })
    invalidate()
  }

  function sync(nextWalker: Walker | null) {
    walker = nextWalker
    const { viewNonce, view, navigation, setNavigation } = useStore.getState()
    const initial = lastView < 0
    const selected = lastView !== viewNonce
    const changed = navigation !== lastMode
    // A comparison can put a fence back under the viewer. Resolve collisions
    // on the next step so both designs have exactly the same framing.
    if (!selected && !changed) return
    lastMode = navigation
    lastView = viewNonce
    inputs.reset()
    flight = null
    if (!selected && walker && elevated(eye)) {
      useStore.getState().setView('court')
      return
    }
    if (selected) {
      const saved = views.find((v) => v.id === view)!
      const position = new Vector3(...saved.position)
      const target = new Vector3(...saved.target)
      if (walker && elevated(position)) {
        walker = null
        lastMode = 'orbit'
        setNavigation('orbit')
      }
      if (walker) ground(position)
      travel(position, target, saved.fov, initial, false, saved.up && new Vector3(...saved.up))
    } else if (walker) {
      const position = eye.clone()
      ground(position)
      angles.setFromQuaternion(camera.quaternion)
      angles.x = MathUtils.clamp(angles.x, -0.65, 0.65)
      const target = new Vector3(0, 0, -radius).applyEuler(angles).add(position)
      travel(position, target, camera.fov, false)
    } else if (navigation === 'orbit') {
      const rect = element.getBoundingClientRect()
      const point = pick(rect.left + rect.width / 2, rect.top + rect.height / 2)
      radius = MathUtils.clamp(point?.distanceTo(eye) ?? 10, MIN_RADIUS, MAX_RADIUS)
    }
  }

  function rotate(dx: number, dy: number, orbit: boolean) {
    angles.setFromQuaternion(camera.quaternion)
    const speed = orbit ? 0.005 : 0.0034
    angles.y -= dx * speed
    angles.x = MathUtils.clamp(angles.x - dy * speed, -LIMIT, LIMIT)
    angles.z = 0
    if (orbit) {
      const pivot = step.copy(eye).addScaledVector(camera.getWorldDirection(forward), radius)
      // Limit pitch against the ground at the new azimuth without moving the pivot.
      for (let i = 0; i < 3; i++) {
        eye.set(0, 0, radius).applyEuler(angles).add(pivot)
        const floor = floorAt(eye.x, eye.z)
        if (eye.y >= floor - 0.0001) break
        angles.x = Math.asin(MathUtils.clamp((pivot.y - floor) / radius, -1, 1))
      }
      ground(eye)
    }
    camera.quaternion.setFromEuler(angles)
  }

  function turn(dx: number, dy: number, orbit: boolean) {
    wheel = null
    dolly.setScalar(0)
    if (orbit && !reduced.matches) {
      orbitTail.x += dx * 0.32
      orbitTail.y += dy * 0.32
      rotate(dx * 0.68, dy * 0.68, true)
    } else {
      orbitTail.setScalar(0)
      rotate(dx, dy, orbit)
    }
    invalidate()
  }

  function pan(dx: number, dy: number) {
    const size = 2 * radius * Math.tan(MathUtils.degToRad(camera.getEffectiveFOV()) / 2)
    eye.add(
      step
        .set(-dx, dy, 0)
        .applyQuaternion(camera.quaternion)
        .multiplyScalar(size / element.clientHeight),
    )
    ground(eye)
    invalidate()
  }

  function zoom(delta: number, x: number, y: number) {
    interrupt()
    const { navigation, flySpeed } = useStore.getState()
    if (navigation === 'orbit') {
      const time = performance.now()
      if (!wheel || time - wheel.time > 250 || Math.hypot(x - wheel.x, y - wheel.y) > 24) {
        camera.getWorldDirection(forward)
        const point = pick(x, y) ?? forward.clone().multiplyScalar(radius).add(eye)
        // Keep grazing rays near the horizon from pulling an eye-level camera
        // across the property on the first scroll tick.
        const offset = step.copy(point).sub(eye)
        const depth = offset.dot(forward)
        const limit = Math.max(6, radius * 2)
        if (depth > limit) point.copy(eye).addScaledVector(offset, limit / depth)
        wheel = { point, x, y, time }
      }
      wheel.time = time
      // Include unapplied motion when scaling a burst of trackpad deltas.
      const ray = step.copy(wheel.point).sub(eye).sub(dolly)
      const depth = ray.dot(camera.getWorldDirection(forward))
      const end = MathUtils.clamp(
        depth * Math.exp(delta),
        Math.min(depth, MIN_RADIUS),
        Math.max(MAX_RADIUS, depth),
      )
      if (depth > 0.001) {
        radius = depth + dolly.dot(forward)
        dolly.addScaledVector(ray, 1 - end / depth)
      }
    } else {
      camera.getWorldDirection(forward)
      if (walker) forward.setY(0).normalize()
      dolly.addScaledVector(forward, -delta * (walker ? 3.6 : flySpeed))
      dolly.clampLength(0, walker ? 3 : flySpeed * 1.5)
    }
    invalidate()
  }

  function focus(x: number, y: number) {
    const point = pick(x, y)
    if (!point) return
    inputs.reset()
    interrupt()
    if (walker) {
      approach = point
      invalidate()
      return
    }
    const distance = eye.distanceTo(point)
    const keep = Math.min(distance, MathUtils.clamp(distance * 0.4, 1.6, 40))
    if (distance < MIN_RADIUS) return
    const position = point.clone().lerp(eye, keep / distance)
    ground(position)
    travel(position, point, camera.fov, false, true)
  }

  const inputs = bindControls(element, { interrupt, turn, pan, zoom, focus, stop }, invalidate)

  function tick(rawDelta: number) {
    const zoom = MathUtils.clamp(camera.aspect / 1.12, 0.48, 1)
    if (camera.zoom !== zoom) {
      camera.zoom = zoom
      camera.updateProjectionMatrix()
    }
    const dt = Math.min(rawDelta, 0.05)
    if (flight) {
      if (flight.advance(dt)) flight = null
      else invalidate()
      return
    }
    if (orbitTail.lengthSq()) {
      const fraction = orbitTail.lengthSq() < 0.01 ? 1 : 1 - Math.exp(-30 * dt)
      rotate(orbitTail.x * fraction, orbitTail.y * fraction, true)
      orbitTail.multiplyScalar(1 - fraction)
    }

    const boost = inputs.read(axis)
    const { flySpeed, navigation } = useStore.getState()
    const speed = walker ? (boost ? 3.8 : 1.65) : flySpeed * (boost ? 3.5 : 1)
    camera.getWorldDirection(forward)
    if (walker) forward.setY(0).normalize()
    right.set(1, 0, 0).applyQuaternion(camera.quaternion)
    step.copy(forward).multiplyScalar(axis.z).addScaledVector(right, axis.x).addScaledVector(UP, axis.y)
    step.clampLength(0, 1).multiplyScalar(speed)
    const ease = reduced.matches ? 1 : 1 - Math.exp(-15 * dt)
    velocity.lerp(step, ease)
    if (!step.lengthSq() && velocity.lengthSq() < 0.0001) velocity.setScalar(0)
    step.copy(velocity).multiplyScalar(dt)
    const fraction = dolly.lengthSq() < 1e-7 ? 1 : ease
    if (navigation === 'orbit') radius = Math.max(MIN_RADIUS, radius - dolly.dot(forward) * fraction)
    step.addScaledVector(dolly, fraction)
    dolly.multiplyScalar(1 - fraction)
    if (walker && approach) {
      step.copy(approach).sub(eye).setY(0)
      const distance = step.length()
      if (distance <= 0.551) approach = null
      const stride = Math.max(0, distance - 0.55)
      step.setLength(reduced.matches ? stride : Math.min(stride, dt * Math.min(3.3, 5 * stride + 0.2)))
    }
    if (step.lengthSq()) {
      if (walker) {
        const { x, y, z } = walker.move(eye.x, eye.z, step.x, step.z)
        // End an automatic approach once a wall prevents further progress.
        const progress = (x - eye.x) * step.x + (z - eye.z) * step.z
        if (reduced.matches || progress < 0.01 * step.lengthSq()) approach = null
        eye.set(x, y, z)
      } else {
        eye.add(step)
        ground(eye)
      }
    }
    if (velocity.lengthSq() || dolly.lengthSq() || orbitTail.lengthSq() || approach) invalidate()
  }

  return { sync, tick, dispose: inputs.dispose }
}
