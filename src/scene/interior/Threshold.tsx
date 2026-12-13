import { useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, DirectionalLight, type Group } from 'three'

// Swing outwards as the eye approaches. This also works on touch screens,
// and leaves the doors closed for comparisons from across the courtyard.
export function Threshold({
  x,
  z,
  sign,
  children,
}: {
  x: number
  z: number
  sign: number
  children: ReactNode
}) {
  const hinge = useRef<Group>(null)
  useFrame(({ camera, scene }) => {
    const door = hinge.current
    if (!door) return
    const p = camera.position
    const distance = Math.hypot(p.x - x, p.z - z, Math.max(0, p.y - 2.2))
    const angle = sign * 1.56 * (1 - MathUtils.smoothstep(distance, 1.04, 2.14))
    if (door.rotation.y === angle) return
    door.rotation.y = angle
    const sun = scene.getObjectByName('sun')
    if (sun instanceof DirectionalLight) sun.shadow.needsUpdate = true
  }, 0.2)
  return (
    <group position={[x, 0, z - 0.5]} ref={hinge}>
      <group position={[-x, 0, 0.5 - z]}>{children}</group>
    </group>
  )
}
