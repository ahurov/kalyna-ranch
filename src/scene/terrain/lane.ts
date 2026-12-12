import { frontage } from './frontage.ts'
import { roadSkew } from './context.ts'

// The 6 m cambered strip includes both shoulders. Estimate the narrower
// surviving asphalt from photos 165–167 and the opening of IMG_3773.
const lane = { center: -22.1, halfWidth: 2.2, approx: true }

export const laneSurface = /* glsl */ `
  vec3 asphalt = vec3(.161,.15,.14);
  float laneY = p.y - (${roadSkew}) * p.x - (${lane.center});
  float lanePixel = max(fwidth(p.x), fwidth(laneY));
  if (laneY > -4. && laneY < 7.) {
    float shoulder = abs(laneY) - ${lane.halfWidth.toFixed(1)};
    float brokenEdge = shoulder + .47 * macro.g + .65 * edge + .06 * clod.a;
    float grit = smoothstep(-.29, .07, brokenEdge + .25 * clod.g);
    float fringe = 1. - smoothstep(.18, .59, brokenEdge + .29 * clod.g);
    float spread = smoothstep(.1, 2.2, ${frontage.gateZ} - p.y);
    float apronSide = min(p.x - 5.85 + 2.45 * spread, 9.95 + .85 * spread - p.x);
    float apron = smoothstep(-.26,.19, min(apronSide, ${frontage.gateZ} - .14 - p.y) + .91 * edge)
                * smoothstep(-.12,.12,brokenEdge);

    // A shallow worn strip across the drive mouth and a cluster of pits
    // out towards the middle opposite the bench (photos 165 and 167).
    float wearSpot = 1. - smoothstep(.32, 1.94,
      length(vec2(.53 * (p.x - 1.6), laneY + .34)) + .84 * edge);
    float scuff = 1. - smoothstep(.06,.39,
      length(vec2(.22 * (p.x - 6.6), laneY - 1.04)) + .53 * edge);
    float damage = .18 * wearSpot + .17 * grit + .29 * scuff;
    float binder = -.48 * clod.g + .51 * macro.g - .28 * fine.g + damage;
    float pit = smoothstep(.26,.42,binder + .31 * clod.a + .16 * fine.a);
    float split = 1. - smoothstep(.003,.028,abs(fine.g + .49 * clod.g - .35 * macro.g));
    split *= (1. - smoothstep(.008,.065,lanePixel)) * smoothstep(-.18,.11,binder);
    float tracks = 1. - smoothstep(.04, .52, abs(abs(laneY + .32 * macro.g) - .82));
    vec3 paving = asphalt * max(.29, 1. + .33 * mottle + .09 * clod.a
                  - .41 * pit - .39 * split - .066 * tracks - .14 * scuff);
    vec3 gravel = mix(vec3(.112,.106,.095), vec3(.177,.169,.156), apron)
                * max(.42, 1. + .41 * mottle + .64 * clod.a + .29 * fine.a);
    // Broken mossy strip at the foot of the gate, where sweepings collect.
    float lip = smoothstep(.08, .28, apronSide) *
      (1. - smoothstep(.035, .38, abs(p.y - (${frontage.gateZ})) + .29 * edge));
    gravel = mix(gravel, vec3(.056,.076,.022), lip * (.61 + mottle));
    asphalt = mix(paving, gravel, max(grit,apron));
    road = max(fringe, apron);
    clod.a -= road * (.34 * pit + .19 * split);
  }
`
