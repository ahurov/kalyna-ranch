import { useMemo } from 'react'
import { DataTexture, LinearFilter, RedFormat, type MeshStandardMaterial } from 'three'
import { furniture, partitions, perimeter, spans } from './plan.ts'
import { baseScene } from '../../model/index.ts'
import { sunlight } from '../../model/daylight.ts'
import { useStore } from '../../state/store.ts'
import { Kit } from './kit.ts'
import { shell, lamps } from './shell.ts'
import { rooms } from './rooms.ts'
import { summer } from './summer.ts'

function build() {
  const kit = new Kit()
  shell(kit)
  rooms(kit)
  summer(kit)
  return Array.from(kit.batches, ([finish, batch]) => ({ finish, geometry: batch.geometry() }))
}

// A small floor mask softens the contact with walls, built-ins and furniture.
// Rasterise only the bounds of each footprint, including its falloff.
function floorMask() {
  const scale = 20,
    width = 20 * scale,
    height = 13 * scale
  const pixels = new Uint8Array(width * height)
  function mark(x: number, z: number, w: number, d: number) {
    const reach = 0.45
    const x0 = Math.max(0, Math.floor((x - w / 2 - reach) * scale))
    const x1 = Math.min(width, Math.ceil((x + w / 2 + reach) * scale))
    const z0 = Math.max(0, Math.floor((z - d / 2 - reach) * scale))
    const z1 = Math.min(height, Math.ceil((z + d / 2 + reach) * scale))
    for (let j = z0; j < z1; j++)
      for (let i = x0; i < x1; i++) {
        const u = Math.max(0, Math.abs((i + 0.5) / scale - x) - w / 2)
        const v = Math.max(0, Math.abs((j + 0.5) / scale - z) - d / 2)
        const index = j * width + i
        pixels[index] = Math.max(pixels[index], 255 * Math.max(0, 1 - Math.hypot(u, v) / reach) ** 2)
      }
  }
  for (const [x, z, w, d] of Object.values(furniture)) mark(x, z, w, d)
  for (const run of [...partitions, ...perimeter]) {
    const [axis, k] = run
    for (const [a, b] of spans(run)) {
      if (axis === 'x') mark((a + b) / 2, k, b - a, 0.15)
      else mark(k, (a + b) / 2, 0.15, b - a)
    }
  }
  const map = new DataTexture(pixels, width, height, RedFormat)
  map.magFilter = map.minFilter = LinearFilter
  map.needsUpdate = true
  return map
}

const contacts = floorMask()
const plaster = `
  uniform sampler2D floorMask;
  float fleck(vec2 st) {
    vec3 h = fract(vec3(st.xyx)*vec3(.1031,.103,.0973));
    h += dot(h, h.yzx+33.33);
    return fract((h.x+h.y)*h.z);
  }
  float grainAt(vec2 st){
    vec2 i=floor(st), t=smoothstep(vec2(0.),vec2(1.),fract(st));
    return mix(mix(fleck(i),fleck(i+vec2(1.,0.)),t.x),
               mix(fleck(i+vec2(0.,1.)),fleck(i+vec2(1.)),t.x),t.y);
  }
`

// Use the pendant of the current room only. An unrestricted array of point
// lights would illuminate the other side of each wall and the yard outside.
const points = lamps.map(([x, y, z]) => 'vec3(' + [x, y - 0.08, z].join(',') + ')')
const roomLighting: MeshStandardMaterial['onBeforeCompile'] = (shader) => {
  shader.uniforms.floorMask = { value: contacts }
  shader.fragmentShader =
    plaster +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    vec3 pos = cameraPosition - inverseTransformDirection(normalize(vViewPosition), viewMatrix)*length(vViewPosition);
    vec3 worldN = inverseTransformDirection(normal, viewMatrix);
    vec3 lamp = pos.x > 12. ? ${points[7]} :
      pos.x > 6.7 ? ${points[0]} :
      pos.z < 4.32 ? ${points[6]} :
      pos.z < 7.53 ? (pos.x<3.39 ? ${points[5]} : ${points[4]}) :
      pos.x < 3.39 ? ${points[3]} :
      pos.z > 9.85 ? ${points[2]} : ${points[1]};
    vec3 ray=lamp-pos;
    float r2 = dot(ray,ray);
    float light = (.085+.95*max(dot(normalize(ray),worldN),0.))/(.68+r2);
    float foot = smoothstep(.0,.54,pos.y - (pos.x>12.? .1 : .4));
    float contact=texture2D(floorMask,pos.xz/vec2(20.,13.)).r;
    vec2 st=pos.xz+pos.y*vec2(.69,1.18);
    float grain = .86+.145*grainAt(st*3.)+.085*grainAt(st*16.)+.055*fleck(floor(st*350.));
    if(pos.x<12. && pos.y<.411) {
      // Grain follows the direction of the painted floorboards.
      grain*=.89+.22*grainAt(pos.xz*vec2(1.7,137.));
    }
    if(pos.x>12. && pos.y<.106) {
      // Scuffed concrete with lighter patches of exposed aggregate.
      grain*=.47+.47*grainAt(st*1.7)+.29*grainAt(st*24.)+.28*grainAt(st*79.);
    }
    // Cool, diffuse spill through screened windows follows the outside sky.
    vec3 opening=pos.x>12. ? vec3(pos.x<17.3?16.4:18.2,1.5,9.08) :
      pos.x>6.7 ? vec3(8.39,1.58,6.92) :
      pos.z<4.32 ? vec3(pos.x<3.4?2.02:4.78,1.73,.316) :
      pos.z<7.53 ? vec3(pos.x<3.39?.31:6.47,1.73,5.76) :
      vec3(1.99,1.73,11.45);
    vec3 toWindow=opening-pos;
    float spill=(.35+.75*max(dot(normalize(toWindow),worldN),0.))/(1.+dot(toWindow,toWindow));
    if (pos.z>7.53 && pos.x>3.39 && pos.x<6.7) spill=0.;
    vec3 bounce=vec3(1.,.757,.465)*(.074+1.87*light);
    outgoingLight = grain*(1.-(.13+.52*contact)*(1.-foot))*
       (outgoingLight*(pos.x>12.?.15:.23) + reflectedLight.indirectDiffuse*vec3(.85,1.,1.21)*spill +
        diffuseColor.rgb*bounce);
    #include <opaque_fragment>
  `,
    )
}

export function Interior() {
  const meshes = useMemo(() => build(), [])
  const dateTime = useStore((s) => s.dateTime)
  const sun = sunlight(dateTime, baseScene.site.northAngle).direction[1]
  const daylight = Math.min(1, Math.max(0, (sun + 0.12) * 5))
  return (
    <group name="interiors" userData={{ approx: true }}>
      {meshes.map(({ geometry, finish }) => {
        const bulb = finish === 'windowCap'
        const curtain = finish === 'sheer'
        const window = finish === 'glass'
        return (
          <mesh key={finish} geometry={geometry} receiveShadow castShadow={!curtain && !bulb}>
            {bulb || window || curtain ? (
              <meshStandardMaterial
                vertexColors
                transparent={curtain}
                opacity={curtain ? 0.49 : 1}
                depthWrite={!curtain}
                emissive={bulb ? '#ffda98' : '#cde2ff'}
                emissiveIntensity={bulb ? 3 : daylight * (curtain ? 0.1 : 0.4)}
              />
            ) : (
              <meshStandardMaterial
                vertexColors
                roughness={finish === 'painted' ? 0.5 : finish === 'metal' ? 0.37 : 0.84}
                onBeforeCompile={roomLighting}
              />
            )}
          </mesh>
        )
      })}
    </group>
  )
}
