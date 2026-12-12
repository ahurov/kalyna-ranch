// North-up cadastral and satellite screenshots put the service road at
// about 5° to east-west and the frontage at about 3°. Both are estimates.
export const roadSkew = -0.035
export const laneZ = (x: number, z: number) => z - roadSkew * x

// Approximate land cover from the three aerial views and IMG_3799.
// These offsets describe visible cultivation, separate from parcel data.
const surroundings = {
  approx: true,
  rearTrack: 128,
  driveX: -133.0,
  eastRoadX: -367,
  eastRoadSlope: 0.47,
}

export const landscape = /* glsl */ `
  {
    float v = p.y - (${roadSkew}) * p.x;
    // IMG_3773 at 45 s. A layer of collapsed straw and old leaves shows
    // between the tufts along the fence and under the shed trees.
    float verge = min(min(-9.5 - p.x, p.x + 21.), min(p.y + 16., 3. - p.y));
    float thatch = smoothstep(0., 2., verge + edge + .6 * macro.g);
    vec3 stubble = mix(shade, vec3(.108,.076,.038), .46 + .32 * clod.g);
    grass = mix(grass, stubble * (1. + .6 * fine.b + .38 * clod.b + .52 * mottle),
                thatch * (.72 + .24 * fine.g));
    vec2 broadUV = mat2(.92,.39,-.39,.92) * p / 219.;
    vec2 dxUV = dFdx(broadUV), dyUV = dFdy(broadUV);
    float pixel = fwidth(p.x) + .15 * fwidth(p.y);
    float fieldX = p.x - .132 * (p.y - 45.);
    if (v > 110. || (v > 28. && (fieldX < -13. || fieldX > 18.)) ||
        (p.x < -90. && v > -23.)) {
      // Rotate the broad patches away from the 47 m grass texture.
      float patchiness = textureGrad(grain, broadUV, dxUV, dyUV).g - .5;
      float dry = smoothstep(-.26,.29,patchiness + .48 * macro.g + .21 * clod.g);
      vec3 stems = mix(vec3(.265,.195,.102),tip,.36) *
                   max(.4,1. + .57 * mottle + .46 * clod.b + .25 * macro.a);
      vec3 hay = mix(grass,stems,.35 + .52 * dry);
      float east = p.x - (${surroundings.eastRoadX.toFixed(1)} + ${surroundings.eastRoadSlope} * p.y);
      // The rear trail rises at the farmyard, then bends into the diagonal side road.
      float rear = ${surroundings.rearTrack.toFixed(1)} + 9. * smoothstep(42.,122.,-p.x)
                 + 13. * smoothstep(6.,37.,35.-east) + 1.25 * sin(.041*p.x)
                 + 1.6 * patchiness + .59 * macro.g;
      float head = rear - v;
      float rough = .64 * macro.g + .32 * clod.g + .21 * edge;
      if (head > 1. && v > 28.) {
        float u = fieldX + rough;
        // Rough hay east of the seedlings, with a darker uncut margin
        // close to the line of trees beside the neighbouring farmyard.
        float margin = min(-14.4-u,u+98.);
        float cut = smoothstep(0.,3.,margin) * smoothstep(32.,40.,v + rough)
                  * smoothstep(3.,11.,head);
        grass = mix(grass,hay,cut * (.96 - .47*smoothstep(54.,80.,-u + 8.*patchiness)));

        // The western plots change direction near the tree wedge. Across
        // the farmyard the narrow allotments lean towards the side road.
        bool west = u > 19.;
        float crossPlot = west ? p.x - .073*(p.y-45.) : -p.x + .275*(p.y-45.);
        float side = crossPlot + rough + 1.9*patchiness;
        if ((west && side < 203.) || (!west && side > 142. && east > 10.)) {
          float end = west ? 42. + .135*side : 37. + .049*side;
          float start = west ? 19. : 142.;
          float section = max(0.,side-start);
          // Unequal widths and staggered cultivated ends leave grass
          // around the fruit trees and along the rear headland.
          float div = section / (west ? 24. : 16.) + .23*sin(.15*section);
          float id = floor(div);
          float tone = fract(.31*id*id + .17*id + (west ? .65 : .23));
          float pass = crossPlot + .64*patchiness + .24*macro.g;
          float rowsVisible = 1. - smoothstep(.12,.46,pixel);
          float drillMark = cos(9.1*pass) * rowsVisible;
          float rut = abs(abs(mod(pass,6.3)-3.15)-.81);
          float wheel = (1.-smoothstep(.09,.28,rut)) * (1.-smoothstep(.19,.91,pixel));
          vec3 fallow = vec3(.112,.084,.061) * max(.4,1. + .78*mottle + .24*clod.a);
          vec3 strip = mix(fallow,hay,smoothstep(.09,.85,tone));
          if (west && id < .5) strip = mix(grass,tip,.32 + .26*dry);
          strip *= 1. + .063*drillMark - .13*wheel + .32*patchiness;
          float rim = min(fract(div),1.-fract(div));
          float cover = smoothstep(.006,.048,rim) * smoothstep(start,start+2.,side)
                      * smoothstep(0.,2.,v-end+12.*tone+rough)
                      * smoothstep(2.,4.,head-6.*tone+rough);
          cover *= west ? smoothstep(19.,20.,u)*(1.-smoothstep(165.,202.,side))
                        : smoothstep(10.,14.,east);
          grass = mix(grass,strip,cover);
        }
      }
      // Open, mottled pasture extends from the trail to the northern horizon.
      vec3 meadow = mix(hay,shade,.23 + .12*dry) * (1. + .54*patchiness);
      grass = mix(grass,meadow,smoothstep(-8.,6.,-head + rough));
      // Paired wheel marks with a grass crown. The driveway slips between
      // the two roofs and curves west of the long shed to meet the trail.
      float drive = p.x - (${surroundings.driveX.toFixed(1)}) - 3.1*smoothstep(-7.,22.,p.y)
                  - 11.5*smoothstep(21.,82.,p.y)
                  - 4.1*smoothstep(90.,96.,p.y) + .39*sin(.19*p.y);
      float trail = max(abs(head),max(p.x-183.,-east));
      float driveway = max(abs(drive),max(-head,-21.-v));
      float distanceToTrack = min(min(trail,driveway),abs(east)) + .33*rough;
      float tread = 1.-smoothstep(.13,.45,abs(distanceToTrack-.79));
      float gravel = 1.-smoothstep(1.31,2.16,distanceToTrack);
      float traffic = 1.-smoothstep(1.3,3.1,min(driveway,abs(east)));
      vec3 trackSoil = vec3(.205,.165,.121) * max(.48,1. + .72*mottle + .31*clod.a);
      grass = mix(grass,trackSoil,gravel*(.31 + .29*traffic + .39*tread));
    }
    // Dark, sheltered forest floor on the other side of the motorway.
    grass *= 1. - .61 * smoothstep(58., 80., -v);
  }
`
