import { Euler, PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { indoorFloor } from '../interior/plan.ts'
import { views } from '../../model/index.ts'
import { createFlight } from './flight.ts'

function saved(id: string) {
  const view = views.find((v) => v.id === id)!
  const camera = new PerspectiveCamera(view.fov)
  camera.position.set(...view.position)
  camera.lookAt(...view.target)
  return camera
}

const ground = () => 0.15

describe('camera flights', () => {
  it('keeps short ground moves low and lands on the exact saved pose', () => {
    const camera = saved('house')
    const target = saved('facade')
    const flight = createFlight(camera, target, ground)!
    expect(flight.advance(0.3)).toBe(false)
    expect(camera.position.y).toBeGreaterThan(1.4)
    expect(camera.position.y).toBeLessThan(1.53)
    expect(flight.advance(1)).toBe(true)
    expect(camera.position.equals(target.position)).toBe(true)
    expect(camera.quaternion.equals(target.quaternion)).toBe(true)
    expect(camera.fov).toBe(target.fov)
    expect(createFlight(camera, target, ground)).toBeNull()
  })

  it('clears the house in both directions while keeping a level horizon', () => {
    for (const [a, b] of [
      ['facade', 'garden'],
      ['garden', 'facade'],
    ]) {
      const camera = saved(a)
      const flight = createFlight(camera, saved(b), ground)!
      let crossed = false
      for (let i = 0; i < 80 && !flight.advance(1 / 60); i++) {
        const { x, y, z } = camera.position
        if (x >= 0 && x <= 6.8 && z >= 0 && z <= 11.8) {
          crossed = true
          expect(y).toBeGreaterThan(5.9)
        }
        expect(new Vector3(1, 0, 0).applyQuaternion(camera.quaternion).y).toBeCloseTo(0)
      }
      expect(crossed).toBe(true)
    }
  })

  it('takes the short turn through the yaw seam and stays smooth near vertical', () => {
    const camera = saved('house')
    const target = saved('top')
    camera.quaternion.setFromEuler(new Euler(0, -Math.PI + 0.1, 0, 'YXZ'))
    const flight = createFlight(camera, target, ground)!
    const previous = camera.quaternion.clone()
    for (let i = 0; i < 80; i++) {
      const done = flight.advance(1 / 60)
      expect(previous.angleTo(camera.quaternion)).toBeLessThan(0.04)
      previous.copy(camera.quaternion)
      if (done) break
    }
    expect(camera.quaternion.equals(target.quaternion)).toBe(true)
  })

  it('keeps a focused approach straight while respecting the terrain floor', () => {
    const camera = saved('facade')
    const target = camera.clone()
    target.position.z = 15
    const flight = createFlight(camera, target, () => 2, { focus: true })!
    flight.advance(0.5)
    expect(camera.position.y).toBe(2)
    expect(camera.quaternion.angleTo(target.quaternion)).toBeCloseTo(0)
  })

  it('places immediately with reduced motion, including focus', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    try {
      const camera = saved('top')
      const target = saved('house')
      expect(createFlight(camera, target, ground, { focus: true })).toBeNull()
      expect(camera.position.equals(target.position)).toBe(true)
      expect(camera.fov).toBe(target.fov)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

it('keeps all saved-view transitions bounded at 60 fps', () => {
  let maxAngle = 0
  for (const a of views) {
    for (const b of views) {
      if (a.id === b.id) continue
      const camera = saved(a.id)
      const target = saved(b.id)
      const flight = createFlight(camera, target, ground)
      if (!flight) {
        expect(
          [a, b].some(({ position: [x, y, z] }) => y < 2.95 && indoorFloor(x, z) !== undefined),
        ).toBe(true)
        expect(camera.position.equals(target.position)).toBe(true)
        expect(camera.quaternion.equals(target.quaternion)).toBe(true)
        continue
      }
      const q = camera.quaternion.clone()
      for (let frame = 0; frame < 76; frame++) {
        const done = flight.advance(1 / 60)
        maxAngle = Math.max(maxAngle, q.angleTo(camera.quaternion))
        q.copy(camera.quaternion)
        if (done) break
      }
      expect(camera.position.equals(target.position)).toBe(true)
    }
  }
  expect(maxAngle).toBeLessThan(0.08) // Under 4.6 degrees per frame at 60 fps.
})
