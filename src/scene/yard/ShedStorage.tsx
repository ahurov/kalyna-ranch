import { useEffect, useMemo } from 'react'
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  PlaneGeometry,
  TorusGeometry,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { baseScene } from '../../model/index.ts'
import { FenceParts } from '../fence/parts.ts'
import { surfaceMap } from '../fence/surfaces.ts'
import { shedSkylight } from '../outbuildings/penShed.ts'
import { finishMaps } from '../outbuildings/surfaces.ts'
import { randomStream } from '../random.ts'

// 20261102_144412 and 144439. The snapped sheet leans back against the
// high post between Е and Ж. The narrow remnant reaches above the break.
function offcuts(p: FenceParts) {
  const sheet = new BoxGeometry(0.46, 1, 0.008, 48, 14)
  const { position, uv } = sheet.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) + 0.23
    const v = position.getY(i) + 0.5
    const tip = Math.max(0, Math.min(1, (x - 0.289) * 29))
    const y = v * (1.267 + 0.406 * tip + 0.009 * Math.sin(416 * x) - 0.106 * (x / 0.46) ** 14)
    const wave = 0.022 * Math.cos((2 * Math.PI * x) / 0.15)
    position.setXYZ(i, x + 0.115 * y, y, 0.149 * y + wave + position.getZ(i))
    uv.setXY(i, x * 1.3, y * 1.5)
  }
  sheet.computeVertexNormals()
  p.add(sheet, 'steel', '#ded2bd', [15.67, -0.012, -1.667])
  const weather = randomStream(144412)
  const { color } = sheet.attributes
  for (let i = 0; i < color.count; i++) {
    // Runoff streaks in the hollows and earth along the lower edge.
    const channel = Math.max(0, Math.cos((2 * Math.PI * uv.getX(i)) / (1.3 * 0.15)))
    const dirt = 0.39 * Math.max(0, 1 - 4.2 * position.getY(i))
    const fade = 0.89 + 0.17 * weather() - 0.096 * channel - dirt
    color.setXYZ(i, color.getX(i) * fade, color.getY(i) * fade, color.getZ(i) * fade)
  }

  // A split painted board with a ragged end, and a length of white trim.
  const plank = new BoxGeometry(0.144, 1.131, 0.037, 10, 18)
  const points = plank.attributes.position
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i)
    if (points.getY(i) > 0.55) {
      points.setY(i, 0.566 - Math.abs(x - 0.026) * 0.55 + 0.006 * Math.sin(488 * x))
    }
  }
  plank.computeVertexNormals()
  p.add(plank, 'timber', '#cc8c74', [16.389, 0.525, -1.552], [0.258, -0.05, -0.037])
  for (let i = 0; i < points.count; i++) {
    if (points.getY(i) > 0.15 && weather() < 0.19) {
      plank.attributes.color.setXYZ(i, 0.29, 0.237, 0.185)
    }
  }
  for (const [dx, dz, width, tint] of [
    [0, 0, 0.127, '#aeaa9d'],
    [-0.022, -0.023, 0.058, '#fffefa'],
    [0.055, -0.023, 0.015, '#f7f1df'],
  ] as const) {
    p.box('steel', tint, [width, 1.16, 0.024], [15.58 + dx, 0.553, -1.594 + dz], [0.228, 0, -0.086])
  }
}

// The bottle crate is lying on its side. The hand grip, open corners and
// recessed dividers leave a clear view through the broken bottom row.
function crate(p: FenceParts) {
  const green = '#2a6c60'
  const yaw = 0.16
  function rib(x: number, y: number, z: number, w: number, h: number, d: number, tint = green) {
    const cx = 16.137 + x * Math.cos(yaw) + z * Math.sin(yaw)
    const cz = -1.879 + z * Math.cos(yaw) - x * Math.sin(yaw)
    p.box('steel', tint, [w, h, d], [cx, y - 0.008, cz], [0, yaw, 0])
  }
  for (const s of [-1, 1]) {
    rib(0.156 * s, 0.203, 0.043, 0.01, 0.405, 0.21)
    rib(0.156 * s, 0.203, -0.135, 0.011, 0.405, 0.025)
    for (const y of [0.02, 0.389]) rib(0.156 * s, y, -0.088, 0.01, 0.04, 0.083)
    for (const y of [0.006, 0.404]) {
      rib(0.113 * s, y, 0, 0.095, 0.012, 0.295)
      rib(0, y, s < 0 ? -0.125 : 0.048, 0.132, 0.012, s < 0 ? 0.045 : 0.198)
    }
  }
  for (let i = -1; i <= 1; i++) rib(i * 0.078, 0.235, 0.029, 0.005, 0.32, 0.23, '#284b42')
  for (let i = 1; i < 5; i++) rib(0, i * 0.08, 0.029, 0.302, 0.005, 0.23, '#315549')
  for (let i = -3; i <= 3; i++) rib(i * 0.04, 0.235, 0.144, 0.024, 0.32, 0.008, '#1c3832')
  for (let i = 2; i <= 9; i++) rib(0, i * 0.04, 0.139, 0.303, 0.024, 0.008, '#24463e')
}

// Flatten part of the circumference along the grain to leave a split face.
// Keep bark on the curved edge and expose lighter wood at each saw cut.
function stack(p: FenceParts) {
  const random = p.random
  for (const rear of [true, false]) {
    for (let row = 0; row < (rear ? 12 : 8); row++) {
      let x = rear ? 14.58 : 14.083
      const high = row >= 9
      const end = 16.252 - (high ? random() * 0.17 : 0)
      while (x < end - 0.066) {
        const width = Math.min(end - x, 0.095 + 0.113 * random())
        const length = rear ? 0.79 + 0.083 * random() : 0.48 + 0.079 * random()
        const log = new CylinderGeometry(0.94, 1, length, 8)
        const { position, normal, uv } = log.attributes
        const bark = new Color(random() < 0.7 ? '#534333' : '#695843')
        const split = new Color('#ad855e')
        const cut = new Color('#967457').multiplyScalar(0.44 + random() * 0.95)
        const flat = random() * 0.8 + 0.16
        const turn = random() < 0.5 ? 1 : -1
        const colors: number[] = []
        for (let i = 0; i < position.count; i++) {
          const u = position.getX(i)
          const v = position.getZ(i)
          const side = Math.min(v, flat)
          const face = Math.abs(normal.getY(i)) > 0.95
          position.setX(i, -turn * u * width * 0.51)
          position.setZ(i, turn * (0.066 - ((1 + side) * 0.131) / (1 + flat)))
          const c = face ? cut : v >= flat ? split : bark
          colors.push(c.r, c.g, c.b)
          uv.setXY(i, 0.59 * uv.getX(i) + x, 0.33 * uv.getY(i) + row * 0.13)
        }
        log.computeVertexNormals()
        // The loose top courses fan forward from the wall.
        const y = 0.053 + 0.121 * row + random() * 0.017 + (high ? 0.043 * Math.sin(x * 8) : 0)
        const z = (rear ? -0.282 : -1.036) + (random() - 0.5) * 0.072 - (high ? 0.31 * random() : 0)
        p.add(
          log,
          'timber',
          '#ffffff',
          [x + width / 2, y, z],
          [
            Math.PI / 2 + (random() - 0.5) * 0.074 + (high ? 0.07 * Math.sin(7 * x) : 0),
            (random() - 0.5) * (high ? 0.28 : 0.103),
            (random() - 0.5) * (high ? 0.78 : 0.33),
          ],
        )
        log.setAttribute('color', new Float32BufferAttribute(colors, 3))
        x += width
      }
    }
  }

  // IMG_3763–64 look back from the well. Stacked sawn boards show at
  // this end, below another fold of plastic against the wall of Ж.
  for (let i = 0; i < 24; i++) {
    p.box(
      'timber',
      i % 3 ? '#9b7a58' : '#c6996b',
      [0.67 + random() * 0.12, 0.05, 0.794 + random() * 0.07],
      [14.159, 0.016 + i * 0.052, -0.311 + 0.087 * random()],
      [0.021 * random(), (random() - 0.5) * 0.21, 0.021 * random()],
    )
  }
  p.box('timber', '#948570', [1.29, 0.037, 0.112], [15.12, 1.034, -1.204], [0, 0.049, 0.009])
  p.add(
    new TorusGeometry(0.115, 0.009, 5, 19),
    'steel',
    '#504535',
    [14.611, 1.087, -1.086],
    [0.53, -0.62, 0],
  )
}

// Creases run down from the pinned edge. The lower corners bunch towards
// the middle, leaving the ends of the logs visible alongside the post.
function wrap(side: boolean) {
  const random = randomStream(side ? 3764 : 144412)
  const sheet = new PlaneGeometry(1, 1, side ? 30 : 53, 42)
  const { position, uv } = sheet.attributes
  const colors: number[] = []
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i)
    const v = uv.getY(i)
    const along = u + 0.031 * Math.sin(9 * v + 7 * u) * (1 - v)
    const crease = Math.cos(21 * along - v * 5) + 0.44 * Math.sin(49 * along + v * 7)
    const jitter = random() - 0.5
    const fold = 0.032 * crease + 0.017 * jitter + 0.009 * Math.sin(39 * v + 23 * u)
    const edge = side ? 0.48 : 0.714
    const over = Math.max(0, v - edge)
    const drop = Math.max(0, 1 - v / edge)
    const top = side ? 1.271 : 1.013
    const bottom = side ? 0.52 + 0.42 * u : 0.068 + 0.045 * Math.cos(5 * u + 1)
    const height = top - (top - bottom) * drop + fold * (over ? 0.67 : 0.18)
    const out = -1.424 - fold + 1.45 * over - 0.086 * drop
    if (side) position.setXYZ(i, 13.725 - fold + over * 1.54, height, 0.194 - 0.951 * along)
    else position.setXYZ(i, 14.543 + 1.29 * along + drop * 0.09, height, out)
    colors.push(0.65, 0.696, 0.704, 0.368 + 0.12 * crease + jitter * 0.17 + over * 0.51)
  }
  sheet.setAttribute('color', new Float32BufferAttribute(colors, 4))
  sheet.computeVertexNormals()
  return sheet
}

function build() {
  const p = new FenceParts(randomStream(144439))
  offcuts(p)
  crate(p)
  stack(p)
  const e = baseScene.buildings.find((b) => b.id === 'shed-e')?.parts[0]
  const zh = baseScene.buildings.find((b) => b.id === 'shed-zh')?.parts[0]
  const shade = e && zh && shedSkylight(e, zh)
  return { solids: p.build(), plastic: mergeGeometries([wrap(false), wrap(true)]), shade }
}

export function ShedStorage() {
  const { solids, plastic, shade } = useMemo(() => build(), [])
  useEffect(
    () => () => {
      for (const { geometry } of solids) geometry.dispose()
      plastic.dispose()
    },
    [solids, plastic],
  )
  return (
    <group name="shed-storage" userData={{ approx: true }}>
      {solids.map(({ finish, geometry }) => {
        const timber = surfaceMap(finish)
        const maps = timber ? { map: timber, bumpMap: timber } : finishMaps('slate')
        return (
          <mesh key={finish} geometry={geometry} castShadow receiveShadow>
            <meshStandardMaterial
              vertexColors
              side={DoubleSide}
              {...maps}
              bumpScale={timber ? 0.003 : 0.001}
              roughness={0.94}
              onBeforeCompile={shade}
            />
          </mesh>
        )
      })}
      <mesh geometry={plastic} receiveShadow>
        <meshStandardMaterial
          vertexColors
          transparent
          depthWrite={false}
          side={DoubleSide}
          roughness={0.43}
          onBeforeCompile={shade}
        />
      </mesh>
    </group>
  )
}
