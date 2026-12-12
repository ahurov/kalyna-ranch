import { randomStream } from '../random.ts'
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Euler,
  Quaternion,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Finish = 'wood' | 'lime' | 'slate' | 'moss' | 'glass' | 'iron' | 'lit'
export type Point = [number, number, number]

// Periodic value noise, stretched along the grain for the boards.
function texture(finish: Finish) {
  const n = 256
  const random = randomStream(19343)
  const samples = Float32Array.from({ length: n * n }, random)
  function noise(u: number, v: number, w: number, h: number) {
    const x = u * w,
      y = v * h
    const ix = Math.floor(x),
      iy = Math.floor(y)
    const dx = x - ix,
      dy = y - iy
    const line = (j: number) => samples[j * n + ix] * (1 - dx) + samples[j * n + ((ix + 1) % w)] * dx
    return line(iy) * (1 - dy) + line((iy + 1) % h) * dy
  }
  const pixels = new Uint8ClampedArray(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const u = (i % n) / n,
      v = Math.floor(i / n) / n
    const coarse = noise(u, v, 5, 5),
      fine = noise(u, v, 34, 34)
    const grain = noise((u + 0.023 * coarse) % 1, v, 182, 5)
    const value =
      finish === 'wood'
        ? 97 + grain * 119 + 48 * noise(u, v, 48, 4) + 40 * random()
        : 122 + 73 * coarse + 52 * fine + 75 * random()
    const patch = finish === 'moss' ? Math.max(0, Math.min(1, (coarse + 0.6 * fine - 0.66) * 4)) : 0
    pixels.set(
      [value * (1 - 0.64 * patch), value * (1 - 0.55 * patch), value * (1 - 0.94 * patch), 255],
      i * 4,
    )
  }
  const map = new DataTexture(new Uint8Array(pixels.buffer), n, n)
  map.wrapS = map.wrapT = RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = LinearMipmapLinearFilter
  map.magFilter = LinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

export class Workshop {
  random = randomStream(19343)
  private batches = new Map<Finish, BufferGeometry[]>()
  private origin = new Vector3()
  private yaw = 0

  // Local +X enters the wall and +Z runs along the facade.
  frame(x: number, z: number, yaw = 0) {
    this.origin.set(x, 0, z)
    this.yaw = yaw
  }

  private add(g: BufferGeometry, paint: string, finish: Finish, gain = 1) {
    const color = new Color(paint).multiplyScalar(gain)
    const attribute = new BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
    for (let i = 0; i < attribute.count; i++) attribute.setXYZ(i, color.r, color.g, color.b)
    g.setAttribute('color', attribute)
    g.rotateY(this.yaw).translate(this.origin.x, 0, this.origin.z)
    if (!this.batches.has(finish)) this.batches.set(finish, [])
    this.batches.get(finish)!.push(g)
  }

  box(
    center: Point,
    size: Point,
    paint: string,
    finish: Finish = 'wood',
    angles: Point = [0, 0, 0],
    gain = 1,
  ) {
    const g = new BoxGeometry(...size)
    const uv = g.attributes.uv
    const shift = this.random()
    for (let i = 0; i < uv.count; i++) {
      const face = Math.floor(i / 8)
      const w = face === 0 ? size[2] : size[0]
      const h = face === 1 ? size[2] : size[1]
      const a = uv.getX(i) * w,
        b = uv.getY(i) * h
      const across = finish === 'wood' && w > h
      uv.setXY(i, shift + (across ? b : a), shift + (across ? a : b))
    }
    g.applyQuaternion(new Quaternion().setFromEuler(new Euler(...angles)))
    this.add(g.translate(...center), paint, finish, gain)
  }

  // A closed wall or room under a mono-pitch roof.
  wedge(
    x: number,
    z: number,
    w: number,
    d: number,
    near: number,
    far: number,
    paint: string,
    finish: Finish,
  ) {
    const g = new BoxGeometry(w, 1, d)
    const { position, uv } = g.attributes
    for (let i = 0; i < position.count; i++) {
      const height = position.getX(i) < 0 ? near : far
      position.setY(i, position.getY(i) > 0 ? height : 0)
      uv.setXY(i, uv.getX(i) * (i < 8 ? d : w), uv.getY(i) * (i >= 8 && i < 16 ? d : height))
    }
    g.computeVertexNormals()
    this.add(g.translate(x + w / 2, 0, z + d / 2), paint, finish)
  }

  pipe(center: Point, radius: number, length: number, paint: string, horizontal = false) {
    const g = new CylinderGeometry(radius, radius, length, 12)
    if (horizontal) g.rotateX(Math.PI / 2)
    this.add(g.translate(...center), paint, 'iron')
  }

  gable(x: number, w: number, y: number, rise: number, paint: string) {
    const g = new BufferGeometry()
    g.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([x, y, 0, x, y, w, x, y + rise, w / 2]), 3),
    )
    g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, w, 0, w / 2, rise]), 2))
    g.setIndex([0, 1, 2])
    g.computeVertexNormals()
    this.add(g, paint, 'lime')
  }

  // Overlapping courses with the fluted profile visible on both eaves.
  roof(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    start: number,
    end: number,
    paint: string,
    moss = false,
  ) {
    const steps = Math.round((end - start) / 0.15) * 8
    const courses = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.72)
    for (let j = 0; j < courses; j++) {
      const pos: number[] = [],
        uv: number[] = [],
        index: number[] = []
      for (let i = 0; i <= steps; i++) {
        const z = start + ((end - start) * i) / steps
        const wave = 0.022 * Math.cos((i * Math.PI) / 4) + 0.005 * Math.sin(z * 4)
        for (const t of [j / courses, (j + 1) / courses]) {
          const x = x0 + (x1 - x0) * t
          pos.push(x, y0 + (y1 - y0) * t + wave + j * 0.009, z)
          uv.push(z * 0.56, x * 0.56)
        }
        const k = i * 2
        if (i) index.push(k - 2, k, k - 1, k - 1, k, k + 1)
      }
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
      g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
      g.setIndex(index)
      g.computeVertexNormals()
      this.add(g, paint, moss ? 'moss' : 'slate', 0.92 + this.random() * 0.1)
    }
  }

  finish() {
    return Array.from(this.batches, ([finish, parts]) => {
      const geometry = mergeGeometries(parts)
      const map = ['wood', 'lime', 'slate', 'moss'].includes(finish) ? texture(finish) : null
      const glass = finish === 'glass' || finish === 'lit'
      const material = {
        vertexColors: true,
        map,
        bumpMap: map,
        bumpScale: finish === 'moss' ? 0.012 : 0.003,
        side: DoubleSide,
        roughness: glass ? 0.28 : finish === 'iron' ? 0.62 : 0.92,
        metalness: finish === 'iron' ? 0.36 : 0,
        emissive: finish === 'lit' ? '#f19133' : '#000000',
      }
      return { finish, geometry, material }
    })
  }
}
