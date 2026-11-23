import { pathSegments } from '../model/index.ts'
import type { Fence as FenceModel, Segment } from '../model/index.ts'

const POST = 0.1
const BOARD = 0.11
const BOARD_STEP = 0.15

function Infill({ fence, length }: { fence: FenceModel; length: number }) {
  const { height, infill, color } = fence

  if (infill === 'slats') {
    const count = Math.floor(height / BOARD_STEP)
    return (
      <>
        {Array.from({ length: count }, (_, i) => (
          <mesh key={i} position={[0, height - BOARD / 2 - i * BOARD_STEP, 0]}>
            <boxGeometry args={[length, BOARD, 0.025]} />
            <meshStandardMaterial color={color} />
          </mesh>
        ))}
      </>
    )
  }

  const opacity = infill === 'mesh' ? 0.35 : infill === 'picket' ? 0.8 : 1
  return (
    <mesh position={[0, 0.05 + (height - 0.05) / 2, 0]}>
      <boxGeometry args={[length, height - 0.05, 0.03]} />
      <meshStandardMaterial color={color} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  )
}

function FenceSegment({ fence, segment }: { fence: FenceModel; segment: Segment }) {
  const { a, b, length } = segment
  const spans = Math.max(1, Math.round(length / fence.postSpacing))
  const postHeight = fence.height + 0.1

  return (
    // Локальная ось X сегмента направлена от a к b.
    <group
      position={[(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2]}
      rotation-y={Math.atan2(-(b[1] - a[1]), b[0] - a[0])}
    >
      <Infill fence={fence} length={length} />
      {Array.from({ length: spans + 1 }, (_, i) => (
        <mesh key={i} position={[-length / 2 + (i * length) / spans, postHeight / 2, 0]}>
          <boxGeometry args={[POST, postHeight, POST]} />
          <meshStandardMaterial color="#4a4d51" />
        </mesh>
      ))}
    </group>
  )
}

export function Fence({ fence }: { fence: FenceModel }) {
  return (
    <group name={fence.id}>
      {pathSegments(fence.path).map((segment, i) => (
        <FenceSegment key={i} fence={fence} segment={segment} />
      ))}
    </group>
  )
}
