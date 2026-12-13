import type { MeshStandardMaterial } from 'three'
import type { Rect } from '../../model/index.ts'
import type { Point, Workshop } from './surfaces.ts'

const front = -Math.PI / 2
const beam = '#57483c'
const iron = '#604437'
const lip = -0.86
const lipHeight = 2.01
const roofFall = 0.49
const roofRise = 0.52

// The open leaf in 20261102_144412 reveals a trestle and basket behind the threshold.
// Approximate the loss of skylight inside Е, keeping direct light and albedo separate.
export function shedSkylight(r: Rect, zh: Rect): MeshStandardMaterial['onBeforeCompile'] {
  return (shader) => {
    shader.uniforms.shedBounds = { value: [r.x, r.z, r.w, r.d] }
    const setback = zh.z - r.z
    shader.uniforms.canopy = { value: [zh.w, setback, roofFall / zh.w, roofRise / (setback - lip)] }
    shader.fragmentShader =
      'uniform vec4 shedBounds, canopy;\n' +
      shader.fragmentShader.replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
      vec3 shedPoint = cameraPosition - vViewPosition * mat3(viewMatrix);
      vec2 local = shedPoint.xz - shedBounds.xy;
      vec2 edge = min(local, shedBounds.zw - local);
      float inside = smoothstep(.002, .07, min(edge.x, edge.y)) * (1. - smoothstep(2.38, 2.67, shedPoint.y));
      float skylight = mix(1., .038 + .53 / (1. + 2.9 * local.y * local.y), inside);
      float roof = ${lipHeight} + canopy.z * local.x + canopy.w * (local.y - (${lip}));
      float cover = smoothstep(${lip}, canopy.y, local.y) * (1. - smoothstep(canopy.y, canopy.y + .14, local.y));
      cover *= smoothstep(-canopy.x, .1 - canopy.x, local.x) * (1. - smoothstep(-.02, .01, local.x));
      skylight *= 1. - .82 * cover * smoothstep(.03, .19, roof - shedPoint.y);
      reflectedLight.indirectDiffuse *= skylight;
      reflectedLight.indirectSpecular *= skylight;`,
      )
  }
}

function trestle(s: Workshop, z: number) {
  s.box([1.53, 0.82, z], [0.64, 0.045, 1.3], '#75634e')
  for (const x of [1.3, 1.78])
    for (const side of [-1, 1])
      s.box([x + side * 0.025, 0.43, z], [0.046, 0.87, 0.073], '#867360', 'wood', [side * 0.57, 0, 0])
  s.basket([1.48, 0.844, z + 0.14], 0.24, 0.21, 0, '#7d6248')
  s.box([0.58, 1.04, z + 0.87], [0.061, 2.07, 0.12], '#847260', 'wood', [0.33, 0, 0])
}

// Both diagonals climb to the right. The right leaf has a much lighter upper
// rail, a crude turn button and a bite out of the lower rail and boards.
function leaf(s: Workshop, width: number, open: boolean) {
  const left = open ? -width : 0
  const pitch = width / 8
  const rails = open ? '#b9a99c' : '#7d6c61'
  const broken = [
    [0.01, 0.025, 0.1, 0.09, 0.14],
    [0.12, 0.19, 0.16, 0.31, 0.37, 0.33],
    [0.39, 0.45, 0.49, 0.61, 0.48, 0.47, 0.39],
    [0.4, 0.32, 0.3, 0.13, 0.19, 0.07, 0.06],
  ]
  for (let i = 0; i < 8; i++) {
    const z = left + (i + 0.5) * pitch
    const vent = !open && i === 5
    const head = vent ? 1.721 : 1.962 - s.random() * 0.018
    const bottom = 0.067 + s.random() * 0.015
    const paint = open ? '#bba89a' : i === 0 ? '#aa7563' : i === 1 ? '#aba598' : '#907b6c'
    s.box(
      [s.random() * 0.008, (bottom + head) / 2, z],
      [0.044, head - bottom, pitch - 0.005],
      paint,
      'weathered',
      [0.004 * (s.random() - 0.5), 0, 0],
      0.85 + 0.33 * s.random(),
      open ? broken[i] : undefined,
    )
    if (vent) s.box([0, 1.91, z], [0.044, 0.094, pitch - 0.005], paint, 'weathered')
  }
  const low = open ? 0.41 : 0
  const high = open ? 0.25 : 0
  for (const y of [0.284, 1.665]) {
    const cut = y < 1 ? low : high
    const hinge = open ? -0.105 : 0.105
    s.box([-0.04, y, left + (width + cut) / 2], [0.047, 0.1, width - cut], rails, 'weathered')
    s.box([-0.068, y, hinge], [0.011, 0.027, 0.21], '#765d50', 'iron')
    s.pipe([-0.056, y, 0], 0.015, 0.117, iron)
    for (let i = 0; i < 8; i++) {
      const z = (i + 0.5) * pitch
      if (z > cut) s.box([-0.065, y, left + z], [0.01, 0.009, 0.009], '#79604c', 'iron')
    }
  }
  const span = width - low - 0.13
  s.box(
    [-0.04, 0.975, left + (width + low) / 2],
    [0.043, Math.hypot(1.281, span), 0.095],
    rails,
    'weathered',
    [Math.atan2(span, 1.281), 0, 0],
    1,
    open ? [0.036, 0.014, 0.026, 0.006, 0] : undefined,
  )
  if (open) {
    s.box([-0.038, 1.51, left + 0.24], [0.039, 0.11, 0.47], rails, 'weathered', [-0.17, 0, 0])
    s.box([-0.062, 1.54, left + 0.41], [0.012, 0.02, 0.02], iron, 'iron')
    s.box([0, 1.1, left], [0.043, 1.7, 0.009], '#799989')
    for (const y of [1.02, 1.16]) s.box([-0.049, y, left + 0.054], [0.062, 0.022, 0.02], iron, 'iron')
    s.pipe([-0.081, 1.09, left + 0.054], 0.014, 0.15, iron)
  }
}

// The two felt awnings meet below the stepped eaves. The lower one follows
// both the setback of Ж and the fall toward the well (144439, 144520).
function awnings(s: Workshop, width: number, zh: Rect, setback: number) {
  const run = 0.63
  const slope = Math.atan2(0.47, run)
  const length = Math.hypot(0.47, run)
  const center = width / 2 + 0.4
  s.felt([-run, 2.055, 0.68], [0, 2.525, width + 0.12], 0, 0.035, '#827a72')
  for (const z of [0.82, 1.54, 2.29, 2.97, width + 0.01]) {
    s.box([-0.302, 2.22, z], [length - 0.04, 0.078, 0.063], beam, 'wood', [0, 0, slope])
    s.box([-0.332, 2.304, z], [length - 0.02, 0.033, 0.079], '#9b9182', 'wood', [
      0,
      s.random() * 0.06,
      slope,
    ])
  }
  s.box([-0.51, 2.023, center], [0.091, 0.082, width - 0.62], beam)

  const depth = setback - lip
  const fall = roofFall / zh.w
  const rise = roofRise / depth
  const roofY = (x: number, z: number) => lipHeight + (x - lip) * rise - z * fall
  const tilt = Math.atan(fall)
  const angles: Point = [tilt, 0, Math.atan(rise * Math.cos(tilt))]
  const size = depth / Math.cos(angles[2])
  const span = zh.w / Math.cos(tilt)
  const cx = setback - depth / 2
  s.felt(
    [lip, roofY(lip, -0.07), width - 0.07],
    [setback, roofY(setback, zh.w + 0.07), width + zh.w + 0.07],
    fall,
    0.12,
    '#6e655c',
  )
  s.box([-0.73, roofY(-0.73, zh.w / 2) - 0.08, width + zh.w / 2], [0.12, 0.12, span], beam, 'wood', [
    tilt,
    0,
    0,
  ])
  for (const z of [0.07, zh.w - 0.15]) {
    const top = roofY(-0.73, z) - 0.13
    s.box([-0.73, top / 2, width + z], [0.1, top + 0.1, 0.11], '#796754')
    s.box([cx, roofY(cx, z) - 0.072, width + z], [size, 0.098, 0.081], beam, 'wood', angles)
  }
  for (const z of [0.13, 1.51, zh.w - 0.08])
    s.box([cx, roofY(cx, z) + 0.014, width + z], [size - 0.07, 0.034, 0.069], '#71695d', 'wood', angles)
}

// Approximate joinery and roof details from 20261102_144412–144520.
// Local +X goes into Е and +Z runs from the plaster panel toward Ж.
export function penShed(s: Workshop, r: Rect, zh: Rect, height: number, top: number, low: number) {
  const { x, z, w, d } = r
  const eave = height - 0.12
  const crest = top + 0.33
  const slope = (crest - eave) / (w + 0.75)
  s.frame(x, z)
  s.roof(w + 0.31, eave, -0.44, crest, -0.29, d + 0.26, '#615d55')
  // A shell leaves a real opening through the two doors and the vent.
  s.wedge(0, 0, 0.091, d, crest - 0.12, crest - 0.14, beam, 'wood')
  s.wedge(w - 0.1, 0, 0.1, d, eave + 0.06, eave + 0.04, '#c3b6a5', 'lime')
  s.wedge(0, d - 0.08, w, 0.08, crest - 0.12, eave + 0.03, beam, 'wood')
  s.frame(x + w, z, front)
  const pitch = w / 24
  for (let i = 0; i < 24; i++) {
    const along = (i + 0.5) * pitch
    const head = eave + (along + 0.31) * slope - 0.035
    const gain = 0.73 + s.random() * 0.46
    s.box(
      [0.004, (head + 2.11) / 2, along],
      [0.044, head - 2.11, pitch - 0.005],
      '#66574d',
      'weathered',
      [0, 0, 0],
      gain,
    )
    s.box([d + 0.02, head / 2, along], [0.044, head, pitch - 0.005], '#918171', 'wood', [0, 0, 0], gain)
  }
  const fascia = (start: number, rise: number, span: number, at: number, slope: number) =>
    s.box(
      [at, rise + (slope * span) / 2 - 0.078, start + span / 2],
      [0.074, 0.125, span * Math.hypot(1, slope)],
      beam,
      'wood',
      [-Math.atan(slope), 0, 0],
    )
  fascia(-0.27, eave, w + 0.66, -0.24, slope)
  fascia(w, top - 0.04, zh.w + 0.41, zh.z - z - 0.19, (low - top) / (zh.w + 0.45))
  for (let along = 0.06; along < w; along += 0.51)
    s.box([-0.11, eave + (along + 0.31) * slope - 0.094, along], [0.34, 0.136, 0.095], beam)
  const hinge = w - 0.046
  const left = 1.13
  const rightWidth = 1.35
  s.box([0.047, 1.058, left / 2], [0.12, 2.116, left], '#bfb4a6', 'lime')
  s.box([0.016, 2.045, w / 2], [0.14, 0.16, w], beam)
  s.box([0, 0.046, w / 2], [0.198, 0.066, w], '#76685a', 'lime')
  s.box([-0.031, 1.074, left - 0.132], [0.07, 2.08, 0.134], '#945642', 'weathered')
  s.box([-0.024, 1.072, left - 0.054], [0.126, 2.12, 0.084], beam)
  s.box([-0.042, 1.06, w + 0.005], [0.16, 2.13, 0.091], '#765c4d', 'weathered')
  trestle(s, hinge - 1.15)
  awnings(s, w, zh, zh.z - z)
  s.frame(x + w - left, z - 0.1, front)
  leaf(s, hinge - left - rightWidth - 0.014, false)
  s.frame(x + w - hinge, z - 0.14, front + 0.84)
  leaf(s, rightWidth, true)
}
