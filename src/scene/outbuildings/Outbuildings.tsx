import { useMemo } from 'react'
import type { Building, Rect } from '../../model/index.ts'
import { basketStand, brickwork, curtain, ladder } from './details.ts'
import { Workshop } from './surfaces.ts'

const lime = '#f4f3ed',
  dark = '#312823',
  timber = '#918171',
  slate = '#949492'
const blue = '#34476a',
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
      [0.04, height + s.random() * 0.022, pitch - 0.006],
      colors[i % colors.length],
      'wood',
      [(s.random() - 0.5) * 0.005, (s.random() - 0.5) * 0.05, 0],
      0.88 + s.random() * 0.33,
    )
  }
}

// Z-braced plank doors seen from the yard in 3745, 3754 and 3787.
function door(
  s: Workshop,
  z: number,
  width: number,
  height: number,
  colors: string[],
  reverse = false,
  trim = timber,
) {
  const end = reverse ? -1 : 1
  const paint = colors[0]
  s.box([-0.01, height / 2 + 0.05, z], [0.044, height + 0.05, width + 0.08], dark)
  boards(s, -0.05, z, width, 0.065, height, colors, 6)
  for (const side of [-1, 1]) {
    s.box([-0.058, height / 2 + 0.06, z + side * (width / 2 + 0.04)], [0.07, height + 0.06, 0.06], trim)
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
  s.box([-0.08, height + 0.115, z], [0.17, 0.055, width + 0.16], trim)
  s.box([-0.052, 0.035, z], [0.19, 0.06, width + 0.14], '#615848')
  for (const side of [-1, 1]) {
    const y = height / 2 + 0.06 + side * (height / 2 - 0.21)
    for (const delta of [0.05, 0.155])
      s.box([-0.135, y, z - end * (width / 2 - delta)], [0.009, 0.014, 0.014], '#897765', 'iron')
  }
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
    const side = x < 0 ? 1 : -1
    // Boarded soffits and exposed rafter tails along the eaves.
    s.box(
      [x + side * 0.18, (y + low) / 2 - 0.056, d / 2],
      [0.39 / Math.cos(angle), 0.048, d + 0.49],
      '#655748',
      'wood',
      [0, 0, angle],
    )
    s.box([x + side * 0.32, y - 0.093, d / 2], [0.156, 0.176, d + 0.28], timber)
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
  s.box([w / 2, 0.014, d / 2], [w + 0.035, 0.145, d + 0.035], '#847c6f', 'lime')
  const rise = 2.33
  pitched(s, r, h + 0.08, rise, '#98999a')
  windowFrame(s, 0.69, 1.6, 0.83, 0.46, blue, true)
  windowFrame(s, 5.92, 1.52, 0.78, 0.32, '#6e7060')
  windowFrame(s, d - 1.44, 1.57, 0.47, 0.32, '#625950')
  brickwork(s, d - 1.79, d, 1.44, true)
  ladder(s, d - 0.96)
  // Shelf beside the blue summer-kitchen door (3754).
  for (const y of [1.085, 1.34]) s.box([-0.143, y, 0.49], [0.245, 0.03, 0.51], '#86725a')
  s.box([-0.138, 1.21, 0.25], [0.232, 0.26, 0.028], timber)
  for (let i = 0; i < 3; i++) {
    const a = 0.345 + i * 0.142
    s.pipe([-0.175, 1.17, a], 0.054, 0.14, ['#8d593e', '#bac6c6', '#e4ded0'][i])
    s.pipe([-0.175, 1.24, a], 0.056, 0.011, steel)
  }
  door(s, 2.03, 1.02, 1.94, ['#395488', '#3b588c', '#385185'], false, '#30466d')
  door(s, 4.59, 1.04, 1.94, ['#785c60', '#705456', '#826866', '#705557'], false, '#474238')
  door(s, 6.97, 1.01, 1.92, ['#bf9099', '#c18e9a', '#b37c87'], true, '#a39b91')
  // The catch, padlock and exposed conduit beside the pink door (3754).
  s.pipe([-0.028, 0.514, 5.78], 0.014, 1.34, '#766259', true)
  s.box([-0.144, 1.29, 6.51], [0.049, 0.09, 0.073], '#aaa7a0', 'iron', [0.57, 0, 0])
  s.box([-0.115, 0.166, 6.97], [0.042, 0.118, 0.99], '#86806f')
  s.box([-0.073, 1.36, 5.519], [0.026, 0.35, 0.026], steel, 'iron', [0.064, 0, 0])
  // Low patched canopy with a closed end and narrow supporting post.
  s.roof(-1.15, 2.16, -0.13, 2.37, -0.1, 3.58, '#858885')
  s.box([-1.04, 1.035, 3.42], [0.058, 2.14, 0.058], steel, 'iron')
  s.box([-1.04, 2.12, 1.73], [0.08, 0.113, 3.61], dark)
  s.box([-0.074, 2.323, 1.73], [0.164, 0.12, 3.61], '#615247')
  for (const a of [0.025, 1.12, 2.31, 3.42])
    s.box([-0.57, 2.212, a], [1.104, 0.094, 0.063], '#54483d', 'wood', [0, 0, 0.203])
  s.box([-0.55, 1.08, 0.025], [1.1, 2.16, 0.055], '#72645b')
  for (let i = 0; i < 7; i++)
    s.box(
      [-0.55, i * 0.305 + 0.15, -0.012],
      [1.09, 0.296, 0.028],
      i % 2 ? '#796f66' : '#65584e',
      'wood',
      [0, 0, 0.015 * s.random()],
    )
  for (const y of [0.48, 1.53, 2.09]) s.box([-0.55, y, -0.025], [1.1, 0.075, 0.05], dark)

  for (const front of [true, false]) {
    s.frame(front ? x + w : x, front ? z : z + d, front ? -quarter : quarter)
    s.gable(0, w, h, rise + 0.08, '#d1b399')
    // Worn limewash breaks up the uneven courses of exposed gable brick.
    const brick = ['#b98066', '#cd9274', '#b57858', '#c59479', '#cbae95']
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
    if (!front) {
      s.box([0.004, h / 2, w / 2], [0.014, h, w], '#d3c4b1', 'lime')
      brickwork(s, 0, w, h)
    }
    if (front) {
      for (const a of [w * 0.34, w * 0.69]) windowFrame(s, a, 1.48, 0.62, 1.12, blue, true)
      s.box([-0.032, h + 0.76, w / 2], [0.06, 1.51, 0.82], dark)
      boards(s, -0.08, w / 2, 0.75, h + 0.045, 1.41, ['#483630', '#392f2d'])
      // The metal flue clears the ridge in IMG_3745 and 3773 at 145 s.
      const cap = h + rise + 0.58
      s.pipe([-0.37, (2.14 + cap) / 2, w - 1.1], 0.073, cap - 2.14, '#dedfdf')
      for (const y of [2.26, 3.64, cap - 0.12]) s.pipe([-0.37, y, w - 1.1], 0.081, 0.031, '#a8adad')
      s.pipe([-0.37, cap, w - 1.1], 0.102, 0.04, '#66655e')
      s.box([-0.19, 2.19, w - 1.1], [0.4, 0.15, 0.15], gray, 'iron')
    }
  }
}

function woodSheds(s: Workshop, zh: Building, e: Building) {
  const { x, z, d, w } = zh.parts[0]
  const r = e.parts[0]
  const h = zh.height - 0.41
  const top = e.height + 0.57
  s.frame(x, z)
  s.wedge(0, 0, w, d, h, top - 0.1, '#574538', 'wood')
  boards(s, -0.019, d / 2, d, 0.03, h - 0.03, ['#c7866d', '#bb876e', '#be7b65', '#c08e77', '#ae7761'])
  door(
    s,
    0.64,
    1.04,
    1.81,
    ['#907864', '#907969', '#9bcecf', '#72ada1', '#846e5e', '#887468'],
    true,
    '#645445',
  )
  // Short replacement boards below the little blue window on Ж (3745).
  boards(s, -0.054, 1.72, 0.85, 0.16, 1.08, ['#d29c86', '#d19c81', '#c69177'], 5)
  windowFrame(s, 1.72, 1.49, 0.77, 0.43, '#95b4bf')
  s.box([-0.061, 0.08, d / 2], [0.09, 0.15, d + 0.035], '#554a3b')
  s.roof(-0.41, h - 0.055, w + 0.04, top - 0.035, -0.24, d + 0.24, '#aeb0a4', true)
  for (let i = 0; i <= 5; i++)
    s.box([-0.089, h - 0.109, (i * d) / 5], [0.4, 0.093, 0.098], timber, 'wood', [0, 0, 0.21])
  s.box([-0.18, h - 0.07, d / 2], [0.1, 0.14, d + 0.4], '#544b37')
  // The drooping white lead looped in front of the window in 3745.
  for (const [from, to, sag] of [
    [0.56, 1.41, 0.23],
    [2.09, 1.41, 0.055],
    [0.56, 1.41, 0.03],
  ]) {
    const step = (to - from) / 9
    const line = (t: number) => h - 0.11 - 0.23 * t - 4 * sag * t * (1 - t)
    for (let i = 0; i < 9; i++) {
      const a = line(i / 9)
      const b = line((i + 1) / 9)
      s.box(
        [-0.242, (a + b) / 2, from + (i + 0.5) * step],
        [0.009, 0.009, Math.hypot(b - a, step) + 0.002],
        '#e9e6de',
        'lime',
        [Math.atan2(a - b, step), 0, 0],
      )
    }
  }
  s.box([-0.242, h - 0.46, 1.48], [0.009, 0.28, 0.009], '#e9e6de', 'lime', [-0.51, 0, 0])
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
      // The stacked timber canopy spans the setback between Е and Ж.
      const setback = z - r.z
      const run = setback + 0.96
      s.box(
        [setback - run / 2, 2.02, r.w + w / 2],
        [Math.hypot(run, 0.5), 0.052, w + 0.1],
        '#45423c',
        'iron',
        [0, 0, Math.atan2(0.5, run)],
      )
      s.box([-0.73, 1.765, r.w + w / 2], [0.13, 0.1, w + 0.02], '#584d42')
      for (let i = 0; i < 6; i++)
        s.box(
          [setback - run / 2, 2.055, r.w + (i * w) / 5],
          [Math.hypot(run, 0.5), 0.025, 0.036],
          '#504c44',
          'iron',
          [0, 0, Math.atan2(0.5, run)],
        )
      for (const a of [r.w + 0.07, r.w + w - 0.15]) s.box([-0.73, 0.862, a], [0.095, 1.825, 0.1], timber)
      for (let i = 0; i < 15; i++) {
        const length = w - 0.22 - s.random() * 0.21
        s.box(
          [-0.35, 0.013 + i * 0.091, r.w + w / 2],
          [0.47 + s.random() * 0.31, 0.092, length],
          i % 2 ? '#917558' : timber,
          'wood',
          [0, s.random() * 0.06, 0],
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
  for (const a of [0.16, room.w / 2, room.w - 0.16])
    s.box([a, 0.501 - (0.03 * a) / room.w, room.d / 2], [0.115, 0.061, room.d], timber)
  for (let i = 0; i < 3; i++) {
    if (i > 0) {
      for (const a of [0.2, room.w - 0.2])
        s.box([a, 0.53 + i * 0.022 - (0.03 * a) / room.w, room.d / 2], [0.054, 0.022, room.d], '#736754')
    }
    s.roof(
      -0.13 + i * 0.04,
      0.54 + i * 0.022,
      room.w + 0.19 - i * 0.09,
      0.51 + i * 0.022,
      -0.11,
      room.d + 0.13,
      slate,
    )
  }
  for (let i = 0; i < 14; i++) {
    const a = 0.14 + s.random() * (room.w - 0.28)
    s.box(
      [a, 0.628 - (0.03 * a) / room.w, s.random() * room.d],
      [0.23, 0.08, 0.115],
      i % 2 ? '#945c42' : '#636038',
      'lime',
      [0, s.random() * 2, 0],
    )
  }
  s.frame(x, z)
  s.box([w / 2, -0.025, d / 2], [w, 0.085, d], '#736656', 'lime')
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
  for (const a of [0.16, d - 0.16]) s.box([-0.019, head / 2, a], [0.065, head, 0.052], '#cdc6b7', 'lime')
  for (const y of [0.268, 1.47]) s.pipe([-0.042, y, d - 0.18], 0.028, 0.152, steel)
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

function build(buildings: Building[]) {
  const s = new Workshop()
  const zh = buildings.find((b) => b.id === 'shed-zh')
  const e = buildings.find((b) => b.id === 'shed-e')
  if (zh && e) woodSheds(s, zh, e)
  for (const b of buildings) {
    const [r, stair] = b.parts
    const { x, z, w, d } = r
    const h = b.height
    if (b.kind === 'toilet' || b.kind === 'shower' || b === e || b === zh || b.kind === 'cellar') {
      s.frame(x, z)
      s.box([w / 2, -0.014, d / 2], [w + 0.026, 0.146, d + 0.026], '#776d61', 'lime')
    }
    if (b.id === 'shed-m') longShed(s, r, h)
    if (b.kind === 'cellar' && stair) cellar(s, r, stair, h)
    if (b.kind === 'toilet') {
      s.frame(x, z)
      s.box([w / 2, h / 2, d / 2], [w, h, d], lime, 'lime')
      door(s, d / 2 - 0.047, 0.82, h - 0.28, ['#80373c', '#8f4548', '#9c5f5f'], true, '#97877c')
      s.box([-0.086, 0.012, d / 2], [0.25, 0.122, d + 0.06], '#968c7a', 'lime')
      s.box([-0.128, h + 0.052, d / 2], [0.055, 0.078, d + 0.29], '#433a36')
      for (let row = 1; row < 22; row++) {
        const a = row % 2 ? d - 0.106 : 0.048
        s.box(
          [-0.005, 0.08 * row, a],
          [0.014, 0.07, row % 2 ? 0.19 : 0.088],
          row % 3 ? '#dbd7cb' : '#eceade',
          'lime',
        )
      }
      s.roof(w + 0.12, h + 0.03, -0.14, h + 0.116, -0.14, d + 0.14, '#494640')
      for (const a of [0.09, d / 2, d - 0.09])
        s.box([w / 2, h + 0.01, a], [w + 0.29, 0.115, 0.08], dark, 'wood', [0, 0, -0.055])
    }
    if (b.kind === 'shower') {
      s.frame(x, z)
      s.box([w / 2, h / 2, d / 2], [w, h, d], dark)
      for (let i = 0; i < 4; i++) {
        s.frame(x + [0, w, w, 0][i], z + [0, 0, d, d][i], -i * quarter)
        const width = i % 2 === 0 ? d : w
        if (i === 2) curtain(s, width, h)
        else
          boards(
            s,
            -0.02,
            width / 2,
            width,
            0.01,
            h,
            ['#b2a397', '#a6978b', '#b3aaa0', '#938981', '#998976'],
            5,
          )
        if (i === 1)
          for (const y of [0.28, 1.83]) s.box([-0.062, y, width / 2], [0.06, 0.077, width], timber)
      }
      s.frame(x, z)
      s.box([w - 0.042, h + 0.014, d / 2], [0.094, 0.058, d + 0.092], '#524238')
      s.box([w / 2, h + 0.035, d / 2], [w + 0.19, 0.036, d + 0.19], '#48372e', 'iron', [0, 0, 0.046])
    }
  }
  const kitchen = buildings.find((b) => b.id === 'shed-m')?.parts[0]
  if (kitchen) {
    s.frame(kitchen.x, kitchen.z)
    basketStand(s)
  }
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
