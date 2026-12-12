import { CylinderGeometry, MathUtils, PlaneGeometry, Quaternion, Vector3 } from 'three'
import type { Vec3 } from '../../model/index.ts'
import type { FenceParts } from '../fence/parts.ts'

// Estimated from IMG_3744, 3746 and 3748. The yellow cord clears the blue
// corner and rises again towards the outbuilding above the rear passage.
export function laundry(parts: FenceParts) {
  const violet: Vec3 = [8.58, 1.51, 4.56]
  const white: Vec3 = [10.46, 1.41, 7.32]
  const rose: Vec3 = [10.69, 1.42, 7.66]
  const line: Vec3[] = [[6.8, 2.11, 1.96], violet, white, rose, [14.8, 2.48, 13.69]]
  const vertical = new Vector3(0, 1, 0)
  function cord(a: Vector3, b: Vector3, r: number, color: string) {
    const span = b.clone().sub(a)
    const g = new CylinderGeometry(r, r, span.length(), 5)
    g.applyQuaternion(new Quaternion().setFromUnitVectors(vertical, span.normalize()))
    parts.add(g, 'steel', color, a.clone().lerp(b, 0.5).toArray())
  }
  for (let i = 1; i < line.length; i++) {
    const start = new Vector3(...line[i - 1])
    const end = new Vector3(...line[i])
    let previous = start
    for (let j = 1; j <= 6; j++) {
      const t = j / 6
      const next = start.clone().lerp(end, t)
      next.y -= 0.027 * start.distanceTo(end) * t * (1 - t)
      cord(previous, next, 0.003, '#f1db64')
      previous = next
    }
  }

  // Gathered top edges, ridges that fan out towards the hem and an
  // asymmetric pointed lower corner on the purple bag.
  function cloth(origin: Vec3, color: string, width: number, length: number) {
    const bag = origin === violet
    const fabric = new PlaneGeometry(1, 1, 36, 38)
    const points = fabric.attributes.position
    let tip = new Vector3()
    for (let i = 0; i < points.count; i++) {
      const u = points.getX(i)
      const v = 0.5 - points.getY(i)
      const fold = 0.022 * Math.sin(22 * u + 7 * v) + 0.012 * Math.cos(42 * u - 4 * v)
      const across = u * width * (bag ? 0.26 * (1 - v) + Math.sin(Math.PI * v) ** 0.78 : 0.43 + v * 0.64)
      const billow = fold * (bag ? Math.sin(Math.PI * v) : 0.6 + v) + 0.034 * Math.sin(v * 7)
      // The bag twists about 33 degrees below its pinned edge in IMG_3744.
      const twist = bag ? 0.58 * MathUtils.smoothstep(v, 0, 0.38) : 0
      const alongX = 0.56 * Math.cos(twist) + 0.83 * Math.sin(twist)
      const alongZ = 0.83 * Math.cos(twist) - 0.56 * Math.sin(twist)
      const x = across * alongX + billow + (bag ? 0.08 * Math.sin(v * 4.9) : 0)
      const y = -v * length + (bag ? across * 0.42 : v * fold)
      const z = across * alongZ - billow * 0.5 + v * 0.07
      points.setXYZ(i, x, y, z)
      if (v === 1) tip = new Vector3(...origin).add(new Vector3(x, y, z))
    }
    fabric.computeVertexNormals()
    parts.add(fabric, 'steel', color, [...origin])
    const tint = fabric.getAttribute('color')
    for (let i = 0; i < tint.count; i++) {
      const u = fabric.attributes.uv.getX(i)
      const v = fabric.attributes.uv.getY(i)
      const motif = Math.cos(17 * u + 9 * v) * Math.cos(29 * v - 5 * u)
      if (origin === rose && motif > 0.42) tint.setXYZ(i, 0.55, 0.083, 0.18)
      if (bag && motif > 0.69) tint.setXYZ(i, 0.048, 0.009, 0.11)
    }
    if (bag) cord(tip, tip.clone().add(new Vector3(0.026, -0.27, 0)), 0.004, '#dedccf')
    for (const s of [-1, 0, 1]) {
      const pin = bag ? (s > 0 ? '#64dbd7' : '#9175e7') : s > 0 ? '#b7e665' : '#de88b0'
      parts.box(
        'steel',
        pin,
        [0.018, 0.084, 0.017],
        [origin[0] + s * 0.025, origin[1] + 0.018, origin[2] + s * 0.037],
        [0.17 * s, 0, -0.24 * s],
      )
    }
  }
  cloth(violet, '#692292', 0.48, 0.73)
  cloth(rose, '#e7c4cc', 0.33, 0.89)
  cloth(white, '#ece6d9', 0.35, 0.67)
}

export function windowOffcut(parts: FenceParts) {
  // Offcut with a broken top edge propped beneath the window.
  const spare = new PlaneGeometry(1.83, 0.58, 35, 36)
  const positions = spare.attributes.position
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i)
    const y = positions.getY(i)
    positions.setY(i, y + Math.max(y, 0) ** 4 * (7 * Math.sin(x * 6.4) + parts.random() * 2))
    positions.setZ(i, Math.cos(y * 47) * 0.019 + y * 0.24)
  }
  spare.computeVertexNormals()
  parts.add(spare, 'steel', '#c18777', [8.04, 0.281, 6.5])
}
