import { BoxGeometry, Color, CylinderGeometry, PlaneGeometry } from 'three'
import { streetWicket } from '../terrain/frontage.ts'
import { brokenSheet, type FenceParts } from './parts.ts'
import { gateAtlas } from './surfaces.ts'

type Point = [number, number, number]
const oxide = '#603d2d'

// A continuous crop across the two leaves preserves the uneven paint loss
// in IMG_3722. The same marks line up along the seams on the patched edges.
function paintedBox(
  parts: FenceParts,
  size: Point,
  center: Point,
  start: number,
  span: number,
  yaw = 0,
) {
  const post = start >= gateAtlas.leaf * 2 + gateAtlas.wicket
  const geometry = new BoxGeometry(...size, post ? 3 : 1)
  const uv = geometry.getAttribute('uv')
  const pos = geometry.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    // Small chamfers on the vertical edges of the cast gateposts.
    if (post) {
      if (Math.abs(pos.getX(i)) < 0.06) pos.setX(i, Math.sign(pos.getX(i)) * 0.067)
      else pos.setZ(i, Math.sign(pos.getZ(i)) * 0.072)
    }
    const across = i < 8 ? uv.getX(i) : 0.5 - pos.getX(i) / size[0]
    const back = !post && geometry.attributes.normal.getZ(i) > 0
    uv.setXY(
      i,
      (start + 2 + across * (span - 4)) / gateAtlas.width,
      ((back ? 0 : 1) + 0.005 + uv.getY(i) * (post ? 0.86 : 0.99)) / 2,
    )
  }
  if (post) geometry.computeVertexNormals()
  parts.add(geometry, 'enamel', '#ffffff', center, [0, yaw, 0])
}

/** IMG_3721–23 and older photo 166. Local X increases to the left as seen from the road. */
export function streetGate(parts: FenceParts, length: number, height: number, color: string) {
  const { span: wicket, hingeX, hingeZ, tipX, tipZ } = streetWicket
  const middle = (wicket + length) / 2
  const top = height - 0.1
  const bottom = 0.065
  const midY = (top + bottom) / 2
  const { leaf } = gateAtlas

  for (const [index, x] of [0, wicket, length].entries()) {
    const start = leaf * 2 + gateAtlas.wicket + index * 62
    paintedBox(parts, [0.15, height, 0.16], [x, height / 2, 0], start, 62)
    parts.box('steel', color, [0.09, 0.09, 0.09], [x, height, 0])
    // The concrete caps have blunt sides and a pointed crown.
    const cap = new BoxGeometry(0.15, 0.174, 0.15, 2, 3, 1)
    const vertices = cap.getAttribute('position')
    for (let i = 0; i < vertices.count; i++) {
      const y = vertices.getY(i)
      if (Math.abs(y) > 0.08 && Math.abs(vertices.getX(i)) > 0.05) {
        vertices.setY(i, y > 0 ? 0.032 : -0.043)
      }
    }
    const uv = cap.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (start + uv.getX(i) * 60) / gateAtlas.width, 0.941 + uv.getY(i) * 0.055)
    }
    cap.computeVertexNormals()
    parts.add(cap, 'enamel', '#e8f2ff', [x, height + 0.084, 0])
    for (const y of [0.36, 1.28]) {
      const pin = x + (x === length ? -hingeX : hingeX)
      parts.box('steel', color, [0.106, 0.048, 0.046], [(x + pin) / 2, y, 0.074])
      parts.add(new CylinderGeometry(0.018, 0.018, 0.13, 10), 'steel', oxide, [pin, y, hingeZ])
    }
  }

  // Local panel coordinates start at the centre of each sheet.
  function panel(x: number, z: number, width: number, yaw: number, start: number, count: number) {
    const point = (u: number, y: number, depth = 0): Point => [
      x + u * Math.cos(yaw) + depth * Math.sin(yaw),
      y,
      z - u * Math.sin(yaw) + depth * Math.cos(yaw),
    ]
    const frame = (size: Point, center: Point, tint = color) =>
      parts.box('steel', tint, size, center, [0, yaw, 0])
    paintedBox(
      parts,
      [width, top - bottom, 0.008],
      point(0, midY),
      start,
      yaw ? gateAtlas.wicket : leaf,
      yaw,
    )
    for (const y of [bottom + 0.018, top - 0.015]) {
      frame([width, 0.032, 0.034], point(0, y, 0.02), y < midY ? '#63564a' : '#395675')
    }
    for (const edge of [-1, 1]) {
      frame([0.032, top - bottom, 0.032], point((edge * (width - 0.032)) / 2, midY, 0.022))
    }
    frame([width, 0.009, 0.009], point(0, height - 0.007, 0.008), '#7093a2')
    for (let i = 0; i < count; i++) {
      const u = width * ((i + 0.5) / count - 0.5)
      const tab = new BoxGeometry(0.073, 0.047, 0.009, 1, 3)
      const corners = tab.attributes.position
      for (let j = 0; j < corners.count; j++) {
        if (corners.getY(j) > 0.02) corners.setX(j, corners.getX(j) * 0.67)
      }
      tab.computeVertexNormals()
      const blue = i % 5 ? '#679ab6' : '#607987'
      parts.add(tab, 'steel', blue, point(u, top + 0.022, 0.006), [0, yaw, 0])
      frame([0.012, 0.054, 0.012], point(u, top + 0.068, 0.007), i % 4 === 1 ? oxide : blue)
    }
    if (yaw) {
      const latch = width / 2 - 0.055
      for (const y of [0.73, 0.842]) {
        frame([0.017, 0.016, 0.067], point(latch, y, -0.033), oxide)
      }
      frame([0.015, 0.126, 0.015], point(latch, 0.786, -0.064), '#3d6877')
    } else {
      // Welds on the short side pieces at the gateposts.
      const side = x < middle ? -1 : 1
      const seam = side * (width / 2 - 0.27)
      frame([0.006, top - bottom, 0.004], point(seam, midY, -0.005), '#514943')
      frame([0.27, 0.006, 0.004], point(seam + side * 0.135, top - 0.526, -0.005), '#514943')

      // IMG_3773 at 106 s and October 430–432 s. Each leaf has a complete
      // X, two straps and a round tie bar. Take the chipped paint from the
      // same atlas row as the reverse of the sheet, at its physical scale.
      function strap(length: number, h: number, y: number, z: number, tilt = 0) {
        const bar = new BoxGeometry(length, h, 0.015)
        const { uv, position } = bar.attributes
        const row = 0.15 + parts.random() * 0.24
        for (let j = 0; j < uv.count; j++) {
          uv.setXY(j, 0.42 + position.getX(j) * 0.218, row + position.getY(j) * 0.31)
        }
        parts.add(bar, 'enamel', '#dbdbd5', point(0, y, z), [0, 0, tilt])
      }
      const run = width - 0.075
      const rise = top - bottom - 0.06
      for (const slope of [-1, 1]) {
        strap(Math.hypot(run, rise), 0.032, midY, 0.02 + slope * 0.008, slope * Math.atan2(rise, run))
      }
      for (const y of [0.36, 1.28]) strap(width, 0.046, y, 0.044)
      parts.add(
        new CylinderGeometry(0.014, 0.014, width, 9),
        'steel',
        '#65737a',
        point(0, 0.666, 0.057),
        [0, 0, Math.PI / 2],
      )
    }
  }

  const width = middle - wicket - 0.095
  for (const side of [-1, 1]) {
    panel(middle + side * (width / 2 + 0.006), 0, width, 0, side === 1 ? 0 : leaf, 7)
  }
  const yaw = Math.atan2(hingeZ - tipZ, tipX - hingeX)
  const door = Math.hypot(tipX - hingeX, tipZ - hingeZ)
  panel((hingeX + tipX) / 2, (hingeZ + tipZ) / 2, door, yaw, leaf * 2, 4)
  // The threshold spans only the foot opening. The loose sheet rests
  // against the inside of the adjoining vehicle leaf (October 426–434 s).
  parts.box('timber', '#e5d8c4', [wicket - 0.15, 0.083, 0.15], [wicket / 2, 0.014, 0])
  brokenSheet(parts, middle - 1.12, 1.06, 0.91, false)
  roadsideDetails(parts)
}

function roadsideDetails(parts: FenceParts) {
  parts.box('steel', '#8e7860', [0.46, 0.28, 0.012], [-0.308, 1.305, -0.032], [0, 0, 0.034])
  parts.add(
    new PlaneGeometry(0.46, 0.28),
    'address',
    '#ffffff',
    [-0.308, 1.305, -0.039],
    [0, Math.PI, 0.034],
  )
  for (const [x, y] of [
    [-0.52, 1.425],
    [-0.095, 1.443],
    [-0.31, 1.175],
  ]) {
    parts.add(
      new CylinderGeometry(0.009, 0.009, 0.008, 8),
      'steel',
      oxide,
      [x, y, -0.04],
      [Math.PI / 2, 0, 0],
    )
  }

  // Inverted ribbed water container tied to the boards below the plate.
  function bottle(high: number, low: number, h: number, y: number, tint: string) {
    parts.add(
      new CylinderGeometry(high, low, h, 16),
      'steel',
      tint,
      [-0.17 + (y - 0.96) * 0.085, y, -0.12 - (y - 0.96) * 0.14],
      [-0.14, 0, -0.085],
    )
  }
  bottle(0.089, 0.089, 0.254, 1, '#6798af')
  bottle(0.089, 0.032, 0.065, 0.842, '#5585a3')
  bottle(0.034, 0.034, 0.023, 0.802, '#23458d')
  for (let i = 0; i < 8; i++) bottle(0.094, 0.094, 0.008, 0.884 + i * 0.031, '#94b8c7')
  bottle(0.096, 0.096, 0.006, 0.947, '#403731')
  parts.box('steel', '#403731', [0.19, 0.005, 0.005], [-0.34, 0.947, -0.115])
  parts.box('steel', '#403731', [0.005, 0.005, 0.11], [-0.435, 0.947, -0.064])

  // IMG_3723 and October 464–466 s. Only streaks of the blue finish remain
  // on the rough backrest. The four cut rounds are lighter than the boards.
  const seat = -2.13
  for (const side of [-1, 1]) {
    parts.post(0.146, 0.37, [seat + side * 1.02, 0.14, -0.34], '#ebddc5', side * 0.073)
    parts.post(0.088, 0.37, [seat + side * 0.8, 0.14, -0.31], '#d8c8b6', -0.088)
    parts.box(
      'timber',
      '#729cb0',
      [0.046, 1.04, 0.075],
      [seat + side * 0.59, 0.496, -0.246],
      [0.272, 0, -side * 0.093],
    )
  }
  parts.box('timber', '#b6aa99', [2.32, 0.038, 0.232], [seat, 0.342, -0.352])
  const blue = new Color('#3e91b4')
  const tone = new Color()
  for (const y of [0.652, 0.864]) {
    const z = -0.298 + (y - 0.496) * 0.279
    const plank = new BoxGeometry(2.25, 0.113, 0.033, 48, 4)
    const { uv, position } = plank.attributes
    for (let i = 0; i < uv.count; i++) {
      const x = position.getX(i)
      const h = position.getY(i)
      position.setY(i, h + 0.004 * Math.sin(9 * x + y * 21) + 0.002 * Math.cos(69 * x))
      uv.setXY(i, y + h * 1.7, x * 0.72)
    }
    plank.computeVertexNormals()
    parts.add(plank, 'timber', '#b6afa4', [seat, y, z], [0.272, 0, -0.023])
    const tint = plank.attributes.color
    for (let i = 0; i < tint.count; i++) {
      const x = position.getX(i) - seat
      const patch = Math.max(0, 1 - 6 * Math.min(Math.abs(x + 0.49), Math.abs(x - 0.93)))
      const paint = parts.random() ** 2 * (y > 0.8 ? 0.28 + 0.72 * patch : 0.21)
      tone.fromBufferAttribute(tint, i).lerp(blue, paint)
      tint.setXYZ(i, tone.r, tone.g, tone.b)
    }
    for (const side of [-1, 1]) {
      const x = side * (0.59 - (y - 0.496) * 0.093)
      parts.add(
        new CylinderGeometry(0.007, 0.007, 0.011, 7),
        'steel',
        oxide,
        [seat + x, y - 0.023 * x, z - 0.017],
        [Math.PI / 2, 0, 0],
      )
    }
  }
}
