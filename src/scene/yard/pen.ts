import { frontage } from '../terrain/frontage.ts'
import { type BufferGeometry, CylinderGeometry, PlaneGeometry, RingGeometry } from 'three'
import type { FenceParts } from '../fence/parts.ts'

// IMG_3757–62 and IMG_3773 at 123.5 s. Follow the slanted wire, then
// the boards beside the shed. The grass recovers at the far pickets.
const run = {
  approx: true,
  wireX: 11.4,
  front: frontage.gateZ + 0.11,
  endX: 12.22,
  back: -1.9,
  threshold: -0.67,
  far: 21.24,
}
const slope = (run.endX - run.wireX) / (-6.2 - run.front)

export function poultryCover(x: number, z: number) {
  if (x < 11 || x > 22 || z < -18 || z > 0) return 0
  const wire = Math.min(run.endX, run.wireX + (z - run.front) * slope)
  const shed = Math.min(1, Math.max(0, (x - 14.5) / 2))
  const back = run.back + (run.threshold - run.back) * shed
  const margin = Math.min(x - wire, run.far - x, z - run.front, back - z)
  return Math.max(0, Math.min(1, 0.58 + margin * 2.8))
}

// 20261102_144510 and 144520. A soft layer of brown leaf fragments extends
// to the doors. The scratched strip by the wire has more mud and worn turf.
export const poultrySurface = /* glsl */ `
  if (p.x > 11. && p.x < 22. && p.y > -18. && p.y < 0.) {
    float fromFront = p.y - (${run.front});
    float wire = min(${run.endX}, ${run.wireX} + fromFront * ${slope});
    float back = mix(${run.back}, ${run.threshold}, clamp((p.x - 14.5) * .5, 0., 1.));
    float margin = min(min(p.x - wire, ${run.far} - p.x), min(fromFront, back - p.y));
    float pen = smoothstep(-.21, .37, margin + .67 * edge + .22 * clod.a);
    float depth = p.x - wire + 2.6 * macro.g + 1.5 * clod.g + .65 * fine.g;
    float drift = smoothstep(1.1, 4.4, depth) * smoothstep(-15.8, -12.9, p.y + 1.8 * mottle);
    float husks = smoothstep(-.31, .38, .52 * clod.a + .4 * clod.b + .65 * fine.g + .28 * mottle);
    vec3 compost = mix(vec3(.108,.063,.042), vec3(.238,.148,.081), husks);
    vec3 mud = mix(vec3(.069,.052,.044), vec3(.164,.131,.105), smoothstep(-.29,.34,mottle));
    mud = mix(mud, grass, .34 * smoothstep(-.12,.22,clod.g + .46 * fine.b - .54 * macro.g));
    vec2 hollow = (p - vec2(12.86,-9.37)) * vec2(2.4,1.47);
    float film = 1. - smoothstep(.48, 1.1, dot(hollow,hollow) + 1.6 * clod.g + .6 * fine.g);
    yardWet = max(yardWet, pen * mix(.28 * (1. - drift), 1., film));
    vec3 floorColor = mix(mud, compost, drift) * (1. + .33 * fine.b + .14 * clod.b);
    grass = mix(grass, floorColor, pen);
  }
`

// 20261102_144433 and 144439. Both runs start at the opening. The mesh by the
// old tree is tied to a rusty pipe and has buckled into the leaf litter.
export function penMesh(p: FenceParts, length: number, height: number, slack: boolean) {
  const rust = '#674d43'
  if (slack) {
    p.box('timber', '#96897d', [0.096, 0.98, 0.086], [0.059, 0.47, 0.012], [0, 0, 0.028])
    p.add(new CylinderGeometry(0.019, 0.023, 1.46, 10), 'steel', '#90b5af', [0, 0.71, 0])
    for (const [y, h] of [
      [0.15, 0.073],
      [0.6, 0.26],
      [1.06, 0.12],
      [1.36, 0.15],
    ]) {
      p.add(new CylinderGeometry(0.022, 0.024, h, 9), 'steel', '#945f41', [0, y, 0])
      p.box('steel', rust, [y > 1 ? 0.05 : 0.127, 0.008, 0.096], [y > 1 ? 0 : 0.041, y - h * 0.4, 0])
    }
  } else {
    // The far end is fixed to the boarded divider. A narrow flat bar braces
    // the centre while the square post by the opening stands proud of the rail.
    p.box('timber', '#aea89d', [0.088, height + 0.09, 0.082], [0, height / 2, 0.028])
    p.box('steel', rust, [0.036, height, 0.045], [length / 2, height / 2, 0.014])
    p.box('steel', '#58433a', [length, 0.038, 0.036], [length / 2, height, 0.012])
  }
  const net = new PlaneGeometry(length, height, 32, 10)
  const { position, uv } = net.attributes
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i)
    const v = uv.getY(i)
    const sag = slack
      ? Math.sin(Math.PI * u) * (0.31 + 0.06 * Math.sin(14 * u))
      : 0.018 * Math.abs(Math.sin(2 * Math.PI * u))
    const fold = slack ? 0.13 * Math.sin(13 * v + 5 * u) * (1 - v) ** 3 : 0
    position.setY(i, position.getY(i) - sag * v ** 2)
    position.setZ(i, sag * (0.26 + Math.sin(v * 5 + u * 8)) + fold)
    uv.setXY(i, (u * length) / (slack ? 0.13 : 0.075), (v * height) / (slack ? 0.2 : 0.096))
  }
  net.computeVertexNormals()
  p.add(net, 'chainLink', '#77665a', [length / 2, height / 2, 0])
}

// Corrugations run along the sheet. The local front edge faces the road.
function sheet(width: number, depth: number) {
  const ribs = Math.round(width / 0.15)
  const panel = new PlaneGeometry(width, depth, ribs * 8, 4)
  const { position, uv } = panel.attributes
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i)
    const v = uv.getY(i)
    position.setZ(i, 0.024 * Math.cos(2 * Math.PI * ribs * u) + 0.004 * Math.sin(6 * u + v))
    if (v === 0 || v === 1) position.setY(i, position.getY(i) + 0.007 * Math.sin(87 * u))
  }
  panel.computeVertexNormals()
  return panel.rotateX(-Math.PI / 2)
}

// 20261102_144510. The old sheet rests on a deep fascia and two rafters
// fixed beside the pollard. The low rail stops just above the two boxes.
export function penShelter(p: FenceParts, length: number, h: number) {
  const wood = '#716152'
  for (const x of [0.055, length]) {
    p.box('timber', '#978b7d', [0.066, h, 0.075], [x, h / 2 - 0.03, 0.035], [0, 0, 0.024])
    p.box('timber', wood, [0.061, 0.095, 0.93], [x, h - 0.038, 0.42], [-0.078, 0, 0])
    p.box('timber', wood, [0.059, h + 0.03, 0.065], [x, h / 2, 0.83])
  }
  p.box('timber', '#928170', [length + 0.12, 0.176, 0.043], [length / 2, h - 0.12, -0.031])
  p.box('timber', '#897b6c', [length, 0.068, 0.036], [length / 2, 0.34, 0.069], [0, 0, 0.016])
  p.add(sheet(length + 0.21, 1.03), 'steel', '#77716a', [length / 2, h + 0.037, 0.37], [-0.078, 0, 0])
  for (const x of [0.42, 0.77]) {
    for (const side of [-1, 1]) {
      p.box('timber', wood, [0.024, 0.24, 0.39], [x + side * 0.138, 0.12, 0.19])
      for (const y of [0.06, 0.181]) {
        p.box('timber', '#8d745f', [0.29, 0.11, 0.022], [x, y, 0.19 + side * 0.2])
      }
    }
  }
}

// Silver bark surrounds a dark ring of heartwood. Keep the cut faces aligned
// with the tapered sides when a block is lying on the ground.
function logRound(p: FenceParts, x: number, z: number, r: number, h: number, yaw?: number) {
  const upright = yaw === undefined
  const y = upright ? h / 2 - 0.013 : r * 0.91
  const roll = upright ? 0.09 * Math.cos(12 * x) : Math.PI / 2
  const sides = 24
  const bands = 6
  // Both surfaces share the same irregular rim and slightly oblique saw cut.
  function shape(g: BufferGeometry, cut: boolean) {
    const { position, uv } = g.attributes
    for (let i = 0; i < position.count; i++) {
      const a = position.getX(i)
      const b = position.getZ(i)
      const angle = Math.atan2(a, b)
      const t = Math.hypot(a, b) / r
      const ridge = 1 + 0.038 * Math.cos(11 * angle + z) + 0.054 * Math.sin(3 * angle + x)
      const split = 0.13 * b * Math.cos(8 * x) + 0.006 * t * Math.sin(5 * angle + z)
      position.setXYZ(i, a * ridge, position.getY(i) + split, b * ridge)
      if (cut) uv.setXY(i, 0.14 * t + x, (i % (sides + 1)) / sides)
      else uv.setXY(i, uv.getX(i) + x, uv.getY(i) * h + z)
    }
    g.computeVertexNormals()
    return g.rotateX(roll).rotateY(yaw ?? 0)
  }
  const bark = shape(new CylinderGeometry(r * 0.93, r, h, sides, 2, true), false)
  p.add(bark, 'timber', '#918677', [x, y, z])
  for (const side of upright ? [1] : [-1, 1]) {
    const face = new RingGeometry(0, r * (side === 1 ? 0.93 : 1), sides, bands)
    face.rotateX((-side * Math.PI) / 2).translate(0, (side * h) / 2, 0)
    p.add(shape(face, true), 'timber', '#987a63', [x, y, z])
    const color = face.attributes.color
    for (let i = 0; i < color.count; i++) {
      const band = Math.floor(i / (sides + 1))
      const shade = band === bands ? 0.25 : band === bands - 1 ? 1.34 : 0.61 + 0.19 * (band % 2)
      color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade)
    }
  }
}

export function pen(parts: FenceParts) {
  // The broken edging and short pale stakes barely clear the leaves.
  const wood = '#706d5a'
  parts.box('timber', wood, [1.42, 0.12, 0.045], [14.68, 0.038, -12.73], [0, 0.14, -0.04])
  parts.box('timber', wood, [0.044, 0.13, 0.96], [15.4, 0.024, -13.28], [0.08, -0.12, 0])
  parts.box('timber', '#988c78', [0.63, 0.04, 0.17], [13.74, 0.012, -13.89], [0, -0.4, 0.06])
  for (const [x, z, h] of [
    [15.86, -14.71, 0.28],
    [17.83, -12.49, 0.48],
  ]) {
    parts.post(0.035, h, [x, h / 2 - 0.035, z], '#d5d4bf', -0.06)
  }

  // 20261102_144510 and 144520. Separate clusters at the large tree and on
  // either side of the mesh. None of these rounds is attached to the fence.
  for (const [x, z, r, h, yaw] of [
    [18.73, -7.89, 0.14, 0.29],
    [18.27, -7.72, 0.26, 0.36],
    [17.98, -7.28, 0.19, 0.48, 1.16],
    [17.77, -7.76, 0.16, 0.44, 0.45],
    [17.12, -7.55, 0.15, 0.23],
    [15.55, -4.52, 0.14, 0.43, 0.32],
    [15.23, -4.39, 0.147, 0.36],
    [15.01, -5.17, 0.156, 0.36],
    [15.32, -5.03, 0.082, 0.29, 1.05],
    [15.05, -4.76, 0.114, 0.32, -0.19],
    [14.66, -4.78, 0.159, 0.53, -0.51],
    [14.27, -4.75, 0.12, 0.39, 0.17],
    [13.81, -4.85, 0.107, 0.34, 0.81],
    [13.81, -5.48, 0.103, 0.36, -0.25],
    [14.27, -5.81, 0.14, 0.32],
    [14.57, -5.68, 0.151, 0.48, -0.46],
    [15.03, -5.73, 0.116, 0.47, 1.13],
    [13.5, -3.21, 0.144, 0.39],
    [13.88, -3.12, 0.136, 0.39],
    [14.36, -3.09, 0.14, 0.39, 0.42],
  ]) {
    logRound(parts, x, z, r, h, yaw)
  }
  // Broken roofing along the mesh and three loose single ribs by the lane.
  for (const [x, z, width, depth, angle] of [
    [15.05, -3.77, 0.33, 1.21, 1.49],
    [14.32, -4.07, 0.46, 1.67, 1.63],
    [13.94, -9.82, 0.148, 0.77, -0.11],
    [13.68, -9.87, 0.156, 0.93, 0.038],
    [13.41, -9.79, 0.15, 0.78, -0.08],
  ]) {
    const offcut = sheet(width, depth)
    parts.add(offcut, 'steel', '#bbb4a7', [x, 0.028, z], [0, angle, 0])
    const { color } = offcut.attributes
    for (let i = 0; i < color.count; i++) {
      const wear = 1 - 0.46 * parts.random() ** 3
      color.setXYZ(i, color.getX(i) * wear, color.getY(i) * wear, color.getZ(i) * wear)
    }
  }
}
