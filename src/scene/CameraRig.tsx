import { highwayHeight } from './road/highway.ts'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Euler, MathUtils, Matrix4, Mesh, Plane, Quaternion, Raycaster, Vector2, Vector3 } from 'three'
import type { Material, Object3D, PerspectiveCamera, Ray } from 'three'
import { baseScene, views } from '../model/index.ts'
import { useStore } from '../state/store.ts'
import { terrainSampler } from './terrain/layout.ts'

// Free camera controls
//   Right drag          Look around. WASD or arrows move, Q/E descend/ascend, Shift boosts speed.
//   Right button + wheel Adjust flight speed.
//   Left drag           Orbit the point under the cursor.
//   Middle or Shift+left Pan while keeping the picked point under the cursor.
//   Wheel or Alt+right  Dolly toward or away from the picked point.
//   F or double-click   Fly to the picked point.

const FLIGHT_SECONDS = 0.9
const LOOK_RAD_PER_PX = 0.0035
const ORBIT_RAD_PER_PX = 0.006
const PITCH_LIMIT = Math.PI / 2 - 0.001
/** Keep the camera above ground. */
const MIN_HEIGHT = 0.15
const SHIFT_BOOST = 3.5
/** Rate of convergence to the requested velocity, in inverse seconds. */
const ACCELERATION = 9
/** Rate of convergence to the dolly target, in inverse seconds. */
const DOLLY_RATE = 14
const WHEEL_ZOOM = 0.0016
const WHEEL_SPEED = 0.002
const MAX_PICK_DISTANCE = 400
const FALLBACK_PICK_DISTANCE = 12

const KEY_AXES: Record<string, [number, number, number]> = {
  KeyW: [0, 0, 1],
  ArrowUp: [0, 0, 1],
  KeyS: [0, 0, -1],
  ArrowDown: [0, 0, -1],
  KeyD: [1, 0, 0],
  ArrowRight: [1, 0, 0],
  KeyA: [-1, 0, 0],
  ArrowLeft: [-1, 0, 0],
  KeyE: [0, 1, 0],
  KeyQ: [0, -1, 0],
}

interface Flight {
  fromPosition: Vector3
  fromQuaternion: Quaternion
  fromFov: number
  toPosition: Vector3
  toQuaternion: Quaternion
  toFov: number
  t: number
}

type DragMode = 'look' | 'orbit' | 'pan' | 'dolly'

interface Drag {
  mode: DragMode
  pointerId: number
  pivot: Vector3
  /** Depth of the pivot along the view direction at pointer down. */
  depth: number
}

const UP = new Vector3(0, 1, 0)
const GROUND = new Plane(UP, 0)
const lookMatrix = new Matrix4()
const euler = new Euler(0, 0, 0, 'YXZ')
const qA = new Quaternion()
const qB = new Quaternion()
const vA = new Vector3()
const vB = new Vector3()
const vC = new Vector3()

function lookQuaternion(position: Vector3, target: Vector3, up = UP): Quaternion {
  return new Quaternion().setFromRotationMatrix(lookMatrix.lookAt(position, target, up))
}

const sampleTerrain = terrainSampler(baseScene.site)
function floorAt(x: number, z: number) {
  return MIN_HEIGHT + Math.max(sampleTerrain(x, z).height, highwayHeight(x, z))
}

/** March against the height field instead of testing every triangle of the ground grid. */
function terrainDistance({ origin, direction }: Ray): number | null {
  const clearance = (t: number) =>
    origin.y +
    t * direction.y -
    sampleTerrain(origin.x + t * direction.x, origin.z + t * direction.z).height
  let distance = 0
  let gap = clearance(0)
  while (distance < MAX_PICK_DISTANCE) {
    // Take long steps above the site and half a grid cell near furrows and banks.
    let next = Math.min(MAX_PICK_DISTANCE, distance + Math.max(0.08, Math.abs(gap) * 0.5))
    const nextGap = clearance(next)
    if (gap > 0 && nextGap <= 0) {
      while (next - distance > 0.001) {
        const mid = (distance + next) / 2
        if (clearance(mid) > 0) distance = mid
        else next = mid
      }
      return next
    }
    distance = next
    gap = nextGap
  }
  return null
}

function pickVisible(scene: Object3D, raycaster: Raycaster): Vector3 | null {
  const targets: Mesh[] = []
  let ground: number | null = null
  function visit(object: Object3D, vegetation = false) {
    if (!object.visible || object.name.startsWith('parcel-') || object.name === 'groundcover') return
    if (object.name === 'terrain') {
      ground = terrainDistance(raycaster.ray)
      return
    }
    const trees = vegetation || object.name === 'trees' || object.name === 'surroundings'
    if (object instanceof Mesh && object.layers.test(raycaster.layers)) {
      // Skip leaf cards and woodland contact shadows, keeping solid branches,
      // neighbouring buildings and alpha-tested wire fences as camera targets.
      const pickable = (m: Material) => m.visible && !(trees && (m.alphaTest > 0 || m.transparent))
      const material = object.material
      if (Array.isArray(material) ? material.some(pickable) : pickable(material)) {
        targets.push(object)
      }
    }
    for (const child of object.children) visit(child, trees)
  }
  visit(scene)
  raycaster.far = ground ?? MAX_PICK_DISTANCE
  const hit = raycaster.intersectObjects(targets, false)[0]
  if (hit) return hit.point.clone()
  return ground === null ? null : raycaster.ray.at(ground, new Vector3())
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  )
}

/** Place the camera immediately on load and animate subsequent view changes. */
export function CameraRig() {
  const viewId = useStore((s) => s.view)
  const viewNonce = useStore((s) => s.viewNonce)
  const get = useThree((s) => s.get)
  const invalidate = useThree((s) => s.invalidate)

  const flight = useRef<Flight | null>(null)
  const placed = useRef(false)
  const keys = useRef(new Set<string>())
  const boost = useRef(false)
  const velocity = useRef(new Vector3())
  /** Remaining displacement from wheel input. */
  const pendingDolly = useRef(new Vector3())

  useEffect(() => {
    const view = views.find((v) => v.id === viewId)
    if (!view) return

    const camera = get().camera as PerspectiveCamera
    const toPosition = new Vector3(...view.position)
    const toQuaternion = lookQuaternion(
      toPosition,
      new Vector3(...view.target),
      view.up && new Vector3(...view.up),
    )
    velocity.current.set(0, 0, 0)
    pendingDolly.current.set(0, 0, 0)

    const alreadyThere =
      camera.position.equals(toPosition) &&
      camera.quaternion.equals(toQuaternion) &&
      camera.fov === view.fov
    if (
      placed.current &&
      !alreadyThere &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      flight.current = {
        fromPosition: camera.position.clone(),
        fromQuaternion: camera.quaternion.clone(),
        fromFov: camera.fov,
        toPosition,
        toQuaternion,
        toFov: view.fov,
        t: 0,
      }
    } else {
      placed.current = true
      flight.current = null
      camera.position.copy(toPosition)
      camera.quaternion.copy(toQuaternion)
      camera.fov = view.fov
      camera.updateProjectionMatrix()
    }
    invalidate()
  }, [viewId, viewNonce, get, invalidate])

  useEffect(() => {
    const element = get().gl.domElement
    const raycaster = new Raycaster()
    const ndc = new Vector2()
    const pointer = { x: 0, y: 0, inside: false }
    let drag: Drag | null = null
    let wheelPick: { point: Vector3; x: number; y: number; time: number } | null = null

    const camera = () => get().camera as PerspectiveCamera
    const takeOver = () => {
      flight.current = null
    }

    /** Pick visible geometry, then the ground plane, then a point along the ray. */
    const pick = (clientX: number, clientY: number): Vector3 => {
      const rect = element.getBoundingClientRect()
      ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1,
      )
      const cam = camera()
      cam.updateMatrixWorld()
      raycaster.setFromCamera(ndc, cam)
      const point = pickVisible(get().scene, raycaster)
      if (point) return point
      const ground = raycaster.ray.intersectPlane(GROUND, new Vector3())
      if (ground && ground.distanceTo(cam.position) < MAX_PICK_DISTANCE) return ground
      return raycaster.ray.at(FALLBACK_PICK_DISTANCE, new Vector3())
    }

    const look = (dx: number, dy: number) => {
      const cam = camera()
      euler.setFromQuaternion(cam.quaternion)
      euler.y -= dx * LOOK_RAD_PER_PX
      euler.x = MathUtils.clamp(euler.x - dy * LOOK_RAD_PER_PX, -PITCH_LIMIT, PITCH_LIMIT)
      euler.z = 0
      cam.quaternion.setFromEuler(euler)
    }

    const orbit = (pivot: Vector3, dx: number, dy: number) => {
      const cam = camera()
      euler.setFromQuaternion(cam.quaternion)
      const dYaw = -dx * ORBIT_RAD_PER_PX
      let pitch = MathUtils.clamp(euler.x - dy * ORBIT_RAD_PER_PX, -PITCH_LIMIT, PITCH_LIMIT)
      const right = vA.set(1, 0, 0).applyQuaternion(cam.quaternion)
      const offset = vB.copy(cam.position).sub(pivot)
      const rotated = (dPitch: number) =>
        vC
          .copy(offset)
          .applyQuaternion(qA.setFromAxisAngle(right, dPitch))
          .applyQuaternion(qB.setFromAxisAngle(UP, dYaw))
      let next = rotated(pitch - euler.x)
      if (pivot.y + next.y < floorAt(pivot.x + next.x, pivot.z + next.z) && next.y < offset.y) {
        // At ground level, allow horizontal orbit but stop downward rotation.
        pitch = euler.x
        next = rotated(0)
      }
      cam.position.copy(pivot).add(next)
      euler.set(pitch, euler.y + dYaw, 0)
      cam.quaternion.setFromEuler(euler)
    }

    const pan = (depth: number, dx: number, dy: number) => {
      const cam = camera()
      const perPixel = (2 * depth * Math.tan(MathUtils.degToRad(cam.fov) / 2)) / element.clientHeight
      cam.position
        .addScaledVector(vA.set(1, 0, 0).applyQuaternion(cam.quaternion), -dx * perPixel)
        .addScaledVector(vB.set(0, 1, 0).applyQuaternion(cam.quaternion), dy * perPixel)
      cam.position.y = Math.max(cam.position.y, floorAt(cam.position.x, cam.position.z))
    }

    /** Factors below 1 move closer. Allow the camera to pass through nearby targets. */
    const dolly = (point: Vector3, factor: number) => {
      const toPoint = vA.copy(point).sub(camera().position)
      const distance = toPoint.length()
      if (distance < 1e-4) return
      pendingDolly.current.addScaledVector(
        toPoint.divideScalar(distance),
        Math.max(distance, 1) * (1 - factor),
      )
    }

    const onPointerDown = (event: PointerEvent) => {
      if (drag) return
      let mode: DragMode
      if (event.button === 2) mode = event.altKey ? 'dolly' : 'look'
      else if (event.button === 1) mode = 'pan'
      else if (event.button === 0) mode = event.shiftKey ? 'pan' : 'orbit'
      else return

      takeOver()
      pendingDolly.current.set(0, 0, 0)
      const cam = camera()
      const pivot = mode === 'look' ? new Vector3() : pick(event.clientX, event.clientY)
      const forward = cam.getWorldDirection(vA)
      const depth = Math.max(vB.copy(pivot).sub(cam.position).dot(forward), 0.5)
      drag = { mode, pointerId: event.pointerId, pivot, depth }
      element.setPointerCapture(event.pointerId)
      element.style.cursor = mode === 'look' ? 'crosshair' : 'grabbing'
      event.preventDefault()
    }

    const onPointerMove = (event: PointerEvent) => {
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.inside = true
      if (!drag || event.pointerId !== drag.pointerId) return
      const dx = event.movementX
      const dy = event.movementY
      if (dx === 0 && dy === 0) return
      if (drag.mode === 'look') look(dx, dy)
      else if (drag.mode === 'orbit') orbit(drag.pivot, dx, dy)
      else if (drag.mode === 'pan') pan(drag.depth, dx, dy)
      else dolly(drag.pivot, Math.exp((dy - dx) * 0.004))
      invalidate()
    }

    const endDrag = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return
      if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId)
      drag = null
      element.style.cursor = ''
    }

    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1
      const delta = MathUtils.clamp(event.deltaY * scale, -240, 240)
      if (delta === 0) return

      if (drag?.mode === 'look') {
        const { flySpeed, setFlySpeed } = useStore.getState()
        setFlySpeed(flySpeed * Math.exp(-delta * WHEEL_SPEED))
        return
      }

      takeOver()
      // Reuse one target throughout a wheel gesture.
      const now = performance.now()
      if (
        !wheelPick ||
        now - wheelPick.time > 250 ||
        Math.hypot(event.clientX - wheelPick.x, event.clientY - wheelPick.y) > 4
      ) {
        wheelPick = {
          point: pick(event.clientX, event.clientY),
          x: event.clientX,
          y: event.clientY,
          time: now,
        }
      }
      wheelPick.time = now
      // Trackpad pinch gestures produce small wheel deltas with ctrlKey set.
      dolly(wheelPick.point, Math.exp(delta * WHEEL_ZOOM * (event.ctrlKey ? 6 : 1)))
      invalidate()
    }

    /** Approach the picked point without changing the viewing direction. */
    const focus = (clientX: number, clientY: number) => {
      const cam = camera()
      const point = pick(clientX, clientY)
      const distance = point.distanceTo(cam.position)
      const keep = MathUtils.clamp(distance * 0.3, 2, 40)
      if (distance <= keep) return
      const toPosition = cam.position.clone().lerp(point, 1 - keep / distance)
      toPosition.y = Math.max(toPosition.y, floorAt(toPosition.x, toPosition.z))
      pendingDolly.current.set(0, 0, 0)
      velocity.current.set(0, 0, 0)
      flight.current = {
        fromPosition: cam.position.clone(),
        fromQuaternion: cam.quaternion.clone(),
        fromFov: cam.fov,
        toPosition,
        toQuaternion: cam.quaternion.clone(),
        toFov: cam.fov,
        t: 0,
      }
      invalidate()
    }

    const onDoubleClick = (event: MouseEvent) => focus(event.clientX, event.clientY)
    const onContextMenu = (event: Event) => event.preventDefault()
    const onPointerLeave = () => {
      pointer.inside = false
    }

    const onKeyDown = (event: KeyboardEvent) => {
      boost.current = event.shiftKey
      if (isTyping(event.target) || event.metaKey || event.ctrlKey) {
        keys.current.clear()
        return
      }
      if (event.code === 'KeyF') {
        if (!event.repeat && pointer.inside) focus(pointer.x, pointer.y)
        return
      }
      if (!(event.code in KEY_AXES)) return
      event.preventDefault()
      if (keys.current.has(event.code)) return
      keys.current.add(event.code)
      takeOver()
      invalidate()
    }
    const onKeyUp = (event: KeyboardEvent) => {
      boost.current = event.shiftKey
      // Releasing one of two opposing keys can resume movement from idle.
      if (keys.current.delete(event.code) && keys.current.size > 0) invalidate()
    }
    const onBlur = () => {
      boost.current = false
      keys.current.clear()
    }

    const previousTouchAction = element.style.touchAction
    element.style.touchAction = 'none'
    element.addEventListener('pointerdown', onPointerDown)
    element.addEventListener('pointermove', onPointerMove)
    element.addEventListener('pointerup', endDrag)
    element.addEventListener('pointercancel', endDrag)
    element.addEventListener('pointerleave', onPointerLeave)
    element.addEventListener('wheel', onWheel, { passive: false })
    element.addEventListener('dblclick', onDoubleClick)
    element.addEventListener('contextmenu', onContextMenu)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      element.style.touchAction = previousTouchAction
      element.style.cursor = ''
      element.removeEventListener('pointerdown', onPointerDown)
      element.removeEventListener('pointermove', onPointerMove)
      element.removeEventListener('pointerup', endDrag)
      element.removeEventListener('pointercancel', endDrag)
      element.removeEventListener('pointerleave', onPointerLeave)
      element.removeEventListener('wheel', onWheel)
      element.removeEventListener('dblclick', onDoubleClick)
      element.removeEventListener('contextmenu', onContextMenu)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [get, invalidate])

  useFrame((state, rawDelta) => {
    const camera = state.camera as PerspectiveCamera
    // Widen the vertical field for portrait displays to keep the house in frame.
    const zoom = MathUtils.clamp(camera.aspect / 1.12, 0.48, 1)
    if (camera.zoom !== zoom) {
      camera.zoom = zoom
      camera.updateProjectionMatrix()
    }
    // On-demand rendering can give the first frame after idle a large delta.
    const delta = Math.min(rawDelta, 0.05)

    const f = flight.current
    if (f) {
      f.t = Math.min(1, f.t + delta / FLIGHT_SECONDS)
      const k = MathUtils.smootherstep(f.t, 0, 1)
      camera.position.lerpVectors(f.fromPosition, f.toPosition, k)
      camera.position.y = Math.max(camera.position.y, floorAt(camera.position.x, camera.position.z))
      camera.quaternion.slerpQuaternions(f.fromQuaternion, f.toQuaternion, k)
      camera.fov = MathUtils.lerp(f.fromFov, f.toFov, k)
      camera.updateProjectionMatrix()
      if (f.t === 1) flight.current = null
      if (f.t < 1 || keys.current.size > 0) invalidate()
      return
    }

    // Move along the view direction, keeping Q/E on the world vertical.
    let x = 0
    let y = 0
    let z = 0
    for (const code of keys.current) {
      const axis = KEY_AXES[code]
      x += axis[0]
      y += axis[1]
      z += axis[2]
    }
    const wanted = vA.set(0, 0, 0)
    if (x !== 0 || y !== 0 || z !== 0) {
      wanted
        .addScaledVector(camera.getWorldDirection(vB), z)
        .addScaledVector(vB.set(1, 0, 0).applyQuaternion(camera.quaternion), x)
        .addScaledVector(UP, y)
      if (wanted.lengthSq() > 0) {
        const { flySpeed } = useStore.getState()
        wanted.normalize().multiplyScalar(flySpeed * (boost.current ? SHIFT_BOOST : 1))
      }
    }
    const v = velocity.current
    v.lerp(wanted, 1 - Math.exp(-ACCELERATION * delta))
    if (wanted.lengthSq() === 0 && v.lengthSq() < 1e-4) v.set(0, 0, 0)
    camera.position.addScaledVector(v, delta)

    const pending = pendingDolly.current
    if (pending.lengthSq() > 1e-8) {
      const step = vB.copy(pending).multiplyScalar(1 - Math.exp(-DOLLY_RATE * delta))
      camera.position.add(step)
      pending.sub(step)
    }
    if (pending.lengthSq() <= 1e-8) pending.set(0, 0, 0)

    camera.position.y = Math.max(camera.position.y, floorAt(camera.position.x, camera.position.z))
    if (v.lengthSq() > 0 || pending.lengthSq() > 0 || wanted.lengthSq() > 0) invalidate()
  })

  return null
}
