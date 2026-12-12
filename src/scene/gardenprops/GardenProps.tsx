import { useEffect, useMemo } from 'react'
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  Vector2,
  Vector3,
} from 'three'
import type { Season } from '../../model/daylight.ts'
import type { Site } from '../../model/index.ts'
import { Batch } from '../house/batch.ts'
import { randomStream } from '../random.ts'
import { terrainSampler } from '../terrain/layout.ts'

// Ground projections from IMG_3803 (20–36, 52–68, 142–162, 208–212 s).
// Heights, rot, loose objects and the shapes of the piles are visual estimates.
const layout = {
  approx: true,
  compost: [15.32, 19.62],
  pail: [9.24, 14.79],
  stumps: [
    // X, Z, radius, height, hollow radius as fraction of trunk radius
    [-5.15, 12.94, 0.138, 0.41, 0.55],
    [0.77, 15.36, 0.16, 0.13, 0],
    [-3.95, 24.16, 0.255, 0.18, 0.24],
  ],
  heaps: [
    // X, Z, radii, height, proportion of long stalks
    [-1.37, 25.43, 0.69, 0.84, 0.245, 0.84],
    [-1.76, 26.57, 1.15, 1.07, 0.135, 0.29],
    [-2.13, 27.59, 0.57, 0.51, 0.17, 0.65],
    [3.42, 40.38, 0.87, 0.59, 0.185, 0.79],
    [4.85, 40.62, 0.94, 0.44, 0.29, 0.18],
    [6.04, 40.93, 0.82, 0.48, 0.18, 0.13],
  ],
} as const

const box = new BoxGeometry()
const fruit = new IcosahedronGeometry(1, 0)
const tau = Math.PI * 2
const up = new Vector3(0, 1, 0)

function build(site: Site, season: Season) {
  const dry = new Batch()
  const metal = new Batch()
  const ground = terrainSampler(site)
  const rand = randomStream(3788)
  const jitter = () => rand() * 2 - 1
  const vertex = (point: Vector3, color: Color) => dry.vertex(point, color, 0, 0)
  const weather = (hex: string) => new Color(hex).multiplyScalar(0.56 + rand() * 0.85)

  // Join pairs of edges into tapered, creased strips. The same short strips
  // read as folded leaves when broad and bent stems when very narrow.
  function strip(points: Vector3[], width: Vector3, color: Color) {
    let last = 0
    for (let i = 0; i < points.length; i++) {
      const w = width.clone().multiplyScalar(i === points.length - 1 ? 0.16 : 0.5)
      const a = vertex(points[i].clone().sub(w), color)
      vertex(points[i].clone().add(w), color)
      if (i) dry.quad(last, last + 1, a + 1, a)
      last = a
    }
  }

  // IMG_3785 and IMG_3796 show flattened swaths of cut stalks over wet
  // leaves. Follow each mound's contour so the ends settle into the grass.
  for (const [x, z, rx, rz, height, stalks] of layout.heaps) {
    const contour = (u: number, v: number) => {
      const px = x + rx * u,
        pz = z + rz * v
      const f = Math.max(0, 1 - u * u - v * v)
      return new Vector3(px, ground(px, pz).height + height * f * f, pz)
    }
    const along = rand() * Math.PI
    for (let i = 0; i < rx * rz * 330; i++) {
      const u = jitter(),
        v = jitter()
      if (u * u + v * v > 1.1) continue
      const stalk = rand() < stalks
      const angle = stalk ? along + jitter() * 1.16 : tau * rand()
      const length = stalk ? 0.24 + 0.49 * rand() : 0.075 + 0.13 * rand()
      const du = Math.cos(angle),
        dv = Math.sin(angle)
      const width = stalk ? 0.013 + rand() * 0.026 : 0.048 + rand() * 0.06
      const points = [-0.5, -0.16, 0.19, 0.5].map((t) => {
        const p = contour(u + (du * t * length) / rx, v + (dv * t * length) / rz)
        p.y += 0.009 + (1 - 4 * t * t) * rand() * (stalk ? 0.085 : 0.044)
        return p
      })
      const tint = stalk ? (rand() < 0.33 ? '#b18a58' : '#714938') : '#553e30'
      strip(points, new Vector3(-dv, jitter(), du).multiplyScalar(width), weather(tint))
    }
    // Close gaps between the loose layers with a coarse irregular core.
    let last = 0
    for (let k = 0; k <= 6; k++) {
      const r = k / 6
      for (let i = 0; i <= 18; i++) {
        const a = (tau * i) / 18
        const p = contour(r * Math.cos(a), r * Math.sin(a))
        p.y -= 0.01 + 0.026 * rand()
        const n = vertex(p, weather('#44352b'))
        if (k && i) dry.quad(last - 19, last, n, n - 19)
        last = n
      }
    }
  }

  // IMG_3780. Preserve the irregular saw cut and the deep central void.
  for (const [x, z, r, h, hollow] of layout.stumps) {
    const y = ground(x, z).height
    const rings = [
      [1.37, -0.06],
      [1.08, h * 0.27],
      [1, h * 0.91],
      [1.01, h],
      [hollow || 0.003, h],
      [hollow * 0.83, h * 0.34],
      [0, h * 0.3],
    ]
    const count = 39
    const relief = Array.from({ length: count }, () => jitter())
    for (let j = 1; j < rings.length; j++) {
      if (!hollow && j > 4) break
      let last = 0
      for (let i = 0; i <= count; i++) {
        const a = (tau * i) / count
        const fluting = 1 + 0.067 * Math.cos(5 * a) + 0.055 * relief[i % count]
        const tint = weather(j < 4 ? '#4d4035' : j === 4 ? '#696359' : '#302820')
        const sample = ([radius, level]: number[]) => {
          const w = r * radius * fluting
          const cut = 0.08 * Math.sin(a) + 0.021 * relief[i % count]
          return vertex(
            new Vector3(x + w * Math.cos(a) - 0.095 * level, y + level * (1 + cut), z + w * Math.sin(a)),
            tint,
          )
        }
        const base = sample(rings[j - 1])
        const top = sample(rings[j])
        if (i) dry.quad(last, last + 1, top, base)
        last = base
      }
    }
  }

  function turned(profile: number[][], segments = 18) {
    return new LatheGeometry(
      profile.map(([r, y]) => new Vector2(r, y)),
      segments,
    )
  }
  // Crumpled pale plastic bottles lie beside the hollow stump.
  const bottle = turned(
    [
      [0, 0],
      [0.047, 0],
      [0.051, 0.057],
      [0.04, 0.13],
      [0.05, 0.21],
      [0.047, 0.255],
      [0.016, 0.307],
      [0.015, 0.34],
    ],
    9,
  )
  const cap = new CylinderGeometry(0.017, 0.017, 0.023, 9)
  const [sx, sz] = layout.stumps[0]
  for (const [dx, dz, angle] of [
    [0.068, 0.13, 0.21],
    [-0.085, 0.15, 0.13],
    [-0.14, 0.36, -0.15],
  ]) {
    const x = sx + dx,
      z = sz + dz
    const matrix = new Matrix4()
      .makeRotationY(angle)
      .multiply(new Matrix4().makeRotationX(1.57))
      .setPosition(x, ground(x, z).height + 0.057, z)
    dry.add(bottle, matrix, '#bbbdb3')
    dry.add(cap, matrix.multiply(new Matrix4().makeTranslation(0, 0.34, 0)), '#b5a74c')
  }

  // Tapered galvanized pail, rolled rim and folded bail, IMG_3803 at 52 s.
  const [px, pz] = layout.pail
  const py = ground(px, pz).height
  const pail = turned(
    [
      [0, 0],
      [0.112, 0],
      [0.115, 0.012],
      [0.112, 0.02],
      [0.139, 0.21],
      [0.144, 0.217],
      [0.142, 0.225],
      [0.148, 0.265],
      [0.154, 0.267],
      [0.154, 0.274],
      [0.146, 0.276],
    ],
    28,
  )
  metal.add(pail, new Matrix4().makeTranslation(px, py - 0.008, pz), '#929693')
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * (i + 0.5)) / 16
    const matrix = new Matrix4().makeRotationX(-0.89).multiply(new Matrix4().makeRotationZ(-a))
    const center = new Vector3(0.154, 0, 0).applyMatrix4(matrix)
    matrix.setPosition(center.add(new Vector3(px, py + 0.225, pz)))
    metal.add(box, matrix.scale(new Vector3(0.005, 0.032, 0.005)), '#585448')
  }

  // IMG_3787–88. Three sides of the box are partly buried. A broad blackened
  // board and a mossy length of wood lie flat along the raspberry side.
  const [cx, cz] = layout.compost
  const cy = ground(cx, cz).height
  const local = (x: number, y: number, z: number) => new Vector3(cx + x, cy + y, cz + z)
  function plank(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
    const matrix = new Matrix4()
      .makeRotationY(jitter() * 0.021)
      .scale(new Vector3(w, h, d))
      .setPosition(local(x, y, z))
    dry.add(box, matrix, color)
  }
  plank(0, 0.043, 0, 1.54, 0.134, 1.19, '#423427')
  plank(0, 0.096, -0.62, 1.66, 0.22, 0.055, '#554e3f')
  plank(0, 0.087, 0.62, 1.68, 0.242, 0.061, '#484133')
  plank(0.815, 0.066, 0, 0.061, 0.181, 1.28, '#554b3d')
  plank(-0.812, 0.077, 0, 0.054, 0.21, 1.35, '#796c59')
  plank(-0.014, 0.185, 0.762, 1.97, 0.05, 0.308, '#403933')
  plank(0.017, 0.158, 0.994, 2.15, 0.094, 0.112, '#3e402e')
  for (const z of [-0.45, 0.085, 0.53]) {
    plank(-0.861, 0.14, z, 0.032, 0.372 + jitter() * 0.13, 0.028, '#434333')
  }
  for (let i = 0; i < 85; i++) {
    const y = rand() * 0.178
    const z = jitter() * 0.568
    const d = Math.min(rand() * 0.38, 0.655 - Math.abs(z))
    strip(
      [local(-0.841, y, z - d), local(-0.844, y + 0.004, z), local(-0.848, y + 0.002, z + d)],
      up.clone().multiplyScalar(0.002 + rand() * 0.014),
      weather(i % 3 ? '#b5b4a2' : '#504135'),
    )
  }

  for (let i = 0; i < 330; i++) {
    const x = jitter() * 0.75,
      z = jitter() * 0.53
    const a = rand() * tau
    const w = new Vector3(Math.cos(a), jitter(), Math.sin(a)).multiplyScalar(0.072)
    const y = 0.119 + 0.052 * rand()
    strip(
      [local(x - w.z, y, z + w.x), local(x, y + 0.052, z), local(x + w.z, y, z - w.x)],
      w,
      weather(i % 4 ? '#534633' : '#666137'),
    )
  }
  const apples = season === 'autumn' ? ['#b55127', '#c99839', '#dab557', '#753e28'] : ['#65432b']
  for (let i = 0; i < 28; i++) {
    const r = 0.029 + 0.016 * rand()
    const x = i < 16 ? -0.716 + rand() * 0.27 : jitter() * 0.69
    const z = i < 16 ? jitter() * 0.51 : 0.39 + 0.151 * rand()
    const matrix = new Matrix4().makeScale(r, r * 0.86, r).setPosition(local(x, 0.176 + r, z))
    dry.add(fruit, matrix, apples[i % apples.length])
  }

  // Curved stems loop across the box and branch near their dry tips.
  for (let i = 0; i < 440; i++) {
    const x = -0.05 + jitter() * 0.31,
      z = -0.175 + jitter() * 0.175
    const height = 0.16 + 0.39 * rand()
    const a = rand() * tau
    const dx = 0.29 * Math.cos(a),
      dz = 0.22 * Math.sin(a)
    const width = new Vector3(-dz, jitter() * 0.1, dx).multiplyScalar(0.013 + rand() * 0.016)
    const color = weather(i % 3 ? '#a69169' : '#766344')
    const tip = local(x + dx, height + 0.098, z + dz)
    const bend = local(x + dx * 0.54, height + 0.19, z + dz * 0.66)
    strip(
      [
        local(x, 0.14, z),
        local(x - dx * 0.19, height * 0.63 + 0.19, z),
        bend,
        tip,
        local(x + dx * 1.33, height - 0.026, z + dz * 1.37),
      ],
      width,
      color,
    )
    strip(
      [bend, bend.clone().add(new Vector3(jitter() * 0.17, jitter() * 0.11, jitter() * 0.16))],
      width.multiplyScalar(0.72),
      color,
    )
  }
  return { organic: dry.geometry(), galvanized: metal.geometry() }
}

export function GardenProps({ season, site }: { season: Season; site: Site }) {
  const { organic, galvanized } = useMemo(() => build(site, season), [site, season])
  useEffect(
    () => () => {
      organic.dispose()
      galvanized.dispose()
    },
    [organic, galvanized],
  )

  return (
    <group name="garden-props">
      <mesh geometry={organic} castShadow receiveShadow>
        <meshStandardMaterial side={DoubleSide} vertexColors roughness={0.94} />
      </mesh>
      <mesh geometry={galvanized} castShadow receiveShadow>
        <meshStandardMaterial side={DoubleSide} vertexColors metalness={0.52} roughness={0.63} />
      </mesh>
    </group>
  )
}
