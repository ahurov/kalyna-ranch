import { randomStream } from '../random.ts'
import { BoxGeometry, Color, CylinderGeometry, PlaneGeometry } from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Finish } from './surfaces.ts'

type XYZ = [number, number, number]

/** Collect in local segment coordinates and batch by surface, including the fasteners. */
export class FenceParts {
  private readonly batches = new Map<Finish, BufferGeometry[]>()
  readonly random: () => number

  constructor(random = randomStream(3724)) {
    this.random = random
  }

  add(
    geometry: BufferGeometry,
    finish: Finish,
    color: string,
    [x, y, z]: XYZ,
    [rx, ry, rz]: XYZ = [0, 0, 0],
  ) {
    const tint = new Color(color)
    const positions = geometry.getAttribute('position')
    const colors = positions.clone()
    const variation = finish === 'timber' ? 0.72 + this.random() * 0.5 : 1
    for (let i = 0; i < positions.count; i++) {
      // Wet and mossy ends where the boards meet the ground.
      const dark = finish === 'timber' && positions.getY(i) + y < 0.15 ? 0.43 : 1
      const tone = variation * dark
      colors.setXYZ(i, tint.r * tone, tint.g * tone, tint.b * tone)
    }
    geometry.setAttribute('color', colors)
    geometry.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    const parts = this.batches.get(finish) ?? []
    parts.push(geometry)
    this.batches.set(finish, parts)
  }

  box(finish: Finish, color: string, size: XYZ, center: XYZ, rotation?: XYZ) {
    const [width, height, depth] = size
    const horizontal = width > height && finish === 'timber'
    const box = new BoxGeometry(width, height, depth, 1, height > 0.9 && finish === 'timber' ? 5 : 1)
    if (finish === 'timber' || finish === 'enamel') {
      const uv = box.getAttribute('uv')
      const offset = this.random()
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i)
        const v = uv.getY(i)
        if (horizontal) uv.setXY(i, offset + v * height, u * width * 0.64)
        else uv.setXY(i, offset + u * width * (finish === 'timber' ? 1.25 : 0.55), v)
      }
    }
    this.add(box, finish, color, center, rotation)
  }

  post(radius: number, height: number, center: XYZ, color: string, lean = 0) {
    this.add(new CylinderGeometry(radius * 0.93, radius, height, 9), 'timber', color, center, [
      lean,
      0,
      0,
    ])
  }

  wire(width: number, height: number, x: number) {
    const plane = new PlaneGeometry(width, height)
    const uv = plane.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (uv.getX(i) * width) / 0.074, (uv.getY(i) * height) / 0.102)
    }
    this.add(plane, 'chainLink', '#9c9484', [x, height / 2 + 0.045, 0])
  }

  build() {
    return Array.from(this.batches, ([finish, parts]) => ({
      finish,
      geometry: mergeGeometries(parts),
    }))
  }
}

// Approximate offcuts in the October walk. The one propped on the gate
// has vertical ridges. The smaller piece by the mesh lies on its side.
export function brokenSheet(parts: FenceParts, x: number, width: number, height: number, side: boolean) {
  const sheet = new BoxGeometry(width, height, 0.009, side ? 12 : 56, side ? 48 : 6)
  const { position, uv } = sheet.attributes
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) / width + 0.5
    const v = position.getY(i) / height + 0.5
    const cut = side
      ? Math.max(0, Math.min(1, (0.53 - u) / 0.46)) * 0.5
      : Math.max(0, Math.min(1, (u - 0.22) / 0.33)) * 0.61
    const y = v * height * (1 - cut)
    const wave = 0.019 * Math.sin((side ? y : u * width) * 42)
    const z = position.getZ(i) + (side ? -1 : 1) * (wave + 0.21 * (height - y))
    position.setXYZ(i, u * width, y, z)
    uv.setXY(i, u * 0.42, y * 3)
  }
  sheet.computeVertexNormals()
  parts.add(sheet, 'timber', '#c0b9af', [x, -0.01, side ? -0.1 : 0.085])
}
