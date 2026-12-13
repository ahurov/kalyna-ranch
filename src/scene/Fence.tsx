import { RemovalGhost } from './yard/RemovalGhost.tsx'
import { followStreet, frontage } from './terrain/frontage.ts'
import { useEffect, useMemo } from 'react'
import { BoxGeometry, Color, DoubleSide, FrontSide, PlaneGeometry, Quaternion, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { eastDivider } from '../model/yard.ts'
import { pathSegments } from '../model/index.ts'
import type { Fence as FenceModel } from '../model/index.ts'
import { streetGate } from './fence/gate.ts'
import { brokenSheet, FenceParts } from './fence/parts.ts'
import { surfaceMap } from './fence/surfaces.ts'

// IMG_3773 at 24, 34.9, 38, 53.9 and 65 s. Approximate distance from
// the street, exposed height, lateral displacement at the top and mesh sag.
// The wire across the pale trunk is visible at 66–71 s in IMG_3773.
const eastStakes = [
  [0, 1.12, 0, 0.085],
  [1.55, 0.94, -0.1, 0.13],
  [3.42, 1.01, -0.04, 0.19],
  [5.93, 0.86, 0.17, 0.47],
  [8.54, 0.98, 0.09, 0.26],
  [11.42, 0.87, 0.29, 0.44],
  [14.27, 1.07, -0.14, 0.16],
  [16.68, 1.02, 0.11, 0.38],
  [19.12, 1.13, 0, 0],
]

// Photo 148. Worn cuts and pale lichen concentrated on the props and post heads.
function oldTimber(parts: FenceParts, foot: Vector3, head: Vector3, size: number) {
  const axis = head.clone().sub(foot)
  const wood = new BoxGeometry(size, axis.length(), size * 0.86, 3, 20, 3)
  const { position, uv } = wood.attributes
  const offset = parts.random()
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const z = position.getZ(i)
    const t = position.getY(i) / axis.length() + 0.5
    const split = t > 0.999 ? x * 0.28 + z * 0.21 + 0.012 * Math.sin(x * 80) : 0
    position.setXYZ(i, x + 0.009 * Math.sin(t * 5), position.getY(i) + split, z)
    uv.setX(i, offset + uv.getX(i) * size * 1.25)
  }
  wood.computeVertexNormals()
  wood.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis.normalize()))
  const mid = foot.clone().lerp(head, 0.5)
  parts.add(wood, 'timber', offset < 0.55 ? '#6e6255' : '#766f61', [mid.x, mid.y, mid.z])
  const tint = wood.attributes.color
  const lichen = new Color('#b7bba2')
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i)
    const patch = Math.sin(19 * y + offset * 30) + Math.sin(43 * position.getZ(i) + 8 * y)
    if (patch + parts.random() + y > 2.55) tint.setXYZ(i, lichen.r, lichen.g, lichen.b)
  }
}

// IMG_3773, 35–65 s. The old mesh hangs from leaning stakes inside the parcel.
// Interpolate both edges between the actual tie points so the fabric follows the posts.
function wireFence(parts: FenceParts, fence: FenceModel, length: number, start = 0, verge = false) {
  const { random } = parts
  const count = verge ? eastStakes.length - 1 : Math.max(1, Math.round(length / fence.postSpacing))
  const width = length / count
  const stakes = Array.from({ length: count + 1 }, (_, i) => {
    if (verge) {
      const [distance, top, depth] = eastStakes[i]
      const x = (distance * length) / eastStakes[count][0]
      const size = 0.09 + random() * 0.045
      const head = new Vector3(x, top, depth + size / 2)
      oldTimber(parts, new Vector3(x, -0.07, size / 2), head, size)
      if (i === 3 || i === 4 || i === 6 || i === count) {
        const run = i === count ? 0.85 : i === 4 ? -0.34 : 0.44
        oldTimber(
          parts,
          new Vector3(x - 0.22, -0.05, run),
          head.clone().add(new Vector3(-0.065, -0.12, 0)),
          0.068,
        )
      }
      return { x, height: top - 0.065, slope: depth / top }
    }
    const x = start + i * width
    const height = fence.height - random() * 0.19
    const lean = i === 0 || i === count ? 0 : (random() - 0.43) * 0.52
    const top = height + 0.07 + random() * 0.15
    const depth = Math.tan(lean) * top
    const size = 0.076 + random() * 0.052
    const shade = i % 3 === 1 ? '#a69f95' : fence.color
    parts.box(
      'timber',
      shade,
      [size, top / Math.cos(lean) + 0.11, size],
      [x, top / 2, depth / 2 + size / 2],
      [lean, 0, (random() - 0.5) * 0.025],
    )
    if (start === 0 && (i === 3 || i === 5)) {
      const rise = top - 0.1
      const run = (i === 3 ? 0.46 : -0.36) - depth
      parts.box(
        'timber',
        '#726557',
        [0.071, Math.hypot(rise, run), 0.064],
        [x + size * 0.75, rise / 2, depth + size / 2 + run / 2],
        [-Math.atan2(run, rise), 0, 0],
      )
    }
    return { x, height, slope: Math.tan(lean) }
  })

  for (let i = 0; i < count; i++) {
    const a = stakes[i]
    const b = stakes[i + 1]
    const span = b.x - a.x
    const sag = verge ? eastStakes[i][3] : 0.045 + random() ** 2 * 0.19
    const bow = verge && i === 0 ? -0.09 : (random() - 0.5) * 0.18
    const sheet = new PlaneGeometry(span, 1, verge ? 24 : 8, verge ? 10 : 3)
    const { position, uv } = sheet.attributes
    for (let j = 0; j < position.count; j++) {
      const u = uv.getX(j)
      const v = uv.getY(j)
      const dip = 4 * u * (1 - u)
      const fold = verge ? dip * Math.sin(16 * u + i + v * 2) : 0
      const height = a.height + (b.height - a.height) * u - sag * dip + 0.065 * fold
      const y = 0.035 + v * (height - 0.035)
      const z = (a.slope + (b.slope - a.slope) * u) * y + dip * bow * (1 - v)
      position.setXYZ(
        j,
        a.x + u * span + 0.03 * fold,
        y,
        z + fold * 0.09 + (verge ? dip * sag * v * 0.5 : 0),
      )
      uv.setXY(j, u * Math.round(span / 0.074), verge ? y / 0.102 + 0.38 * fold : v * 11)
    }
    if (verge && sag > 0.35) {
      // Torn back from the centre of the span, with a ragged fringe at ground level.
      const indices = sheet.index!
      const kept = []
      for (let j = 0; j < indices.count; j += 3) {
        const vertex = indices.getX(j)
        const distance = Math.abs(position.getX(vertex) - a.x - span / 2)
        if (distance > position.getY(vertex) + 0.18 + Math.sin(uv.getY(vertex) * 2) * 0.06)
          kept.push(vertex, indices.getX(j + 1), indices.getX(j + 2))
      }
      sheet.setIndex(kept)
    }
    sheet.computeVertexNormals()
    parts.add(sheet, 'chainLink', verge ? '#47392f' : '#aca99e', [0, 0, 0])
    if (verge) {
      // Bent selvedge and surviving wire ties. Keep a thin silhouette even
      // when several diamonds fall inside a single pixel (3773 at 66.7 s).
      for (let k = 0; k < 24; k++) {
        const x = position.getX(k),
          y = position.getY(k),
          z = position.getZ(k)
        if (sag > 0.35 && Math.abs(x - a.x - span / 2) < y + 0.19) continue
        const dx = position.getX(k + 1) - x,
          dy = position.getY(k + 1) - y,
          dz = position.getZ(k + 1) - z
        parts.box(
          'steel',
          '#5c4130',
          [Math.hypot(dx, dy, dz) + 0.002, 0.007, 0.007],
          [x + dx / 2, y + dy / 2, z + dz / 2],
          [0, -Math.atan2(dz, dx), Math.atan2(dy, Math.hypot(dx, dz))],
        )
      }
      for (const y of [0.17, a.height - 0.065])
        parts.box('steel', '#755441', [0.14, 0.012, 0.15], [a.x, y, a.slope * y + 0.055])
      continue
    }
    // A taut support wire remains where the top of the mesh has pulled away.
    const dz = b.slope * b.height - a.slope * a.height
    const dy = b.height - a.height
    const run = Math.hypot(width, dy)
    parts.box(
      'steel',
      '#695748',
      [Math.hypot(run, dz), 0.008, 0.008],
      [(a.x + b.x) / 2, (a.height + b.height) / 2, a.slope * a.height + dz / 2],
      [0, -Math.atan2(dz, run), Math.atan2(dy, width)],
    )
  }
}

function pickets(parts: FenceParts, fence: FenceModel, length: number, start = 0, end = length) {
  const { random } = parts
  const { height } = fence
  const east = fence.id === 'street-n3-east'
  const cross = fence.id === 'fence-east'
  const side = fence.id === 'fence-west'
  const street = !side && !cross
  const spans = Math.max(1, Math.round((end - start) / fence.postSpacing))
  const width = (end - start) / spans
  const color = cross ? '#87866c' : side ? '#958772' : fence.color
  // The outer end leans back into the orchard. The gate end meets the number plate.
  const slope = (x: number) => {
    if (east) return 0.145 * (1 - x / length) ** 3
    if (side) return 0.17 * Math.sin(end - x) * Math.max(0, 1 - (end - x) / 10)
    return 0
  }
  // The outermost pickets have settled with the leaning corner post.
  // IMG_3773 at 35 and 65 s puts their tops around Y 0.81 m.
  const drop = (x: number) => (east ? 0.135 * Math.max(0, 1 - x / (width * 1.65)) : 0)
  for (let i = 0; i <= spans; i++) {
    const x = start + i * width
    const h = height * (0.89 + random() * 0.08) - drop(x)
    if (fence.id === 'street-n3-west' && i === 0) {
      // The squared stake protrudes above the boards beside the gate (October 482 s).
      oldTimber(parts, new Vector3(x + 0.16, -0.06, 0.111), new Vector3(x + 0.14, 1.65, 0.111), 0.11)
    } else {
      parts.post(0.062, h + 0.08, [x, h / 2 - 0.04, 0.11 + (slope(x) * h) / 2], color, slope(x))
    }
    if (i === spans) break
    const rails = [height * (street ? 0.16 : 0.23), height * 0.72]
    const slopeChange = slope(x + width) - slope(x)
    for (const y of rails) {
      const dz = slopeChange * y
      parts.box(
        'timber',
        color,
        [Math.hypot(width, dz), 0.083, 0.05],
        [x + width / 2, y, 0.038 + slope(x) * y + dz / 2],
        [slope(x), -Math.atan2(dz, width), 0],
      )
    }

    // Boards behind the seat, and those by the log building, nearly touch.
    const close = east && (i === spans - 1 || i === 0)
    const pitch = side || cross ? 0.162 : close ? 0.101 : 0.127
    const count = Math.max(1, Math.round(width / pitch))
    const step = width / count
    const lean = (random() - 0.5) * (street ? 0.042 : 0.11)
    for (let j = 0; j < count; j++) {
      if (!street && random() < (side ? 0.14 : 0.07)) continue
      const center = x + step * (j + 0.5)
      const split = random() < (street ? 0.025 : 0.16)
      const brokenEnd = east && i === 0 && (j === 2 || j === 4)
      // Three pickets have shorter tops where the tree leans over the lane.
      const trimmed =
        fence.id === 'street-n3-west' &&
        Math.abs(fence.path[0][0] + center - (frontage.treeX + 0.16)) < 0.21
      const top =
        height -
        drop(center) -
        (trimmed ? 0.32 : 0.02) +
        Math.sin(center * 1.1) * 0.026 +
        (random() - 0.5) * 0.045 -
        (split ? random() * 0.23 : brokenEnd ? 0.12 : 0)
      const w = Math.min(step - 0.005, 0.081 + random() * 0.025)
      const leanAtCorner = side && center > end - 7 ? 0.097 * Math.sin(1.6 * center) : 0
      const tilt = lean + leanAtCorner + (random() - 0.5) * 0.022
      const yaw = (random() - 0.5) * 0.12
      // The boards follow the straight rails between pairs of leaning posts.
      const depth = slope(x) + ((center - x) / width) * slopeChange + (random() - 0.5) * 0.012

      // Uneven saw cuts, a split or worn corner, and a slight bow between the rails.
      const board = new BoxGeometry(w, top - 0.025, 0.026, street ? 3 : 1, 5, 1)
      const { position, uv } = board.attributes
      const offset = random()
      const chip = (split ? 0.071 : 0.014) * (random() - 0.5)
      const warp = (random() - 0.5) * 0.017
      for (let k = 0; k < position.count; k++) {
        const v = position.getY(k) / (top - 0.025) + 0.5
        const across = position.getX(k) / w
        if (v > 0.99) {
          const notch =
            street && Math.abs(across) < 0.25
              ? Math.sin(across * 7 + center * 73) * (split ? 0.041 : 0.009)
              : 0
          position.setY(k, position.getY(k) + chip * across * 2 + notch)
        } else if (street && v < 0.01) {
          // The low rail shows beneath occasional short, rotted feet (October 448, 466 s).
          const gap = 0.14 * offset ** 18 + 0.022 * Math.sin(27 * center + across)
          position.setY(k, position.getY(k) + gap)
        }
        position.setZ(k, position.getZ(k) + warp * Math.sin(v * Math.PI))
        // Vary both axes so neighbouring knots don't line up across the span.
        uv.setXY(k, offset + uv.getX(k) * w * 1.25, uv.getY(k) + center * 4.82)
      }
      board.computeVertexNormals()
      const mid = (top + 0.025) / 2
      const finish = offset < 0.25 ? '#b8b6b2' : offset < 0.73 ? '#a09f98' : color
      const origin: [number, number, number] = [center, mid, mid * depth]
      const rotation: [number, number, number] = [depth, yaw, tilt]
      parts.add(board, 'timber', street ? finish : color, origin, rotation)
      if (street) {
        // IMG_3723–24. Damp staining creeps up the ends of individual boards.
        const tint = board.attributes.color
        const damp = 0.12 + Math.min(0.26, Math.abs(chip) * 37) + Math.abs(warp) * 26
        for (let k = 0; k < position.count; k++) {
          const stain = Math.max(0, 1 - position.getY(k) / damp)
          // The reverse under the forked tree is green in IMG_3773 at 109 s.
          const moss = !east && center < 4 && board.attributes.normal.getZ(k) > 0.5 ? 0.4 : 0
          tint.setXYZ(
            k,
            tint.getX(k) * (1 - stain * 0.42) * (1 - moss * 0.65),
            tint.getY(k) * (1 - stain * 0.37),
            tint.getZ(k) * (1 - stain * 0.45) * (1 - moss),
          )
        }
        // Flat nail heads follow the same bow and rotation as the boards.
        for (const y of rails) {
          const z = warp * Math.sin(((y - 0.025) / (top - 0.025)) * Math.PI)
          const nail = new PlaneGeometry(0.009, 0.012)
          nail.rotateY(Math.PI).translate(0, y - mid, z - 0.014)
          parts.add(nail, 'steel', '#594234', origin, rotation)
        }
      }
    }
  }
}

// From the pen, a low mesh span runs from the street to the first leaning
// pickets (October 490 s, IMG_3773 at 109–114 s). Keep the join fixed in
// the yard when a proposed frontage shortens the run at the street end.
function westCorner(parts: FenceParts, fence: FenceModel, length: number) {
  const join = fence.path[0][1] - (frontage.gateZ + 3.65)
  const run = length - join - 0.09
  pickets(parts, fence, length, 0, join)
  parts.wire(run, 0.84, join + run / 2)
  oldTimber(parts, new Vector3(join, 0.88, 0), new Vector3(join + run, 0.83, 0), 0.074)
  oldTimber(
    parts,
    new Vector3(join + run * 0.64, -0.06, 0.05),
    new Vector3(join + run * 0.73, 0.96, 0.05),
    0.085,
  )
  oldTimber(parts, new Vector3(join + 0.84, 0.015, -0.06), new Vector3(join, 0.37, -0.06), 0.064)
  brokenSheet(parts, join - 0.84, 0.88, 0.94, true)
}

function proposal(parts: FenceParts, fence: FenceModel, length: number) {
  const { height, color, postSpacing } = fence
  const spans = Math.max(1, Math.round(length / postSpacing))
  const width = length / spans
  const steel = '#393e42'
  for (let i = 0; i <= spans; i++) {
    const x = i * width
    parts.box('steel', steel, [0.078, height + 0.035, 0.078], [x, height / 2 + 0.0175, 0.056])
    parts.box('steel', '#515558', [0.088, 0.015, 0.088], [x, height + 0.0425, 0.056])
    if (fence.infill === 'slats' && i < spans) {
      const count = Math.max(1, Math.round(height / 0.15))
      for (let j = 0; j < count; j++) {
        const y = height - 0.055 - (j * height) / count
        parts.box('timber', color, [width - 0.005, 0.11, 0.034], [x + width / 2, y, 0])
      }
    }
  }
  if (fence.infill === 'slats') return

  // Fold a sheet into flat trapezoidal corrugations so highlights follow the sun.
  const ribs = Math.max(1, Math.round(length / 0.14))
  const sheet = new PlaneGeometry(length, height - 0.055, ribs * 4)
  const vertices = sheet.getAttribute('position')
  const offset = [0, 0.51, 0.63, 0.88]
  for (let i = 0; i < vertices.count; i++) {
    const j = i % (ribs * 4 + 1)
    vertices.setX(i, ((Math.floor(j / 4) + offset[j % 4]) * length) / ribs)
    vertices.setZ(i, j % 4 < 2 ? 0 : -0.019)
  }
  sheet.computeVertexNormals()
  parts.add(sheet, 'steel', color, [0, (height + 0.055) / 2, 0])
  for (const y of [0.31, height - 0.31]) {
    parts.add(new BoxGeometry(length, 0.046, 0.026, spans * 3), 'steel', steel, [length / 2, y, 0.014])
  }
  parts.add(new BoxGeometry(length, 0.025, 0.034, spans * 3), 'steel', color, [
    length / 2,
    height,
    -0.01,
  ])
}

type Run = 'rearWire' | 'verge' | 'standard' | 'orchard' | 'divider'

function buildSegment(fence: FenceModel, length: number, run: Run) {
  const parts = new FenceParts()
  if (fence.id === 'street-gate') streetGate(parts, length, fence.height, fence.color)
  else if (run === 'orchard') {
    // IMG_3782. Mossy pickets turn across the orchard beside the white post.
    pickets(parts, fence, length)
    parts.box('timber', '#e3dfd6', [0.14, 1.96, 0.14], [length * 0.39, 0.96, -0.076])
    // The cross fence has a braced leaf near the white post (3803, 78 s).
    parts.box('timber', '#655c49', [1.74, 0.085, 0.048], [1.19, 0.61, 0.097], [0, 0, 0.53])
  } else if (run === 'rearWire') {
    // Rusted angle frame next to the picket return, October at 225–282 s.
    wireFence(parts, fence, length)
    for (const y of [0.14, 1.13]) parts.box('steel', '#875440', [3.2, 0.036, 0.041], [1.6, y, 0.01])
    for (const x of [0.04, 3.16]) parts.box('steel', '#744633', [0.044, 1.18, 0.042], [x, 0.58, 0.014])
    parts.box('steel', '#795140', [1.05, 0.032, 0.038], [0.395, 0.745, 0.021], [0, 0, -0.79])
  } else if (run === 'divider') {
    // IMG_3782–83. A braced mesh wicket and the short patch of boards at the wall.
    const opening = 1.56
    const patch = length - 0.94
    wireFence(parts, fence, patch - opening, opening)
    parts.wire(opening, 1.06, opening / 2)
    for (const x of [0.04, opening - 0.04]) {
      parts.box('timber', fence.color, [0.074, 1.11, 0.048], [x, 0.595, 0.072])
    }
    for (const y of [0.09, 0.72, 1.1]) {
      parts.box('timber', fence.color, [opening, 0.074, 0.042], [opening / 2, y, 0.03])
    }
    parts.box(
      'timber',
      fence.color,
      [Math.hypot(opening - 0.16, 0.91), 0.072, 0.035],
      [opening / 2, 0.59, 0.071],
      [0, 0, Math.atan2(0.91, opening - 0.16)],
    )
    pickets(parts, fence, length, patch)
  } else if (fence.infill === 'mesh') wireFence(parts, fence, length, 0, run === 'verge')
  else if (fence.id === 'fence-west') westCorner(parts, fence, length)
  else if (fence.infill === 'picket') {
    const start = fence.id === 'street-n3-west' ? 0.08 : 0
    const end = fence.id === 'street-n3-east' ? length - 0.08 : length
    pickets(parts, fence, length, start, end)
  } else proposal(parts, fence, length)
  return parts.build()
}

function Hologram({ geometry }: { geometry: BufferGeometry }) {
  return (
    <>
      <mesh geometry={geometry} renderOrder={4}>
        <meshBasicMaterial
          color="#11c2e2"
          side={DoubleSide}
          transparent
          opacity={0.22}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <lineSegments renderOrder={5}>
        <edgesGeometry args={[geometry, 42]} />
        <lineBasicMaterial
          color="#86faff"
          transparent
          opacity={0.85}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </lineSegments>
    </>
  )
}

export function Fence({
  fence,
  overlay = false,
  existingFront = true,
  divider = 'existing',
}: {
  fence: FenceModel
  overlay?: boolean
  existingFront?: boolean
  divider?: 'existing' | 'ghost' | 'removed'
}) {
  const segments = useMemo(() => {
    const east = fence.id === 'fence-east'
    // Join side fences to the selected frontage without protruding through a proposal.
    const path = fence.path.map(([x, z]): [number, number] =>
      !existingFront && (east || fence.id === 'fence-west') ? [x, Math.max(z, -16.1)] : [x, z],
    )
    const runs = pathSegments(path).map((segment, i) => ({
      ...segment,
      garden: false,
      batches: buildSegment(
        fence,
        segment.length,
        east && i === 0 ? 'verge' : east && i === 1 ? 'orchard' : east ? 'rearWire' : 'standard',
      ),
    }))
    // IMG_3783. The estimated internal divider branches from the orchard to the house.
    if (east) {
      const { a, b, lengthM: length } = eastDivider
      runs.push({ a, b, length, garden: true, batches: buildSegment(fence, length, 'divider') })
    }
    for (const { a, b, batches } of runs) {
      const yaw = Math.atan2(a[1] - b[1], b[0] - a[0])
      for (const { geometry } of batches) followStreet(geometry, a[0], a[1], yaw)
    }
    return runs
  }, [fence, existingFront])
  useEffect(
    () => () => {
      segments.forEach(({ batches }) => batches.forEach(({ geometry }) => geometry.dispose()))
    },
    [segments],
  )
  return (
    <group name={fence.id} userData={fence.id.startsWith('street-') ? { editId: 'street' } : {}}>
      {segments.map(({ a, b, batches, garden }, i) => {
        if (garden && divider === 'removed') return null
        return (
          <group
            key={i}
            userData={garden ? { editId: eastDivider.id } : {}}
            position={[a[0], 0, a[1]]}
            rotation-y={Math.atan2(a[1] - b[1], b[0] - a[0])}
          >
            {batches.map(({ finish, geometry }) => {
              if (garden && divider === 'ghost') return <RemovalGhost key={finish} geometry={geometry} />
              if (overlay) return <Hologram key={finish} geometry={geometry} />
              const map = surfaceMap(finish)
              const wire = finish === 'chainLink'
              const timber = finish === 'timber'
              return (
                <mesh key={finish} geometry={geometry} castShadow receiveShadow>
                  <meshStandardMaterial
                    vertexColors
                    map={map}
                    bumpMap={timber || finish === 'enamel' ? map : null}
                    bumpScale={timber ? 0.002 : 0.0006}
                    transparent={wire}
                    depthWrite={!wire}
                    forceSinglePass={wire}
                    alphaTest={wire ? 0.035 : 0}
                    side={wire || fence.id === 'street-profile' ? DoubleSide : FrontSide}
                    roughness={timber ? 0.9 : finish === 'enamel' ? 0.77 : 0.56}
                    metalness={finish === 'steel' ? 0.38 : 0}
                  />
                </mesh>
              )
            })}
          </group>
        )
      })}
    </group>
  )
}
