import {
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  PlaneGeometry,
  RingGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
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
  galvanized = false,
) {
  const wall = new CylinderGeometry(r, 0.8 * r, h, galvanized ? 76 : 40, galvanized ? 24 : 10, true)
  parts.add(wall, 'steel', color, [x, y + h / 2, z])
  const tint = wall.getAttribute('color')
  for (let i = 0; i < tint.count; i++) {
    const dirt = wall.attributes.uv.getY(i) < 0.15
    const k = galvanized ? 0.67 + parts.random() * 0.69 : 0.79 + parts.random() * 0.38
    tint.setXYZ(
      i,
      tint.getX(i) * k * (dirt ? 0.61 : 1),
      tint.getY(i) * k * (dirt ? 0.54 : 1),
      tint.getZ(i) * k * (dirt ? 0.47 : 1),
    )
  }
  parts.add(new CylinderGeometry(0.81 * r, 0.8 * r, 0.012, 32), 'steel', color, [x, y + 0.006, z])
  for (const t of [1, 0.84, 0.77, 0.035]) {
    const rim = new TorusGeometry(r * (0.8 + t * 0.2), t === 1 && !galvanized ? 0.007 : 0.003, 5, 32)
    const lip = galvanized && (t === 1 || t < 0.1)
    parts.add(rim, 'steel', lip ? '#766957' : color, [x, y + h * t, z], [quarter, 0, 0])
  }
}

// Pale wash survives in flakes above a band of green growth (IMG_3743–45).
// Distort the existing grain texture into aggregate to share the timber batch.
function wellRing(parts: FenceParts, radius: number, height: number) {
  const ring = new CylinderGeometry(radius, radius + 0.013, height + 0.055, 96, 22, true)
  parts.add(ring, 'timber', '#ffffff', [0, (height - 0.055) / 2, 0])
  const { uv, color } = ring.attributes
  const concrete = new Color('#afa99f')
  const wash = new Color('#d4dcd7')
  const algae = new Color('#78806a')
  const patch = new Color()
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i)
    const v = uv.getY(i)
    const a = u * Math.PI * 2
    const wear = Math.sin(7 * a + 6 * v) + Math.sin(11 * a - 8 * v) + parts.random() * 3 - 1.5
    const moss = Math.min(1, Math.max(0, 1.25 - v * 1.82 + 0.3 * Math.cos(4 * a) + wear * 0.13))
    patch
      .copy(concrete)
      .lerp(wash, wear > -0.3 ? 1 : 0)
      .lerp(algae, moss)
    patch.multiplyScalar((0.69 + 0.5 * parts.random()) * (0.64 + 0.36 * Math.min(1, v * 5)))
    color.setXYZ(i, patch.r, patch.g, patch.b)
    uv.setXY(i, u * 3 + 0.014 * Math.sin(8 * a + 19 * v), v * 3.5 + wear * 0.055)
  }
  const opening = radius - 0.075
  parts.add(
    new RingGeometry(opening, radius, 48),
    'timber',
    '#b7afa3',
    [0, height - 0.001, 0],
    [-quarter, 0, 0],
  )
  parts.add(new CylinderGeometry(opening, opening, height, 48, 1, true), 'timber', '#786e5d', [
    0,
    height / 2,
    0,
  ])
  parts.add(new CylinderGeometry(opening, opening, 0.02, 48), 'steel', '#24231d', [0, 0.03, 0])
}

function windlass(parts: FenceParts, base: number) {
  const axle = base + 0.455
  const iron = '#514336'
  parts.add(
    new CylinderGeometry(0.078, 0.075, 1.28, 20),
    'timber',
    '#896348',
    [0, axle, 0],
    [0, 0, quarter],
  )
  for (const end of [-1, 1]) {
    parts.add(
      new CylinderGeometry(0.082, 0.082, 0.045, 20),
      'steel',
      iron,
      [end * 0.464, axle, 0],
      [0, 0, quarter],
    )
  }
  for (let i = -5; i <= 5; i++) {
    parts.add(
      new TorusGeometry(0.079, 0.006, 5, 20),
      'steel',
      i % 3 ? '#756b5b' : '#a59980',
      [i * 0.014, axle, 0],
      [parts.random() * 0.08, quarter, parts.random() * 0.05],
    )
  }
  // The chain hangs into the shaft and comes back up to the left ear of the pail.
  for (const [x, z, top] of [
    [0.07, 0.082, axle],
    [0.114, 0.239, base + 0.23],
  ]) {
    for (let i = 0; top - i * 0.032 > 0.05; i++) {
      const link = new TorusGeometry(0.012, 0.003, 4, 8).scale(0.77, 1.65, 1)
      parts.add(link, 'steel', iron, [x, top - i * 0.032, z], [0, (i % 2) * quarter + 0.32, 0])
    }
  }
  vessel(parts, 0.271, base, 0.421, 0.137, 0.28, '#b4bcb6', true)
  // The bent wire bail rises to a pinched peak just right of centre.
  const bail = new CatmullRomCurve3([
    new Vector3(-0.139, 0, 0),
    new Vector3(-0.119, 0.069, -0.009),
    new Vector3(0.017, 0.188, -0.032),
    new Vector3(0.032, 0.191, -0.032),
    new Vector3(0.116, 0.104, -0.018),
    new Vector3(0.139, 0, 0),
  ])
  parts.add(new TubeGeometry(bail, 24, 0.0027, 5), 'steel', '#817967', [0.271, base + 0.267, 0.421])
  for (const x of [0.132, 0.41]) {
    parts.add(
      new TorusGeometry(0.012, 0.004, 5, 10),
      'steel',
      iron,
      [x, base + 0.268, 0.421],
      [0, quarter, 0],
    )
  }
  // Bent tether and the brass padlock visible in IMG_3763.
  parts.add(
    new CylinderGeometry(0.005, 0.005, 0.189, 7),
    'steel',
    iron,
    [0.123, base + 0.249, 0.33],
    [1.37, 0.1, 0],
  )
  parts.add(
    new TorusGeometry(0.023, 0.004, 5, 14).scale(0.82, 1.3, 1),
    'steel',
    '#bc9350',
    [0.135, base + 0.281, 0.423],
    [0, -0.6, -0.4],
  )
  parts.box('steel', '#b68d4d', [0.042, 0.031, 0.022], [0.12, base + 0.253, 0.416], [0, -0.6, 0.51])
}

// Low two-layer wooden step, tipped rusty can and rainwater tub (IMG_3742–43).
function doorstep(parts: FenceParts) {
  parts.box('timber', '#554737', [0.47, 0.108, 0.234], [-0.28, 0.037, 0.644], [0, -0.04, 0])
  parts.box('timber', '#786352', [0.51, 0.086, 0.273], [-0.266, 0.133, 0.637], [0, 0.07, -0.012])
  const tilt = 0.93
  const can = new CylinderGeometry(0.101, 0.087, 0.19, 22, 5, true)
  parts.add(can, 'steel', '#884b34', [-0.622, 0.118, 0.66], [tilt, 0, 0])
  const stain = can.getAttribute('color')
  for (let i = 0; i < stain.count; i++) {
    const rust = 0.25 + 1.2 * parts.random()
    stain.setXYZ(i, stain.getX(i) * rust, stain.getY(i) * rust, stain.getZ(i) * rust)
  }
  parts.add(
    new CylinderGeometry(0.087, 0.087, 0.006, 22),
    'steel',
    '#4d352a',
    [-0.622, 0.061, 0.584],
    [tilt, 0, 0],
  )
  parts.add(
    new TorusGeometry(0.101, 0.004, 5, 22),
    'steel',
    '#694031',
    [-0.622, 0.175, 0.736],
    [quarter + tilt, 0, 0],
  )
  vessel(parts, 0.15, -0.015, 0.98, 0.308, 0.35, '#18232c')
  parts.add(new CylinderGeometry(0.298, 0.297, 0.003, 40), 'steel', '#404953', [0.15, 0.274, 0.98])
  for (const side of [-1, 1]) {
    parts.add(
      new TorusGeometry(0.062, 0.006, 5, 14, Math.PI).scale(1, 0.33, 1),
      'steel',
      '#242831',
      [0.15 + side * 0.3, 0.329, 0.98],
      [quarter, side * quarter, 0],
    )
  }
  for (const a of [-0.78, 0, 0.78]) {
    parts.add(
      new CylinderGeometry(0.025, 0.025, 0.001, 6).scale(0.58, 1, 1),
      'timber',
      '#d0944b',
      [0.21 + Math.sin(a) * 0.019, 0.277, 0.84 + Math.cos(a) * 0.019],
      [0, a, 0],
    )
  }
}

// IMG_3745 and IMG_3763. Local +Z faces the lane. The white hatch is swung
// back against the left half of the roof, exposing the spindle and chain.
export function well(parts: FenceParts, { radius, height }: Site['well']) {
  const timber = '#826048'
  const teal = '#86b3b5'
  const iron = '#554838'
  const base = height + 0.065
  wellRing(parts, radius, height)
  windlass(parts, base)
  doorstep(parts)
  for (const side of [-1, 1]) {
    for (const distance of [0.35, 0.501]) {
      const board = new BoxGeometry(1.35, 0.065, 0.148, 36, 2, 1)
      parts.add(board, 'timber', '#99785b', [0, height + 0.032, side * distance])
      const { position, color, uv } = board.attributes
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i)
        const y = position.getY(i) - height
        const z = position.getZ(i)
        // Worn pale patch where the pail is dragged over the splintered sill.
        const wear = Math.max(0, 1 - Math.abs(x - 0.27) * 3.5) * (z > 0 ? 1 : 0)
        if (z > 0.57) {
          position.setZ(i, z + 0.004 * Math.sin(117 * x + y * 25) - 0.012 * wear)
          position.setY(i, height + y - 0.006 * wear)
        }
        const k = (y < 0.055 ? 0.61 : 1) + wear * (0.88 + parts.random())
        color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * k)
        uv.setXY(i, z * 1.2 + y, x * 0.64)
      }
      board.computeVertexNormals()
    }
    parts.box('timber', timber, [0.24, 0.065, 0.55], [side * 0.475, height + 0.032, 0])
    for (let i = -4; i <= 4; i++) {
      const h = 0.78 - 0.17 * Math.abs(i)
      parts.box('timber', '#6e5644', [0.032, h, 0.113], [side * 0.595, base + h / 2, i * 0.114])
    }
    parts.box('timber', timber, [0.09, 0.72, 0.09], [side * 0.53, base + 0.36, 0])
  }
  const angle = -Math.atan2(0.58, 0.87)
  // The free edge stands a few centimetres proud of the fixed roofing.
  const swing = 0.087
  const hingeLift = 0.036
  // Coordinates measured up the slope from the eaves.
  function sheet(x: number, start: number, end: number, w: number, back = false, hatch = false) {
    const ribs = Math.round(w / 0.134)
    const panel = new PlaneGeometry(w, end - start, 4 * ribs, 4)
    const pos = panel.attributes.position
    const paint = new Color(hatch ? '#f1f5f6' : teal)
    const oxide = new Color('#936443')
    const tint = pos.clone()
    for (let i = 0; i < pos.count; i++) {
      const j = i % (ribs * 4 + 1)
      const row = Math.floor(i / (ribs * 4 + 1))
      const u = (Math.floor(j / 4) + [0, 0.59, 0.69, 0.91][j % 4]) / ribs
      const along = x + w * (u - 0.5)
      const cutout = start === 0.62 && along > 0 && along < 0.536
      const edge = row === 4 && (start === 0 || hatch || cutout)
      const chip = edge ? parts.random() : 0
      const t = [end, end - 0.028, (start + end) / 2, start + 0.016, start][row]
      const bow = 0.002 * Math.sin(along * 17 + t * 6)
      const rib = j % 4 < 2 ? 0 : hatch ? -0.009 : 0.016
      pos.setXYZ(i, along, t + 0.007 * chip, rib + bow - chip * 0.006)
      const k = 0.92 + 0.15 * parts.random()
      const c = chip > 0.84 ? oxide : paint
      tint.setXYZ(i, c.r * k, c.g * k, c.b * k)
    }
    panel.setAttribute('color', tint)
    if (hatch) panel.rotateY(swing).translate(0, 0, hingeLift)
    // Duplicate the profile corners so the standing ribs keep their hard folds.
    const folded = panel.toNonIndexed()
    folded.computeVertexNormals()
    folded.setIndex(Array.from({ length: folded.attributes.position.count }, (_, i) => i))
    folded.rotateX(angle).translate(0, base - 0.015, 0.58)
    if (back) {
      folded.rotateY(Math.PI)
      // Unpainted underside visible through the open hatch.
      parts.add(folded.clone(), 'steel', '#726b60', [0, -0.003, 0.004])
    }
    const finish = folded.attributes.color
    parts.add(folded, 'steel', teal, [0, 0, 0])
    folded.setAttribute('color', finish)
  }
  sheet(0, 0, 1.05, 1.34, true)
  sheet(0, 0.62, 1.05, 1.34)
  sheet(-0.335, 0, 0.62, 0.67)
  sheet(0.603, 0, 0.62, 0.134)
  sheet(-0.268, 0.015, 0.62, 0.536, false, true)
  // Distances along and perpendicular to the sloping metal sheet.
  function onRoof(x: number, t: number, lift: number): [number, number, number] {
    return [
      x,
      base - 0.015 + t * Math.cos(angle) - lift * Math.sin(angle),
      0.58 + t * Math.sin(angle) + lift * Math.cos(angle),
    ]
  }
  for (const side of [-1, 1]) {
    parts.box(
      'steel',
      '#9abdc1',
      [1.37, 0.072, 0.009],
      [0, base + 0.849, 0.02 * side],
      [angle * side, 0, 0],
    )
  }
  function hatchFrame(
    width: number,
    length: number,
    depth: number,
    color: string,
    x: number,
    t: number,
  ) {
    const beam = new BoxGeometry(width, length, depth)
    const uv = beam.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i)
      const v = uv.getY(i)
      if (width > length) uv.setXY(i, v * length, u * width)
      else uv.setXY(i, u * width, v * length)
    }
    const lift = depth / 2
    beam.translate(x, t, lift).rotateY(swing).translate(0, 0, hingeLift).rotateX(angle)
    parts.add(beam, 'timber', color, [0, base - 0.015, 0.58])
  }
  for (const x of [-0.512, -0.014]) {
    hatchFrame(0.055, 0.598, 0.053, '#987761', x, 0.316)
  }
  for (const t of [0.094, 0.55]) {
    hatchFrame(0.45, 0.046, 0.029, '#c59a7e', -0.263, t)
  }
  // A yellow leaf caught under the lower crosspiece in both 3745 and 3773.
  const leaf = new CylinderGeometry(0.036, 0.035, 0.001, 7)
    .scale(1, 1, 0.68)
    .rotateX(quarter - 0.3)
    .rotateZ(0.38)
    .translate(-0.36, 0.125, 0.008)
    .rotateY(swing)
    .translate(0, 0, hingeLift)
    .rotateX(angle)
  parts.add(leaf, 'steel', '#a59853', [0, base - 0.015, 0.58])
  parts.box('timber', timber, [0.042, 0.62, 0.052], onRoof(0.55, 0.31, -0.025), [angle, 0, 0])
  const latch = new CylinderGeometry(0.006, 0.006, 0.042, 7)
  parts.box('timber', '#9c896d', [0.093, 0.022, 0.013], onRoof(0.556, 0.295, 0.022), [angle, 0, 0.4])
  parts.add(latch, 'steel', iron, onRoof(0.578, 0.302, 0.015), [quarter + angle, 0, 0])
  for (const t of [0.16, 0.49]) {
    parts.add(new CylinderGeometry(0.008, 0.008, 0.069, 8), 'steel', iron, onRoof(0.014, t, 0.055), [
      angle,
      0,
      0,
    ])
  }
  for (const t of [0.637, 1.011]) {
    for (let i = 0; i < 10; i++) {
      if (t > 1 ? i % 3 !== 0 : i < 4) continue
      parts.add(
        new CylinderGeometry(0.006, 0.006, 0.008, 6),
        'steel',
        iron,
        onRoof(-0.628 + i * 0.134, t, t > 1 ? 0.023 : 0.003),
        [quarter + angle, 0, 0],
      )
    }
  }
}
