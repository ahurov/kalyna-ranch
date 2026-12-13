import { poultrySurface } from './yard/pen.ts'
import { gardenSoil } from './garden/front.ts'
import { gardenSurface } from './garden/layout.ts'
import { laneSurface } from './terrain/lane.ts'
import { yardSurface } from './terrain/yard.ts'
import { groundContact, contactIndirect } from './terrain/contact.ts'
import { baseScene } from '../model/index.ts'
import { useStore } from '../state/store.ts'
import { useEffect, useMemo } from 'react'
import { Color, ShaderChunk, MeshStandardMaterial } from 'three'
import type { Season } from '../model/daylight.ts'
import type { Fence, Site as SiteModel } from '../model/index.ts'
import { fieldSurface } from './field/layout.ts'
import { landscape } from './terrain/context.ts'
import { groundGrain, groundTiles } from './terrain/ground.ts'

const palette = {
  spring: ['#556535', '#9aab53', '#724f37'],
  summer: ['#435429', '#94a443', '#b3a14d'],
  autumn: ['#575937', '#82804e', '#584233'],
  winter: ['#655b4d', '#a09977', '#514740'],
}

// Keep the renderer’s physical lighting, fog and shadow filtering. Vary
// material coverage at finer scales than the wheel ruts and raised beds.
const surface = /* glsl */ `
  vec2 p = groundXZ;
  vec4 macro = texture2D(grain, p / 47.) - .5;
  vec4 clod = texture2D(grain, mat2(.8,-.6,.6,.8) * p / 8.3) - .5;
  vec4 fine = texture2D(grain, p / 2.03) - .5;
  float fleck = fine.r * .45 + fine.a * .54;
  float mottle = macro.g * .71 + clod.g * .54 + fine.g * .31;
  float edge = clod.g * .52 + fine.g * .43 + fine.r * .16;
  float road = smoothstep(.32,.67, masks.y + .5 * edge);
  float dirt = smoothstep(.11,.83, masks.x + edge + .16 * macro.g);
  float tilled = smoothstep(.21,.77, masks.z + edge);
  float lawn = (1. - dirt) * (1. - tilled);
  float turf = smoothstep(-.25,.28,mottle + .12 * fine.b);
  vec3 grass = mix(shade, tip, turf);
  grass *= max(.25, 1. + .56 * fine.b + .41 * clod.b + .43 * macro.g);
  vec3 earth = mix(vec3(.085,.071,.056), vec3(.173,.159,.137),
                   smoothstep(-.28,.27, mottle + .28 * clod.a));
  float row = sin(15. * (p.x - p.y * .126) + .8 * macro.g);
  float rows = 1. - smoothstep(.08,.42, fwidth(p.x));
  float bank = smoothstep(.18,.82,masks.w + edge);
  vec3 planting = mix(crop, tip, bank * .65);
  vec3 soil = mix(vec3(.063,.043,.032), planting, smoothstep(33.,50.,p.y) + bank);
  soil *= max(.22, 1. + mottle + .24 * masks.w + .6 * clod.a + .13 * rows * row);
  ${gardenSurface}
  ${fieldSurface}
  ${landscape}
  ${yardSurface}
  ${poultrySurface}
  ${gardenSoil}
  // November 3773, 109–150 s and 3803, 70–188 s. Damp brown leaf
  // fragments collect along the approach and in the orchard hollows.
  float orchard = smoothstep(8.,19.,p.y) * (1.-smoothstep(37.,46.,p.y));
  float yard = smoothstep(-16.,-11.,p.y) * (1.-smoothstep(3.,8.,p.y));
  float broken = smoothstep(-.22,.24,.7*clod.g + .45*macro.b + .35*fine.b);
  float debris = lateAutumn * max(yard,orchard) * (1.-smoothstep(13.,23.,abs(p.x)));
  grass = mix(grass, vec3(.084,.061,.045) * (1. + .54*mottle + .53*fine.b),debris*(.15+.59*broken));
  earth *= 1.-.27*debris;
  vec3 base = mix(mix(earth, soil, tilled), grass, lawn);
  ${laneSurface}
  diffuseColor.rgb = mix(base, asphalt, road)
    * max(.28, 1. + .72 * fleck + .28 * fine.g + .21 * clod.r);
  float damp = max(yardWet, dirt * (1. - road) * (1. - smoothstep(-.23,.02,mottle)));
  float relief = (.0032 * fleck + .008 * clod.a + .006 * fine.g
    + .003 * fine.b * lawn) * (1. - .65 * road - .53 * damp);
`

// Reuse filtered grain samples as a height map. The surface gradient
// naturally loses fine detail at distance as the mip level increases.
const bump = /* glsl */ `
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
  float det = dot(dx, r1);
  vec3 grad = dFdx(relief) * r1 + dFdy(relief) * r2;
  normal = normalize(normal - sign(det) * grad / max(abs(det), .000001));
  roughnessFactor = .96 - .52 * damp - .11 * road - .23 * smoothstep(.85, 1., yardWet);
`

// Fade the last fifth of the directional shadow map on the long road
// and open ground. This keeps its rectangular limit out of distant views.
const groundLighting = ShaderChunk.lights_fragment_begin.replace(
  'directionalLightShadow.shadowIntensity,',
  `directionalLightShadow.shadowIntensity *
    (1. - smoothstep(.78, 1., max(abs(vDirectionalShadowCoord[ i ].x * 2. - 1.),
                                    abs(vDirectionalShadowCoord[ i ].y * 2. - 1.)))),`,
)

export function Site({
  site,
  season,
  fences,
  woodpile,
  pen,
  lateAutumn,
}: {
  site: SiteModel
  season: Season
  fences: readonly Fence[]
  woodpile: boolean
  pen: boolean
  lateAutumn: boolean
}) {
  const tiles = useMemo(() => groundTiles(site), [site])
  const contact = useMemo(
    () => groundContact(baseScene.buildings, site, fences, woodpile, pen),
    [site, fences, woodpile, pen],
  )
  useEffect(() => () => contact.dispose(), [contact])
  const grain = useMemo(() => groundGrain(), [])
  useEffect(() => () => grain.dispose(), [grain])
  useEffect(() => () => tiles.forEach((tile) => tile.dispose()), [tiles])

  const material = useMemo(() => {
    const surfaceMaterial = new MeshStandardMaterial()
    surfaceMaterial.onBeforeCompile = (shader) => {
      const [shade, tip, crop] = palette[season]
      Object.assign(shader.uniforms, {
        lateAutumn: { value: Number(lateAutumn) },
        overcast: {
          get value() {
            return Number(useStore.getState().sky === 'overcast')
          },
        },
        grain: { value: grain },
        contactMap: { value: contact },
        shade: { value: new Color(shade) },
        tip: { value: new Color(tip) },
        crop: { value: new Color(crop) },
      })
      const varyings = 'varying vec4 masks; varying vec2 groundXZ;\n'
      shader.vertexShader =
        varyings +
        'attribute vec4 terrain;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nmasks = terrain; groundXZ = position.xz;',
        )
      shader.fragmentShader =
        varyings +
        'uniform sampler2D grain, contactMap; uniform vec3 shade, tip, crop; uniform float overcast, lateAutumn;\n' +
        shader.fragmentShader
          .replace('#include <lights_fragment_begin>', groundLighting)
          .replace('#include <map_fragment>', surface)
          .replace('#include <normal_fragment_maps>', bump)
          .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + contactIndirect)
    }
    return surfaceMaterial
  }, [season, contact, grain, lateAutumn])
  useEffect(() => () => material.dispose(), [material])

  return (
    <group name="terrain">
      {tiles.map((tile) => (
        <mesh key={tile.uuid} geometry={tile} material={material} receiveShadow />
      ))}
    </group>
  )
}
