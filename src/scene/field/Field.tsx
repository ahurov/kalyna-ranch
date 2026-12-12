import { useEffect, useMemo } from 'react'
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute } from 'three'
import type { Season } from '../../model/daylight.ts'
import { baseScene } from '../../model/index.ts'
import { randomStream } from '../random.ts'
import { terrainSampler } from '../terrain/layout.ts'
import { field, frontEdge, rowShift, sparseGrowth } from './layout.ts'
import { verge } from './verge.ts'

// The string between two metal stakes follows the end of the seedlings in
// IMG_3797 and October photo 132. The shorter third stake is on the cut.
const markers = [
  { x: -4.35, z: 46.05, height: 0.59, lean: 0.05 },
  { x: -14.31, z: 42.62, height: 0.55, lean: 0.04 },
  { x: -14.76, z: 39.83, height: 0.48, lean: 0.21 },
]

const blades = { winter: '#718044', autumn: '#578327', spring: '#749e32', summer: '#b4a34f' }

function fieldDetails(season: Season) {
  const sample = terrainSampler(baseScene.site)
  const random = randomStream(731038)
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const color = new Color()

  function vertex(x: number, y: number, z: number, tone: number) {
    positions.push(x, y, z)
    colors.push(color.r * tone, color.g * tone, color.b * tone)
  }

  // Small crumbs on the dry crest, with darker broken earth in the cut.
  // Most of each fragment is buried in the underlying triangulated terrain.
  for (let i = 0; i < 8500; i++) {
    const rim = i < 2100
    const x = -14.45 + random() * 23.9
    const d = rim ? 0.28 + (random() + random() - 1) * 0.48 : random() ** 1.5 * 19
    const z = frontEdge(x) + d
    const { height, cultivated } = sample(x, z)
    if (cultivated < 0.43) continue
    const r = 0.013 + (rim ? 0.061 : 0.037) * random() ** (rim ? 3 : 2)
    const angle = random() * 6.283
    const k = positions.length / 3
    const dry = Math.abs(d - 0.34) < 0.17 && random() < 0.24
    color.set(dry ? '#695e50' : '#49403c').multiplyScalar(0.65 + random() * 0.64)
    vertex(x + r * (random() - 0.5), height + r * (0.18 + random() * 0.39), z, 1)
    vertex(x, height - r - (rim ? 0.062 : 0.012), z, 0.61)
    for (let j = 0; j < 4; j++) {
      const a = angle + j * Math.PI * 0.5 + 0.56 * random()
      vertex(
        x + Math.cos(a) * r,
        height + r * (random() - 0.75) * 0.42,
        z + Math.sin(a) * r * 0.68,
        0.84,
      )
      const side = k + 2 + j
      const next = k + 2 + ((j + 1) % 4)
      indices.push(k, next, side, k + 1, side, next)
    }
  }

  // Straw fragments mixed into the soil and the scattered pale ash flecks
  // at the near edge. Keep these on the surface even across the ruts.
  for (let i = 0; i < 1450; i++) {
    const ash = i < 65
    const x = ash ? field.ashX + (random() + random() - 1) * 0.36 : random() * 22 - 14
    const z = ash ? field.ashZ + (random() + random() - 1) * 0.24 : frontEdge(x) + random() ** 2 * 15
    const { height, cultivated } = sample(x, z)
    if (cultivated < 0.5) continue
    const a = random() * 6.283
    const length = ash ? 0.015 + 0.039 * random() ** 2 : 0.036 + 0.16 * random() ** 2
    const endX = x + Math.sin(a) * length
    const endZ = z + Math.cos(a) * length
    const width = ash ? 0.016 : 0.003 + random() * 0.005
    color.set(ash ? '#d7d4cb' : '#af956b').multiplyScalar(0.31 + random() * 0.76)
    const k = positions.length / 3
    vertex(x - Math.cos(a) * width, height + 0.007, z + Math.sin(a) * width, 0.84)
    vertex(x + Math.cos(a) * width, height + 0.011, z - Math.sin(a) * width, 1)
    vertex(endX, sample(endX, endZ).height + 0.015, endZ, 1)
    indices.push(k, k + 1, k + 2)
  }

  // Small fans of shoots. Use the same pitch as the filtered ground colour
  // so that the very thin blades resolve to continuous rows at a distance.
  function tuft(x: number, z: number, stubble: boolean) {
    const y = sample(x, z).height - 0.011
    const size = stubble ? 0.068 : season === 'summer' ? 0.23 : season === 'spring' ? 0.15 : 0.085
    const sparse = stubble ? 0 : sparseGrowth(x - rowShift(z), z)
    const h = size * (0.6 + random() * 0.84) * (1 - 0.8 * sparse)
    color.set(stubble ? '#927951' : blades[season]).multiplyScalar(0.61 + random() * 0.83)
    for (let i = 0; i < 3; i++) {
      const a = random() * 6.283
      const dx = Math.cos(a)
      const dz = Math.sin(a)
      const k = positions.length / 3
      const lean = h * (0.16 + random() * 0.54)
      vertex(x - dz * 0.007, y, z + dx * 0.007, 0.55)
      vertex(x + dz * 0.007, y, z - dx * 0.007, 0.55)
      vertex(x + dx * lean, y + h * (0.66 + random() * 0.6), z + dz * lean, 1.36)
      indices.push(k, k + 1, k + 2)
    }
  }

  for (let row = 1; row < (field.split - field.low) / field.spacing; row++) {
    const u = field.split - row * field.spacing
    const step = row % 10 === 5 ? 0.36 : 0.104
    const startZ = 47.6 + u * 0.35 + (random() - 0.5) * 0.25
    for (let z = startZ; z < field.rear; z += step * (0.58 + random() + (z - 44) * 0.126)) {
      const x = u + rowShift(z) + (random() - 0.5) * 0.066
      tuft(x, z, false)
    }
  }
  for (let i = 0; i < 7100; i++) {
    const z = 51 + random() ** 1.46 * 67
    const x = 8.65 + rowShift(z) + Math.floor(random() * 54) * field.spacing + 0.065 * random()
    if (Math.hypot(x - 12, z - 50) > 3.3) tuft(x, z, true)
  }

  const [start, end] = markers
  color.set('#d3d1bc')
  const head = markers.map((m) => sample(m.x, m.z).height + m.height - 0.046)
  for (let i = 0; i <= 32; i++) {
    const t = i / 32
    const x = start.x + t * (end.x - start.x)
    const z = start.z + t * (end.z - start.z) - 0.027
    const y = head[0] + t * (head[1] - head[0]) - 1.63 * t * (1 - t)
    const k = positions.length / 3
    vertex(x, y, z, 1)
    vertex(x, y + 0.009, z, 1)
    if (i) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
  }
  // Frayed ends of the knot on the near stake, visible against the shoots.
  for (const sign of [-1, 1]) {
    const k = positions.length / 3
    vertex(start.x, head[0], start.z - 0.04, 1)
    vertex(start.x + sign * 0.046, head[0] - 0.004, start.z - 0.05, 1)
    vertex(start.x + sign * 0.043, head[0] - 0.017, start.z - 0.05, 1)
    vertex(start.x + sign * 0.084, head[0] - 0.062, start.z - 0.055, 1)
    indices.push(k, k + 1, k + 2, k + 1, k + 2, k + 3)
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function Field({ season }: { season: Season }) {
  const geometry = useMemo(() => fieldDetails(season), [season])
  const margin = useMemo(() => verge(season), [season])
  useEffect(() => () => margin.geometry.dispose(), [margin])
  useEffect(() => () => geometry.dispose(), [geometry])
  const sample = terrainSampler(baseScene.site)
  return (
    <group name="field">
      <mesh geometry={geometry} receiveShadow raycast={() => null}>
        <meshLambertMaterial vertexColors side={DoubleSide} flatShading />
      </mesh>
      <instancedMesh
        args={[margin.geometry, undefined, margin.matrices.count]}
        instanceMatrix={margin.matrices}
        instanceColor={margin.colors}
        receiveShadow
        raycast={() => null}
      >
        <meshLambertMaterial vertexColors side={DoubleSide} />
      </instancedMesh>
      {markers.map(({ x, z, height, lean }) => (
        <mesh
          key={x}
          position={[x, sample(x, z).height + height / 2 - 0.02, z - (height * lean) / 2]}
          rotation={[-lean, 0, 0]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[0.013, 0.016, height + 0.04, 7]} />
          <meshStandardMaterial color="#3b4338" roughness={0.83} />
        </mesh>
      ))}
    </group>
  )
}
