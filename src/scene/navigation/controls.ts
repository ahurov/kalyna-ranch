import type { Vector3 } from 'three'
import { bindTouchGestures } from './gestures.ts'
import { useStore } from '../../state/store.ts'

type DragMode = 'look' | 'orbit' | 'pan' | 'dolly'
interface Drag {
  id: number
  mode: DragMode
  x: number
  y: number
  active: boolean
  button: number
}

interface Controls {
  interrupt(): void
  turn(dx: number, dy: number, orbit: boolean): void
  pan(dx: number, dy: number): void
  zoom(delta: number, x: number, y: number): void
  focus(x: number, y: number): void
  stop(): void
}

const axes: Record<string, [number, number, number]> = {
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

export function bindControls(element: HTMLElement, controls: Controls, invalidate: () => void) {
  const keys = new Set<string>()
  let shift = false
  let drag: Drag | null = null
  let hover: PointerEvent | null = null
  const orbit = () => useStore.getState().navigation === 'orbit'
  const touch = bindTouchGestures(element, {
    drag(dx, dy) {
      controls.interrupt()
      controls.turn(dx, dy, orbit())
    },
    transform(dx, dy, scale, x, y) {
      controls.interrupt()
      if (orbit()) controls.pan(dx, dy)
      if (scale > 0 && scale !== 1) controls.zoom(-Math.log(scale), x, y)
    },
    doubleTap: controls.focus,
  })

  function down(event: PointerEvent) {
    if (drag || event.pointerType === 'touch' || event.button > 2) return
    let mode: DragMode = 'look'
    if (orbit()) {
      if (event.button === 1 || (event.button === 0 && event.shiftKey)) mode = 'pan'
      else if (event.button === 0) mode = 'orbit'
      else if (event.altKey) mode = 'dolly'
    } else if (event.button === 1) return
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      mode,
      active: false,
      button: event.button,
    }
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    if (event.button === 1) event.preventDefault()
  }

  function move(event: PointerEvent) {
    if (event.pointerType === 'touch') return
    hover = event.target === element ? event : null
    if (!drag || drag.id !== event.pointerId) return
    // A mouse can leave the window before crossing the capture threshold.
    if (event.buttons === 0) return end(event)
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    if (!drag.active) {
      if (Math.hypot(dx, dy) <= 5) return
      drag.active = true
      element.setPointerCapture(event.pointerId)
      element.style.cursor = drag.mode === 'look' ? 'crosshair' : 'grabbing'
      controls.interrupt()
    }
    if (drag.mode === 'pan') controls.pan(dx, dy)
    else if (drag.mode === 'dolly') controls.zoom((dy - dx) * 0.004, drag.x, drag.y)
    else controls.turn(dx, dy, drag.mode === 'orbit')
    drag.x = event.clientX
    drag.y = event.clientY
  }

  function end(event?: PointerEvent) {
    if (!drag || (event && event.pointerId !== drag.id)) return
    const { id } = drag
    drag = null
    if (element.hasPointerCapture(id)) element.releasePointerCapture(id)
    element.style.cursor = ''
  }

  function wheel(event: WheelEvent) {
    event.preventDefault()
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1
    const delta = Math.max(-240, Math.min(240, event.deltaY * scale))
    if (!delta) return
    const state = useStore.getState()
    if (drag?.button === 2 && state.navigation !== 'walk') {
      state.setFlySpeed(state.flySpeed * Math.exp(-delta * 0.002))
      return
    }
    controls.zoom(delta * (event.ctrlKey ? 0.0096 : 0.0016), event.clientX, event.clientY)
  }

  function keyDown(event: KeyboardEvent) {
    const { code, target } = event
    if (event.defaultPrevented || event.isComposing) return
    if (event.metaKey || event.ctrlKey || event.altKey) {
      // Some OS shortcuts consume the corresponding movement keyup.
      keys.clear()
      shift = false
      return
    }
    if (code === 'Escape') {
      reset()
      controls.interrupt()
      return
    }
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        target.closest('input, textarea, select, [role="slider"], [role="dialog"]'))
    )
      return
    shift = event.shiftKey
    if (code === 'KeyF' && !event.repeat) {
      const rect = element.getBoundingClientRect()
      controls.focus(
        hover?.clientX ?? rect.left + rect.width / 2,
        hover?.clientY ?? rect.top + rect.height / 2,
      )
    }
    if (!Object.hasOwn(axes, code) || (axes[code][1] && useStore.getState().navigation === 'walk'))
      return
    event.preventDefault()
    if (keys.has(code) || event.repeat) return
    controls.interrupt()
    keys.add(code)
    invalidate()
  }

  function keyUp(event: KeyboardEvent) {
    shift = event.shiftKey
    if (keys.delete(event.code)) invalidate()
  }

  function reset() {
    keys.clear()
    shift = false
    end()
    touch.reset()
    controls.stop()
    const { stick, setStick } = useStore.getState()
    if (stick.x || stick.z) setStick(0, 0)
  }

  const previous = element.style.touchAction
  element.style.touchAction = 'none'
  const events = new AbortController()
  const options = { signal: events.signal }
  element.addEventListener('pointerdown', down, options)
  element.addEventListener('lostpointercapture', end, options)
  element.addEventListener('wheel', wheel, { ...options, passive: false })
  element.addEventListener('contextmenu', (e) => e.preventDefault(), options)
  element.addEventListener(
    'dblclick',
    (e) => {
      if (e.button === 0 && (e as PointerEvent).pointerType !== 'touch')
        controls.focus(e.clientX, e.clientY)
    },
    options,
  )
  window.addEventListener('pointermove', move, options)
  window.addEventListener('pointerup', end, options)
  window.addEventListener('pointercancel', end, options)
  window.addEventListener('keydown', keyDown, options)
  window.addEventListener('keyup', keyUp, options)
  function blur() {
    hover = null
    reset()
    controls.interrupt()
  }
  window.addEventListener('blur', blur, options)
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) blur()
    },
    options,
  )
  const unsubscribe = useStore.subscribe(({ stick }, prev) => {
    if (stick === prev.stick) return
    if (stick.x || stick.z) controls.interrupt()
    invalidate()
  })

  return {
    reset,
    read(axis: Vector3) {
      const { stick } = useStore.getState()
      axis.set(stick.x, 0, stick.z)
      for (const key of keys) {
        const [x, y, z] = axes[key]
        axis.x += x
        axis.y += y
        axis.z += z
      }
      return shift
    },
    dispose() {
      events.abort()
      unsubscribe()
      reset()
      touch.dispose()
      element.style.touchAction = previous
    },
  }
}
