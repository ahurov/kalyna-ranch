import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { views } from '../../model/index.ts'
import { useStore } from '../../state/store.ts'
import { createRig } from './rig.ts'
import { createWalker } from './walk.ts'

const initial = useStore.getState()
let dispose: () => void

afterEach(() => {
  dispose()
  useStore.setState(initial)
  vi.unstubAllGlobals()
})

function setup(view: string) {
  const win = Object.assign(new EventTarget(), { matchMedia: () => ({ matches: false }) })
  vi.stubGlobal('window', win)
  vi.stubGlobal('document', new EventTarget())
  vi.stubGlobal('HTMLElement', class extends EventTarget {})
  const canvas = Object.assign(new EventTarget(), {
    ownerDocument: { defaultView: win },
    style: {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 600 }),
    setPointerCapture: vi.fn(),
    hasPointerCapture: () => false,
  })
  initial.setView(view)
  const camera = new PerspectiveCamera(50, 1000 / 600)
  const invalidate = vi.fn()
  const rig = createRig(camera, canvas as unknown as HTMLElement, new Scene(), invalidate)
  dispose = rig.dispose
  rig.sync(null)
  function settle() {
    for (let i = 0; i < 150; i++) {
      invalidate.mockClear()
      rig.tick(1 / 60)
      if (!invalidate.mock.calls.length) return
    }
    throw new Error('Camera failed to return to idle')
  }
  function pointer(type: string, clientX: number, clientY: number) {
    const event = Object.assign(new Event(type), {
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      clientX,
      clientY,
    })
    const recipient = type === 'pointerdown' ? canvas : win
    recipient.dispatchEvent(event)
  }
  return { camera, canvas, pointer, settle, rig, win }
}

describe('camera navigation', () => {
  it('leaves clicks alone and keeps the saved target centered through successive drags', () => {
    const { camera, pointer, settle, canvas } = setup('yard')
    const saved = views.find((v) => v.id === 'yard')!
    const target = new Vector3(...saved.target)
    const start = camera.position.clone()
    for (let i = 0; i < 3; i++) {
      pointer('pointerdown', 200, 200)
      pointer('pointermove', 203, 204)
      expect(canvas.setPointerCapture).toHaveBeenCalledTimes(i)
      pointer('pointermove', 270, 230)
      pointer('pointerup', 270, 230)
      settle()
      expect(camera.position.distanceTo(start)).toBeGreaterThan(1)
      const pivot = camera
        .getWorldDirection(new Vector3())
        .multiplyScalar(start.distanceTo(target))
        .add(camera.position)
      expect(pivot.distanceTo(target)).toBeLessThan(1e-6)
    }
  })

  it('cancels motion on blur and resets to the same saved view on demand', () => {
    const { camera, rig, win, settle } = setup('house')
    const start = camera.position.clone()
    initial.setStick(0, 1)
    rig.tick(1 / 30)
    expect(camera.position.distanceTo(start)).toBeGreaterThan(0)
    win.dispatchEvent(new Event('blur'))
    const stopped = camera.position.clone()
    settle()
    expect(camera.position.equals(stopped)).toBe(true)
    initial.setView('house')
    rig.sync(null)
    settle()
    expect(camera.position.equals(start)).toBe(true)
  })

  it('holds the camera still while comparing a fence at the current position', () => {
    const { camera, rig, settle } = setup('house')
    initial.setNavigation('walk')
    rig.sync(createWalker('baseline', ['garden'], true))
    settle()
    const start = camera.position.set(6.35, 1.62, -5.1).clone()
    rig.sync(createWalker('baseline', [], true))
    settle()
    expect(camera.position.equals(start)).toBe(true)
  })

  it('stops a trip to another saved view on Escape', () => {
    const { camera, rig, win, settle } = setup('house')
    initial.setView('top')
    rig.sync(null)
    for (let i = 0; i < 15; i++) rig.tick(1 / 30)
    win.dispatchEvent(Object.assign(new Event('keydown'), { code: 'Escape' }))
    const stopped = camera.position.clone()
    settle()
    expect(camera.position.equals(stopped)).toBe(true)
    expect(camera.position.y).toBeLessThan(194)
  })

  it('enters the courtyard from above and leaves Walk for an aerial shot', () => {
    const { camera, rig, settle } = setup('top')
    const walker = createWalker('baseline', [], true)
    initial.setNavigation('walk')
    rig.sync(walker)
    expect(useStore.getState().view).toBe('court')
    rig.sync(walker)
    settle()
    expect(camera.position.y).toBeLessThan(2)
    initial.setView('top')
    rig.sync(walker)
    expect(useStore.getState().navigation).toBe('orbit')
    rig.sync(null)
    settle()
    expect(camera.position.y).toBe(194)
  })

  it('looks from a fixed position in Fly and restricts vertical movement in Walk', () => {
    const { camera, pointer, rig, win, settle } = setup('court')
    initial.setNavigation('fly')
    rig.sync(null)
    const start = camera.position.clone()
    const direction = camera.getWorldDirection(new Vector3())
    pointer('pointerdown', 200, 200)
    pointer('pointermove', 320, 220)
    pointer('pointerup', 320, 220)
    settle()
    expect(camera.position.equals(start)).toBe(true)
    expect(camera.getWorldDirection(new Vector3()).dot(direction)).toBeLessThan(0.99)
    const rise = () => win.dispatchEvent(Object.assign(new Event('keydown'), { code: 'KeyE' }))
    rise()
    rig.tick(1 / 30)
    expect(camera.position.y).toBeGreaterThan(start.y)
    initial.setNavigation('walk')
    rig.sync(createWalker('baseline', [], true))
    settle()
    const grounded = camera.position.clone()
    rise()
    settle()
    expect(camera.position.equals(grounded)).toBe(true)
  })

  it('dollies to the cursor without losing the projected ground point', () => {
    const { camera, canvas, settle } = setup('yard')
    const underPointer = () => {
      camera.updateMatrixWorld()
      const ray = new Vector3(0.2, -0.2, 0).unproject(camera).sub(camera.position)
      return ray.multiplyScalar(-camera.position.y / ray.y).add(camera.position)
    }
    const point = underPointer()
    const start = camera.position.clone()
    for (let i = 0; i < 3; i++) {
      canvas.dispatchEvent(
        Object.assign(new Event('wheel'), { deltaY: -100, clientX: 600, clientY: 360 }),
      )
    }
    settle()
    expect(camera.position.distanceTo(point)).toBeLessThan(start.distanceTo(point))
    expect(underPointer().distanceTo(point)).toBeLessThan(1e-6)
  })
})
