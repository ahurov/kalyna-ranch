import { frontage, streetGrade } from '../terrain/frontage.ts'
import { useEffect, useMemo } from 'react'
import { BufferGeometry, Color, Float32BufferAttribute, Quaternion, Vector3 } from 'three'
import type { Season } from '../../model/daylight.ts'
import type { Site } from '../../model/index.ts'
import { randomStream } from '../random.ts'
import { terrainSampler } from '../terrain/layout.ts'

const tau = 2 * Math.PI
const up = new Vector3(0, 1, 0)

// Ellipse centre, radii and fruit count. Photo 168 shows several tight groups
// between the seat and the roadside grass. IMG_3773 at 88–103 s shows a much
// wider scatter behind the pickets, extending to the edge of the walk.
const patches = {
  approx: true,
  gold: [
    [2.06, frontage.gateZ - 0.27, 0.23, 0.16, 7],
    [1.52, frontage.gateZ - 0.38, 0.37, 0.27, 11],
    [1.01, frontage.gateZ - 0.48, 0.33, 0.23, 4],
    [3.93, frontage.gateZ - 0.48, 0.66, 0.18, 3],
    [5.45, frontage.gateZ - 0.32, 0.38, 0.22, 6],
    [3.55, -14.17, 2.32, 1.79, 112],
    [2.33, -12.84, 1.46, 1.73, 39],
    [4.97, -13.22, 0.93, 2.36, 62],
    [6.12, -14.09, 0.56, 1.66, 27],
    [4.88, -9.05, 1.98, 1.88, 64],
    [6.28, -10.65, 0.53, 1.69, 24],
  ],
  // Young apple tree near the field in IMG_3795.
  red: [[13.29, 43.42, 1.74, 1.4, 19]],
}

type Props = { site: Site; season: Season; bench?: boolean }

function build({ site, season, bench }: Props) {
  const sample = terrainSampler(site)
  const random = randomStream(168)
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  // Join successive horizontal rings, closing the small end faces.
  function ring(sides: number, first: boolean, last: boolean) {
    const start = positions.length / 3 - sides
    for (let i = 0; i < sides; i++) {
      const a = start + i
      const b = start + ((i + 1) % sides)
      if (!first) indices.push(a - sides, a, b - sides, b - sides, a, b)
      if (i > 1 && first) indices.push(start, a - 1, a)
      if (i > 1 && last) indices.push(start, a, a - 1)
    }
  }

  function stick(a: Vector3, b: Vector3, radius: number, color: Color) {
    const q = new Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize())
    for (const end of [a, b]) {
      const width = end === a ? radius : radius * 0.56
      for (let i = 0; i < 4; i++) {
        const angle = (i * tau) / 4
        const p = new Vector3(Math.cos(angle), 0, Math.sin(angle))
          .multiplyScalar(width)
          .applyQuaternion(q)
          .add(end)
        positions.push(p.x, p.y, p.z)
        colors.push(color.r, color.g, color.b)
      }
      ring(4, end === a, end === b)
    }
  }

  // Small bent, forked twigs under the two front trees and on the orchard
  // margins (IMG_3773 at 100 s and IMG_3803 at 189–190, 225 s).
  for (const [x, z, count] of [
    [3.66, -15, 12],
    [4.91, -8.84, 9],
    [13.34, 43, 7],
    [11.71, 34.55, 8],
  ]) {
    for (let i = 0; i < count; i++) {
      const point = (u: number, v: number, rise: number) => new Vector3(u, sample(u, v).height + rise, v)
      const a = point(x + random() * 3 - 1.5, z + random() * 2.4 - 1.2, 0.005)
      const angle = tau * random()
      const size = 0.08 + random() * 0.24
      const offset = (p: Vector3, bend: number, length: number, rise: number) =>
        point(p.x + length * Math.cos(angle + bend), p.z + length * Math.sin(angle + bend), rise)
      const b = offset(a, 0, size, 0.009 + random() * 0.015)
      const bark = new Color('#735742').multiplyScalar(0.55 + random())
      const width = size * 0.035
      stick(a, b, width, bark)
      stick(b, offset(b, random() - 0.5, size * 0.78, 0.005), width * 0.64, bark)
      if (random() < 0.65) stick(b, offset(b, 0.8, size * 0.54, 0.04), width * 0.37, bark)
    }
  }

  // More rings on the verge for the dimple around the stalk in photo 168.
  const close = [
    [-0.85, 0.32],
    [-0.63, 0.7],
    [-0.14, 0.95],
    [0.32, 1],
    [0.74, 0.74],
    [0.91, 0.42],
    [0.66, 0.13],
  ]
  const far = [
    [-0.82, 0.46],
    [-0.21, 0.93],
    [0.36, 1],
    [0.85, 0.5],
  ]
  const bruise = new Color('#7e4125')
  const stalk = new Color('#634331')
  function apple(x: number, z: number, red: boolean, seated = false) {
    const radius = 0.03 + random() * 0.014
    const y = seated ? streetGrade(x, z) + 0.361 + radius * 0.85 : sample(x, z).height + radius * 0.79
    const center = new Vector3(x, y, z)
    const rotation = new Quaternion().setFromAxisAngle(up, random() * tau)
    if (!seated) {
      rotation.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), random() * Math.PI))
    }
    const skin = new Color(red ? '#9b2826' : '#e8cf68').lerp(
      new Color(red ? '#d7502e' : '#efebac'),
      random(),
    )
    const blemish = random() < 0.39 ? 0.76 : 1.35
    const profile = z < frontage.gateZ ? close : far
    const sides = profile === close ? 10 : 7
    profile.forEach(([h, w], row) => {
      for (let i = 0; i < sides; i++) {
        const angle = (i * tau) / sides
        const p = new Vector3(w * Math.cos(angle), h, w * Math.sin(angle))
        const spot = p.x + 0.36 * h + random() * 0.18 - blemish
        const color = skin.clone().lerp(bruise, Math.min(1, Math.max(0, spot * 3)))
        if (w < 0.2) color.lerp(stalk, 0.72)
        p.multiplyScalar(radius * (0.97 + random() * 0.06))
          .applyQuaternion(rotation)
          .add(center)
        positions.push(p.x, p.y, p.z)
        colors.push(color.r, color.g, color.b)
      }
      ring(sides, row === 0, row === profile.length - 1)
    })
    if (profile === close) {
      const tip = new Vector3(0.18, 1.28, 0).multiplyScalar(radius).applyQuaternion(rotation).add(center)
      stick(center, tip, 0.0028, stalk)
    }
  }

  if (season === 'autumn') {
    const trunks = [
      [3.66, -15.02, 0.39],
      [4.91, -8.84, 0.29],
      [13.34, 43.01, 0.21],
    ]
    const placed: [number, number][] = []
    for (const variety of ['gold', 'red'] as const) {
      for (const [x, z, rx, rz, count] of patches[variety]) {
        let remaining = count
        for (let i = 0; i < count * 4 && remaining > 0; i++) {
          const angle = tau * random()
          const distance = Math.sqrt(random())
          const u = x + rx * Math.cos(angle) * distance
          const v = z + rz * Math.sin(angle) * distance
          if (Math.abs(v - frontage.gateZ) < 0.09 || sample(u, v).path > 0.72) continue
          if (trunks.some(([a, b, r]) => (a - u) ** 2 + (b - v) ** 2 < r ** 2)) continue
          if (placed.some(([a, b]) => (a - u) ** 2 + (b - v) ** 2 < 0.085 ** 2)) continue
          placed.push([u, v])
          apple(u, v, variety === 'red')
          remaining--
        }
      }
    }
    if (bench) apple(2.72, frontage.gateZ - 0.41, false, true)
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function Windfalls({ site, season, bench }: Props) {
  const geometry = useMemo(() => build({ site, season, bench }), [site, season, bench])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh name="windfalls" geometry={geometry} castShadow receiveShadow raycast={() => null}>
      <meshStandardMaterial vertexColors roughness={0.68} />
    </mesh>
  )
}
