import { useEffect, useMemo } from 'react'
import {
  BackSide,
  CanvasTexture,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  type MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three'
import type { Season } from '../../model/daylight.ts'
import { randomStream } from '../random.ts'
import { highway } from './highway.ts'

// Aggregate and dirt at the metric UV scale of the scene batches.
function grain() {
  const size = 256
  const random = randomStream(313)
  const pixels = new Uint8ClampedArray(size * size * 4)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const n = (j * size + i) * 4
      const value = 189 + random() * 62 + (random() < 0.05 ? -43 : 0)
      pixels[n] = pixels[n + 1] = pixels[n + 2] = value
      pixels[n + 3] = 255
    }
  }
  const map = new DataTexture(new Uint8Array(pixels.buffer), size, size)
  map.wrapS = map.wrapT = RepeatWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

// Flattened grass and straw between the standing tufts. Draw across tile
// boundaries to avoid seams where the bank repeats.
function turf() {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const random = randomStream(314)
  ctx.fillStyle = '#cdcdcd'
  ctx.fillRect(0, 0, size, size)
  ctx.lineCap = 'round'
  for (let i = 0; i < 3000; i++) {
    const x = size * random()
    const y = size * random()
    const angle = Math.PI * random()
    ctx.strokeStyle = ['#77777799', '#aaaaaaad', '#ffffff92', '#ffe9b7aa'][i % 4]
    ctx.lineWidth = 1 + random() * 2
    ctx.beginPath()
    for (let j = 0; j < 6; j++) {
      const u = x + random() * 19 - 9
      const v = y + random() * 19 - 9
      const a = angle + random() - 0.5
      const length = 4 + random() * 13
      const dx = Math.cos(a) * length
      const dy = Math.sin(a) * length
      for (const px of [u, u + (u < size / 2 ? size : -size)]) {
        for (const py of [v, v + (v < size / 2 ? size : -size)]) {
          if (px < -17 || px > size + 17 || py < -17 || py > size + 17) continue
          ctx.moveTo(px, py)
          ctx.lineTo(px + dx, py + dy)
        }
      }
    }
    ctx.stroke()
  }
  const map = new CanvasTexture(canvas)
  map.wrapS = map.wrapT = RepeatWrapping
  map.anisotropy = 4
  return map
}

// The small roundel just beyond the last eastern panel in IMG_3736.
function roundel() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#e6e4dc'
  ctx.fillRect(0, 0, 128, 128)
  ctx.strokeStyle = '#b13631'
  ctx.lineWidth = 12
  ctx.beginPath()
  ctx.arc(64, 64, 55, 0, 2 * Math.PI)
  ctx.stroke()
  ctx.font = 'bold 62px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#242726'
  ctx.fillText('90', 64, 86)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return map
}

const grass = { spring: '#e8ffb1', summer: '#cbdc9c', autumn: '#ffffff', winter: '#efcebf' }

// Thin grass transmits skylight through the back of the blade. Bias
// the two-sided shading normal towards the open sky on the bank.
const shadeGrass: MeshStandardMaterial['onBeforeCompile'] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <normal_fragment_maps>',
    `#include <normal_fragment_maps>
    normal = normalize(normal + .78 * viewMatrix[1].xyz);`,
  )
}

export function Road({ season = 'autumn' }: { season?: Season }) {
  const batches = useMemo(() => highway(), [])
  const map = useMemo(() => grain(), [])
  const sward = useMemo(() => turf(), [])
  const sign = useMemo(() => roundel(), [])
  useEffect(
    () => () => {
      for (const { geometry } of batches) geometry.dispose()
      map.dispose()
      sward.dispose()
      sign.dispose()
    },
    [batches, map, sward, sign],
  )

  return (
    <group name="M-06 / E40" userData={{ approx: true }}>
      {batches.map(({ geometry, finish }) => (
        <mesh
          key={finish}
          geometry={geometry}
          receiveShadow
          castShadow={finish === 'metal' || finish === 'slate'}
        >
          {finish === 'glass' ? (
            <meshStandardMaterial
              color="#b4c2cf"
              vertexColors
              transparent
              opacity={0.81}
              roughness={0.46}
              depthWrite={false}
              side={DoubleSide}
              forceSinglePass
            />
          ) : (
            <meshStandardMaterial
              vertexColors
              {...(finish === 'trim' && { onBeforeCompile: shadeGrass })}
              color={finish === 'trim' ? grass[season] : '#ffffff'}
              map={finish === 'trim' ? sward : map}
              bumpMap={finish === 'trim' ? sward : map}
              bumpScale={finish === 'trim' ? 0.007 : finish === 'stone' ? 0.002 : 0.0005}
              side={DoubleSide}
              metalness={finish === 'metal' ? 0.19 : 0}
              roughness={finish === 'metal' ? 0.56 : 0.87}
            />
          )}
        </mesh>
      ))}
      <mesh position={[-27, 3.16, -29.02]} rotation-y={1.43} receiveShadow>
        <circleGeometry args={[0.38, 24]} />
        <meshStandardMaterial map={sign} />
      </mesh>
      <mesh position={[-27, 3.16, -29.02]} rotation-y={1.43} receiveShadow>
        <circleGeometry args={[0.38, 24]} />
        <meshStandardMaterial color="#979b99" side={BackSide} />
      </mesh>
    </group>
  )
}
