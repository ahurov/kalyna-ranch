import { RemovalGhost } from './RemovalGhost.tsx'
import { followStreet } from '../terrain/frontage.ts'
import { pen } from './pen.ts'
import { useEffect, useMemo } from 'react'
import { CircleGeometry, CylinderGeometry, DoubleSide, PlaneGeometry } from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rearReturn, yardRuns, type YardId, type YardRun } from '../../model/yard.ts'
import type { Site } from '../../model/index.ts'
import { FenceParts } from '../fence/parts.ts'
import { surfaceMap } from '../fence/surfaces.ts'
import type { Finish } from '../fence/surfaces.ts'
import { vessel, well } from './well.ts'
import { laundry, windowOffcut } from './laundry.ts'
import { threshold } from './threshold.ts'

const quarter = Math.PI / 2
const aged = '#958d79'
const dark = '#615143'

function divider(p: FenceParts, length: number, height: number, kind: YardRun['kind']) {
  const lane = kind === 'lane'
  const laneWire = lane || kind === 'orchard'
  const wire = laneWire || kind === 'wire' || kind === 'mesh'
  const side = lane || kind === 'silver' ? -1 : 1
  const spans = Math.ceil(length / (lane ? 2.2 : 2.85))
  const step = length / spans
  const rails = lane ? [0.068, 0.392, 1.025] : [0.215, height - 0.167]
  const color = lane ? '#c1bfaa' : wire ? '#9a9484' : aged
  const tones =
    kind === 'silver'
      ? ['#beb8aa', '#aaa59a', '#c5c2ba']
      : kind === 'moss'
        ? ['#73755f', '#989686', '#807d66']
        : ['#686055', '#817971', '#615e54']
  if (kind === 'silver' || kind === 'moss') {
    p.box('timber', dark, [length, 0.14, 0.07], [length / 2, 0.076, -0.054 * side])
  }
  if (kind === 'silver') {
    p.box('timber', aged, [0.07, 1.22, 0.072], [0.38, 0.54, 0.17], [-0.18, 0, 0.36])
  }
  // IMG_3740. Uneven square posts carry three rails on the pen side.
  // Keep the wire on the path side as the posts lean in and out.
  const leanAt = (i: number) => (laneWire && i > 0 && i < spans ? 0.092 * Math.sin(i * 2.42) : 0)
  for (let i = 0; i <= spans; i++) {
    if (laneWire && i === spans) break // The boarded return owns the end post.
    const h = height + p.random() * 0.11 - (lane ? 0.17 : 0)
    const lean = leanAt(i)
    const next = leanAt(i + 1)
    if (laneWire) {
      const pale = lane && i % 2 === 0
      const width = pale ? 0.158 : 0.103 + 0.023 * p.random()
      p.box(
        'timber',
        pale ? '#ebeae1' : '#817a6d',
        [width, h, 0.114],
        [i * step, h / 2, side * 0.102 + (h / 2) * lean],
        [lean, 0, 0.04 * Math.sin(i * 4)],
      )
    } else if (kind !== 'gate') {
      p.post(0.055, h, [i * step, h / 2, side * 0.075], dark, (p.random() - 0.5) * 0.1)
    }
    if (i === spans) break
    for (const y of rails) {
      const base = y < 0.1
      p.box(
        'timber',
        base ? dark : color,
        [step, base ? 0.136 : 0.089, 0.042],
        [(i + 0.5) * step, y, side * 0.023 + (y * (lean + next)) / 2],
        [0, Math.atan2(y * (lean - next), step), (p.random() - 0.5) * 0.023],
      )
    }
    if (wire) {
      // Slack netting buckles between posts. Keep the selvage pinned
      // where it meets the rails instead of bending the timber with it.
      const mesh = new PlaneGeometry(step, height, 13, 6)
      const { position, uv } = mesh.attributes
      const sag = 0.043 + 0.054 * p.random()
      for (let j = 0; j < uv.count; j++) {
        const u = uv.getX(j)
        const v = uv.getY(j)
        const slack = Math.sin(u * Math.PI)
        position.setY(j, position.getY(j) - sag * slack * v ** 4)
        const bow = slack * (0.033 * Math.sin(5 * v - 0.72) + 0.019 * Math.sin(12 * u))
        position.setZ(j, height * v * (lean + u * (next - lean)) + bow - side * 0.019)
        uv.setXY(j, (u * step) / 0.074, (v * height) / 0.102)
      }
      mesh.computeVertexNormals()
      p.add(mesh, 'chainLink', '#999483', [(i + 0.5) * step, height / 2 + 0.045, 0])
      continue
    }
    const count = Math.round(step / (kind === 'moss' ? 0.098 : 0.134))
    const panelLean = (p.random() - 0.5) * 0.056
    for (let j = 0; j < count; j++) {
      const h = height - 0.03 + (p.random() - 0.5) * 0.083
      const x = (i + (j + 0.5) / count) * step
      const tilt = panelLean + (p.random() - 0.5) * 0.012
      p.box(
        'timber',
        tones[Math.floor(p.random() * tones.length)],
        [step / count - p.random() * 0.017 - 0.005, h, 0.026],
        [x, h / 2 + 0.036, -0.009 * side],
        [0, (p.random() - 0.5) * 0.14, tilt],
      )
      for (const y of [0.215, height - 0.167]) {
        p.box(
          'steel',
          '#49382d',
          [0.012, 0.012, 0.007],
          [x - (y - h * 0.5) * tilt, y + p.random() * 0.027, -0.023 * side],
        )
      }
    }
  }
  if (kind === 'gate') {
    const rise = height - 0.45
    for (const y of [0.215, height - 0.167]) {
      p.box('steel', '#372e28', [0.24, 0.047, 0.012], [length - 0.102, y, 0.056])
    }
    p.box(
      'timber',
      aged,
      [Math.hypot(length, rise), 0.087, 0.042],
      [length / 2, height / 2, 0.071],
      [0, 0, -Math.atan2(rise, length)],
    )
  }
}

function kindling(p: FenceParts) {
  // IMG_3764. Crooked twigs show through the open front of the sheet.
  for (let i = 0; i < 80; i++) {
    const r = 0.009 + 0.014 * p.random()
    const twig = new CylinderGeometry(r, r * 0.67, 0.57, 5, 2)
    const pos = twig.attributes.position
    for (let j = 0; j < pos.count; j++) {
      if (Math.abs(pos.getY(j)) < 0.01) pos.setX(j, pos.getX(j) + 0.047)
    }
    twig.computeVertexNormals()
    p.add(
      twig,
      'timber',
      i % 4 ? dark : aged,
      [11.43 + (i % 10) * 0.049, 0.064 + Math.floor(i / 10) * 0.045, 1.59 + 0.14 * p.random()],
      [quarter + 0.27 * (p.random() - 0.5), 0.68 * (p.random() - 0.5), p.random() * 6],
    )
  }
}

function log(p: FenceParts, x: number, y: number, z: number, r: number, length: number, angle: number) {
  const bark = p.random() > 0.8 ? '#94846a' : '#4c3e32'
  const g = new CylinderGeometry(r * 0.93, r, length, 9, 1, true)
  p.add(g.rotateX(quarter).rotateY(angle), 'timber', bark, [x, y, z])
  for (const side of [-1, 1]) {
    const offset = (length / 2) * side
    p.add(
      new CircleGeometry(r * (side === 1 ? 0.93 : 1), 9),
      'timber',
      '#bd9368',
      [x + Math.sin(angle) * offset, y, z + Math.cos(angle) * offset],
      [0, angle, 0],
    )
  }
}

function firewood(p: FenceParts) {
  // Approximate pile and panel from IMG_3764 and the turn past the cellar
  // in IMG_3773 at 145, 148.6 and 150 s. The low heap ends before the panel.
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 6 - i; j++) {
      log(
        p,
        11.8 + p.random() * 0.05,
        0.085 + i * 0.135,
        1.82 + j * 0.17 + i * 0.12,
        0.077 + p.random() * 0.016,
        0.65 + p.random() * 0.1,
        quarter + (p.random() - 0.5) * 0.1,
      )
    }
  }
  p.post(0.176, 0.62, [12.04, 0.31, 1.34], '#716452', 0.07)
  p.box('timber', dark, [0.16, 0.66, 0.041], [12.21, 0.224, 0.986], [0.68, 0, 0.46])
  p.box('timber', aged, [0.15, 0.41, 0.044], [11.96, 0.19, 1.14], [0.13, 0, -0.05])
  // Open rusty angle iron in front of the stump.
  p.box('steel', '#875747', [0.105, 0.87, 0.008], [11.31, 0.43, 0.68])
  p.box('steel', '#734936', [0.008, 0.86, 0.088], [11.26, 0.43, 0.72])
  p.box('steel', '#60473a', [0.052, 0.91, 0.052], [12.14, 0.455, 2.94])
  p.box('steel', '#755342', [0.037, 0.037, 1.68], [12.14, 0.79, 2.12], [-0.106, 0, 0])
  // The sheet is hooked over a rail on the shed side. Its lane edge
  // hangs almost to the ground at the front and bunches up towards the rear.
  const tarp = new PlaneGeometry(1.5, 1.6, 34, 32)
  const points = tarp.attributes.position
  for (let i = 0; i < points.count; i++) {
    const z = points.getY(i)
    const u = points.getX(i) + 0.75
    const turn = Math.max(0, u - 0.79 - 0.045 * Math.cos(z * 7))
    const folds = 0.028 * Math.sin(13 * z + u * 4) + 0.014 * Math.cos(34 * z - u * 9)
    const sag = 0.055 * Math.sin(4 * u) + 0.04 * Math.cos(5 * z + 7 * u)
    const drop = turn * (0.54 - 0.14 * z + 0.09 * Math.sin(z * 11))
    const height = 0.81 + 0.118 * z - 0.32 * Math.min(u, 0.79) - sag + folds - drop
    const pressed = 0.576 + 0.09 * z + 0.32 * (0.63 - u)
    points.setXYZ(
      i,
      -u + turn * (0.73 + 3 * folds),
      u > 0.32 && u < 0.78 ? Math.min(height, pressed) : height,
      z + 0.026 * Math.sin(17 * u) + turn * folds,
    )
  }
  tarp.computeVertexNormals()
  p.add(tarp, 'steel', '#e4e7e4', [12.16, 0, 2.1])
  for (let i = 0; i < 2; i++) {
    p.box(
      'timber',
      i ? '#997461' : '#ab8c73',
      [1.27 - i * 0.15, 0.027, 0.089],
      [11.53 + i * 0.133, 0.597 + i * 0.044, 2.15],
      i ? [0.31, -1.28, 0.62] : [0.7, -1.44, 1.01],
    )
  }
  p.add(
    new CylinderGeometry(0.016, 0.028, 1.29, 7),
    'timber',
    dark,
    [11.75, 0.757, 2.34],
    [-0.34, 0, -1.25],
  )

  // The panel has racked out of square. Its slats climb towards the cellar
  // and several have split off short of the second bearer.
  for (const t of [0.1, 1.11]) {
    p.box(
      'timber',
      dark,
      [1.46, 0.067, 0.078],
      [11.66 + t * 0.454, 0.427 + t * 0.223, 2.98 + t * 0.862],
      [0.18, 0.093, 0.813],
    )
  }
  for (const [j, length] of [1.28, 1.2, 1.26, 1.24, 1.19, 0.53, 0.92, 0.86, 0.79, 0.74].entries()) {
    const x = 12.06 - 0.088 * j
    const y = 0.9 - 0.093 * j
    const z = 2.93 + 0.012 * j
    const tint = ['#898674', '#93917a', '#797c61'][j % 3]
    const slat = (t: number, width: number, span: number) =>
      p.box(
        'timber',
        tint,
        [span, 0.025, width],
        [x + t * 0.454, y + t * 0.223, z + t * 0.862],
        [0.32, -1.04, 0.457],
      )
    slat(length / 2, 0.086 + p.random() * 0.015, length)
    if (j > 4) slat(length + 0.052, 0.028, 0.105)
  }
  p.box('timber', '#95907a', [1.25, 0.049, 0.113], [12.2, 0.416, 4.48], [0, -0.2, 0.746])
  for (let i = 0; i < 9; i++) {
    p.box(
      'timber',
      i % 3 ? dark : aged,
      [0.28 + p.random() * 0.46, 0.014, 0.025],
      [11.39 + p.random() * 0.26, 0.019, 3.2 + p.random()],
      [0, -1.7 + p.random(), 0.02],
    )
  }
}

function spareMaterials(p: FenceParts) {
  // Spare corrugated sheets behind the panel. The main stack on the cellar
  // cap is part of the cellar model.
  for (let i = 0; i < 7; i++) {
    const sheet = new PlaneGeometry(1.05, 1.69, 56)
    const pos = sheet.attributes.position
    for (let j = 0; j < pos.count; j++) pos.setZ(j, 0.023 * Math.cos(((j % 57) * Math.PI) / 4))
    sheet.computeVertexNormals()
    p.add(
      sheet,
      'steel',
      i % 2 ? '#68665b' : '#8c897e',
      [14.89, 0.04 + i * 0.039, 4.82 + p.random() * 0.13],
      [-quarter, 0.03 * i, 0],
    )
  }
  log(p, 11.04, 0.089, -1.73, 0.09, 0.44, -0.52)
  log(p, 10.9, 0.076, -1.42, 0.078, 0.35, 1.24)
  log(p, 7.53, 0.106, -0.81, 0.104, 0.34, 0.28)
  // The dark rounds on both sides of the chicken wire include a
  // handful of taller chopping blocks. Scatter loosely in staggered rows.
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < 6; i++) {
      if (j === 2 || p.random() < 0.21) continue
      const x = 12.67 + 0.45 * i + p.random() * 0.09
      const z = -5.78 + 0.54 * j + p.random() * 0.11
      const r = 0.095 + p.random() * 0.079
      const length = 0.29 + p.random() * 0.16
      if (p.random() < 0.32) {
        p.post(r, length, [x, length / 2, z], '#625342', 0.05)
        p.add(
          new CircleGeometry(r * 0.9, 9),
          'timber',
          '#ae906b',
          [x, length, z + length * 0.025],
          [-quarter + 0.05, 0, 0],
        )
      } else log(p, x, r * 0.88, z, r, length, p.random() * 3)
    }
  }
}

function buildRearReturn(p: FenceParts) {
  const {
    a: [x, z],
    b: [endX],
    lengthM,
  } = rearReturn
  const mid = (x + endX) / 2
  p.box('steel', '#60473a', [0.042, 0.81, 0.042], [x, 0.405, z])
  p.box('steel', '#755342', [lengthM + 0.01, 0.038, 0.035], [mid, 0.79, z])
  const wire = new PlaneGeometry(lengthM, 0.75)
  const uv = wire.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 16, uv.getY(i) * 7)
  p.add(wire, 'chainLink', '#877869', [mid, 0.403, z])
}

function penEntrance(p: FenceParts) {
  // Rough timber rails and two loose planks at the pen entrance.
  p.box('timber', '#95826e', [1.91, 0.19, 0.04], [13.27, 1.04, -4.71], [0, -0.027, 0.014])
  p.box('timber', aged, [2.09, 0.084, 0.043], [13.41, 0.11, -4.72], [0, -0.024, 0])
  for (let i = 0; i < 2; i++) {
    p.box(
      'steel',
      '#ccdae1',
      [0.17, 0.009, 1.13],
      [12.04 - i * 0.12, 0.056, -6.84 - i * 1.2],
      [0, 0.068, 0.68 + i * 0.12],
    )
  }
}

// IMG_3755 and the return walk. Coordinates here follow the fence.
function storage(p: FenceParts) {
  // IMG_3755, IMG_3773 at 202 s. A reused white sash below two silvered boards.
  const wash = '#fffef0'
  for (const [x, width, bottom, height, color] of [
    [2.36, 1.61, 0.092, 0.452, '#afa999'],
    [2.37, 1.58, 0.544, 0.436, '#999082'],
    [1.11, 0.84, 0.04, 0.48, '#8c806a'],
  ] as const) {
    for (const side of [-1, 1]) {
      p.box(
        'timber',
        color,
        [0.046, height, 0.64],
        [x + (width / 2 - 0.023) * side, bottom + height / 2, -0.49],
      )
    }
    p.box('timber', dark, [width, height, 0.026], [x, bottom + height / 2, -0.17])
    p.box('timber', dark, [width, 0.032, 0.66], [x, bottom + height - 0.016, -0.49])
  }
  for (const x of [1.59, 3.13]) {
    p.box('timber', dark, [0.13, 0.12, 0.51], [x, 0.05, -0.47])
    p.box('timber', wash, [0.067, 0.29, 0.034], [x, 0.34, -0.824])
  }
  p.box('timber', '#afa999', [1.61, 0.131, 0.66], [2.36, 0.157, -0.49])
  for (const y of [0.236, 0.504]) {
    p.box('timber', wash, [1.61, 0.076, 0.038], [2.36, y, -0.824])
    p.box('steel', '#784d38', [0.073, 0.034, 0.008], [2.74, y, -0.846])
  }
  p.box('steel', '#545453', [1.44, 0.29, 0.012], [2.28, 0.338, -0.76], [0.15, 0, -0.05])
  const front = new PlaneGeometry(1.54, 0.24)
  const uv = front.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 42, uv.getY(i) * 6)
  p.add(front, 'chainLink', '#736e60', [2.36, 0.37, -0.822])

  p.box('timber', '#a39888', [1.58, 0.2, 0.029], [2.37, 0.854, -0.82], [0, 0, 0.009])
  // Remnant of sky blue paint on the gate end and a dark stain below the cord.
  const board = new PlaneGeometry(1.58, 0.195, 56, 8)
  p.add(board, 'timber', '#968e80', [2.37, 0.649, -0.834], [0, 0, 0.009])
  const { color, position, uv: grain } = board.attributes
  for (let i = 0; i < color.count; i++) {
    const x = position.getX(i)
    const y = position.getY(i)
    grain.setXY(i, y, x * 0.62)
    const wear = p.random() * 0.72
    if (Math.hypot((x - 3) * 8, (y - 0.67) * 12) < 0.62 + wear) color.setXYZ(i, 0.13, 0.55, 0.86)
    if (Math.hypot((x - 2.09) * 5, (y - 0.65) * 24) < 0.66 + wear) color.setXYZ(i, 0.075, 0.064, 0.055)
  }

  // Slipped lower boards on the smaller box.
  p.box('timber', dark, [0.77, 0.038, 0.65], [1.11, 0.041, -0.49])
  for (const x of [0.73, 1.49]) p.box('timber', aged, [0.079, 0.48, 0.06], [x, 0.24, -0.83])
  p.box('timber', '#b4aa98', [0.84, 0.136, 0.032], [1.11, 0.417, -0.872], [0, 0, -0.029])
  p.box('timber', aged, [0.76, 0.09, 0.045], [1.11, 0.115, -0.816], [0, 0, 0.14])
  p.box('timber', dark, [0.67, 0.046, 0.021], [1.17, 0.142, -0.879], [0, 0, 0.36])
  for (let i = 0; i < 4; i++) {
    p.box(
      'timber',
      i === 2 ? wash : aged,
      [0.57, 0.048, 0.29],
      [1.09, 0.082 + 0.061 * i, -0.597],
      [0, p.random() * 0.24, 0.04 * i],
    )
  }
  p.box('steel', '#765347', [0.89, 0.014, 0.71], [1.083, 0.529, -0.51], [0, 0.036, 0])
  p.box('timber', '#d3a172', [0.04, 0.014, 0.67], [1.462, 0.541, -0.544], [0, 0.069, 0])
  // White stool on its side, legs pointing toward the house.
  for (const y of [0.554, 0.963]) {
    p.box('timber', wash, [0.032, 0.035, 0.39], [0.954, y, -0.4])
    for (const z of [-0.58, -0.22]) {
      p.box('timber', wash, [0.36, 0.033, 0.034], [0.792, y, z])
    }
  }
  for (const z of [-0.58, -0.22]) p.box('timber', wash, [0.036, 0.39, 0.034], [0.954, 0.757, z])
  vessel(p, 1.196, 0.536, -0.683, 0.143, 0.165, '#e0e0ce')
  vessel(p, 3.46, -0.016, -0.56, 0.14, 0.24, '#e4ddd1')

  // Rusted cover, upturned pails and the small enamel bowl behind the tub.
  const lid = new PlaneGeometry(1.72, 0.774, 27, 12)
  const sheet = lid.attributes.position
  for (let i = 0; i < sheet.count; i++) {
    const curl = Math.abs(sheet.getX(i) / 0.86) ** 8 + Math.abs(sheet.getY(i) / 0.387) ** 8
    sheet.setZ(i, (0.012 + 0.013 * Math.sin(17 * sheet.getX(i))) * curl + p.random() * 0.004)
  }
  lid.computeVertexNormals()
  p.add(lid, 'steel', '#59453d', [2.38, 0.996, -0.51], [-quarter + 0.025, 0.016, 0])
  for (const [x, y, z, r, h, tint] of [
    [2, 0.998, -0.39, 0.166, 0.308, '#ffe3a1'],
    [1.764, 1.003, -0.682, 0.155, 0.244, '#343944'],
    [1.287, 0.536, -0.337, 0.128, 0.1, '#e5e4da'],
  ] as const) {
    p.add(new CylinderGeometry(r * 0.82, r, h, 24), 'steel', tint, [x, y + h / 2, z])
    p.add(new CylinderGeometry(r + 0.009, r + 0.009, 0.014, 24), 'steel', tint, [x, y + 0.007, z])
  }
  // Bundle of twigs, pale rags and a tie trailing over the lip.
  for (let i = 0; i < 14; i++) {
    p.box(
      'timber',
      dark,
      [0.42 + p.random() * 0.33, 0.012, 0.016],
      [2.61, 1.017 + p.random() * 0.041, -0.701],
      [0, p.random() * 0.33 - 0.16, p.random() * 0.08],
    )
    p.box(
      'timber',
      '#f9ebce',
      [0.116, 0.028, 0.073],
      [2.2 + p.random() * 0.22, 1.024 + p.random() * 0.034, -0.797],
      [i, i * 0.75, 0.23],
    )
  }
  p.box('timber', '#d6c7a8', [0.016, 0.016, 0.18], [2.175, 1.037, -0.823], [0, 0.29, 0])
  p.box('timber', '#d6c7a8', [0.016, 0.272, 0.016], [2.147, 0.906, -0.909], [0, 0, -0.045])
  for (const x of [2.02, 2.4]) p.box('steel', dark, [0.012, 0.013, 0.133], [x, 1.416, -0.07])
  p.add(new CylinderGeometry(0.107, 0.065, 0.26, 16), 'steel', '#446344', [2.4, 1.46, -0.153])
  p.add(new CylinderGeometry(0.062, 0.055, 0.16, 12), 'steel', '#9d4536', [2.02, 1.375, -0.121])
  p.add(new CylinderGeometry(0.023, 0.062, 0.047, 12), 'steel', '#be5941', [2.02, 1.478, -0.121])
  p.add(new CylinderGeometry(0.023, 0.023, 0.047, 12), 'steel', '#ac4a33', [2.02, 1.525, -0.121])
  for (let j = 0; j < 5; j++) {
    p.box(
      'timber',
      aged,
      [0.78, 0.031, 0.066],
      [2.71, 0.021 + 0.028 * j, -1.01],
      [0, p.random() * 0.57, 0],
    )
  }
}

function scraps(p: FenceParts) {
  p.post(0.162, 0.455, [10.29, 0.226, 10.23], dark)
  for (let i = 0; i < 48; i++) {
    const a = p.random() * 6.28
    const r = 0.17 + p.random() ** 2 * 0.68
    p.box(
      'timber',
      '#d1af7a',
      [0.018, 0.009, 0.04 + 0.085 * p.random()],
      [10.29 + r * Math.cos(a), 0.003, 10.23 + r * Math.sin(a)],
      [0.1, p.random() * 3, 0.22],
    )
  }
  for (let i = 0; i < 5; i++) {
    p.box('timber', aged, [0.87, 0.033, 0.16], [7.34, 0.038 + i * 0.04, 2.04], [0, i * 0.17, 0])
  }
  for (let i = 0; i < 3; i++) {
    p.box(
      'timber',
      i === 1 ? '#656458' : dark,
      [0.05, 1.36 - i * 0.1, 0.15],
      [7.21, 0.55, 2.61 + i * 0.154],
      [-0.23, 0, 0.55],
    )
  }
}

function courtyard({ well: siteWell }: Site, existing: boolean) {
  const groups = new Map<YardId | null, Map<Finish, BufferGeometry[]>>()
  function place(id: YardId | null, p: FenceParts, x = 0, z = 0, angle = 0) {
    const batches = groups.get(id) ?? new Map<Finish, BufferGeometry[]>()
    groups.set(id, batches)
    for (const { finish, geometry } of p.build()) {
      const list = batches.get(finish) ?? []
      list.push(geometry.rotateY(angle).translate(x, 0, z))
      batches.set(finish, list)
    }
  }
  for (const { id, x, z, endX, endZ, h, kind, lengthM } of yardRuns(existing)) {
    const p = new FenceParts()
    divider(p, lengthM, h, kind)
    place(id, p, x, z, Math.atan2(z - endZ, endX - x))
  }
  const cover = new FenceParts()
  well(cover, siteWell)
  place(null, cover, siteWell.x, siteWell.z, -quarter)
  const hutches = new FenceParts()
  storage(hutches)
  place(null, hutches, 9.31, 11.71, -Math.atan2(2.43, 3.17))

  // Preserve the original stream and build order across independently removable props.
  const loose = new FenceParts()
  const wood = new FenceParts(loose.random)
  const rails = new FenceParts(loose.random)
  const line = new FenceParts(loose.random)
  const mesh = new FenceParts(loose.random)
  pen(loose)
  firewood(wood)
  spareMaterials(loose)
  penEntrance(rails)
  scraps(loose)
  laundry(line)
  windowOffcut(loose)
  kindling(wood)
  threshold(loose)
  buildRearReturn(mesh)
  place(null, loose)
  place('wood', wood)
  place('pen', rails)
  place('laundry', line)
  place(rearReturn.id, mesh)
  return Array.from(groups, ([id, batches]) => ({
    id,
    surfaces: Array.from(batches, ([finish, pieces]) => ({
      finish,
      geometry: followStreet(mergeGeometries(pieces)),
    })),
  }))
}

type YardProps = {
  site: Site
  existing: boolean
  removed: readonly YardId[]
  overlay: boolean
}

export function Yard({ site, existing, removed, overlay }: YardProps) {
  const groups = useMemo(() => courtyard(site, existing), [site, existing])
  useEffect(() => {
    return () => {
      for (const { surfaces } of groups) {
        for (const { geometry } of surfaces) geometry.dispose()
      }
    }
  }, [groups])
  return (
    <group name="courtyard" userData={{ approx: true }}>
      {groups.map(({ id, surfaces }) => {
        const ghost = id !== null && removed.includes(id)
        if (ghost && !overlay) return null
        return (
          <group key={id ?? 'fixed'} userData={id ? { editId: id } : {}}>
            {surfaces.map(({ finish, geometry }) => {
              if (ghost) return <RemovalGhost key={finish} geometry={geometry} />
              const map = surfaceMap(finish)
              const timber = finish === 'timber'
              return (
                <mesh key={finish} geometry={geometry} castShadow receiveShadow>
                  <meshStandardMaterial
                    vertexColors
                    side={DoubleSide}
                    map={map}
                    bumpMap={timber ? map : null}
                    bumpScale={0.003}
                    alphaTest={finish === 'chainLink' ? 0.28 : 0}
                    roughness={timber ? 0.93 : 0.61}
                    metalness={finish === 'steel' ? 0.29 : 0}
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
