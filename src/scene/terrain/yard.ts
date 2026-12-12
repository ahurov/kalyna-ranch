import { frontage } from './frontage.ts'
// IMG_3734, 3740–48, 3750–55 and ground projections from both outdoor walks.
// Stations are Z, X, half width and wear. The narrow trail behind the gate
// passes the compost pit and disappears in the grass under the fruit trees.
const trail = {
  approx: true,
  stations: [
    [-21, 6.3, 0.94, 0],
    [-19.1, 6.33, 0.89, 0.95],
    [frontage.gateZ, 6.38, 0.35, 0.95],
    [-14.6, 6.86, 0.24, 0.69],
    [-12.1, 7.73, 0.22, 0.58],
    [-10, 7.96, 0.26, 0.83],
    [-8.5, 8.05, 0.32, 0.96],
    [-7, 8.31, 0.56, 1],
    [-5, 8.46, 0.73, 0.98],
    [-3, 9.35, 0.8, 0.97],
    [-1.5, 9.54, 1.14, 1],
    [0.6, 9.65, 1.15, 0.98],
    [2.3, 10.04, 1.41, 0.91],
    [4.2, 10.83, 1.29, 0.75],
    [5.8, 11.35, 0.81, 0.87],
    [7.1, 11.28, 0.96, 0.99],
    [8, 11.05, 0.84, 0.95],
    [9.4, 11.64, 1.15, 0.95],
    [10.6, 12.71, 0.71, 0.78],
    [11.96, 13.38, 0.49, 0.95],
    [13.42, 13.2, 0.36, 0.8],
    [14.62, 13.06, 0.26, 0.94],
    [16.7, 13.76, 0.26, 0.43],
    [20.3, 13.41, 0.22, 0.61],
    [25.8, 13.6, 0.21, 0.48],
    [31.1, 13.28, 0.28, 0.58],
    [36.1, 12.84, 0.31, 0.42],
    [39, 11.8, 0.42, 0],
  ],
}

function fade(lo: number, hi: number, x: number) {
  const u = Math.min(1, Math.max(0, (x - lo) / (hi - lo)))
  return u * u * (3 - 2 * u)
}

function patch(x: number, z: number, rx: number, rz: number) {
  return 1 - fade(0.32, 1.36, (x / rx) ** 2 + (z / rz) ** 2)
}

// Shared by the mesh and ground cover so the worn edges also thin the grass.
export function wear(x: number, z: number) {
  if (z <= -21 || z >= 39 || x < 4 || x > 17) return 0
  const stations = trail.stations
  let i = 1
  while (stations[i][0] < z) i++
  const a = stations[i - 1],
    b = stations[i]
  const t = (z - a[0]) / (b[0] - a[0])
  const center = a[1] + (b[1] - a[1]) * t
  const width = a[2] + (b[2] - a[2]) * t
  const strength = a[3] + (b[3] - a[3]) * t
  const drift =
    0.07 * Math.sin(1.76 * z + Math.sin(0.8 * x)) +
    0.044 * Math.sin(4.8 * z + x) +
    0.026 * Math.sin(12.7 * z - 5.2 * x)
  const offset = Math.abs(x - center - drift)
  const fringe = 0.21 + 0.29 * width + 0.083 * Math.sin(4.1 * z - 2.3 * x)
  let path = strength * (1 - fade(width - fringe, width + fringe, offset))

  // Two faint wheel marks at the vehicle gate. The wicket path joins
  // the house-side rut and leaves a wide, leaf-strewn strip beside it.
  if (z < 3) {
    const axle = 8.39 + 0.82 * fade(-16, -5, z) + 1.13 * fade(-5, 2, z)
    const rut = Math.abs(Math.abs(x - axle - drift) - 0.76)
    const outside = 1 - fade(-18.7, frontage.gateZ, z)
    const wheels =
      (0.36 + 0.42 * outside + 0.14 * Math.cos(2.3 * z + 1.5 * x)) *
      (1 - fade(0.035, 0.32 + 0.25 * outside, rut))
    const apron = 0.72 * outside * (1 - fade(1.2, 1.92, Math.abs(x - axle)))
    path = Math.max(path, Math.max(wheels, apron) * fade(-21, -19.2, z) * (1 - fade(-2, 3, z)))
  }

  // Scuffs at the well, beside the wheelbarrow, across to the cellar,
  // and between the porch steps and the summer kitchen.
  if (z > -4 && z < 17) {
    const dx = x + drift,
      dz = z + 0.12 * Math.sin(3.5 * x + z)
    path = Math.max(
      path,
      0.85 * patch(dx - 10.95, dz + 1.13, 1.28, 0.75),
      0.72 * patch(dx - 7.23, dz - 1.96, 0.56, 2.06),
      0.82 * patch(dx - 8.93, dz - 3.22, 0.53, 2.98),
      0.69 * patch(dx - 11.85, dz - 1.55, 1.53, 1.7),
      0.98 * patch(dx - 12.66, dz - 6.59, 1.58, 0.98),
      0.89 * patch(dx - 9.72, dz - 8.44, 0.85, 2.42),
      0.99 * patch(dx - 10.31, dz - 9.57, 1.24, 0.82),
      0.93 * patch(dx - 13.78, dz - 9.79, 1.72, 1.22),
      // IMG_3773 at 176 s and IMG_3803 at 10 s. The worn strip
      // continues along М, fanning out around each of the three doors.
      0.97 * patch(dx - 14.16, dz - 10.77, 1.38, 1.56),
      0.62 * patch(dx - 14.1, dz - 13.12, 1.18, 2.21),
      0.9 * patch(dx - 14.51, dz - 13.36, 0.79, 0.87),
      0.86 * patch(dx - 14.49, dz - 15.6, 0.59, 0.83),
    )
  }
  return path
}

// Approximate the damp hardstanding and compressed soil in IMG_3773
// (126–150, 169–202 s) and IMG_3803 (10, 270 s). Use the same grain as the
// surrounding ground so the rough broken borders meet the turf.
export const yardSurface = /* glsl */ `
  float yardWet = 0.;
  float standingWater = 0.;
  if (p.x > 4. && p.x < 17. && p.y > -17. && p.y < 39.) {
    float verge = smoothstep(4.,7.,p.x) * (1. - smoothstep(15.,17.,p.x))
                * smoothstep(-17.,-14.,p.y) * (1. - smoothstep(15.,18.,p.y));
    float thatch = smoothstep(-.16,.26, .69 * macro.g - .86 * clod.g + .41 * fine.b);
    vec3 litter = mix(vec3(.115,.075,.049),vec3(.269,.221,.113),thatch);
    grass = mix(grass, litter * (1. + .34 * fine.b + .14 * clod.b),
                verge * (.21 + .4 * masks.x + .22 * thatch));

    float court = smoothstep(-8.,-2.,p.y) * (1. - smoothstep(11.,14.,p.y));
    float packing = smoothstep(.34,.9,masks.x + .42 * edge) * smoothstep(-17.,-16.,p.y);
    float paved = court * packing;
    vec3 clay = mix(vec3(.103,.074,.055),vec3(.202,.176,.15),packing);
    clay = mix(clay,vec3(.235,.221,.198),paved);
    clay *= max(.54,1. + (.51 - .32 * packing) * mottle + .13 * clod.a);

    // Low spots along the front approach, between the doors and at the
    // rear gate. Break their margins with centimetre and decimetre grain.
    vec2 bend = (p - vec2(9.58 + .23 * p.y, -.8)) * vec2(1.04,.35);
    vec2 q = p + .65 * vec2(clod.g,macro.g) + .26 * vec2(fine.g,clod.g);
    vec2 cellar = (q - vec2(12.64,6.62)) * vec2(1.31,1.83);
    vec2 crossing = (q - vec2(11.18,9.24)) * vec2(.92,1.62);
    vec2 porch = (q - vec2(10.42,9.61)) * vec2(1.57,2.38);
    vec2 stepM = (q - vec2(13.86,10.93)) * vec2(1.21,1.02);
    vec2 gate = (q - vec2(13.09,14.86)) * vec2(3.5,1.32);
    float threshold = min(min(dot(cellar,cellar),dot(stepM,stepM)),dot(porch,porch));
    float basin = min(min(dot(bend,bend),dot(crossing,crossing)),
                      min(threshold,dot(gate,gate)));
    float hollow = 1. - smoothstep(.08,1.44,basin);
    // Damp soil extends past the reflective film. Keep the mottling
    // along the woodpile and rear passage off the sunny front approach.
    float passage = smoothstep(.9,2.4,p.y) * (1. - smoothstep(15.,16.3,p.y));
    float silt = smoothstep(-.19,.13,-clod.g - .56 * fine.g - .24 * clod.a);
    float scuff = 1. - smoothstep(.55,2.26,threshold + 1.35 * edge);
    float mud = passage * smoothstep(.16,.61,masks.x) * silt;
    clay = mix(clay,vec3(.068,.061,.053),mud * (.62 + .29 * scuff));
    float film = smoothstep(.38,.56, .56 * hollow + .13 * packing
                             - .76 * clod.g - .25 * macro.g - .16 * fine.g
                             + passage * (.21 * silt - .07));
    yardWet = dirt * (1. - road) * packing * (.44 + .16 * court + (.56 - .16 * court) * film);
    // Shallow pools between the woodpile and the veranda in IMG_3743.
    // Use the same depressions as the mud, including the rear threshold.
    vec2 pool = (q - vec2(10.38,1.96)) * vec2(1.76,.95);
    float level = min(basin * 1.5, dot(pool,pool)) + .84 * clod.g + .29 * fine.g;
    standingWater = overcast * yardWet * smoothstep(.26,.52,film) * (1. - smoothstep(.07,.24,level));
    float darkMud = 1. - smoothstep(.38,1.57,min(dot(stepM,stepM), dot(porch,porch)) + 1.35 * edge);
    clay *= (1. - .12 * yardWet) * (1. - (.53 - .33 * silt) * darkMud);
    // IMG_3743–44. Ragged islands of moss survive at the edge of
    // the hardstanding in the sheltered strip beside the wheelbarrow.
    vec2 foot = (q - vec2(7.65, 2.81)) * vec2(.97,.37);
    float moss = (1. - smoothstep(.33,1.93,dot(foot, foot))) *
                 smoothstep(-.14,.14,.14 - clod.g + .34 * fine.g + .31 * fine.b);
    vec3 cushion = mix(vec3(.057,.081,.018), vec3(.118,.151,.029), thatch);
    clay = mix(clay,cushion,moss);
    grass = mix(grass,cushion,moss);
    yardWet *= 1. - moss;
    standingWater *= 1. - moss;
    earth = mix(earth,clay,smoothstep(.04,.42,masks.x) * smoothstep(-17.,-16.,p.y));

    // Flatten the aggregate in the compacted centre. The final ground
    // colour and bump calculations both use these samples.
    float smoothMud = dirt * packing * (.52 + .4 * film);
    fleck *= 1. - smoothMud;
    clod.a *= 1. - smoothMud;
    fine.g *= 1. - smoothMud;
  }
`
