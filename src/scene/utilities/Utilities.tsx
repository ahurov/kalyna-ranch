import { Line } from '@react-three/drei/core/Line.js'
import { useMemo } from 'react'
import { QuadraticBezierCurve3, Vector3 } from 'three'
import type { Site, Vec3 } from '../../model/index.ts'
import { gas, power } from '../../model/utilities.ts'
import { Builder } from '../house/batch.ts'

const ochre = '#d7b552'
const cable = '#302c2a'
const colors = { gas: '#ffd35b', power: '#ff8873', well: '#68dcff' }

// Keep long spans straight and sample only the short radiused elbows.
function elbows(path: Vec3[]) {
  const points = path.map((p) => new Vector3(...p))
  const result = [points[0]]
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]
    const trim = (q: Vector3) => q.clone().sub(p).setLength(0.047).add(p)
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
const conductors = Array.from({ length: 4 }, (_, i) => {
  const y = py - 0.045 - i * 0.115
  const z = pz + (i % 2 ? 0.16 : -0.16)
  const pin: Vec3 = [px, y, z]
  const wire = [...span([-35, y, z], pin, 1.04), ...span(pin, [39, y, z], 0.78).slice(1)]
  return { pin, wire }
})
const service = conductors[2]
const drop = span(service.pin, power.meter[0], 0.43)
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
    '#e2bf5f',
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
  pipe(
    [
      [9.4, 2.35, sz],
      [9.54, 2.35, sz],
    ],
    0.049,
    '#987643',
  )

  // Folded steel regulator housing, sight port, vent and unions.
  const [x, , z] = gas.riser[0]
  b.box([x, 0.2, z], [0.28, 0.44, 0.22], '#686357')
  b.box([x, 0.421, z], [0.29, 0.024, 0.24], '#898577')
  b.box([x, 0.76, z + 0.125], [0.25, 0.72, 0.035], '#453f34', 'metal')
  b.box([x, 0.85, z], [0.37, 0.54, 0.235], '#a7843e', 'metal')
  b.box([x, 0.85, z - 0.123], [0.356, 0.532, 0.016], '#dfbc5e', 'metal')
  b.box([x, 1.129, z], [0.39, 0.017, 0.28], '#c29a48', 'metal')
  b.box([x, 0.837, z - 0.135], [0.127, 0.161, 0.012], '#282622')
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

  b.box([px, py / 2 - 0.04, pz], [0.17, py + 0.08, 0.189], '#a09e92')
  for (const y of [1.17, 4.43, 5.77, 6.14]) b.box([px, y, pz], [0.185, 0.039, 0.201], '#594e43', 'metal')
  for (const {
    wire,
    pin: [, y, z],
  } of conductors) {
    pipe(
      [
        [px, y - 0.053, pz],
        [px, y - 0.053, z],
        [px, y, z],
      ],
      0.022,
      cable,
    )
    pipe(
      [
        [px, y - 0.027, z],
        [px, y + 0.027, z],
      ],
      0.071,
      '#544b40',
    )
    pipe(wire, 0.012, cable)
  }
  pipe(drop, 0.022, cable)
  pipe(link, 0.012, cable)
  pipe(span([9.31, 2.44, 11.44], [14.8, 2.39, 15.23], 0.21), 0.011, cable)
  pipe(span([5.16, 1.4, 11.89], [5.34, 1.4, 11.89], 0.37), 0.017, cable)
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
      <Trace path={power.meter} color={colors.power} />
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
