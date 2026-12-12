import { useMemo } from 'react'
import { DoubleSide, FrontSide, PlaneGeometry } from 'three'
import type { BufferGeometry } from 'three'
import { pathSegments } from '../model/index.ts'
import type { Fence as FenceModel, Segment } from '../model/index.ts'
import { streetGate } from './fence/gate.ts'
import { FenceParts } from './fence/parts.ts'
import { surfaceMap } from './fence/surfaces.ts'

function wireFence(parts: FenceParts, fence: FenceModel, length: number) {
  const count = Math.max(1, Math.round(length / fence.postSpacing))
  const height = fence.height * 0.78
  parts.wire(length, height, length / 2)
  for (let i = 0; i <= count; i++) {
    const h = height + 0.17 * parts.random()
    const x = (length * i) / count
    parts.post(0.05, h, [x, h / 2, 0.03], '#847764', (parts.random() - 0.5) * 0.13)
    if (i % 4 === 2) {
      parts.box('timber', '#918676', [0.083, h, 0.068], [x - 0.27, h * 0.44, 0.06], [0, 0, -0.47])
    }
  }
}

function pickets(parts: FenceParts, fence: FenceModel, segment: Segment) {
  const { length, a } = segment
  const east = fence.id === 'street-n3-east'
  const side = fence.id === 'fence-west'
  // The solid roadside boards stop near the orchard in IMG_3725.
  const start = east ? Math.max(0, -12.9 - a[0]) : side ? 0 : 0.08
  if (east && start > 0) wireFence(parts, fence, start)
  const end = east ? length - 0.08 : length
  const spans = Math.max(1, Math.round((end - start) / fence.postSpacing))
  const width = (end - start) / spans
  const random = parts.random
  const height = fence.height
  const color = side ? '#958772' : fence.color
  for (let i = 0; i <= spans; i++) {
    const x = start + i * width
    parts.post(0.065, height * 0.93, [x, height * 0.465, 0.083], color)
    if (i === spans) break
    for (const y of [height * 0.24, height * 0.77]) {
      parts.box('timber', color, [width, 0.083, 0.049], [x + width / 2, y, 0.038])
    }
    // Tighter boards by the house number, more open and broken bays on the side.
    const close = east && i === spans - 1
    const count = Math.round(width / (side ? 0.166 : close ? 0.106 : 0.126))
    const step = width / count
    const lean = (random() - 0.5) * (side ? 0.12 : 0.045)
    for (let j = 0; j < count; j++) {
      if (side && random() < 0.14) continue
      const center = x + step * (j + 0.5)
      const split = random() < (side ? 0.18 : 0.025)
      const h =
        height -
        0.046 +
        Math.sin(center * 1.1) * 0.026 +
        (random() - 0.5) * 0.052 -
        (split ? random() * 0.23 : 0)
      const w = Math.min(step - 0.005, 0.081 + random() * 0.025)
      const tilt = lean + (random() - 0.5) * 0.022
      parts.box(
        'timber',
        color,
        [w, h, 0.026],
        [center, 0.026 + h / 2, random() * 0.011],
        [(random() - 0.5) * 0.025, (random() - 0.5) * 0.11, tilt],
      )
    }
  }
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
    parts.box('steel', steel, [length, 0.046, 0.026], [length / 2, y, 0.014])
  }
  parts.box('steel', color, [length, 0.025, 0.034], [length / 2, height, -0.01])
}

function buildSegment(fence: FenceModel, segment: Segment) {
  const parts = new FenceParts()
  const { length } = segment
  if (fence.id === 'street-gate') streetGate(parts, length, fence.height, fence.color)
  else if (fence.id === 'fence-east' || fence.infill === 'mesh') wireFence(parts, fence, length)
  else if (fence.infill === 'picket') pickets(parts, fence, segment)
  else proposal(parts, fence, length)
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

export function Fence({ fence, overlay = false }: { fence: FenceModel; overlay?: boolean }) {
  const segments = useMemo(
    () =>
      pathSegments(fence.path).map((segment) => ({
        ...segment,
        batches: buildSegment(fence, segment),
      })),
    [fence],
  )
  return (
    <group name={fence.id}>
      {segments.map(({ a, b, batches }, i) => (
        <group key={i} position={[a[0], 0, a[1]]} rotation-y={Math.atan2(a[1] - b[1], b[0] - a[0])}>
          {batches.map(({ finish, geometry }) => {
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
                  alphaTest={wire ? 0.28 : 0}
                  side={wire || fence.id === 'street-profile' ? DoubleSide : FrontSide}
                  roughness={timber ? 0.9 : finish === 'enamel' ? 0.77 : 0.56}
                  metalness={finish === 'steel' ? 0.38 : 0}
                />
              </mesh>
            )
          })}
        </group>
      ))}
    </group>
  )
}
