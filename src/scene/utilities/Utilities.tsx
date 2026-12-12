import { Line } from '@react-three/drei/core/Line.js'
import { useMemo } from 'react'
import { QuadraticBezierCurve3, Vector3 } from 'three'
import type { Site, Vec3 } from '../../model/index.ts'
import { gas, orchardPosts, power } from '../../model/utilities.ts'
import { Builder } from '../house/batch.ts'
import { concrete } from './posts.ts'

const ochre = '#d4b86e'
const cable = '#302c2a'
const colors = { gas: '#ffd35b', power: '#ff8873', well: '#68dcff' }

// Keep long spans straight and sample only the short radiused elbows.
function elbows(path: Vec3[]) {
  const points = path.map((p) => new Vector3(...p))
  const result = [points[0]]
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]
    const trim = (q: Vector3) =>
      q
        .clone()
        .sub(p)
        .setLength(Math.min(0.047, p.distanceTo(q) * 0.48))
        .add(p)
    result.push(...new QuadraticBezierCurve3(trim(points[i - 1]), p, trim(points[i + 1])).getPoints(6))
  }
  return [...result, points[points.length - 1]].map((v) => v.toArray())
}

function span(a: Vec3, b: Vec3, sag: number) {
  const mid = new Vector3(...a).lerp(new Vector3(...b), 0.5)
  mid.y -= 2 * sag
  return new QuadraticBezierCurve3(new Vector3(...a), mid, new Vector3(...b))
    .getPoints(18)
    .map((p) => p.toArray())
}

const [px, py, pz] = power.pole
const poles = [power.adjacent[0], power.pole, power.adjacent[1]]
// Paired steel straps with porcelain pins at two levels, IMG_3786.
const conductors = Array.from({ length: 4 }, (_, i) => {
  const pins = poles.map(([x, y, z]): Vec3 => [
    x,
    y + 0.04 - Math.floor(i / 2) * 0.33 - (i % 2) * 0.055,
    z + (i % 2 ? 0.19 : -0.19),
  ])
  const wire = [...span(pins[0], pins[1], 1.04), ...span(pins[1], pins[2], 0.88).slice(1)]
  return { pins, wire }
})
const service = conductors[2]
// The dark grip hangs just outside the rear fascia, above the meter.
const grip: Vec3 = [power.meter[0][0], 2.96, 12.056]
const drop = span(service.pins[1], grip, 0.55)
const link = span(power.shed[0], power.shed[1], 0.16)
const riser = elbows(gas.riser)
const crossing = elbows(gas.crossing)

function build() {
  const b = new Builder()
  function pipe(points: Vec3[], width: number, paint: string) {
    for (let i = 1; i < points.length; i++) b.beam(points[i - 1], points[i], width, paint, 'metal', true)
  }
  pipe(riser, 0.039, ochre)
  pipe(crossing, 0.032, '#e0c16b')
  const [sx, sy, sz] = gas.support
  pipe(
    [
      [sx + 0.09, -0.04, sz],
      [sx, sy, sz],
    ],
    0.058,
    '#e2c777',
  )
  for (const z of [0.38, 2.32, 4.69, 6.38]) {
    pipe(
      [
        [6.8, 2.68, z],
        [6.92, 2.68, z],
      ],
      0.024,
      '#6c5741',
    )
    pipe(
      [
        [6.92, 2.68, z - 0.02],
        [6.92, 2.68, z + 0.02],
      ],
      0.05,
      '#957341',
    )
  }
  // Welded saddle on the leaning support, faded joints and the small
  // cross handle next to the veranda door (IMG_3748).
  b.box([sx, sy - 0.024, sz], [0.136, 0.023, 0.06], '#aa894f', 'metal')
  for (const u of [sx - 0.046, sx + 0.046]) {
    b.box([u, sy, sz], [0.011, 0.048, 0.044], '#846540', 'metal')
  }
  for (const u of [9.36, 9.5, 9.61, 9.68]) {
    pipe(
      [
        [u, sy, sz],
        [u + 0.038, sy, sz],
      ],
      0.049,
      '#b69654',
    )
  }
  pipe(
    [
      [9.39, sy, sz],
      [9.49, sy, sz],
    ],
    0.052,
    '#77664a',
  )
  pipe(
    [
      [9.44, sy, sz],
      [9.44, sy + 0.06, sz],
    ],
    0.018,
    '#8e7448',
  )
  b.box([9.44, sy + 0.06, sz], [0.073, 0.015, 0.022], '#ad8952', 'metal')
  for (const u of [14.51, 15.98]) {
    pipe(
      [
        [u, 1.94, 8.61],
        [u, 1.94, 8.79],
      ],
      0.014,
      '#695949',
    )
    pipe(
      [
        [u - 0.013, 1.94, 8.61],
        [u + 0.013, 1.94, 8.61],
      ],
      0.042,
      '#a38146',
    )
  }

  // Folded steel regulator housing, sight port, vent and unions.
  const [x, , z] = gas.riser[0]
  b.box([x, 0.2, z], [0.28, 0.44, 0.22], '#686357')
  b.box([x, 0.421, z], [0.29, 0.024, 0.24], '#898577')
  b.box([x, 0.76, z + 0.125], [0.25, 0.72, 0.035], '#453f34', 'metal')
  b.box([x, 0.85, z], [0.37, 0.54, 0.235], '#a7843e', 'metal')
  b.box([x, 0.85, z - 0.123], [0.356, 0.532, 0.016], '#dfbc5e', 'metal')
  b.box([x, 1.129, z], [0.39, 0.017, 0.28], '#c29a48', 'metal')
  b.box([x, 0.837, z - 0.135], [0.127, 0.094, 0.012], '#282622')
  for (const h of [0.79, 0.884]) {
    pipe(
      [
        [x, h, z - 0.132],
        [x, h, z - 0.14],
      ],
      0.127,
      '#282622',
    )
  }
  for (const h of [0.45, 0.482]) {
    pipe(
      [
        [x, h, z],
        [x, h + 0.017, z],
      ],
      0.16,
      '#cfaf62',
    )
  }
  pipe(
    [
      [x, 0.985, z - 0.19],
      [x, 0.95, z - 0.21],
    ],
    0.058,
    '#b08a50',
  )
  pipe(
    [
      [x, 1.736, z],
      [x - 0.068, 1.736, z],
    ],
    0.021,
    '#a4834d',
  )
  pipe(
    [
      [x, 0.816, z - 0.14],
      [x, 0.816, z - 0.147],
    ],
    0.079,
    '#56534a',
  )
  for (const y of [0.687, 1.017]) {
    pipe(
      [
        [x + 0.17, y, z - 0.135],
        [x + 0.17, y + 0.046, z - 0.135],
      ],
      0.021,
      '#967139',
    )
    b.box([x - 0.15, y, z - 0.134], [0.017, 0.017, 0.012], '#68502e', 'metal')
  }
  for (const y of [0.454, 0.53, 1.67, 1.72, 1.82])
    pipe(
      [
        [x, y, z],
        [x, y + 0.036, z],
      ],
      y < 1 ? 0.098 : 0.062,
      '#b59444',
    )
  pipe(
    elbows([
      [x, 0.95, z - 0.11],
      [x, 0.95, z - 0.196],
      [x, 1.99, z - 0.196],
      [x - 0.117, 1.99, z - 0.196],
      [x - 0.117, 1.93, z - 0.196],
    ]),
    0.031,
    ochre,
  )

  // Concrete line supports and the lower, disconnected stump alongside.
  concrete(b, power.oldPost, true)
  for (const pole of poles) {
    concrete(b, pole)
    const [x, y, z] = pole
    for (const h of [y - 0.08, y - 0.41]) {
      b.box([x, h, z], [0.182, 0.037, 0.211], '#55493f', 'metal')
    }
  }
  for (const { wire, pins } of conductors) {
    for (const [i, [x, y, z]] of pins.entries()) {
      const center = poles[i][2]
      const h = y - (z > center ? 0.065 : 0.12)
      pipe(
        [
          [x, h, center],
          [x, h, z],
          [x, y, z],
        ],
        0.022,
        cable,
      )
      pipe(
        [
          [x, y - 0.05, z],
          [x, y + 0.02, z],
        ],
        0.05,
        '#bab6ab',
      )
      for (const offset of [-0.04, -0.017]) {
        pipe(
          [
            [x, y + offset, z],
            [x, y + offset + 0.014, z],
          ],
          0.074,
          '#dedad1',
        )
      }
    }
    pipe(wire, 0.011, '#544f4a')
  }
  // Lower bracket, small pale inspection plate and the loop at the service takeoff.
  b.box([px, py - 2.12, pz], [0.207, 0.047, 0.236], '#53483d', 'metal')
  b.beam([px, py - 2.12, pz], [px, py - 1.95, pz - 0.23], 0.022, cable, 'metal')
  b.box([px - 0.116, 1.83, pz], [0.009, 0.105, 0.087], '#e2e2d7')
  b.box([px - 0.122, 1.84, pz], [0.005, 0.045, 0.037], '#d3b84c')
  pipe(
    elbows([
      conductors[0].pins[1],
      [px - 0.07, py - 0.03, pz - 0.31],
      [px - 0.08, py - 0.35, pz - 0.33],
      service.pins[1],
    ]),
    0.012,
    cable,
  )
  pipe(drop, 0.022, cable)
  b.beam([grip[0], 3.036, 11.95], grip, 0.024, '#594a3e', 'metal')
  pipe([grip, [grip[0] + 0.07, 2.98, grip[2] + 0.07]], 0.049, '#302f2e')
  pipe(link, 0.012, cable)
  pipe(span([9.31, 2.44, 11.44], [14.8, 2.39, 15.23], 0.21), 0.011, cable)
  for (const [x, y, z] of power.shed) {
    b.box([x, y - 0.02, z], [0.079, 0.1, 0.12], '#484139', 'metal')
  }

  // The meter case and straight conduit are part of the rear facade.
  // Loose paired loops hang below the case in IMG_3775.
  const [mx, , mz] = power.meter[2]
  for (const offset of [0, 0.018]) {
    pipe(
      span([mx - 0.09, 1.4, mz + offset], [mx + 0.09, 1.4, mz + offset], 0.46 - offset * 2),
      0.013,
      cable,
    )
  }
  pipe(span([mx - 0.08, 1.4, mz + 0.04], [mx + 0.02, 1.4, mz + 0.04], 0.2), 0.015, cable)
  pipe(
    elbows([[mx - 0.04, 1.72, mz], [mx - 0.04, 2.56, mz], [mx - 0.15, 2.9, mz + 0.04], grip]),
    0.016,
    cable,
  )
  for (const h of [1.79, 2.25, 2.52]) {
    b.box([mx - 0.02, h, mz - 0.03], [0.089, 0.019, 0.092], '#51463f', 'metal')
  }

  // Freestanding timber posts, separate from the electrical network.
  const ties = orchardPosts.posts.map(({ base, tip }, i) => {
    b.beam(base, tip, i === 0 ? 0.117 : 0.097, '#342d29', 'trim', true)
    const [x, y, z] = tip
    b.beam([x - 0.023, y - 0.11, z], [x - 0.03, y + 0.055, z], 0.041, '#524035')
    return new Vector3(...tip).lerp(new Vector3(...base), 0.054).toArray()
  })
  const cord = '#d1c9ad'
  pipe(span(ties[0], ties[1], 0.39), 0.006, cord)
  for (const [x, y, z] of ties.slice(0, 2)) {
    pipe(
      Array.from({ length: 23 }, (_, i): Vec3 => [
        x + 0.061 * Math.sin(i * 0.86),
        y + 0.003 * i,
        z + 0.061 * Math.cos(i * 0.86),
      ]),
      0.005,
      cord,
    )
  }
  const [tx, ty, tz] = ties[0]
  pipe(
    [
      [tx, ty, tz - 0.06],
      [tx - 0.08, ty - 0.19, tz - 0.07],
      [tx - 0.06, ty - 0.33, tz - 0.08],
      [tx - 0.11, ty - 0.48, tz - 0.08],
    ],
    0.005,
    cord,
  )
  return Array.from(b.batches, ([finish, batch]) => ({ finish, geometry: batch.geometry() }))
}

function Trace({ path, color, dashed = false }: { path: Vec3[]; color: string; dashed?: boolean }) {
  // Keep camera picks on real surfaces when the overlay is enabled.
  const props = {
    points: path,
    dashed,
    dashSize: 0.39,
    gapSize: 0.19,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    fog: false,
    raycast: () => null,
  }
  return (
    <>
      <Line {...props} color="#161814" opacity={0.65} lineWidth={5.8} renderOrder={101} />
      <Line {...props} color={color} lineWidth={3.2} renderOrder={102} />
    </>
  )
}

function Diagram({ well }: { well: Site['well'] }) {
  const { x, z, radius, depth, height } = well
  const ring = (y: number) =>
    Array.from({ length: 49 }, (_, i): Vec3 => [
      x + radius * Math.cos((i * Math.PI) / 24),
      y,
      z + radius * Math.sin((i * Math.PI) / 24),
    ])
  return (
    <group name="utility-routes" renderOrder={100}>
      <Trace path={riser} color={colors.gas} />
      <Trace path={crossing} color={colors.gas} />
      <Trace path={service.wire} color={colors.power} />
      <Trace path={drop} color={colors.power} dashed />
      <Trace path={[grip, ...power.meter]} color={colors.power} />
      <Trace path={link} color={colors.power} />
      <Trace path={ring(height)} color={colors.well} />
      <Trace path={ring(-depth)} color={colors.well} dashed={well.approx} />
      {[-1, 1].map((side) => (
        <Trace
          key={side}
          color={colors.well}
          dashed={well.approx}
          path={[
            [x + side * radius, height, z],
            [x + side * radius, -depth, z],
          ]}
        />
      ))}
    </group>
  )
}

export function Utilities({ site, highlight }: { site: Site; highlight: boolean }) {
  const meshes = useMemo(() => build(), [])
  return (
    <group name="utilities" userData={{ approx: true }}>
      {meshes.map(({ finish, geometry }) => (
        <mesh key={finish} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial
            vertexColors
            roughness={finish === 'metal' ? 0.59 : 0.9}
            metalness={finish === 'metal' ? 0.14 : 0}
          />
        </mesh>
      ))}
      {highlight && <Diagram well={site.well} />}
    </group>
  )
}
