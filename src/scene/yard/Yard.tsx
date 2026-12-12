import { useMemo } from 'react'
import { CylinderGeometry, DoubleSide, PlaneGeometry } from 'three'
import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Site } from '../../model/index.ts'
import { FenceParts } from '../fence/parts.ts'
import { surfaceMap } from '../fence/surfaces.ts'
import type { Finish } from '../fence/surfaces.ts'
import { vessel, well } from './well.ts'
import { laundry } from './laundry.ts'

const quarter = Math.PI / 2
const aged = '#958d79'
const dark = '#615143'

// Estimated layout from IMG_3740–47, 3755, 3762 and the rear walk in 3803.
// The plan locates the well and buildings but does not dimension the pen runs.
const yard = {
  approx: true,
  // Start X, Z, end X, Z, height and infill.
  runs: [
    [5.75, -15.99, 6.35, -5.1, 1.12, 'wire'],
    [6.35, -5.1, 6.76, -0.04, 1.19, 'boards'],
    [11.4, -15.99, 12.22, -6.2, 1.24, 'wire'],
    [12.22, -6.2, 12.2, -1.89, 1.42, 'boards'],
    [12.2, -1.89, 15.48, -1.91, 1.05, 'wire'],
    [15.48, -1.91, 15.45, -4.6, 1.05, 'wire'],
    [15.45, -4.6, 12.36, -4.68, 1.05, 'wire'],
    [13.83, 3.7, 13.79, 5.95, 1.19, 'mesh'],
    [9.33, 11.72, 12.93, 11.96, 1.64, 'boards'],
    [13.94, 12.02, 14.76, 12.05, 1.64, 'boards'],
    [13.91, 12, 13.2, 11.28, 1.58, 'gate'],
  ],
} as const

function divider(p: FenceParts, length: number, height: number, kind: (typeof yard.runs)[number][5]) {
  const wire = kind === 'wire' || kind === 'mesh'
  const spans = Math.ceil(length / 2.85)
  const step = length / spans
  const color = wire ? '#aaa994' : aged
  for (let i = 0; i <= spans; i++) {
    const h = height + p.random() * 0.11
    if (kind !== 'gate') p.post(0.055, h, [i * step, h / 2, 0.075], dark, (p.random() - 0.5) * 0.1)
    if (i === spans) break
    for (const y of [0.215, height - 0.167]) {
      p.box(
        'timber',
        color,
        [step, 0.089, 0.042],
        [(i + 0.5) * step, y, 0.03],
        [0, 0, (p.random() - 0.5) * 0.023],
      )
    }
    if (wire) {
      p.wire(step, height, (i + 0.5) * step)
      continue
    }
    const count = Math.round(step / 0.127)
    const lean = (p.random() - 0.5) * 0.056
    for (let j = 0; j < count; j++) {
      const h = height - 0.03 + (p.random() - 0.5) * 0.083
      const x = (i + (j + 0.5) / count) * step
      p.box(
        'timber',
        p.random() > 0.6 ? '#888775' : '#a29d8f',
        [step / count - p.random() * 0.017 - 0.005, h, 0.026],
        [x, h / 2 + 0.036, -0.009],
        [0, (p.random() - 0.5) * 0.14, lean + (p.random() - 0.5) * 0.012],
      )
    }
  }
  if (kind === 'gate') {
    const rise = height - 0.45
    p.box(
      'timber',
      aged,
      [Math.hypot(length, rise), 0.087, 0.042],
      [length / 2, height / 2, 0.071],
      [0, 0, Math.atan2(rise, length)],
    )
  }
}

function firewood(p: FenceParts) {
  function log(x: number, y: number, z: number, r: number, length: number, angle: number) {
    const bark = p.random() > 0.8 ? '#94846a' : '#4c3e32'
    const g = new CylinderGeometry(r * 0.93, r, length, 9, 1, true)
    p.add(g, 'timber', bark, [x, y, z], [quarter, angle, 0])
    for (const side of [-1, 1]) {
      const offset = (length / 2) * side
      p.add(
        new CylinderGeometry(r * 0.92, r * 0.92, 0.008, 9),
        'timber',
        '#bd9368',
        [x + Math.sin(angle) * offset, y, z + Math.cos(angle) * offset],
        [quarter, angle, 0],
      )
    }
  }
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 8 - i; j++) {
      const z = 2.38 + j * 0.213 + i * 0.1
      log(
        12.88 + p.random() * 0.11,
        0.101 + i * 0.182,
        z,
        0.098 + p.random() * 0.014,
        0.91 + p.random() * 0.29,
        quarter + (p.random() - 0.5) * 0.1,
      )
    }
  }
  for (let i = 0; i < 7; i++) {
    p.box(
      'timber',
      i % 2 ? '#80614b' : aged,
      [0.13, 0.04, 1.67 - i * 0.064],
      [12.5 + i * 0.12, 1.075, 3.13],
      [0.014, p.random() * 0.19, 0],
    )
  }
  p.post(0.17, 0.86, [12.41, 0.43, 2.01], dark)
  p.box('timber', '#9e6751', [0.11, 1.24, 0.123], [12.08, 0.62, 2.17], [0.07, 0, 0])
  // A loose panel leans against the wire beside the cellar.
  for (let j = 0; j < 11; j++) {
    p.box(
      'timber',
      aged,
      [0.028, 1.53 + p.random() * 0.11, 0.108],
      [13.25, 0.66, 4.01 + j * 0.145],
      [0.13 + p.random() * 0.041, 0, -0.56],
    )
  }
  for (const t of [-0.45, 0.45]) {
    p.box(
      'timber',
      dark,
      [0.05, 0.082, 1.58],
      [13.29 + 0.53 * t, 0.65 + 0.846 * t, 4.73 + t * 0.15],
      [-0.15, 0, -0.56],
    )
  }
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
  log(11.04, 0.089, -1.73, 0.09, 0.44, -0.52)
  log(10.9, 0.076, -1.42, 0.078, 0.35, 1.24)
  log(7.53, 0.106, -0.81, 0.104, 0.34, 0.28)
  for (let i = 0; i < 9; i++) {
    log(12.74 + p.random() * 2, 0.12, -4.93 - p.random() * 0.87, 0.12, 0.4, p.random() * 3)
  }
}

function storage(p: FenceParts) {
  for (const [x, width, bottom, color] of [
    [11.66, 1.64, 0.06, '#aca99c'],
    [11.68, 1.55, 0.54, dark],
    [10.38, 0.82, 0.04, '#786450'],
  ] as const) {
    for (const side of [-1, 1]) {
      p.box('timber', color, [0.046, 0.48, 0.64], [x + (width / 2 - 0.023) * side, bottom + 0.24, 11.27])
      for (let j = 0; j < 4; j++) {
        p.box(
          'timber',
          color,
          [width, 0.091, 0.026],
          [x, bottom + j * 0.116 + 0.058, 11.27 + side * 0.322],
        )
      }
    }
    p.box('timber', dark, [width, 0.032, 0.69], [x, bottom + 0.466, 11.27])
  }
  vessel(p, 10.39, 0.523, 11.16, 0.148, 0.178, '#c3c5b0')
  vessel(p, 11.04, 1.023, 11.21, 0.159, 0.25, '#283339')
  p.post(0.162, 0.455, [10.29, 0.226, 10.23], dark)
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

function courtyard({ well: siteWell }: Site) {
  const batches = new Map<Finish, BufferGeometry[]>()
  function place(p: FenceParts, x: number, z: number, angle: number) {
    for (const { finish, geometry } of p.build()) {
      const list = batches.get(finish) ?? []
      list.push(geometry.rotateY(angle).translate(x, 0, z))
      batches.set(finish, list)
    }
  }
  for (const [x, z, endX, endZ, h, kind] of yard.runs) {
    const p = new FenceParts()
    divider(p, Math.hypot(endX - x, endZ - z), h, kind)
    place(p, x, z, Math.atan2(z - endZ, endX - x))
  }
  const cover = new FenceParts()
  well(cover, siteWell)
  vessel(cover, -0.19, -0.015, 0.98, 0.308, 0.35, '#18232c')
  place(cover, siteWell.x, siteWell.z, -quarter)
  const loose = new FenceParts()
  firewood(loose)
  storage(loose)
  laundry(loose)
  place(loose, 0, 0, 0)
  return Array.from(batches, ([finish, pieces]) => ({ finish, geometry: mergeGeometries(pieces) }))
}

export function Yard({ site }: { site: Site }) {
  const batches = useMemo(() => courtyard(site), [site])
  return (
    <group name="courtyard" userData={{ approx: yard.approx }}>
      {batches.map(({ finish, geometry }) => {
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
}
