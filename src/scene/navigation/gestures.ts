interface TouchActions {
  drag(dx: number, dy: number): void
  transform(dx: number, dy: number, scale: number, x: number, y: number): void
  doubleTap(x: number, y: number): void
}

const TAP_SLOP = 6
const TAP_MS = 300

function distance(a: PointerEvent, b: PointerEvent) {
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
}

/** Client pixels, positive right/down. Spreading fingers gives a scale above one.
 * The canvas must use touch-action: none. */
export function bindTouchGestures(element: HTMLElement, actions: TouchActions) {
  const touches = new Map<number, PointerEvent>()
  const view = element.ownerDocument.defaultView
  let lastTap: PointerEvent | null = null
  let canTap = false

  function release(id: number) {
    touches.delete(id)
    if (element.hasPointerCapture(id)) element.releasePointerCapture(id)
  }

  function reset() {
    for (const id of touches.keys()) release(id)
    lastTap = null
    canTap = false
  }

  function down(event: PointerEvent) {
    if (event.pointerType !== 'touch') return
    event.preventDefault()
    element.setPointerCapture(event.pointerId)
    touches.set(event.pointerId, event)
    canTap = touches.size === 1
    if (!canTap) lastTap = null
  }

  function move(event: PointerEvent) {
    const previous = touches.get(event.pointerId)
    if (!previous) return
    // Keep the initial sample through small movements so slow drags accumulate.
    if (canTap && distance(previous, event) <= TAP_SLOP) return
    canTap = false
    lastTap = null
    touches.set(event.pointerId, event)
    const dx = event.clientX - previous.clientX
    const dy = event.clientY - previous.clientY
    if (dx === 0 && dy === 0) return
    if (touches.size === 1) {
      actions.drag(dx, dy)
    } else if (touches.size === 2) {
      const [a, b] = touches.values()
      const other = a === event ? b : a
      // Only one pointer changes per event. Limit zoom sensitivity at near-zero spans.
      const scale = Math.max(16, distance(a, b)) / Math.max(16, distance(previous, other))
      actions.transform(dx / 2, dy / 2, scale, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2)
    }
  }

  function up(event: PointerEvent) {
    const start = touches.get(event.pointerId)
    if (!start) return
    release(event.pointerId)
    if (!canTap || event.timeStamp - start.timeStamp > TAP_MS || distance(event, start) > TAP_SLOP) {
      lastTap = null
      return
    }
    if (lastTap && event.timeStamp - lastTap.timeStamp <= TAP_MS && distance(lastTap, event) <= 24) {
      lastTap = null
      actions.doubleTap(event.clientX, event.clientY)
    } else {
      lastTap = event
    }
  }

  function cancel(event: PointerEvent) {
    if (touches.has(event.pointerId)) reset()
  }

  const events = new AbortController()
  const options = { signal: events.signal }
  element.addEventListener('pointerdown', down, options)
  element.addEventListener('pointermove', move, options)
  element.addEventListener('pointerup', up, options)
  element.addEventListener('pointercancel', cancel, options)
  element.addEventListener('lostpointercapture', cancel, options)
  view?.addEventListener('blur', reset, options)
  return {
    reset,
    dispose() {
      events.abort()
      reset()
    },
  }
}
