import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three'

export function offset(p: Vector3, angle: number, reach: number, rise: number) {
  return new Vector3(p.x + Math.cos(angle) * reach, p.y + rise, p.z + Math.sin(angle) * reach)
}

// One indexed mesh for the whole planting. Shared cross sections keep thin
// shoots continuous at bends, even against a bright wall.
export class ShrubGeometry {
  private positions: number[] = []
  private colors: number[] = []
  private indices: number[] = []

  private add(p: Vector3, c: Color) {
    this.positions.push(p.x, p.y, p.z)
    this.colors.push(c.r, c.g, c.b)
    return this.positions.length / 3 - 1
  }

  stem(path: Vector3[], radius: number, tip: number, color: Color) {
    const side = new Vector3(1, 0, 0)
    const axis = new Vector3()
    const radial = new Vector3()
    const n = path.length - 1
    const sides = radius > 0.01 ? 5 : 3
    for (let i = 0; i <= n; i++) {
      axis.subVectors(path[Math.min(i + 1, n)], path[Math.max(i - 1, 0)]).normalize()
      side.addScaledVector(axis, -axis.dot(side)).normalize()
      const r = radius + (tip - radius) * (i / n)
      const k = this.positions.length / 3
      for (let j = 0; j < sides; j++) {
        radial.copy(side).applyAxisAngle(axis, (j * Math.PI * 2) / sides)
        this.add(radial.multiplyScalar(r).add(path[i]), color)
        if (i === 0) continue
        const a = k + j
        const b = k + ((j + 1) % sides)
        this.indices.push(a - sides, b - sides, a, a, b - sides, b)
      }
      if (i === n && tip >= 0.004) {
        for (let j = 1; j < sides - 1; j++) this.indices.push(k, k + j, k + j + 1)
      }
    }
  }

  // Folded blade. A second pair of corners rounds out the larger leaflets.
  leaf(
    p: Vector3,
    angle: number,
    span: number,
    rise: number,
    width: number,
    color: Color,
    rounded = false,
  ) {
    const mid = offset(p, angle, span * 0.46, rise * 0.54 + span * 0.17)
    const edge = color.clone().multiplyScalar(0.79)
    const shoulder = rounded ? offset(mid, angle, -span * 0.17, -rise * 0.17) : mid
    const i = this.add(p, edge)
    this.add(offset(shoulder, angle + Math.PI / 2, width, -width * 0.49), edge)
    this.add(mid, color)
    this.add(offset(shoulder, angle - Math.PI / 2, width, -width * 0.23), edge)
    this.add(offset(p, angle, span, rise), color)
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
    if (rounded) {
      const far = offset(mid, angle, span * 0.21, rise * 0.21)
      this.add(offset(far, angle + Math.PI / 2, width * 0.83, -width * 0.52), edge)
      this.add(offset(far, angle - Math.PI / 2, width * 0.75, -width * 0.33), color)
      this.indices.push(
        i + 2,
        i + 1,
        i + 5,
        i + 2,
        i + 5,
        i + 4,
        i + 2,
        i + 4,
        i + 6,
        i + 2,
        i + 6,
        i + 3,
      )
    } else {
      this.indices.push(i + 2, i + 1, i + 4, i + 2, i + 4, i + 3)
    }
  }

  rose(p: Vector3, angle: number, size: number, color: Color) {
    const rim = color.clone().lerp(new Color('#ffafcf'), 0.31)
    const inside = color.clone().multiplyScalar(0.48)
    const tilt = 0.24 + 0.56 * Math.sin(angle * 4) ** 2
    const axis = new Vector3(-Math.sin(angle), 0, Math.cos(angle))
    const petal = (a: number, r: number, h: number) =>
      new Vector3(Math.cos(a) * r, h, Math.sin(a) * r).applyAxisAngle(axis, -tilt).add(p)
    for (let j = 0; j < 13; j++) {
      const t = j / 13
      const a = angle + j * 2.4
      const r = size * (1 - 0.87 * t)
      const height = size * (0.56 + 0.48 * t + 0.19 * Math.sin(a * 3))
      const i = this.add(p, inside)
      this.add(petal(a - 0.86, r * 0.84, height), color)
      this.add(petal(a, r * 0.66, height * 0.58), color)
      this.add(petal(a + 0.78, r * 0.88, height * 0.92), color)
      this.add(petal(a, r, height + size * 0.2), rim)
      this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3, i + 2, i + 1, i + 4, i + 2, i + 4, i + 3)
    }
  }

  // IMG_3780. Cut-off, weathered plastic sleeve over a leaning wooden stake.
  marker(base: Vector3) {
    const point = (y: number) => offset(base, -2.84, y * 0.19, y)
    this.stem([base, point(0.41)], 0.015, 0.012, new Color('#504337'))
    const plastic = new Color('#a5b3ae')
    const rib = new Color('#c3c8be')
    this.stem([point(0.25), point(0.47)], 0.05, 0.046, plastic)
    for (const y of [0.25, 0.28, 0.31, 0.456]) {
      this.stem([point(y), point(y + 0.007)], 0.052, 0.051, rib)
    }
    this.stem([point(0.47), point(0.524)], 0.046, 0.015, plastic)
    this.stem([point(0.524), point(0.553)], 0.018, 0.018, new Color('#2e6fc0'))
  }

  finish() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    return geometry
  }
}
