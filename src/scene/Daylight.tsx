import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { BackSide, Color, MathUtils, Object3D, Vector3 } from 'three'
import type { FogExp2 } from 'three'
import type { DirectionalLight } from 'three'
import { sunlight } from '../model/daylight.ts'
import { baseScene } from '../model/index.ts'
import { useEffectiveDesign, useStore } from '../state/store.ts'

const skyVertex = `
  varying vec3 ray;
  void main() {
    ray = position;
    vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
    gl_Position = clip.xyww;
  }
`

// Two layers at infinity keep the sky fixed when flying.
const skyFragment = `
  uniform vec3 sun, zenith, horizon, glow;
  uniform float day, overcast;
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
    // Compress the cloud deck towards the horizon. Two different wind
    // directions keep the high veil and the lower stratus from lining up.
    vec2 uv = d.xz * vec2(2.25, 3.15) / (y + .11);
    float veil = clouds(.41 * uv.yx + 4.2);
    // The lower grey layer curves away into the distance. Vary its depth
    // to break up the otherwise parallel bands near the field horizon.
    vec2 lower = d.xz * 5.2 / sqrt(y + .19);
    float n = clouds(mix(uv, lower, overcast) + vec2(1.3,-.9) * veil);
    float amount = smoothstep(.43, .71, n + .10 * (veil - .5));
    float cover = smoothstep(.005, .115, y);
    float rim = max(0., amount - smoothstep(.48, .72, n));
    vec3 cloud = mix(horizon * .61, glow, .58 + .48 * mu - .56 * n + .42 * rim);
    vec3 clear = mix(mix(sky, glow, .19 * veil), cloud, amount * .91);
    vec3 deck = mix(zenith, horizon, clamp(.37 + .29 * mu - .35 * y, .0, 1.));
    deck *= clamp(1.13 + 1.16 * (veil - .5) + 1.63 * (.5 - n), .43, 1.89);
    deck += glow * .24 * pow(mu, 4.) * day;
    sky = mix(sky, mix(clear, deck, overcast), cover);
    sky += glow * (.16 * pow(mu, 7.) + .59 * pow(mu, 90.) + 1.8 * pow(mu, 1650.))
         * day * (1. - overcast);
    sky += glow * 6. * smoothstep(.99993, .999985, mu) * day * (1. - overcast);
    gl_FragColor = vec4(sky, 1.);
    #include <colorspace_fragment>
  }
`

export function Daylight() {
  const dateTime = useStore((s) => s.dateTime)
  const cloudy = useStore((s) => s.sky === 'overcast')
  const mode = useStore((s) => s.mode)
  const { preset, removed, trim, matchVeranda } = useEffectiveDesign()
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
  const horizon = cloudy
    ? skyColor('#343b50', '#c6cef0', '#d3ddf6')
    : skyColor('#333e59', '#f9d9b4', '#e4ecf2')
  const zenith = cloudy
    ? skyColor('#20293f', '#94a7ce', '#a0b6da')
    : skyColor('#12192f', '#597da4', '#3269a4')
  const glow = cloudy
    ? skyColor('#535870', '#e9ebfa', '#fefeff')
    : skyColor('#5b7099', '#ffdfb3', '#ffffff')
  const uniforms = {
    sun: { value: sun },
    overcast: { value: Number(cloudy) },
    day: { value: day * dim },
    horizon: { value: horizon },
    zenith: { value: zenith },
    glow: { value: glow },
  }
  const fog = useRef<FogExp2>(null)
  // Keep the same texel grid while walking around the house. Move to the
  // next patch only on longer flights, and widen it for high survey views.
  // Update after CameraRig and before the photographic pass.
  useFrame(({ camera }) => {
    const { x, y, z } = camera.position
    if (fog.current) {
      const elevation = Math.max(0, y - 10)
      fog.current.density = (cloudy ? 0.00128 : 0.00168) / (1 + elevation * 0.005)
    }
    if (!light.current) return
    const shadow = light.current.shadow
    const lens = shadow.camera
    const extent = y > 62 ? 124 : y > 18 ? 74 : 44
    const cx = y > 62 ? 1 : 1 + Math.round((x - 1) / 30) * 30
    const cz = y > 62 ? 20 : 6 + Math.round((z - 6) / 36) * 36
    if (target.position.x === cx && target.position.z === cz && lens.right === extent) return
    target.position.set(cx, 0, cz)
    light.current.position.copy(sun).multiplyScalar(174).add(target.position)
    lens.left = lens.bottom = -extent
    lens.right = lens.top = extent
    lens.updateProjectionMatrix()
    shadow.needsUpdate = true
  }, 0.5)
  useLayoutEffect(() => {
    if (light.current) light.current.shadow.needsUpdate = true
  }, [dateTime, mode, preset, layers, cloudy, removed, trim, matchVeranda])

  return (
    <>
      <fogExp2 ref={fog} attach="fog" args={['#e4ecf2', 0.0036]} color={horizon} />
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
        color={cloudy ? '#e9efff' : new Color('#cadcff').lerp(new Color('#e1efff'), high)}
        groundColor={cloudy ? '#b3acad' : '#b7a084'}
        intensity={
          (0.23 + day * (cloudy ? 3.04 : 1.95 + 1.21 * (1 - MathUtils.smoothstep(sun.y, 0, 0.16)))) * dim
        }
      />
      <primitive object={target} />
      <directionalLight
        name="sun"
        ref={light}
        target={target}
        castShadow
        position={sun.clone().multiplyScalar(174).add(target.position)}
        color={cloudy ? '#f8f7ff' : new Color('#ffb66d').lerp(new Color('#fff3da'), Math.sqrt(high))}
        intensity={dim * MathUtils.smoothstep(sun.y, -0.01, 0.12) * (cloudy ? 0.49 : 2.1 + high * 0.95)}
        shadow-mapSize={[3072, 3072]}
        shadow-autoUpdate={false}
        shadow-camera-near={15}
        shadow-camera-far={340}
        shadow-bias={-0.00005}
        shadow-normalBias={0.024}
        shadow-radius={cloudy ? 7 : 3.1}
      />
    </>
  )
}
