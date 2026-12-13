import { frontage, lane } from './frontage.ts'
import { roadSkew } from './context.ts'

export const laneSurface = /* glsl */ `
  vec3 asphalt = vec3(.189,.177,.167);
  float laneY = p.y - (${roadSkew}) * p.x - (${lane.center});
  float lanePixel = max(fwidth(p.x), fwidth(laneY));
  if (laneY > -4. && laneY < 7.) {
    float shoulder = abs(laneY) - ${lane.halfWidth};
    float brokenEdge = shoulder + .32 * macro.g + .64 * edge + .09 * clod.a;
    float grit = smoothstep(-.15, .09, brokenEdge + .27 * clod.g);
    float fringe = 1. - smoothstep(.05, .31, brokenEdge + .29 * clod.g);
    float spread = smoothstep(.1, 2.2, ${frontage.gateZ} - p.y);
    float apronSide = min(p.x - 5.85 + 2.45 * spread, 9.95 + .85 * spread - p.x);
    float apron = smoothstep(-.26,.19, min(apronSide, ${frontage.gateZ} - .14 - p.y) + .91 * edge)
                * smoothstep(-.12,.12,brokenEdge);

    // 446–453 s. Two widening bands of fretted asphalt opposite the bench.
    // Across the drive mouth the older pavement breaks into finer cracks.
    float wearSpot = 1. - smoothstep(.48, 1.49,
      length(vec2(.32 * (p.x - 2.55), laneY + .18)) + .81 * edge);
    float scuff = 1. - smoothstep(.06,.39,
      length(vec2(.22 * (p.x - 6.6), laneY - 1.04)) + .53 * edge);
    float tracks = 1. - smoothstep(.04, .52, abs(abs(laneY + .32 * macro.g) - .82));
    float damage = (.17 + .16 * tracks) * wearSpot + .18 * grit + .17 * scuff;
    float binder = -.61 * clod.g + .38 * macro.g - .48 * fine.g + damage;
    float pit = smoothstep(.26,.43,binder + .20 * clod.a + .14 * fine.a);
    float crack = abs(fine.g + .38 * clod.g - .13 * macro.g + .04 * fine.a);
    float split = (1. - smoothstep(.002,.016,crack)) * (1. - smoothstep(.008,.055,lanePixel));
    split *= smoothstep(-.03,.18,binder + apron * .28);
    vec3 paving = asphalt * max(.19, 1. + .31 * mottle + .14 * clod.a + .15 * fine.a
                  - .54 * pit - .58 * split - .068 * tracks - .085 * scuff);
    vec3 gravel = mix(vec3(.109,.098,.073), vec3(.178,.164,.153), apron)
                * max(.27, 1. + .41 * mottle + .49 * clod.a + .22 * fine.a - .64 * split - .27 * pit);
    // Broken mossy strip at the foot of the gate, where sweepings collect.
    float lip = smoothstep(.08, .28, apronSide) *
      (1. - smoothstep(.035, .38, abs(p.y - (${frontage.gateZ})) + .29 * edge));
    gravel = mix(gravel, vec3(.056,.076,.022), lip * (.61 + mottle));
    asphalt = mix(paving, gravel, max(grit,apron));
    road = max(fringe, apron);
    // The verge stays greener than the lawn on either side of the drive.
    float verge = smoothstep(1.45, 1.96, laneY + .4 * edge)
      * (1. - smoothstep(4.15, 5.6, laneY + .6 * edge));
    base = mix(base, grass * vec3(.68, 1.14, .61), verge * (.78 + .28 * mottle));
    clod.a -= road * (.34 * pit + .19 * split);
  }
`
