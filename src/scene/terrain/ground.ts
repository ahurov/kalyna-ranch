import { randomStream } from '../random.ts'
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
} from 'three'
import type { Site } from '../../model/index.ts'
import { terrainSampler } from './layout.ts'

// Gradually relax the spacing away from the photographed areas, keeping
// continuous normals and a single surface all the way to the horizon.
function axis(from: number, to: number) {
  const points: number[] = []
  let step = 0.16
  for (let p = from; p > -450; p -= step, step *= 1.17) points.unshift(p)
  for (let p = from + 0.16; p < to; p += 0.16) points.push(p)
  step = 0.16
  for (let p = to; p < 500; p += step, step *= 1.12) points.push(p)
  return points
}

export function groundMesh(site: Site) {
  const sample = terrainSampler(site)
  const xs = axis(-14, 21),
    zs = axis(-27, 26)
  const width = xs.length
  const positions = new Float32Array(width * zs.length * 3)
  const masks = new Float32Array(width * zs.length * 4)
  const indices = new Uint32Array((width - 1) * (zs.length - 1) * 6)
  let i = 0,
    k = 0
  for (const z of zs) {
    for (const x of xs) {
      const { height, path, road, cultivated, ridge } = sample(x, z)
      positions.set([x, height, z], i * 3)
      masks.set([path, road, cultivated, ridge], i * 4)
      if (i >= width && i % width) {
        indices.set([i - width - 1, i - 1, i, i, i - width, i - width - 1], k)
        k += 6
      }
      i++
    }
  }
  const geometry = new BufferGeometry()
  geometry.setIndex(new BufferAttribute(indices, 1))
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('terrain', new BufferAttribute(masks, 4))
  geometry.computeVertexNormals()
  return geometry
}

// A periodic texture of aggregate, mineral specks and fine dry fibres.
// Independent channels let the shader change their proportions by surface.
export function groundGrain() {
  const size = 512
  const data = new Uint8ClampedArray(size * size * 4)
  const random = randomStream(29731)
  const index = (x: number, y: number) => 4 * ((x & 511) + size * (y & 511))
  for (let i = 0; i < data.length; i += 4) {
    data[i] = random() * 255
    data[i + 1] = 128
    data[i + 2] = 128
    data[i + 3] = 128
  }
  for (let cells = 4; cells <= 256; cells *= 2) {
    const stride = size / cells
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x % stride,
          v = y % stride
        const a = x - u,
          b = y - v
        const bottom = data[index(a, b)] * (stride - u) + data[index(a + stride, b)] * u
        const top = data[index(a, b + stride)] * (stride - u) + data[index(a + stride, b + stride)] * u
        const noise = (bottom * (stride - v) + top * v) / (stride * stride)
        data[index(x, y) + 1] += (noise - 127.5) * 0.32
      }
    }
  }
  for (let j = 0; j < 39000; j++) {
    const x = random() * size,
      y = random() * size
    const angle = random() * Math.PI * 2
    const dx = Math.cos(angle),
      dy = Math.sin(angle)
    const shade = random() * 226 + 15
    const length = random() * 15 + 3
    for (let i = 0; i < length; i++) {
      data[index(x + dx * i, y + dy * i) + 2] = shade
    }
    const radius = 1 + random() ** 5 * 5
    for (let u = -Math.ceil(radius); u <= radius; u++) {
      for (let v = -Math.ceil(radius); v <= radius; v++) {
        if (u * u + 1.5 * v * v < radius * radius) data[index(x + u, y + v) + 3] = shade
      }
    }
  }
  const texture = new DataTexture(new Uint8Array(data.buffer), size, size)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}
