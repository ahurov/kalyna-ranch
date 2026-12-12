// The planted edges differ from the cadastral lines. IMG_3803 at 208.6–223.7 s
// places the orchard-side corner at (8.24, -0.16, 45.30) and the tree base
// at (11.97, 0.45, 49.96). The long passes follow the 9.27/70.39 parcel slope.
// The other corner and drill marks use projections from 181–185 s.
export const field = {
  approx: true,
  slope: 0.13165,
  front: 42.3,
  skew: 0.355,
  low: -14.15,
  high: 8.24,
  split: -1.65,
  rear: 118.8,
  spacing: 0.18,
  rowOrigin: 45.3,
  ashX: 2.68,
  ashZ: 44.34,
}

export function frontEdge(x: number) {
  return (
    field.front +
    field.skew * x +
    0.08 * Math.sin(x * 1.15) +
    0.036 * Math.sin(5.4 * x) +
    0.022 * Math.sin(14.73 * x + 1.5)
  )
}

export function rowShift(z: number) {
  return field.slope * (z - field.rowOrigin) + 0.058 * Math.sin(0.59 * z)
}

function smooth(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Match the patch pattern in fieldSurface across neighbouring drill rows.
export function sparseGrowth(u: number, z: number) {
  const drift = 1.7 * Math.sin(0.63 * z + 1.12 * u)
  return smooth(0.42, 1.46, Math.sin(2.7 * u + 0.57 * z + drift) + 0.72 * Math.sin(1.65 * z - u))
}

export function fieldSample(x: number, z: number) {
  const u = x - rowShift(z)
  const front = z - frontEdge(x)
  const side = Math.min(u - field.low, field.high - u) + 0.043 * Math.sin(3.1 * z + x)
  const margin = Math.min(front, side, field.rear - z)
  const cultivated = smooth(-0.32, 0.06, margin)
  // At 215.8 s the orchard grass falls away into a trench. The plough
  // throws a broken lip back onto the field, highest along the short side.
  const mound = 0.46 * (1 - smooth(0.44, 3.25, Math.hypot(x - 12, (z - 50) * 0.85)))
  if (margin < -1.35) return { height: mound, cultivated }
  const crumble = 0.025 * Math.sin(8.8 * x - z) + 0.018 * Math.sin(3.3 * z + 13.4 * x)
  const cut = 1 - smooth(0.065, 0.31 + 1.7 * crumble, Math.abs(margin + 0.055))
  const lip = (1 - smooth(0.04, 0.35, Math.abs(front - 0.32 + 2 * crumble))) * smooth(0, 0.8, side)
  const clumps = smooth(-0.01, 0.041, crumble + 0.024 * Math.sin(2.7 * x))
  // Tyre impression crossing the headland (IMG_3798–3799). Keep the
  // compacted centre independent of the small breaks in the field edge.
  let rut = 0
  if (front < 4 && side > 1.3) {
    const track =
      z -
      field.front -
      field.skew * x -
      2.55 -
      0.66 * Math.sin(0.56 * x) +
      0.12 * Math.sin(x * 1.3) +
      0.04 * Math.sin(5.8 * x)
    const bank = clumps * (1 - smooth(0.025, 0.18, Math.abs(track - 0.23)))
    rut = (1 - smooth(0.075, 0.26, Math.abs(track)) - 0.18 * bank) * smooth(1.3, 2.45, side)
  }
  const slope = -0.105 * smooth(-1.35, 0.2, margin) * (1 - smooth(0.2, 12, front))
  const ridge = 0.006 * Math.cos(13.9 * u + 2.4 * Math.sin(x + 0.2 * z)) * smooth(2, 6, front)
  const height =
    mound +
    slope -
    (0.116 + crumble) * cut +
    lip * (0.008 + 0.071 * clumps) -
    (0.055 + 0.62 * crumble) * rut +
    cultivated * ridge
  return { height, cultivated }
}

// Extends the terrain material using its filtered aggregate samples. Keep
// narrow drill lines and the wider wheel skips visible at different scales.
export const fieldSurface = /* glsl */ `
  float pitch = fwidth(p.x - ${field.slope} * p.y) / ${field.spacing};
  if (p.y > 36. && p.y < 122. && p.x > -20. && p.x < 31.) {
    float offsetZ = p.y - ${field.rowOrigin};
    float across = p.x - ${field.slope} * offsetZ - .058 * sin(.59 * p.y);
    float drill = (across - (${field.split})) / ${field.spacing};
    float lines = cos(6.283185 * drill + 1.55 * clod.g) * (1. - smoothstep(.22,.74,pitch));
    float skips = cos(.6283185 * drill + .85 * macro.g) * (1. - smoothstep(2.,7.,pitch));
    float sprout = smoothstep(-.1,.1, (${field.split}) - across + .25 * edge)
                 * smoothstep(-.14,.14,p.y - 47.6 - .35*p.x + .55*edge);
    // Thin patches span several rows, also reducing blade height in Field.
    float drift = 1.7*sin(.63*p.y + 1.12*across);
    float sparse = smoothstep(.42,1.46,sin(2.7*across + .57*p.y + drift) + .72*sin(1.65*p.y - across));
    float growth = clamp(.54 + .20*lines + .13*skips + 1.08*mottle + .36*fine.b - .34*sparse, 0., 1.);
    vec3 leaf = mix(vec3(.064,.148,.032), tip, .2);
    vec3 loam = vec3(.064,.055,.052) * max(.31,1. + .38*macro.g + .24*clod.g + .68*clod.a);
    // Damp cut on both sides, with isolated dry clods on the near pass.
    float head = p.y - ${field.front} - ${field.skew} * p.x;
    float side = min(across - (${field.low}),${field.high} - across);
    float rim = head - .08*sin(p.x*1.15) - .036*sin(p.x*5.4) + .42*edge;
    loam *= mix(.39,1.,smoothstep(.045,.32,min(rim,side + .46*edge)));
    if (p.y < 49. && tilled > 0.) {
      float crest = (1. - smoothstep(.075,.35,abs(rim - .36))) * smoothstep(0.,.8,side);
      float dry = smoothstep(.09,.34,clod.g + .65*fine.g + .47*clod.a);
      loam += vec3(.041,.034,.024) * crest * dry;
      // Damp wheel impression and the strip of displaced soil behind it.
      float track = head - 2.55 - .66*sin(.56*p.x) + .12*sin(p.x*1.3) + .04*sin(5.8*p.x) + .31*edge;
      float wheel = smoothstep(1.3,2.45,side);
      float silt = 1. - smoothstep(.055,.21,abs(track));
      loam *= 1. - .51*wheel*silt;
      loam += vec3(.025,.021,.016) * wheel * dry * (1. - smoothstep(.025,.17,abs(track - .23)));
      float ash = 1. - smoothstep(.06,.47, length((p - vec2(${field.ashX}, ${field.ashZ}))
                  * vec2(.82,1.35)) + edge);
      loam = mix(loam,vec3(.016,.014,.013),ash);
    }
    soil = mix(loam,leaf,sprout * growth);
    float straw = smoothstep(50.,54.,p.y) * (1. - smoothstep(118.,119.,p.y))
                * smoothstep(8.4,9.1,across + edge) * (1. - smoothstep(18.8,19.5,across + edge));
    grass = mix(grass, vec3(.157,.127,.09) * max(.24,1. + mottle + .74*fine.b
            + .36*clod.b + .06*lines), straw * smoothstep(-.31,.23,mottle + .08));
  }
`
