import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three'
import type { Vec3 } from '../../model/index.ts'
import { brickSize, tileSize } from './masonry.ts'

const unitBox = new BoxGeometry()
const rod = new CylinderGeometry(0.5, 0.5, 1, 12)
const up = new Vector3(0, 1, 0)

export type Finish =
  | 'windowPaint'
  | 'windowReturn'
  | 'windowCap'
  | 'windowBase'
  | 'verandaPaint'
  | 'brick'
  | 'painted'
  | 'stone'
  | 'trim'
  | 'metal'
  | 'glass'
  | 'sheer'
  | 'slate'

// Emit one indexed geometry per finish. Project UVs in metres, including
// across the separate pieces of masonry between window openings.
export class Batch {
  private positions: number[] = []
  private colors: number[] = []
  private uvs: number[] = []
  private indices: number[] = []

  vertex(position: Vector3, color: Color, u: number, v: number) {
    this.positions.push(position.x, position.y, position.z)
    this.colors.push(color.r, color.g, color.b)
    this.uvs.push(u / tileSize, v / tileSize)
    return this.positions.length / 3 - 1
  }

  quad(a: number, b: number, c: number, d: number) {
    this.indices.push(a, b, c, a, c, d)
  }

  add(shape: BufferGeometry, matrix: Matrix4, tint: string, uprightBrick = false) {
    const offset = this.positions.length / 3
    const p = new Vector3()
    const normal = new Vector3()
    const color = new Color(tint)
    const { position, normal: normals } = shape.attributes
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i)
      normal.fromBufferAttribute(normals, i).transformDirection(matrix)
      if (uprightBrick) {
        // Map a single brick from the running bond onto each upright lintel block.
        const row = offset / position.count
        const across = Math.abs(normal.x) > 0.7 ? p.z : p.x
        const u = (0.5 - (row % 2) * 0.5 + p.y) * brickSize.length
        const v = (row + 0.5 + across) * brickSize.height
        this.vertex(p.applyMatrix4(matrix), color, u, v)
        continue
      }
      p.applyMatrix4(matrix)
      this.vertex(p, color, Math.abs(normal.x) > 0.7 ? p.z : p.x, Math.abs(normal.y) > 0.7 ? p.z : p.y)
    }
    const index = shape.getIndex()
    const count = index?.count ?? position.count
    for (let i = 0; i < count; i++) this.indices.push((index ? index.getX(i) : i) + offset)
  }

  geometry() {
    const result = new BufferGeometry()
    result.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    result.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    result.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2))
    result.setIndex(this.indices)
    result.computeVertexNormals()
    return result
  }
}

export class Builder {
  batches = new Map<Finish, Batch>()

  batch(finish: Finish) {
    let batch = this.batches.get(finish)
    if (!batch) {
      batch = new Batch()
      this.batches.set(finish, batch)
    }
    return batch
  }

  box(center: Vec3, size: Vec3, color: string, finish: Finish = 'trim') {
    const uprightBrick = finish === 'windowCap' && size[1] > Math.max(size[0], size[2])
    this.batch(finish).add(
      unitBox,
      new Matrix4().makeScale(...size).setPosition(...center),
      color,
      uprightBrick,
    )
  }

  beam(a: Vec3, b: Vec3, width: number, color: string, finish: Finish = 'trim', round = false) {
    const start = new Vector3(...a)
    const delta = new Vector3(...b).sub(start)
    const center = start.addScaledVector(delta, 0.5)
    const scale = new Vector3(width, delta.length(), width)
    const rotation = new Quaternion().setFromUnitVectors(up, delta.normalize())
    this.batch(finish).add(round ? rod : unitBox, new Matrix4().compose(center, rotation, scale), color)
  }
}

// A local elevation has horizontal coordinate u along the X or Z axis
// and positive depth outward from the exterior face.
export function elevation(model: Builder, axis: 'x' | 'z', plane: number, sign: number) {
  function point(u: number, y: number, out: number): Vec3 {
    return axis === 'x' ? [u, y, plane + sign * out] : [plane + sign * out, y, u]
  }
  function box(
    u: number,
    y: number,
    out: number,
    w: number,
    h: number,
    d: number,
    color: string,
    finish?: Finish,
  ) {
    model.box(point(u, y, out), axis === 'x' ? [w, h, d] : [d, h, w], color, finish)
  }
  return { model, box, point }
}
export type Elevation = ReturnType<typeof elevation>
