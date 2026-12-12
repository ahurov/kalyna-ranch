import { CylinderGeometry, PlaneGeometry, TorusGeometry } from 'three'
import type { Site } from '../../model/index.ts'
import type { FenceParts } from '../fence/parts.ts'

const quarter = Math.PI / 2

/** Rolled lips, tapered sides and inset floor for the pail and washing tubs. */
export function vessel(
  parts: FenceParts,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  color: string,
) {
  parts.add(new CylinderGeometry(r, 0.8 * r, h, 32, 1, true), 'steel', color, [x, y + h / 2, z])
  parts.add(new CylinderGeometry(0.81 * r, 0.8 * r, 0.012, 32), 'steel', color, [x, y + 0.006, z])
  for (const t of [1, 0.84, 0.77, 0.035]) {
    const rim = new TorusGeometry(r * (0.8 + t * 0.2), t === 1 ? 0.007 : 0.003, 5, 32)
    parts.add(rim, 'steel', color, [x, y + h * t, z], [quarter, 0, 0])
  }
}

// IMG_3745 and IMG_3763. Local +Z faces the lane. The white hatch is swung
// back against the left half of the roof, exposing the spindle and chain.
export function well(parts: FenceParts, { radius, height }: Site['well']) {
  const timber = '#826048'
  const zinc = '#a6afa0'
  const teal = '#268f89'
  const iron = '#554838'
  const base = height + 0.065
  const drum = new CylinderGeometry(radius, radius + 0.013, height + 0.055, 56, 10, true)
  const { uv } = drum.attributes
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 3, uv.getY(i) + Math.sin(uv.getX(i) * 81) * 0.056)
  }
  parts.add(drum, 'timber', '#b3b9ac', [0, (height - 0.055) / 2, 0])
  parts.add(new CylinderGeometry(radius, radius, 0.02, 56), 'steel', '#171710', [0, height - 0.03, 0])
  for (const side of [-1, 1]) {
    parts.box('timber', timber, [1.35, 0.065, 0.3], [0, height + 0.032, side * 0.425])
    parts.box('timber', timber, [0.24, 0.065, 0.55], [side * 0.475, height + 0.032, 0])
    for (let i = -4; i <= 4; i++) {
      const h = 0.78 - 0.17 * Math.abs(i)
      parts.box('timber', '#6e5644', [0.032, h, 0.113], [side * 0.595, base + h / 2, i * 0.114])
    }
    parts.box('timber', timber, [0.09, 0.72, 0.09], [side * 0.53, base + 0.36, 0])
  }
  const axle = base + 0.455
  parts.add(
    new CylinderGeometry(0.078, 0.075, 1.28, 18),
    'timber',
    timber,
    [0, axle, 0],
    [0, 0, quarter],
  )
  for (let i = -5; i <= 5; i++) {
    parts.add(
      new TorusGeometry(0.079, 0.006, 6, 24),
      'steel',
      iron,
      [i * 0.014, axle, 0],
      [0, quarter, 0],
    )
  }
  for (let i = 0; i < 13; i++) {
    const link = new TorusGeometry(0.012, 0.003, 5, 10).scale(0.77, 1.65, 1)
    parts.add(link, 'steel', iron, [0.07, axle - i * 0.031, 0.082], [0, (i % 2) * quarter, 0])
  }

  const angle = -Math.atan2(0.58, 0.87)
  // Coordinates measured up the slope from the eaves.
  function sheet(x: number, start: number, end: number, w: number, back = false, hatch = false) {
    const ribs = Math.round(w / 0.134)
    const panel = new PlaneGeometry(w, end - start, 4 * ribs)
    const pos = panel.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const j = i % (ribs * 4 + 1)
      pos.setX(i, w * ((Math.floor(j / 4) + [0, 0.67, 0.75, 0.92][j % 4]) / ribs - 0.5))
      pos.setZ(i, (j % 4 < 2 ? 0 : 0.016) + (hatch ? 0.028 : 0))
    }
    panel.computeVertexNormals()
    panel
      .translate(x, (start + end) / 2, 0)
      .rotateX(angle)
      .translate(0, base - 0.015, 0.58)
    if (back) panel.rotateY(Math.PI)
    parts.add(panel, 'steel', hatch ? '#c3d1d4' : teal, [0, 0, 0])
  }
  sheet(0, 0, 1.05, 1.34, true)
  sheet(0, 0.62, 1.05, 1.34)
  sheet(-0.335, 0, 0.62, 0.67)
  sheet(0.603, 0, 0.62, 0.134)
  sheet(-0.268, 0.015, 0.62, 0.536, false, true)
  parts.box('steel', '#409e96', [1.37, 0.039, 0.074], [0, base + 0.864, 0])
  for (const x of [-0.52, -0.013, 0.535]) {
    parts.box('timber', timber, [0.049, 0.63, 0.043], [x, base + 0.28, 0.454], [angle, 0, 0])
  }
  for (const t of [0.08, 0.55]) {
    parts.box(
      'timber',
      '#ab7757',
      [0.48, 0.046, 0.029],
      [-0.268, base + 0.039 + t * Math.cos(angle), 0.652 + t * Math.sin(angle)],
      [angle, 0, 0],
    )
  }
  for (let i = 0; i < 10; i++) {
    parts.add(
      new CylinderGeometry(0.007, 0.007, 0.01, 6),
      'steel',
      iron,
      [-0.628 + i * 0.134, base + 0.52, 0.223],
      [quarter + angle, 0, 0],
    )
  }
  vessel(parts, 0.271, base, 0.421, 0.137, 0.28, zinc)
  parts.add(new TorusGeometry(0.139, 0.004, 6, 24, Math.PI), 'steel', iron, [0.271, base + 0.267, 0.421])
}
