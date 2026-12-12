import { randomStream } from '../random.ts'
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  Sphere,
  Vector3,
} from 'three'
import type { Site } from '../../model/index.ts'
import { roadSkew } from './context.ts'
import { terrainSampler } from './layout.ts'

// Gradually relax the spacing away from the photographed areas, keeping
// continuous normals and a single surface all the way to the horizon.
function axis(from: number, to: number, fieldEnd = to) {
  const points: number[] = []
  let step = 0.16
  for (let p = from; p > -650; p -= step, step = Math.min(44, step * 1.17)) points.unshift(p)
  for (let p = from + 0.16; p < to; p += 0.16) points.push(p)
  step = 0.16
  for (let p = to; p < 650; p += step, step = Math.min(p < fieldEnd ? 0.4 : 44, step * 1.2))
    points.push(p)
  return points
}

function groundMesh(site: Site, xs: number[], zs: number[]) {
  const sample = terrainSampler(site)
  const width = xs.length
  const positions = new Float32Array(width * zs.length * 3)
  const masks = new Float32Array(width * zs.length * 4)
  const indices = new Uint32Array((width - 1) * (zs.length - 1) * 6)
  let i = 0,
    k = 0
  for (const row of zs) {
    for (const x of xs) {
      // Keep the asphalt edges aligned even where terrain samples become sparse.
      const z = row + roadSkew * x * Math.max(0, Math.min(1, (34 - row) / 50))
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

export function groundTiles(site: Site): BufferGeometry[] {
  const xs = axis(-21, 23)
  const zs = axis(-27, 52, 121)
  // Compute normals across seams once, then share all three vertex buffers.
  const mesh = groundMesh(site, xs, zs)
  const source = mesh.index!.array
  const tiles: BufferGeometry[] = []
  const point = new Vector3()
  function tile(left: number, right: number, start: number, end: number) {
    const stride = (right - left) * 6
    const indices = new Uint32Array(stride * (end - start))
    // Three's default bounds include every vertex, even those outside this tile.
    const bounds = new Box3()
    for (let row = start; row <= end; row++) {
      if (row < end) {
        const offset = (row * (xs.length - 1) + left) * 6
        indices.set(source.subarray(offset, offset + stride), (row - start) * stride)
      }
      for (let col = left; col <= right; col++) {
        bounds.expandByPoint(point.fromBufferAttribute(mesh.attributes.position, row * xs.length + col))
      }
    }
    const geometry = new BufferGeometry()
    geometry.attributes = { ...mesh.attributes }
    geometry.setIndex(new BufferAttribute(indices, 1))
    geometry.boundingBox = bounds
    geometry.boundingSphere = bounds.getBoundingSphere(new Sphere())
    tiles.push(geometry)
  }

  // Isolate the sparse horizon so its large bounds don't keep nearby cells visible.
  const columns = [-25, -8, 10, 27].map((x) => xs.findIndex((value) => value >= x))
  const rows = [-31, -11, 9, 29, 53, 126].map((z) => zs.findIndex((value) => value >= z))
  for (let r = 1; r < rows.length; r++) {
    for (let c = 1; c < columns.length; c++) {
      tile(columns[c - 1], columns[c], rows[r - 1], rows[r])
    }
  }
  tile(0, xs.length - 1, 0, rows[0])
  tile(0, xs.length - 1, rows.at(-1)!, zs.length - 1)
  tile(0, columns[0], rows[0], rows.at(-1)!)
  tile(columns.at(-1)!, xs.length - 1, rows[0], rows.at(-1)!)
  return tiles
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
  // Shift each octave independently. Sharing lattice points otherwise
  // reinforces the same peaks, leaving a visible square grid in the mud.
  const offsets = randomStream(521)
  for (let cells = 4; cells <= 256; cells *= 2) {
    const stride = size / cells
    const ox = Math.floor(offsets() * size)
    const oy = Math.floor(offsets() * size)
    // Keep coarse octaves unbiased even with only 4 × 4 samples.
    let sum = 0
    for (let y = oy; y < oy + size; y += stride) {
      for (let x = ox; x < ox + size; x += stride) sum += data[index(x, y)]
    }
    const mean = sum / (cells * cells)
    const weight = Array.from({ length: stride }, (_, i) => {
      const t = i / stride
      return t * t * (3 - 2 * t)
    })
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x % stride,
          v = y % stride
        const a = x - u + ox,
          b = y - v + oy
        const bottom = data[index(a, b)] * (1 - weight[u]) + data[index(a + stride, b)] * weight[u]
        const top =
          data[index(a, b + stride)] * (1 - weight[u]) + data[index(a + stride, b + stride)] * weight[u]
        const noise = bottom * (1 - weight[v]) + top * weight[v]
        data[index(x, y) + 1] += (noise - mean) * 0.29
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
      // Short broken fibres with tips that fade into the ground.
      const t = i / length
      const bend = 0.1 * i * t
      data[index(x + dx * i - dy * bend, y + dy * i + dx * bend) + 2] = 128 + (shade - 128) * (1 - t * t)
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
