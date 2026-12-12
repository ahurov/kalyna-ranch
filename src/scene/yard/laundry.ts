import { CylinderGeometry, PlaneGeometry, Quaternion, Vector3 } from 'three'
import type { Vec3 } from '../../model/index.ts'
import type { FenceParts } from '../fence/parts.ts'

// The line from the brick wall passes the blue corner of the veranda
// on its way to the rear fence (IMG_3744, 3746 and 3748).
export function laundry(parts: FenceParts) {
  const line: Vec3[] = [
    [6.86, 2.35, 2.22],
    [8.87, 1.47, 4.64],
    [9.94, 1.41, 7],
    [11.34, 1.32, 9.92],
    [13.96, 1.65, 11.96],
  ]
  for (let i = 1; i < line.length; i++) {
    const start = new Vector3(...line[i - 1])
    const span = new Vector3(...line[i]).sub(start)
    const center = start.addScaledVector(span, 0.5)
    const cord = new CylinderGeometry(0.004, 0.004, span.length(), 6)
    cord.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), span.normalize()))
    parts.add(cord, 'steel', '#e7d590', center.toArray())
  }

  function cloth([x, y, z]: Vec3, color: string, width: number, length: number, corner: boolean) {
    const fabric = new PlaneGeometry(1, 1, 24, 26)
    const points = fabric.attributes.position
    for (let i = 0; i < points.count; i++) {
      const u = points.getX(i),
        v = 0.5 - points.getY(i)
      const fold = 0.026 * Math.sin(22 * u + 7 * v) + 0.012 * Math.cos(42 * u - 4 * v)
      const drop = corner ? v * (1 - Math.abs(u) * 1.25) + Math.abs(u) * 0.68 : v
      const across = (corner ? 1.7 * u * (1 - Math.abs(v - 0.45) * 1.42) : u) * width
      points.setXYZ(
        i,
        across * 0.83 + fold + drop * 0.06,
        -drop * length + fold * 0.35,
        across * 0.55 - fold + drop * 0.12,
      )
    }
    fabric.computeVertexNormals()
    parts.add(fabric, 'steel', color, [x, y, z])
    for (const s of [-1, 1]) {
      parts.box(
        'timber',
        '#72c6bf',
        [0.016, 0.073, 0.02],
        [x + s * 0.023, y + 0.018, z + s * 0.03],
        [0, 0, -0.22 * s],
      )
    }
  }
  cloth(line[1], '#652190', 0.46, 0.78, true)
  cloth(line[3], '#d2a7a7', 0.32, 0.86, false)
  cloth([11.03, 1.34, 9.33], '#ece6d9', 0.29, 0.67, false)

  const spare = new PlaneGeometry(1.83, 0.58, 48, 48)
  const positions = spare.attributes.position
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      y = positions.getY(i)
    positions.setY(i, y + Math.max(y, 0) ** 4 * 7 * Math.sin(x * 6.4))
    positions.setZ(i, Math.cos(y * 47) * 0.019 + y * 0.24)
  }
  spare.computeVertexNormals()
  parts.add(spare, 'steel', '#c18777', [8.04, 0.281, 6.52])
}
