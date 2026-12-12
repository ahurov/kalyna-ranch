import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { BackSide, Color, MathUtils, Object3D, Vector3 } from 'three'
import type { FogExp2 } from 'three'
import type { DirectionalLight } from 'three'
import { sunlight } from '../model/daylight.ts'
import { baseScene } from '../model/index.ts'
import { useStore } from '../state/store.ts'

const skyVertex = `
  varying vec3 ray;
  void main() {
    ray = position;
    vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
    gl_Position = clip.xyww;
  }
`

// Project cloud noise onto a high, nearly flat layer. The sky stays fixed when flying.
const skyFragment = `
  uniform vec3 sun, zenith, horizon, glow;
  uniform float day;
  varying vec3 ray;

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * .1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x),
               mix(hash(i + vec2(0.,1.)), hash(i + 1.), f.x), f.y);
  }
  float clouds(vec2 p) {
    float v = 0., a = .5;
    for (int i = 0; i < 6; i++) {
      v += a * noise(p);
      p = mat2(1.60, 1.24, -1.24, 1.60) * p + 16.;
      a *= .5;
    }
    return v;
  }
  void main() {
    vec3 d = normalize(ray);
    float y = max(0., d.y);
    float mu = max(0., dot(d, sun));
    vec3 sky = mix(horizon, zenith, smoothstep(0., 1., pow(y, .48)));
    vec2 uv = d.xz * vec2(1.45, 2.1) / (y + .09);
    float n = clouds(uv);
    float cover = smoothstep(.39, .72, n) * smoothstep(.01, .21, y);
    vec3 cloud = mix(horizon * .72, glow, .52 + .4 * mu - .4 * n);
    sky = mix(sky, cloud, cover * .87);
    sky += glow * (.19 * pow(mu, 7.) + .64 * pow(mu, 90.) + .8 * pow(mu, 1650.)) * day;
    sky = mix(sky, vec3(1.), smoothstep(.99994, .99998, mu) * day);
    gl_FragColor = vec4(sky, 1.);
    #include <colorspace_fragment>
  }
`

export function Daylight() {
  const dateTime = useStore((s) => s.dateTime)
  const mode = useStore((s) => s.mode)
  const preset = useStore((s) => s.preset)
  const layers = useStore((s) => s.layers)
  const light = useRef<DirectionalLight>(null)
  const target = useMemo(() => {
    const object = new Object3D()
    object.position.set(1, 0, 12)
    return object
  }, [])

  const { direction } = sunlight(dateTime, baseScene.site.northAngle)
  const sun = new Vector3(...direction)
  const day = MathUtils.smoothstep(sun.y, -0.16, 0.025)
  const high = MathUtils.smoothstep(sun.y, 0, 0.5)
  const dim = mode === 'utilities' ? 0.48 : 1
  const skyColor = (night: string, low: string, noon: string) =>
    new Color(night).lerp(new Color(low).lerp(new Color(noon), high), day).multiplyScalar(dim)
  const horizon = skyColor('#333e59', '#f9d9b4', '#e4ecf2')
  const zenith = skyColor('#12192f', '#7794b4', '#5188b7')
  const glow = skyColor('#5b7099', '#ffdfb3', '#ffffff')
  const uniforms = {
    sun: { value: sun },
    day: { value: day * dim },
    horizon: { value: horizon },
    zenith: { value: zenith },
    glow: { value: glow },
  }
  const fog = useRef<FogExp2>(null)
  useFrame(({ camera }) => {
    if (fog.current) fog.current.density = 0.0064 / (1 + Math.max(0, camera.position.y - 10) * 0.022)
  })
  // None of the shadow casters move on camera flights.
  useLayoutEffect(() => {
    if (light.current) light.current.shadow.needsUpdate = true
  }, [dateTime, mode, preset, layers])

  return (
    <>
      <fogExp2 ref={fog} attach="fog" args={['#e4ecf2', 0.0064]} color={horizon} />
      <mesh name="sky" frustumCulled={false} renderOrder={1000} raycast={() => null}>
        <sphereGeometry args={[1, 40, 24]} />
        <shaderMaterial
          side={BackSide}
          vertexShader={skyVertex}
          fragmentShader={skyFragment}
          uniforms={uniforms}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <hemisphereLight
        color={new Color('#cadcff').lerp(new Color('#e1efff'), high)}
        groundColor="#b19c84"
        intensity={(0.24 + day * (1.74 + 1.28 * (1 - MathUtils.smoothstep(sun.y, 0, 0.16)))) * dim}
      />
      <primitive object={target} />
      <directionalLight
        ref={light}
        target={target}
        castShadow
        position={sun.clone().multiplyScalar(82).add(target.position)}
        color={new Color('#ffb66d').lerp(new Color('#fff3da'), Math.sqrt(high))}
        intensity={dim * MathUtils.smoothstep(sun.y, -0.01, 0.12) * (2.1 + high * 0.95)}
        shadow-mapSize={[3072, 3072]}
        shadow-autoUpdate={false}
        shadow-camera-left={-38}
        shadow-camera-right={38}
        shadow-camera-bottom={-38}
        shadow-camera-top={38}
        shadow-camera-near={15}
        shadow-camera-far={150}
        shadow-bias={-0.00012}
        shadow-normalBias={0.024}
        shadow-radius={2.1}
      />
    </>
  )
}
