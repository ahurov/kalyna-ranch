import { frontage } from '../terrain/frontage.ts'
import { CircleGeometry, CylinderGeometry } from 'three'
import type { FenceParts } from '../fence/parts.ts'

// IMG_3757–62 and IMG_3773 at 123.5 s. Follow the slanted wire, then
// the boards beside the shed. The grass recovers at the far pickets.
const run = {
  approx: true,
  wireX: 11.4,
  front: frontage.gateZ + 0.11,
  endX: 12.22,
  back: -1.9,
  far: 21.24,
}
const slope = (run.endX - run.wireX) / (-6.2 - run.front)

export function poultryCover(x: number, z: number) {
  if (x < 11 || x > 22 || z < -18 || z > -1) return 0
  const wire = Math.min(run.endX, run.wireX + (z - run.front) * slope)
  const margin = Math.min(x - wire, run.far - x, z - run.front, run.back - z)
  return Math.max(0, Math.min(1, 0.58 + margin * 2.8))
}

// The orchard already scatters curled leaves. Add a broken underlayer of
// older fragments, leaving the scratched strip along the wire almost bare.
export const poultrySurface = /* glsl */ `
  if (p.x > 11. && p.x < 22. && p.y > -18. && p.y < -1.) {
    float fromFront = p.y - (${run.front});
    float wire = min(${run.endX}, ${run.wireX} + fromFront * ${slope});
    float margin = min(min(p.x - wire, ${run.far} - p.x), min(fromFront, ${run.back} - p.y));
    float pen = smoothstep(-.16, .19, margin + .31 * edge);
    float depth = p.x - wire + 2.6 * macro.g + 1.3 * clod.g + .65 * fine.g;
    float drift = smoothstep(.72, 2.46, depth) * smoothstep(-15.8, -12.9, p.y + 1.8 * mottle);
    float husks = smoothstep(.02, .21, clod.a + .37 * clod.b + .4 * fine.g);
    vec3 compost = mix(vec3(.047,.029,.022), vec3(.256,.164,.106), husks);
    vec3 mud = mix(vec3(.037,.031,.028), vec3(.109,.093,.078), smoothstep(-.29,.34,mottle));
    vec2 hollow = (p - vec2(12.86,-9.37)) * vec2(2.4,1.47);
    float film = 1. - smoothstep(.48, 1.1, dot(hollow,hollow) + 1.6 * clod.g + .6 * fine.g);
    yardWet = max(yardWet, pen * mix(.28 * (1. - drift), 1., film));
    vec3 floorColor = mix(mud, compost, drift) * (1. + .39 * fine.b + .32 * clod.b);
    grass = mix(grass, floorColor, pen);
  }
`

export function pen(parts: FenceParts) {
  // The broken edging and short pale stakes barely clear the leaves.
  const wood = '#706d5a'
  parts.box('timber', wood, [1.42, 0.12, 0.045], [14.68, 0.038, -12.73], [0, 0.14, -0.04])
  parts.box('timber', wood, [0.044, 0.13, 0.96], [15.4, 0.024, -13.28], [0.08, -0.12, 0])
  parts.box('timber', '#988c78', [0.63, 0.04, 0.17], [13.74, 0.012, -13.89], [0, -0.4, 0.06])
  for (const [x, z, h] of [
    [15.86, -14.71, 0.28],
    [17.83, -12.49, 0.48],
    [16.04, -5.87, 0.92],
  ]) {
    parts.post(0.035, h, [x, h / 2 - 0.035, z], '#d5d4bf', -0.06)
  }

  // A second, smaller group of split rounds by the large tree, well
  // apart from the wood in front of the inner gate.
  for (const [x, z, r, h] of [
    [15.96, -10.36, 0.21, 0.33],
    [15.58, -10.08, 0.18, 0.27],
    [15.94, -9.86, 0.23, 0.36],
    [15.49, -9.59, 0.17, 0.26],
    [15.12, -9.04, 0.15, 0.27],
  ]) {
    const bark = new CylinderGeometry(r * 0.93, r, h, 11, 1, true)
    parts.add(bark, 'timber', '#635746', [x, h / 2 - 0.02, z])
    parts.add(
      new CircleGeometry(r * 0.93, 11),
      'timber',
      '#b59c78',
      [x, h - 0.02, z],
      [-Math.PI / 2, 0, 0],
    )
  }
  parts.box('timber', '#ae977b', [0.89, 0.045, 0.138], [15.93, 0.35, -10.08], [0, -1.28, 0.06])
  parts.post(0.12, 0.54, [15.14, 0.107, -9.7], '#584b3c', 1.53)
}
