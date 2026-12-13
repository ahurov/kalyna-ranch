import { randomStream } from '../random.ts'
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Euler,
  LatheGeometry,
  Quaternion,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Finish = 'wood' | 'weathered' | 'lime' | 'slate' | 'moss' | 'glass' | 'iron' | 'lit'
export type Point = [number, number, number]

const timber = (finish: Finish) => finish === 'wood' || finish === 'weathered'

// One linear colour map and one packed relief / roughness map per finish.
// The first third of the lime tile is reserved for flaking gable bricks (3745).
function texture(finish: Finish) {
  const n = 256
  const random = randomStream(19343)
  const samples = Float32Array.from({ length: n * n }, random)
  function noise(u: number, v: number, w: number, h: number) {
    const x = (u - Math.floor(u)) * w,
      y = (v - Math.floor(v)) * h
    const ix = Math.floor(x),
      iy = Math.floor(y)
    const dx = x - ix,
      dy = y - iy
    const line = (j: number) => samples[j * n + ix] * (1 - dx) + samples[j * n + ((ix + 1) % w)] * dx
    return line(iy) * (1 - dy) + line((iy + 1) % h) * dy
  }
  const pixels = new Uint8ClampedArray(n * n * 4)
  const detail = new Uint8ClampedArray(pixels.length)
  const clamp = (value: number) => Math.max(0, Math.min(1, value))
  for (let i = 0; i < n * n; i++) {
    const u = (i % n) / n,
      v = Math.floor(i / n) / n
    const coarse = noise(u, v, 6, 7)
    const fine = noise(u, v, 43, 47)
    const grit = random() - 0.5
    const mottling = 0.48 * coarse + 0.32 * fine + 0.2 * noise(u, v, 117, 127)
    let value = 0.76 + 0.34 * mottling + 0.08 * grit
    let height = 0.25 + 0.47 * fine + 0.36 * grit
    let roughness = 0.8 + 0.17 * fine
    let green = 1,
      blue = 1
    if (timber(finish)) {
      // Slightly winding fibres with long, broken checks along the grain.
      const across = u + 0.027 * coarse + 0.003 * fine
      const fibre = noise(across, v, 201, 6)
      const weather = noise(across, v, 33, 9)
      const split = clamp((0.23 - fibre) * 6) * clamp(1.6 - weather * 2)
      const faded = clamp((weather * 0.52 + coarse * 0.48 + grit * 0.13 - 0.56) * 5)
      value = 0.61 + 0.31 * fibre + 0.21 * weather + 0.12 * grit - 0.39 * split + 0.1 * faded
      height = 0.33 + 0.34 * fibre + 0.16 * grit - 0.32 * split - 0.14 * faded
      roughness = 0.92 - 0.24 * weather
      green += 0.08 * faded
      blue += 0.21 * faded
      if (finish === 'weathered') {
        // Fragments of reddish paint on the silvered boards of Е (144412).
        const paint = clamp(
          (weather * 0.27 + noise(u, v, 4, 4) * 0.59 + fibre * 0.14 + grit * 0.15 - 0.5) * 9,
        )
        value = 0.73 + 0.12 * fibre + 0.13 * mottling + 0.14 * grit - 0.17 * split - 0.1 * paint
        green = 1 - 0.24 * paint
        blue = 1 - 0.32 * paint
        height = 0.42 + 0.14 * fibre + 0.11 * grit - 0.19 * split + 0.12 * paint
      }
    } else if (finish === 'lime' && v < 1 / 3) {
      const clay = clamp((mottling + 0.06 * grit - 0.45) * 10)
      value -= 0.19 * clay
      green -= 0.34 * clay
      blue -= 0.53 * clay
      height -= 0.2 * clay
    } else if (finish === 'iron') {
      const rust = clamp((mottling - 0.57 + grit * 0.11) * 9)
      value = 0.68 + 0.33 * coarse + grit * 0.14
      green -= 0.48 * rust
      blue -= 0.73 * rust
      roughness = 0.41 + 0.22 * fine + 0.31 * rust
      height = 0.45 + 0.16 * grit + 0.25 * rust
    } else if (finish === 'slate' || finish === 'moss') {
      const runoff = noise(u + 0.004 * fine, v, 96, 6)
      value = 0.49 + 0.38 * mottling + 0.22 * runoff + 0.18 * grit
      roughness = 0.67 + 0.24 * mottling
      if (finish === 'moss') {
        // The exposed upper sheets give way to dense yellow-green growth at the lip.
        const moss = clamp((mottling + 0.13 * runoff + 0.1 * grit - 0.27 - 0.5 * v ** 1.6) * 9)
        value *= 1 - (0.51 - 0.28 * mottling) * moss
        green += 0.22 * moss
        blue -= 0.9 * moss
        height = 0.46 * height + 0.56 * moss
        roughness += 0.13 * moss
      }
    }
    const k = i * 4
    pixels[k] = 255 * value
    pixels[k + 1] = 255 * value * green
    pixels[k + 2] = 255 * value * blue
    detail[k] = 255 * height
    detail[k + 1] = 255 * roughness
    detail[k + 3] = pixels[k + 3] = 255
  }
  function tile(data: Uint8ClampedArray) {
    const map = new DataTexture(new Uint8Array(data.buffer), n, n)
    map.wrapS = map.wrapT = RepeatWrapping
    map.generateMipmaps = true
    map.minFilter = LinearMipmapLinearFilter
    map.magFilter = LinearFilter
    map.anisotropy = 4
    map.needsUpdate = true
    return map
  }
  const relief = tile(detail)
  return { map: tile(pixels), bumpMap: relief, roughnessMap: relief }
}

// Keep the plaster sample inside the plain portion of the lime tile.
function plasterV(metres: number) {
  return 0.39 + 0.56 * Math.min(1, metres / 3.2)
}

const finishes = new Map<Finish, ReturnType<typeof texture>>()
const limewash = new Color('#e6ded2')
const worn = new Color('#a49d90')

export function finishMaps(finish: Finish) {
  let maps = finishes.get(finish)
  if (!maps) {
    maps = texture(finish)
    finishes.set(finish, maps)
  }
  return maps
}

export class Workshop {
  random = randomStream(19343)
  private batches = new Map<Finish, BufferGeometry[]>()
  private origin = new Vector3()
  private yaw = 0

  // Local +X enters the wall and +Z runs along the facade.
  frame(x: number, z: number, yaw = 0) {
    this.origin.set(x, 0, z)
    this.yaw = yaw
  }

  private add(g: BufferGeometry, paint: string | Color | BufferAttribute, finish: Finish, gain = 1) {
    const colors = paint instanceof BufferAttribute ? paint : this.tint(g, paint, finish, gain)
    g.setAttribute('color', colors)
    g.rotateY(this.yaw).translate(this.origin.x, 0, this.origin.z)
    if (!this.batches.has(finish)) this.batches.set(finish, [])
    this.batches.get(finish)!.push(g)
  }

  private tint(
    g: BufferGeometry,
    paint: string | Color,
    finish: Finish,
    gain: number,
    decay?: Float32Array,
  ) {
    const color = new Color(paint).multiplyScalar(gain)
    const { position } = g.attributes
    const attribute = new BufferAttribute(new Float32Array(position.count * 3), 3)
    const wood = timber(finish)
    const sample = new Color()
    for (let i = 0; i < attribute.count; i++) {
      sample.copy(color)
      // Rain strips the paint back to grey timber just above the soil (3745).
      if (wood && position.getY(i) < 0.55 && color.r > 0.06) {
        const x = position.getX(i),
          z = position.getZ(i)
        const line = 0.43 + 0.09 * Math.sin(z * 27 + x * 16) + 0.04 * Math.sin(z * 89)
        const wear = Math.max(0, Math.min(1, (line - position.getY(i)) * 3.3))
        sample.lerp(worn, wear * 0.74).multiplyScalar(1 - 0.48 * Math.max(0, 1 - position.getY(i) * 6))
      }
      // Broken ends darken as moisture wicks up the exposed grain.
      if (decay) sample.multiplyScalar(1 - decay[i])
      attribute.setXYZ(i, sample.r, sample.g, sample.b)
    }
    return attribute
  }

  box(
    center: Point,
    size: Point,
    paint: string,
    finish: Finish = 'wood',
    angles: Point = [0, 0, 0],
    gain = 1,
    bottomLoss?: number[],
  ) {
    const wood = timber(finish)
    const plank = wood && size[1] > 1 && center[1] - size[1] / 2 < 0.55
    // Thin brick faces over the gable mortar, excluding the solid loose bricks.
    const brick =
      finish === 'lime' && size[0] < 0.06 && size[1] < 0.11 && size[2] > 0.13 && size[2] < 0.32
    const cuts = bottomLoss ? bottomLoss.length - 1 : 1
    const g = new BoxGeometry(...size, 1, plank ? 7 : 1, cuts)
    const { uv, normal, position } = g.attributes
    const decay = bottomLoss && new Float32Array(position.count)
    const shift = this.random()
    const offset = (shift * 173.25) % 1
    for (let i = 0; i < uv.count; i++) {
      const face = normal.getX(i) ? 0 : normal.getY(i) ? 1 : 2
      const w = face === 0 ? size[2] : size[0]
      const h = face === 1 ? size[2] : size[1]
      const a = uv.getX(i) * w
      let b = uv.getY(i) * h
      const across = wood && w > h
      // Slight twist and bow in the tall vertical boards. Move coincident
      // vertices together so that the seams remain closed on the narrow sides.
      if (plank && size[0] < 0.065 && size[2] <= 0.26) {
        const t = position.getY(i) / size[1] + 0.5
        const bow = (shift - 0.5) * 0.018 * Math.sin(Math.PI * t)
        const twist = (offset - 0.5) * 0.065 * position.getZ(i) * (2 * t - 1)
        position.setX(i, position.getX(i) + bow + twist)
        // Cut the bottom across the full thickness, leaving the grain in place.
        if (bottomLoss && decay) {
          const j = Math.round((position.getZ(i) / size[2] + 0.5) * cuts)
          const lift = bottomLoss[j] * (1 - t)
          position.setY(i, position.getY(i) + lift)
          if (face !== 1) b += lift
          decay[i] = Math.min(0.88, bottomLoss[j] * 2.3) * Math.max(0, 1 - 4.6 * t)
        }
      }
      if (brick) uv.setXY(i, shift + a * 0.94, 0.04 + 0.15 * offset + Math.min(b, 0.12) * 0.85)
      else if (finish === 'lime') uv.setXY(i, shift + a * 0.46, plasterV(b))
      else if (wood) {
        const along = across ? a : b
        uv.setXY(i, shift + (across ? b : a) * 1.5 + 0.009 * along, offset + along * 0.41)
      } else uv.setXY(i, shift + a * 1.65, offset + b * 1.65)
    }
    if (plank) g.computeVertexNormals()
    g.applyQuaternion(new Quaternion().setFromEuler(new Euler(...angles))).translate(...center)
    const tint = brick ? new Color(paint).lerp(limewash, 0.78) : paint
    this.add(g, this.tint(g, tint, finish, gain, decay), finish)
  }

  // A thin roofing felt sheet with a creased and ragged return at the eave.
  // Start at the left corner of the lip and end at the right corner uphill.
  felt([x, y, z]: Point, [back, high, end]: Point, fall: number, hem: number, paint: string) {
    const steps = Math.round((end - z) / 0.035)
    const pos: number[] = [],
      uv: number[] = [],
      index: number[] = []
    for (let i = 0; i <= steps; i++) {
      const along = z + ((end - z) * i) / steps
      const ripple = 0.009 * Math.sin(18 * along) + 0.004 * Math.sin(52 * along)
      const edge = x + ripple + 0.004 * Math.sin(8 * along)
      const low = y - fall * (along - z) + ripple
      // The exposed edge rolls under and hangs lower between fixings.
      pos.push(edge + 0.013, low - hem * (1 + 10 * ripple), along)
      pos.push(edge, low - 0.011, along, edge + 0.012, low, along)
      pos.push(back, high + fall * (end - along), along)
      // Reuse the matte, fine-grained part of the lime tile.
      for (const offset of [0, hem - 0.011, hem, hem + back - x]) uv.push(along * 0.61, plasterV(offset))
      const k = i * 4
      if (i) for (let j = k; j < k + 3; j++) index.push(j - 4, j, j - 3, j - 3, j, j + 1)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    g.setIndex(index)
    g.computeVertexNormals()
    this.add(g, paint, 'lime')
  }

  // A closed wall or room under a mono-pitch roof.
  wedge(
    x: number,
    z: number,
    w: number,
    d: number,
    near: number,
    far: number,
    paint: string,
    finish: Finish,
  ) {
    const g = new BoxGeometry(w, 1, d)
    const { position, uv } = g.attributes
    for (let i = 0; i < position.count; i++) {
      const height = position.getX(i) < 0 ? near : far
      position.setY(i, position.getY(i) > 0 ? height : 0)
      const v = uv.getY(i) * (i >= 8 && i < 16 ? d : height)
      uv.setXY(i, uv.getX(i) * (i < 8 ? d : w), finish === 'lime' ? plasterV(v) : v)
    }
    g.computeVertexNormals()
    this.add(g.translate(x + w / 2, 0, z + d / 2), paint, finish)
  }

  pipe(center: Point, radius: number, length: number, paint: string, horizontal = false) {
    const g = new CylinderGeometry(radius, radius, length, 12)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * length * 1.65)
    if (horizontal) g.rotateX(Math.PI / 2)
    this.add(g.translate(...center), paint, 'iron')
  }

  basket(base: Point, radius: number, yaw: number, tilt: number, cane: string) {
    // A double-sided woven shell with the grain wrapped around its courses.
    const shell = new LatheGeometry(
      [
        new Vector2(0, 0),
        new Vector2(0.64, 0),
        new Vector2(0.86, 0.22),
        new Vector2(0.98, 0.54),
        new Vector2(1, 0.8),
      ],
      20,
    )
    const uv = shell.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.21 * uv.getY(i), uv.getX(i))
    const rim = new TorusGeometry(1, 0.042, 5, 20).rotateX(Math.PI / 2).translate(0, 0.8, 0)
    const loop = new TorusGeometry(1, 0.034, 5, 14, Math.PI).scale(1, 0.85, 1).translate(0, 0.8, 0)
    for (const g of [shell, rim, loop]) {
      g.scale(radius, radius, radius * 0.79)
        .rotateY(yaw)
        .rotateZ(tilt)
        .translate(...base)
      this.add(g, cane, 'wood', g === shell ? 1 : 1.38)
    }
  }

  gable(x: number, w: number, y: number, rise: number, paint: string) {
    const g = new BufferGeometry()
    g.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([x, y, 0, x, y, w, x, y + rise, w / 2]), 3),
    )
    const uv = new Float32Array([0, plasterV(0), w, plasterV(0), w / 2, plasterV(rise)])
    g.setAttribute('uv', new BufferAttribute(uv, 2))
    g.setIndex([0, 1, 2])
    g.computeVertexNormals()
    this.add(g, paint, 'lime')
  }

  // Low irregular cushions cling to the corrugations and curl down over
  // the front sheet. The profile and density are estimated from IMG_3745.
  private mossEdge(
    x: number,
    y: number,
    run: number,
    rise: number,
    start: number,
    end: number,
    pitch: number,
  ) {
    const random = randomStream(3745)
    const pos: number[] = [],
      uv: number[] = [],
      index: number[] = [],
      colors: number[] = []
    const tint = new Color()
    const count = Math.round((end - start) / 0.041)
    for (let i = 0; i < count * 4; i++) {
      const lip = i < count
      const z = start + (end - start) * (lip ? (i + random()) / count : random())
      const t = lip ? random() * 0.012 : 0.019 + 0.84 * random() ** 2
      const length = 0.055 + random() * 0.072
      const width = 0.031 + random() * 0.036
      const height = 0.019 + random() * 0.036
      const base = pos.length / 3
      tint.set(random() > 0.45 ? '#9da832' : '#78832e').multiplyScalar(0.68 + random() * 0.7)
      const vertex = (dx: number, dz: number, up: number) => {
        const along = run * t + dx
        const b = z + dz
        const wave = 0.022 * Math.cos((2 * Math.PI * (b - start)) / pitch) + 0.005 * Math.sin(b * 4)
        const drape = Math.min(0, along)
        pos.push(x + along - drape * 0.66, y + (rise * along) / run + wave + up + drape * 0.62, b)
        uv.push(b, 0.48 + dx * 0.5)
        colors.push(tint.r, tint.g, tint.b)
      }
      vertex(0, 0, height)
      for (let j = 0; j < 7; j++) {
        const angle = (j * 2 * Math.PI) / 7
        const radius = 0.74 + random() * 0.34
        vertex(Math.cos(angle) * length * radius, Math.sin(angle) * width * radius, -0.008)
        index.push(base, base + 1 + ((j + 1) % 7), base + 1 + j)
      }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    g.setIndex(index)
    g.computeVertexNormals()
    this.add(g, new BufferAttribute(new Float32Array(colors), 3), 'lime')
  }

  // Overlapping courses with the fluted profile visible on both eaves.
  roof(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    start: number,
    end: number,
    paint: string,
    moss = false,
  ) {
    const steps = Math.round((end - start) / 0.15) * 8
    const courses = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.72)
    if (moss) this.mossEdge(x0, y0, x1 - x0, y1 - y0, start, end, (8 * (end - start)) / steps)
    for (let j = 0; j < courses; j++) {
      const pos: number[] = [],
        uv: number[] = [],
        index: number[] = []
      for (let i = 0; i <= steps; i++) {
        const z = start + ((end - start) * i) / steps
        const wave = 0.022 * Math.cos((i * Math.PI) / 4) + 0.005 * Math.sin(z * 4)
        for (const t of [j / courses - (j ? 0.024 : 0), (j + 1) / courses]) {
          const x = x0 + (x1 - x0) * t
          pos.push(x, y0 + (y1 - y0) * t + wave + j * 0.009, z)
          uv.push(z * 0.47 + j * 0.317, moss ? 0.04 + 0.92 * t : x * 0.46 + z * 0.083)
        }
        const k = i * 2
        if (i) index.push(k - 2, k, k - 1, k - 1, k, k + 1)
      }
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
      g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
      g.setIndex(index)
      g.computeVertexNormals()
      this.add(g, paint, moss ? 'moss' : 'slate', 0.92 + this.random() * 0.1)
    }
  }

  finish() {
    return Array.from(this.batches, ([finish, parts]) => {
      const geometry = mergeGeometries(parts)
      const glass = finish === 'glass' || finish === 'lit'
      const material = {
        vertexColors: true,
        ...(!glass && finishMaps(finish)),
        bumpScale: finish === 'moss' ? 0.012 : finish === 'iron' ? 0.001 : 0.003,
        side: DoubleSide,
        roughness: glass ? 0.28 : 1,
        metalness: finish === 'iron' ? 0.36 : 0,
        emissive: finish === 'lit' ? '#f19133' : '#000000',
      }
      return { finish, geometry, material }
    })
  }
}
