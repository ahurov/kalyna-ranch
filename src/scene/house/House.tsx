import { useFrame } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { CubeCamera, DoubleSide, WebGLCubeRenderTarget } from 'three'
import type { Mesh, MeshStandardMaterial } from 'three'
import { trimFinishes } from '../../model/trim.ts'
import { useEffectiveDesign, useStore } from '../../state/store.ts'
import { baseScene, type Building } from '../../model/index.ts'
import { Builder, type Finish } from './batch.ts'
import { mainWalls, veranda } from './facade.ts'
import { masonry } from './masonry.ts'
import { houseRoof, leanTo } from './roof.ts'
import { Threshold } from '../interior/Threshold.tsx'
import { interior } from '../interior/plan.ts'
import { entry } from './entry.ts'

// Sample the cube directly. Glass stays smooth while parallax between the
// reflection and the gathered fabric behind the sash follows the viewer.
const paneVertex = `
  varying vec3 incident, outward;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.);
    incident = world.xyz - cameraPosition;
    outward = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const paneFragment = `
  uniform samplerCube courtyard;
  varying vec3 incident, outward;
  void main() {
    vec3 ray = normalize(incident);
    vec3 n = normalize(outward);
    float grazing = 1. - clamp(dot(-ray, n), 0., 1.);
    // Four air/glass boundaries in a sealed double glazing unit.
    float fresnel = .145 + .855 * pow(grazing, 5.);
    vec3 reflected = textureCube(courtyard, reflect(ray, n)).rgb;
    gl_FragColor = vec4(reflected, fresnel);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

/** Sample the courtyard and garden once per lighting/design change. */
function Glazing() {
  const sky = useStore((s) => s.sky)
  const dateTime = useStore((s) => s.dateTime)
  const { preset, removed, trim, matchVeranda } = useEffectiveDesign()
  const mode = useStore((s) => s.mode)
  const layers = useStore((s) => s.layers)
  const dirty = useRef(true)
  const camera = useMemo(() => {
    const probe = new CubeCamera(0.15, 460, new WebGLCubeRenderTarget(128))
    probe.position.set(6.95, 1.8, -1.2)
    return probe
  }, [])
  useEffect(() => () => camera.renderTarget.dispose(), [camera])
  useLayoutEffect(() => {
    dirty.current = true
  }, [dateTime, sky, preset, mode, layers, trim, matchVeranda, removed])
  useFrame(({ gl, scene }) => {
    if (!dirty.current || !layers.model) return
    const pane = scene.getObjectByName('house-glass') as Mesh
    if (!pane) return
    const visible = pane.visible
    pane.visible = false
    try {
      camera.update(gl, scene)
      dirty.current = false
    } finally {
      pane.visible = visible
    }
  }, 0.75)
  return (
    <shaderMaterial
      uniforms={{ courtyard: { value: camera.renderTarget.texture } }}
      vertexShader={paneVertex}
      fragmentShader={paneFragment}
      transparent
      depthWrite={false}
    />
  )
}

// IMG_3743–46. The veranda lamp moves behind the curtain as the observer
// crosses the yard. Estimate its position inside the room and scatter its
// light through the folds, leaving the frame and glass in front of it.
const verandaLamp: MeshStandardMaterial['onBeforeCompile'] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    `#include <emissivemap_fragment>
    vec3 lamp = (viewMatrix * vec4(8.04, 2.12, 7.33, 1.)).xyz;
    vec3 toLamp = lamp + vViewPosition;
    float alignment = clamp(dot(normalize(toLamp), -normalize(vViewPosition)), 0., 1.);
    float bulb = 2.8 * pow(alignment, 545.) + .53 * pow(alignment, 43.);
    totalEmissiveRadiance += vec3(1., .94, .65) * (bulb + .036 / (.4 + dot(toLamp, toLamp)));
    `,
  )
}

function Surface({ finish, tint = '#ffffff' }: { finish: Finish; tint?: string }) {
  const maps = masonry()
  switch (finish) {
    case 'brick':
    case 'windowPaint':
    case 'windowReturn':
    case 'verandaPaint':
    case 'painted':
      return (
        <meshStandardMaterial
          vertexColors
          roughness={0.94}
          color={tint}
          map={finish === 'brick' ? maps.brick : maps.painted}
          bumpMap={maps.bump}
          bumpScale={finish === 'brick' ? 0.008 : 0.005}
        />
      )
    case 'stone':
    case 'slate':
      return (
        <meshStandardMaterial
          vertexColors
          roughness={0.91}
          map={maps.stone}
          bumpMap={maps.stone}
          bumpScale={0.002}
          side={DoubleSide}
        />
      )
    case 'glass':
      return <Glazing />
    case 'sheer':
      return <meshStandardMaterial vertexColors roughness={0.98} onBeforeCompile={verandaLamp} />
    case 'metal':
      return <meshStandardMaterial vertexColors roughness={0.49} metalness={0.24} />
    case 'windowCap':
    case 'windowBase':
    case 'trim':
      return <meshStandardMaterial color={tint} vertexColors roughness={0.74} />
  }
}

export function House({ buildings }: { buildings: Building[] }) {
  const { trim, matchVeranda } = useEffectiveDesign()
  const { face, recess } = trimFinishes[trim]
  const paints: Partial<Record<Finish, string | null>> = {
    windowPaint: face,
    windowReturn: recess,
    windowCap: face,
    windowBase: recess,
    verandaPaint: matchVeranda ? face : trimFinishes.blue.face,
  }
  const house = buildings.find((b) => b.id === 'house')
  const annex = buildings.find((b) => b.id === 'annex')
  const porch = buildings.find((b) => b.id === 'porch')
  const meshes = useMemo(() => {
    const model = new Builder()
    const leaf = new Builder()
    const eave = (house?.height ?? 2.7) + baseScene.site.floorLevel
    if (house) {
      mainWalls(model, house.parts[0], eave)
      if (house.roof) houseRoof(model, house.parts[0], eave, house.roof.rise, house.roof.overhang)
    }
    if (annex) {
      const rect = annex.parts[0]
      const door = porch ? porch.parts[0].z + porch.parts[0].d / 2 : rect.z + 2.07
      veranda(model, rect, annex.height, door)
      leanTo(model, rect, annex.height, eave - 0.03)
      entry(model, leaf, rect, door, porch)
    }
    const geometry = (builder: Builder) =>
      Array.from(builder.batches, ([finish, batch]) => ({ finish, geometry: batch.geometry() }))
    return { body: geometry(model), leaf: geometry(leaf) }
  }, [house, annex, porch])
  return (
    <group name="house" userData={{ approx: true }}>
      <Threshold x={9.31} z={interior.verandaDoor} sign={1}>
        {meshes.leaf.map(({ finish, geometry }) => (
          <mesh key={finish} geometry={geometry} castShadow receiveShadow>
            <Surface finish={finish} />
          </mesh>
        ))}
      </Threshold>
      {meshes.body.map(({ finish, geometry }) => (
        <mesh
          key={finish}
          name={`house-${finish}`}
          userData={finish in paints ? { editId: 'trim' } : {}}
          geometry={geometry}
          castShadow={finish !== 'glass'}
          receiveShadow
        >
          {paints[finish] === null ? (
            <Surface key="brick" finish="brick" />
          ) : (
            <Surface finish={finish} tint={paints[finish] ?? undefined} />
          )}
        </mesh>
      ))}
    </group>
  )
}
