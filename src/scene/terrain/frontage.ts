import type { BufferGeometry } from 'three'
import { laneZ } from './context.ts'

// Gate caps, picket tops and feet triangulated from IMG_3773 at 0–15,
// 24–34 and 82–95 s. This is a visual estimate separate from parcel data.
export const frontage = { approx: true, gateZ: -17.35, fall: 0.44, treeX: 13.65 }

// Hinge and free edge relative to the sign post, in metres. The wicket is
// about 73° open in the October walk at 542 s and IMG_3773 at 91.8 and 95.3–95.9 s.
export const streetWicket = {
  approx: true,
  span: 1.05,
  hingeX: 0.08,
  hingeZ: 0.089,
  tipX: 0.337,
  tipZ: 0.931,
} as const

// October walk 442–460 s. Depths are measured outwards along the skewed lane
// cross section. The 6 m strip in the site model includes the shoulders.
export const lane = {
  approx: true,
  center: -22.1,
  halfWidth: 1.55,
  kerb: 23.99,
  drain: { x: 9.6, depth: 24.77, radius: 0.176 },
  gap: [5.45, 10.55],
} as const

// Leave space under the grass bank for the shallow ditch. Its visible profile
// and walking surface share the cross section in road/highway.ts.
export function ditchCut(depth: number) {
  if (depth <= lane.kerb - 0.27 || depth >= 26.25) return 0
  return 0.43 * ramp(lane.kerb - 0.27, lane.kerb + 0.53, depth) * ramp(26.25, 25.2, depth)
}

function ramp(a: number, b: number, x: number) {
  const f = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return f * f * (3 - 2 * f)
}

// The garden slopes down to the service lane. Blend back into the road
// embankment and neighbouring plots where levels are unknown.
export function streetGrade(x: number, z: number) {
  if (z >= -1.8 || z < -31 || Math.abs(x) >= 51) return 0
  const lane = laneZ(x, z)
  const dip = 0.11 * ramp(2, -10, x) * ramp(-24, -12, x)
  return (
    -(frontage.fall + dip) * ramp(-1.8, -15.8, z) * ramp(-28.1, -25.15, lane) * ramp(51, 21, Math.abs(x))
  )
}

// Apply the same grade to assembled runs. Gate leaves keep their height
// at the hinge. Long fences and the verge follow it along their length.
export function followStreet(geometry: BufferGeometry, x0 = 0, z0 = 0, yaw = 0) {
  const p = geometry.attributes.position
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i)
    p.setY(i, p.getY(i) + streetGrade(x0 + c * x + s * z, z0 - s * x + c * z))
  }
  return geometry
}
