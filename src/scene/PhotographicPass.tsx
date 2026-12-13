import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  DepthTexture,
  HalfFloatType,
  RedFormat,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from 'three'
import type { WebGLRenderer } from 'three'
import { useStore } from '../state/store.ts'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`

const occlusionShader = `
  varying vec2 vUv;
  uniform sampler2D depthMap;
  uniform vec2 pixel;
  uniform vec3 lens;

  float distanceAt(vec2 uv) {
    float raw = texture2D(depthMap, uv).r;
    return lens.x * lens.y / (lens.y + raw * (lens.x - lens.y));
  }

  // Compare opposite slopes to detect concave corners. A flat surface,
  // including sloping terrain, contributes almost no occlusion.
  float slope(float delta, float width) {
    return delta * inversesqrt(width * width + delta * delta);
  }
  float contact(float distance) {
    if (distance > 45.) return 1.;
    float occ = 0.;
    float irregularity = 0.;
    float stepSize = distance / lens.z;
    float r = clamp(.49 / stepSize, 5., 50.);
    vec2 axis = vec2(1., 0.);
    for (int i = 0; i < 8; i++) {
      float radius = 1. + r * pow((float(i) + .5) / 8., 2.);
      float a = distance - distanceAt(vUv + axis * radius * pixel);
      float b = distance - distanceAt(vUv - axis * radius * pixel);
      float width = radius * stepSize;
      if (i < 2) irregularity = max(irregularity, abs(a + b) / (.055 + 3. * width));
      float valley = slope(a, width) + slope(b, width) - .085;
      occ += max(0., valley) * (1. - smoothstep(.27, .94, max(a, b)));
      axis = mat2(.362, .932, -.932, .362) * axis;
    }
    // A thin grass blade can be well in front of its surrounding pixels.
    // Limit the apparent depth of these tiny, isolated depressions.
    float weight = 1. - .55 * smoothstep(.44, 2.6, irregularity);
    return 1. - weight * min(.59, occ * .153) * (1. - smoothstep(18., 45., distance));
  }

  void main() {
    gl_FragColor = vec4(contact(distanceAt(vUv)), 0., 0., 1.);
  }
`

// Filter the single-channel shadows separately. One resolved depth sample
// can fall between slats or leaves even when the colour covers multiple samples.
const fragmentShader = `
  varying vec2 vUv;
  uniform sampler2D picture, occlusion;
  uniform vec2 pixel;
  uniform float cloud;

  void main() {
    vec3 color = texture2D(picture, vUv).rgb;
    vec2 s = pixel * .78;
    vec3 blur = texture2D(picture, vUv + s).rgb + texture2D(picture, vUv - s).rgb
              + texture2D(picture, vUv + vec2(s.x, -s.y)).rgb
              + texture2D(picture, vUv + vec2(-s.x, s.y)).rgb;
    color = mix(color, blur * .25, .51);
    vec2 d = pixel * 1.17;
    float shadow = texture2D(occlusion, vUv).r * .23;
    shadow += .1925 * (texture2D(occlusion, vUv + d).r + texture2D(occlusion, vUv - d).r +
                       texture2D(occlusion, vUv + vec2(-d.x, d.y)).r +
                       texture2D(occlusion, vUv + vec2(d.x, -d.y)).r);
    color *= shadow;
    float luminance = dot(color, vec3(.2126, .7152, .0722));
    // Bring out timber and foliage in open shade without lifting deep blacks.
    color *= 1. + .22 * (1. - smoothstep(.025, .31, luminance));
    color = mix(vec3(dot(color, vec3(.2126, .7152, .0722))), color, .92 - cloud * .12);
    color *= mix(vec3(1.), vec3(.99, .995, 1.025), cloud);
    // A little cool skylight in the shadows, with gradual lens falloff.
    color += vec3(.005, .007, .011) * (1. - smoothstep(.0, .35, luminance));
    color *= 1.05 - .26 * dot(vUv - .5, vUv - .5);
    gl_FragColor = vec4(color, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function makePass(gl: WebGLRenderer) {
  // Not all WebGL2 devices can resolve multisampled floating point colour
  // and depth at the same sample count.
  const ctx = gl.getContext() as WebGL2RenderingContext
  const counts = (format: number): Int32Array =>
    ctx.getInternalformatParameter(ctx.RENDERBUFFER, format, ctx.SAMPLES)
  const color = counts(ctx.RGBA16F)
  const depth = counts(ctx.DEPTH_COMPONENT24)
  const samples = [4, 2].find((n) => color.includes(n) && depth.includes(n)) ?? 0
  const target = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    depthTexture: new DepthTexture(1, 1),
    samples,
  })
  const shadows = new WebGLRenderTarget(1, 1, { format: RedFormat, depthBuffer: false })
  const uniforms = {
    cloud: {
      get value() {
        return Number(useStore.getState().sky === 'overcast')
      },
    },
    picture: { value: target.texture },
    occlusion: { value: shadows.texture },
    depthMap: { value: target.depthTexture },
    pixel: { value: new Vector2() },
    lens: { value: new Vector3() },
  }
  const settings = { vertexShader, uniforms, depthTest: false, depthWrite: false }
  const occlude = new FullScreenQuad(
    new ShaderMaterial({ ...settings, fragmentShader: occlusionShader }),
  )
  const screen = new FullScreenQuad(new ShaderMaterial({ ...settings, fragmentShader }))
  return { target, shadows, uniforms, screen, occlude }
}

export function PhotographicPass() {
  const gl = useThree((s) => s.gl)
  const pass = useMemo(() => (gl.extensions.has('EXT_color_buffer_float') ? makePass(gl) : null), [gl])
  useEffect(
    () => () => {
      pass?.screen.dispose()
      pass?.screen.material.dispose()
      pass?.occlude.material.dispose()
      pass?.shadows.dispose()
      pass?.target.dispose()
    },
    [pass],
  )

  useFrame(({ scene, camera }) => {
    if (!pass) {
      gl.render(scene, camera)
      return
    }
    const { target, shadows, uniforms, screen, occlude } = pass
    // Limit supersampling on Retina screens. Keep native CSS resolution
    // for full-size comparisons and reserve MSAA for the most visible edges.
    const { width: w, height: h } = gl.domElement
    const scale = Math.min(1, Math.max(1 / gl.getPixelRatio(), Math.sqrt(2_800_000 / (w * h))))
    const width = Math.round(w * scale),
      height = Math.round(h * scale)
    target.setSize(width, height)
    shadows.setSize(width, height)
    uniforms.pixel.value.set(1 / width, 1 / height)
    uniforms.lens.value.set(camera.near, camera.far, (height * camera.projectionMatrix.elements[5]) / 2)
    gl.setRenderTarget(target)
    gl.render(scene, camera)
    gl.setRenderTarget(shadows)
    occlude.render(gl)
    gl.setRenderTarget(null)
    screen.render(gl)
  }, 1)
  return null
}
