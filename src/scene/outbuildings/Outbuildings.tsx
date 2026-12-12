import { useMemo } from 'react'
import type { Building, Rect } from '../../model/index.ts'
import { Workshop } from './surfaces.ts'

const lime = '#e1dfd6',
  dark = '#312823',
  timber = '#7b6959',
  slate = '#797975'
const blue = '#144a87',
  steel = '#524339',
  gray = '#999591'
const quarter = Math.PI / 2

function boards(
  s: Workshop,
  x: number,
  z: number,
  width: number,
  bottom: number,
  height: number,
  colors: string[],
  count = Math.round(width / 0.16),
) {
  const pitch = width / count
  for (let i = 0; i < count; i++) {
    s.box(
      [x + s.random() * 0.008, bottom + height / 2, z - width / 2 + (i + 0.5) * pitch],
      [0.04, height + s.random() * 0.01, pitch - 0.005],
      colors[i % colors.length],
      'wood',
      [0, 0, 0],
      0.7 + s.random() * 0.55,
    )
  }
}

// Z-braced plank doors seen from the yard in 3745, 3754 and 3787.
function door(s: Workshop, z: number, width: number, height: number, colors: string[], reverse = false) {
  const end = reverse ? -1 : 1
  const paint = colors[0]
  s.box([-0.01, height / 2 + 0.05, z], [0.044, height + 0.05, width + 0.08], dark)
  boards(s, -0.05, z, width, 0.065, height, colors, 6)
  for (const side of [-1, 1]) {
    s.box(
      [-0.058, height / 2 + 0.06, z + side * (width / 2 + 0.04)],
      [0.07, height + 0.06, 0.06],
      timber,
    )
    const y = height / 2 + 0.06 + side * (height / 2 - 0.21)
    s.box([-0.094, y, z], [0.048, 0.1, width], paint)
    s.box([-0.125, y, z - end * (width / 2 - 0.08)], [0.016, 0.035, 0.23], steel, 'iron')
    s.box([-0.122, y, z - end * (width / 2 + 0.02)], [0.042, 0.09, 0.04], steel, 'iron')
    s.box(
      [-0.14, height * 0.55 + side * 0.06, z + end * (width / 2 - 0.11)],
      [0.09, 0.018, 0.02],
      steel,
      'iron',
    )
  }
  const dy = height - 0.48,
    dz = width - 0.09
  s.box([-0.092, height / 2 + 0.06, z], [0.044, Math.hypot(dy, dz), 0.09], paint, 'wood', [
    -end * Math.atan2(dz, dy),
    0,
    0,
  ])
  s.box([-0.18, height * 0.55, z + end * (width / 2 - 0.11)], [0.022, 0.14, 0.022], steel, 'iron')
  s.box([-0.117, height * 0.67, z + end * (width / 2 - 0.04)], [0.045, 0.035, 0.2], steel, 'iron')
  s.box([-0.08, height + 0.115, z], [0.17, 0.055, width + 0.16], timber)
}

function windowFrame(
  s: Workshop,
  z: number,
  y: number,
  w: number,
  h: number,
  frame: string,
  lit = false,
) {
  s.box([-0.021, y, z], [0.05, h + 0.06, w + 0.06], dark)
  s.box([-0.051, y, z], [0.02, h, w], lit ? '#ffb65d' : '#46575f', lit ? 'lit' : 'glass')
  for (const edge of [-1, 1]) {
    s.box([-0.074, y + (edge * h) / 2, z], [0.073, 0.055, w + 0.09], frame)
    s.box([-0.074, y, z + (edge * w) / 2], [0.075, h, 0.055], frame)
  }
  s.box([-0.067, y, z], [0.053, h, 0.04], frame)
  if (h > 0.7) s.box([-0.073, y + 0.12, z], [0.06, 0.05, w], frame)
  s.box([-0.112, y - h / 2 - 0.037, z], [0.17, 0.027, w + 0.13], gray, 'iron')
}

function pitched(s: Workshop, r: Rect, y: number, rise: number, paint: string) {
  const { w, d } = r
  const ridge = y + rise
  for (const x of [-0.31, w + 0.31]) {
    const low = y - (0.31 * rise) / (w / 2)
    s.roof(x, low, w / 2, ridge, -0.29, d + 0.29, paint)
    const angle = Math.atan((ridge - low) / (w / 2 - x))
    for (let z = 0; z <= d; z += 0.75) {
      s.box(
        [(x + w / 2) / 2, (ridge + low) / 2 - 0.09, z],
        [Math.hypot(x - w / 2, ridge - low), 0.115, 0.09],
        dark,
        'wood',
        [0, 0, angle],
      )
    }
    for (const z of [-0.25, d + 0.25]) {
      s.box(
        [(x + w / 2) / 2, (ridge + low) / 2 - 0.09, z],
        [Math.hypot(x - w / 2, ridge - low), 0.16, 0.055],
        dark,
        'wood',
        [0, 0, angle],
      )
    }
  }
  s.pipe([w / 2, ridge + 0.025, d / 2], 0.08, d + 0.6, paint, true)
}

function longShed(s: Workshop, r: Rect, h: number) {
  const { x, z, w, d } = r
  s.frame(x, z)
  s.box([w / 2, h / 2, d / 2], [w, h, d], lime, 'lime')
  s.box([w / 2, 0.075, d / 2], [w + 0.035, 0.15, d + 0.035], '#847c6f', 'lime')
  const rise = 2.33
  pitched(s, r, h + 0.08, rise, '#797c7c')
  windowFrame(s, 0.69, 1.6, 0.83, 0.46, blue, true)
  windowFrame(s, 5.92, 1.52, 0.78, 0.32, '#6e7060')
  windowFrame(s, 8.39, 1.52, 0.73, 0.32, '#6e7060')
  door(s, 2.03, 1.02, 1.94, ['#174892'])
  door(s, 4.59, 1.04, 1.94, ['#653e39', '#5a3933'])
  door(s, 7.2, 1.07, 1.92, ['#995960', '#9e6264'], true)
  // Low patched canopy with a closed end and narrow supporting post.
  s.roof(-1.15, 2.16, -0.13, 2.37, -0.1, 3.58, '#636868')
  s.box([-1.04, 1.035, 3.42], [0.058, 2.14, 0.058], steel, 'iron')
  s.box([-1.04, 2.11, 1.73], [0.08, 0.09, 3.61], dark)
  s.box([-0.55, 1.08, 0.025], [1.1, 2.16, 0.055], '#72645b')
  for (const y of [0.48, 1.53, 2.09]) s.box([-0.55, y, -0.025], [1.1, 0.075, 0.05], dark)

  for (const front of [true, false]) {
    s.frame(front ? x + w : x, front ? z : z + d, front ? -quarter : quarter)
    s.gable(0, w, h, rise + 0.08, '#d1b399')
    // Worn limewash breaks up the uneven courses of exposed gable brick.
    const brick = ['#b67658', '#ca8863', '#af6245', '#c58868', '#cbae95']
    for (let row = 0; row < 30; row++) {
      const inset = ((row + 1) * 0.08 * w) / (2 * (rise + 0.08))
      for (let a = inset + 0.13 + (row % 2) * 0.12; a < w - inset - 0.122; a += 0.256) {
        if (s.random() < 0.12) continue
        s.box(
          [-0.005, h + row * 0.08 + 0.039, a],
          [0.02, 0.068, 0.242],
          brick[Math.floor(s.random() * 5)],
          'lime',
        )
      }
    }
    s.box([-0.03, h - 0.035, w / 2], [0.09, 0.07, w + 0.08], '#bdb2a1', 'lime')
    if (front) {
      for (const a of [w * 0.34, w * 0.69]) windowFrame(s, a, 1.48, 0.62, 1.12, blue, true)
      s.box([-0.032, h + 0.76, w / 2], [0.06, 1.51, 0.82], dark)
      boards(s, -0.08, w / 2, 0.75, h + 0.045, 1.41, ['#483630', '#392f2d'])
      s.pipe([-0.37, 3.13, w - 1.1], 0.077, 1.98, '#a7aaa8')
      s.pipe([-0.37, 4.12, w - 1.1], 0.103, 0.04, '#66655e')
      s.box([-0.19, 2.19, w - 1.1], [0.4, 0.15, 0.15], gray, 'iron')
    }
  }
}

function woodSheds(s: Workshop, zh: Building, e: Building) {
  const { x, z, d, w } = zh.parts[0]
  const r = e.parts[0]
  const h = zh.height - 0.34
  const top = e.height + 0.43
  s.frame(x, z)
  s.wedge(0, 0, w, d, h, top - 0.17, '#574538', 'wood')
  boards(s, -0.019, d / 2, d, 0.03, h - 0.03, ['#b76a53', '#aa7056', '#a85d46', '#ba8165', '#ad755b'])
  door(s, 0.64, 1.04, 1.86, ['#806856', '#837264', '#8bafa7', '#648d80', '#716052', '#715d50'], true)
  windowFrame(s, 1.72, 1.49, 0.77, 0.43, '#7c9da7')
  s.box([-0.061, 0.08, d / 2], [0.09, 0.15, d + 0.035], '#554a3b')
  s.roof(-0.31, h - 0.02, w + 0.04, top - 0.13, -0.24, d + 0.24, '#a4a390', true)
  s.box([-0.18, h - 0.07, d / 2], [0.1, 0.14, d + 0.4], '#544b37')
  // Irregular clumps of moss along the lip of the shaded slope.
  for (let i = 0; i < 310; i++) {
    const a = s.random() ** 1.8
    const b = s.random() * (d + 0.48) - 0.24
    const y = h - 0.008 + (top - 0.11 - h) * a + 0.021 * Math.cos(((b + 0.24) * Math.PI * 2) / 0.15)
    s.box(
      [-0.31 + (w + 0.35) * a, y, b],
      [0.06 + s.random() * 0.11, 0.038, 0.03 + s.random() * 0.09],
      s.random() < 0.6 ? '#767826' : '#888a36',
      'lime',
      [0.07, 0.08, 0.24],
    )
  }
  s.frame(r.x, r.z)
  s.wedge(0, 0, r.w, r.d, top + 0.1, e.height - 0.09, timber, 'wood')
  s.roof(r.w + 0.31, e.height - 0.12, -0.44, top + 0.2, -0.29, r.d + 0.26, '#615d55')
  boards(s, -0.025, r.d / 2, r.d, 0, top, ['#716254', '#665349', '#58483f'])
  for (const front of [true, false]) {
    s.frame(front ? r.x + r.w : x, front ? r.z : z + d, front ? -quarter : quarter)
    const pitch = r.w / 24
    for (let i = 0; i < 24; i++) {
      const t = (i + 0.5) / 24
      const height = e.height - 0.09 + t * (top - e.height + 0.16)
      const along = front ? r.w * t : w + r.w * (1 - t)
      s.box(
        [-0.022, height / 2, along],
        [0.04, height, pitch - 0.005],
        timber,
        'wood',
        [0, 0, 0],
        0.55 + s.random() * 0.61,
      )
    }
    if (front) {
      door(s, 0.91, 1.47, 2.03, [timber, '#716052', '#836d59'])
      door(s, 2.55, 1.54, 2.03, ['#75614f', timber, '#695544'])
      s.box([-0.31, 2.18, r.w / 2], [0.75, 0.046, r.w + 0.23], dark, 'iron', [0, 0, 0.33])
      s.box([-0.22, 1.98, r.w + w / 2], [1.36, 0.052, w + 0.1], '#45423c', 'iron', [0, 0, 0.32])
      for (const a of [r.w + 0.07, r.w + w - 0.15]) s.box([-0.73, 0.89, a], [0.095, 1.78, 0.1], timber)
      for (let i = 0; i < 15; i++) {
        const length = w - 0.22 - s.random() * 0.21
        s.box(
          [-0.35, 0.052 + i * 0.095, r.w + w / 2],
          [0.47 + s.random() * 0.31, 0.079, length],
          i % 2 ? '#917558' : timber,
          'wood',
          [s.random() * 0.05, 0, 0],
        )
      }
    } else {
      boards(s, -0.02, w / 2, w, 0, h, ['#926755', '#8d5946', '#b57558'])
    }
  }
}

function cellar(s: Workshop, room: Rect, stair: Rect, h: number) {
  const { x, z, w, d } = stair
  const head = h - 0.27
  // Only the low cap of the cellar chamber is above grade (3752).
  s.frame(room.x, room.z)
  s.box([room.w / 2, 0.24, room.d / 2], [room.w, 0.48, room.d], gray, 'lime')
  for (let i = 0; i < 3; i++) {
    s.roof(
      -0.13 + i * 0.04,
      0.54 + i * 0.058,
      room.w + 0.19 - i * 0.09,
      0.51 + i * 0.06,
      -0.11,
      room.d + 0.13,
      slate,
    )
  }
  for (let i = 0; i < 14; i++) {
    s.box(
      [s.random() * room.w, 0.7, s.random() * room.d],
      [0.23, 0.08, 0.115],
      i % 2 ? '#945c42' : '#636038',
      'lime',
      [0, s.random() * 2, 0],
    )
  }
  s.frame(x, z)
  const flat = 0.5
  const slope = Math.atan2(head - 0.58, w - flat)
  for (const a of [0.095, d - 0.095]) {
    s.box([flat / 2, head / 2, a], [flat, head, 0.19], lime, 'lime')
    s.wedge(flat, a - 0.095, w - flat, 0.19, head, 0.58, lime, 'lime')
  }
  s.box([flat / 2, head - 0.055, d / 2], [flat, 0.13, d], lime, 'lime')
  s.box(
    [(flat + w) / 2, (head + 0.58) / 2 - 0.04, d / 2],
    [Math.hypot(w - flat, head - 0.58), 0.12, d],
    lime,
    'lime',
    [0, 0, -slope],
  )
  s.box([w / 2, 0.034, d / 2], [w, 0.068, d], '#39342e', 'lime')
  s.box([w - 0.25, 0.36, d / 2], [0.13, 0.72, d - 0.23], '#161414')
  s.roof(w + 0.09, 0.59, flat, head + 0.08, -0.1, d + 0.1, '#444344')
  s.roof(-0.19, head + 0.08, flat + 0.05, head + 0.105, -0.1, d + 0.1, slate)
  for (const a of [0.11, 0.82, 1.26])
    s.box([0.21, head + 0.16, a], [0.24, 0.08, 0.11], '#98593d', 'lime', [0, a, 0])
  // Open metal leaf swung out into the passage.
  s.frame(x - 0.04, z + d - 0.18, 1.91)
  const width = d - 0.36
  s.box([0, 0.895, -width / 2], [0.045, 1.67, width], '#543234', 'wood')
  for (let i = 0; i <= 4; i++)
    s.box([0.035, 0.895, (-i * width) / 4], [0.027, 1.67, 0.026], '#3b2c2b', 'iron')
  for (const y of [0.075, 1.72])
    s.box([0.035, y, -width / 2], [0.027, 0.03, width + 0.02], steel, 'iron')
  s.box([0.074, 0.91, -0.83], [0.05, 0.16, 0.03], gray, 'iron')
}

// IMG_3725, 3736 and photo_148. Outside the surveyed set of plan buildings.
const logBarn = { x: -13.8, z: -12.9, w: 4.4, d: 6, approx: true }

function barn(s: Workshop) {
  const { x, z, w, d } = logBarn
  const h = 2.05
  s.frame(x, z)
  pitched(s, logBarn, h, 1.46, '#514e44')
  for (const front of [true, false]) {
    s.frame(front ? x + w : x, front ? z : z + d, front ? -quarter : quarter)
    s.gable(0, w, h, 1.46, '#5e5349')
    s.box([0.17, h / 2, w / 2], [0.17, h, w], dark)
    for (let i = 0; i < 11; i++) {
      s.box(
        [0.03, 0.094 + i * 0.185, w / 2],
        [0.2, 0.175, w + 0.19 + s.random() * 0.12],
        i % 3 ? '#a29480' : '#887967',
        'wood',
        [s.random() * 0.01, 0, 0],
      )
    }
    s.box([-0.09, 1.14, 1.19], [0.063, 1.1, 0.86], '#161614')
    for (const a of [0.71, 1.67]) s.box([-0.15, 1.12, a], [0.11, 1.23, 0.1], dark)
    s.box([-0.13, 1.79, 1.16], [0.15, 0.16, 1.24], dark)
    s.frame(front ? x : x + w, front ? z : z + d, front ? 0 : Math.PI)
    s.box([0.15, h / 2, d / 2], [0.14, h, d], dark)
    for (let i = 0; i < 11; i++) {
      s.box(
        [0.025, 0.094 + i * 0.185, d / 2],
        [0.2, 0.173, d + 0.18 + s.random() * 0.12],
        i % 3 ? '#ad9881' : '#9a8e7d',
        'wood',
        [s.random() * 0.01, 0, 0],
      )
    }
    s.box([-0.09, 0.91, d / 2], [0.09, 1.82, 1.25], '#1e1c1b')
    for (const a of [-0.69, 0.69]) s.box([-0.14, 0.94, d / 2 + a], [0.17, 1.88, 0.14], timber)
    s.box([-0.16, 1.78, d / 2], [0.12, 0.12, 1.31], '#264367')
    s.box([-0.19, 1.01, d / 2], [0.08, 1.85, 0.145], timber, 'wood', [0.78, 0, 0])
  }
}

function build(buildings: Building[]) {
  const s = new Workshop()
  const zh = buildings.find((b) => b.id === 'shed-zh')
  const e = buildings.find((b) => b.id === 'shed-e')
  if (zh && e) woodSheds(s, zh, e)
  for (const b of buildings) {
    const [r, stair] = b.parts
    const { x, z, w, d } = r
    const h = b.height
    if (b.id === 'shed-m') longShed(s, r, h)
    if (b.kind === 'cellar' && stair) cellar(s, r, stair, h)
    if (b.kind === 'toilet') {
      s.frame(x, z)
      s.box([w / 2, h / 2, d / 2], [w, h, d], lime, 'lime')
      door(s, d / 2 - 0.047, 0.82, h - 0.28, ['#80373c', '#8f4548', '#9c5f5f'], true)
      s.roof(w + 0.12, h + 0.03, -0.14, h + 0.116, -0.14, d + 0.14, '#494640')
      for (const a of [0.09, d / 2, d - 0.09]) s.box([w / 2, h + 0.026, a], [w + 0.23, 0.09, 0.08], dark)
    }
    if (b.kind === 'shower') {
      s.frame(x, z)
      s.box([w / 2, h / 2, d / 2], [w, h, d], dark)
      for (let i = 0; i < 4; i++) {
        s.frame(x + [0, w, w, 0][i], z + [0, 0, d, d][i], -i * quarter)
        boards(s, -0.02, d / 2, d, 0.01, h, ['#898682', '#695f5a', '#94877c', '#736d67'])
        if (i === 1) for (const y of [0.28, 1.83]) s.box([-0.062, y, d / 2], [0.06, 0.077, d], timber)
      }
      s.frame(x, z)
      s.box([w / 2, h + 0.035, d / 2], [w + 0.14, 0.06, d + 0.14], steel, 'iron')
    }
  }
  barn(s)
  return s.finish()
}

export function Outbuildings({ buildings }: { buildings: Building[] }) {
  const surfaces = useMemo(() => build(buildings), [buildings])
  return (
    <group name="outbuildings">
      {surfaces.map(({ geometry, material, finish }) => (
        <mesh key={finish} geometry={geometry} castShadow receiveShadow>
          <meshStandardMaterial {...material} />
        </mesh>
      ))}
    </group>
  )
}
