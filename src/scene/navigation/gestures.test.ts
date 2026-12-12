import { describe, expect, it, vi } from 'vitest'
import { bindTouchGestures } from './gestures.ts'

function setup() {
  const captured = new Set<number>()
  const view = new EventTarget()
  const element = Object.assign(new EventTarget(), {
    ownerDocument: { defaultView: view },
    setPointerCapture: (id: number) => captured.add(id),
    hasPointerCapture: (id: number) => captured.has(id),
    releasePointerCapture: (id: number) => captured.delete(id),
  })
  const actions = { drag: vi.fn(), transform: vi.fn(), doubleTap: vi.fn() }
  const binding = bindTouchGestures(element as unknown as HTMLElement, actions)
  function send(
    type: string,
    pointerId: number,
    clientX = 0,
    clientY = 0,
    time = 0,
    pointerType = 'touch',
  ) {
    const event = Object.assign(new Event(type), { pointerId, clientX, clientY, pointerType })
    Object.defineProperty(event, 'timeStamp', { value: time })
    element.dispatchEvent(event)
  }
  return { send, captured, view, ...actions, ...binding }
}

describe('touch navigation', () => {
  it('accumulates small movements until dragging and leaves mouse input alone', () => {
    const { send, drag, captured } = setup()
    send('pointerdown', 0, 0, 0, 0, 'mouse')
    send('pointerdown', 1, 5, 7)
    send('pointermove', 1, 10, 7)
    expect(drag).not.toHaveBeenCalled()
    send('pointermove', 1, 12, 6)
    send('pointermove', 1, 11, 7)
    expect(drag.mock.calls).toEqual([
      [7, -1],
      [-1, 1],
    ])
    send('pointerup', 1)
    expect(captured.size).toBe(0)
  })

  it('pans and pinches around the moving midpoint and resumes drag without jumping', () => {
    const { send, transform, drag, doubleTap } = setup()
    send('pointerdown', 1, 10, 40)
    send('pointerdown', 2, 110, 40)
    send('pointermove', 2, 160, 40)
    send('pointermove', 1, 60, 40)
    expect(transform.mock.calls).toEqual([
      [25, 0, 1.5, 85, 40],
      [25, 0, 2 / 3, 110, 40],
    ])
    send('pointerup', 2)
    send('lostpointercapture', 2)
    send('pointermove', 1, 60, 45)
    expect(drag.mock.calls).toEqual([[0, 5]])
    send('pointerup', 1, 60, 45)
    send('pointerdown', 1, 60, 45)
    send('pointerup', 1, 60, 45)
    expect(doubleTap).not.toHaveBeenCalled()
  })

  it('recognises only close, short taps and excludes pinches', () => {
    const { send, doubleTap } = setup()
    function tap(x: number, time: number) {
      send('pointerdown', 1, x, 0, time)
      send('pointerup', 1, x, 0, time + 40)
    }
    tap(0, 0)
    tap(50, 100)
    tap(50, 500)
    send('pointerdown', 1, 50, 0, 550)
    send('pointerdown', 2, 70, 0, 560)
    send('pointerup', 1, 50, 0, 570)
    send('pointerup', 2, 70, 0, 580)
    tap(50, 600)
    tap(53, 720)
    expect(doubleTap.mock.calls).toEqual([[53, 0]])
  })

  it.each(['pointercancel', 'lostpointercapture', 'blur', 'reset', 'dispose'])(
    'clears all active pointers on %s',
    (cause) => {
      const { send, captured, view, drag, transform, reset, dispose } = setup()
      send('pointerdown', 1)
      send('pointerdown', 2)
      if (cause === 'blur') view.dispatchEvent(new Event('blur'))
      else if (cause === 'reset') reset()
      else if (cause === 'dispose') dispose()
      else send(cause, 1)
      expect(captured.size).toBe(0)
      send('pointermove', 2, 30)
      expect(drag).not.toHaveBeenCalled()
      expect(transform).not.toHaveBeenCalled()
      send('pointerdown', 3)
      send('pointermove', 3, 40)
      expect(drag).toHaveBeenCalledTimes(cause === 'dispose' ? 0 : 1)
    },
  )
})
