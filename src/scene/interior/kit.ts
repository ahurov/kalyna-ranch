import {
  Color,
  CylinderGeometry,
  Euler,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Vec3 } from '../../model/index.ts'
import { Builder, type Finish } from '../house/batch.ts'
import { randomStream } from '../random.ts'

const bulb = new SphereGeometry(1, 12, 9)
const tin = new CylinderGeometry(1, 1, 1, 20)
const loop = new TorusGeometry(1, 0.06, 6, 32)
const cushion = new RoundedBoxGeometry(1, 1, 1, 2, 0.1)

// Batch by surface across rooms. Lighting is applied in world space at render time.
export class Kit extends Builder {
  random = randomStream(3720)
  shade(color: string, spread = 0.16) {
    return '#' + new Color(color).multiplyScalar(1 + spread * (this.random() - 0.5)).getHexString()
  }
  piece(
    shape: BufferGeometry,
    p: Vec3,
    size: Vec3,
    c: string,
    rotation: Vec3 = [0, 0, 0],
    finish: Finish = 'trim',
  ) {
    const matrix = new Matrix4().compose(
      new Vector3(...p),
      new Quaternion().setFromEuler(new Euler(...rotation)),
      new Vector3(...size),
    )
    this.batch(finish).add(shape, matrix, c)
  }
  round(p: Vec3, size: Vec3, c: string, rotation: Vec3 = [0, 0, 0]) {
    this.piece(cushion, p, size, c, rotation)
  }
  ball(p: Vec3, size: Vec3, c: string, finish: Finish = 'trim') {
    this.piece(bulb, p, size, c, [0, 0, 0], finish)
  }
  cylinder(x: number, y: number, z: number, r: number, h: number, c: string, finish: Finish = 'trim') {
    this.piece(tin, [x, y, z], [r, h, r], c, [0, 0, 0], finish)
  }
  ring(p: Vec3, r: number, c: string, rotation: Vec3 = [0, 0, 0]) {
    this.piece(loop, p, [r, r, r], c, rotation)
  }
  // Woven runners with groups of stripes, a turned hem and short fringes.
  rug(x: number, z: number, w: number, d: number, colors: string[], y = 0.412) {
    this.box([x, y, z], [w, 0.016, d], colors[0])
    const n = Math.ceil(w / 0.026)
    for (let i = 0; i < n; i++) {
      const stripe = i % 13
      this.box(
        [x - w / 2 + ((i + 0.5) * w) / n, y + 0.009, z],
        [(w / n) * 0.99, 0.004, d - 0.024],
        this.shade(colors[stripe === 1 || stripe === 3 ? 1 : stripe === 0 ? 2 : 0], 0.26),
      )
      for (const sign of [-1, 1])
        this.box(
          [x - w / 2 + (i * w) / n, y, z + sign * (d / 2 + 0.015)],
          [0.012, 0.005, 0.035 + 0.032 * this.random()],
          colors[1],
        )
    }
    for (const sign of [-1, 1])
      for (let i = 0; i < 4; i++)
        this.box([x, y + 0.012, z + sign * (d / 2 - 0.03 - i * 0.023)], [w, 0.003, 0.015], colors[i % 3])
  }
  pot(x: number, y: number, z: number, r: number, h: number, c: string, handle = false) {
    this.cylinder(x, y + h / 2, z, r, h, c)
    this.cylinder(x, y + h, z, r * 1.04, 0.009, '#69645b')
    this.cylinder(x, y + h + 0.005, z, r * 0.88, 0.003, '#44382f')
    if (handle) this.ring([x + r, y + h * 0.51, z], h * 0.33, c)
  }
  clutter(x: number, y: number, z: number, w: number, d: number, n: number) {
    const colors = ['#dad5bb', '#c8bc9b', '#e3dfd1', '#707d65', '#80504a', '#87a1a4']
    for (let i = 0; i < n; i++) {
      const r = 0.026 + this.random() * 0.025
      const u = x - w / 2 + ((i + 0.5) * w) / n,
        v = z + (this.random() - 0.5) * d
      const color = colors[Math.floor(this.random() * colors.length)]
      if (i % 3 === 0) this.pot(u, y, v, r, 0.09, color, true)
      else {
        const h = 0.07 + this.random() * 0.13
        this.cylinder(u, y + h / 2, v, r, h, color)
        this.cylinder(u, y + h, v, r * 0.7, 0.035, '#b4ac8b')
        this.cylinder(u, y + h + 0.018, v, r * 0.78, 0.014, i % 2 ? '#833c30' : '#687258')
      }
    }
  }
}
