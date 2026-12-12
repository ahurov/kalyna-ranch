import { useEffect, useMemo } from 'react'
import { Color, type MeshStandardMaterial } from 'three'
import type { Season } from '../model/daylight.ts'
import type { Site as SiteModel } from '../model/index.ts'
import { groundGrain, groundMesh } from './terrain/ground.ts'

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
  vec3 base = mix(mix(earth, soil, tilled), grass, lawn);
  vec3 asphalt = vec3(.108,.107,.105) * (1. + .37 * mottle + .15 * clod.a);
  diffuseColor.rgb = mix(base, asphalt, road)
    * max(.28, 1. + .72 * fleck + .28 * fine.g + .21 * clod.r);
  float damp = dirt * (1. - road) * (1. - smoothstep(-.23,.02,mottle));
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
  roughnessFactor = .96 - .52 * damp - .11 * road;
`

export function Site({ site, season }: { site: SiteModel; season: Season }) {
  const geometry = useMemo(() => groundMesh(site), [site])
  const grain = useMemo(() => groundGrain(), [])
  useEffect(() => () => grain.dispose(), [grain])
  useEffect(() => () => geometry.dispose(), [geometry])

  const compile: MeshStandardMaterial['onBeforeCompile'] = (shader) => {
    const [shade, tip, crop] = palette[season]
    Object.assign(shader.uniforms, {
      grain: { value: grain },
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
      'uniform sampler2D grain; uniform vec3 shade, tip, crop;\n' +
      shader.fragmentShader
        .replace('#include <map_fragment>', surface)
        .replace('#include <normal_fragment_maps>', bump)
  }

  return (
    <mesh name="terrain" geometry={geometry} receiveShadow>
      <meshStandardMaterial key={season} onBeforeCompile={compile} />
    </mesh>
  )
}
