import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { DepthTexture, HalfFloatType, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget } from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Read the resolved samples once, so thin branches, slats and contact shadows
// get the same optical softness. Keep the UI outside this pass.
const fragmentShader = `
  varying vec2 vUv;
  uniform sampler2D picture;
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
    float stepSize = distance / lens.z;
    float r = clamp(.26 / stepSize, 4., 30.);
    vec2 axis = vec2(1., 0.);
    for (int i = 0; i < 8; i++) {
      float radius = 1. + r * pow((float(i) + .5) / 8., 1.6);
      float a = distance - distanceAt(vUv + axis * radius * pixel);
      float b = distance - distanceAt(vUv - axis * radius * pixel);
      float width = radius * stepSize;
      float valley = slope(a, width) + slope(b, width) - .085;
      occ += max(0., valley) * (1. - smoothstep(.19, .62, max(a, b)));
      axis = mat2(.362, .932, -.932, .362) * axis;
    }
    return 1. - min(.53, occ * .114) * (1. - smoothstep(18., 45., distance));
  }

  void main() {
    vec3 color = texture2D(picture, vUv).rgb;
    vec2 s = pixel * .67;
    vec3 blur = texture2D(picture, vUv + s).rgb + texture2D(picture, vUv - s).rgb
              + texture2D(picture, vUv + vec2(s.x, -s.y)).rgb
              + texture2D(picture, vUv + vec2(-s.x, s.y)).rgb;
    color = mix(color, blur * .25, .39);
    color *= contact(distanceAt(vUv));
    float luminance = dot(color, vec3(.2126, .7152, .0722));
    color = mix(vec3(luminance), color, .86);
    // A little cool skylight in the shadows, with gradual lens falloff.
    color += vec3(.005, .007, .011) * (1. - smoothstep(.0, .35, luminance));
    color *= 1.04 - .30 * dot(vUv - .5, vUv - .5);
    gl_FragColor = vec4(color, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function makePass() {
  const target = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    depthTexture: new DepthTexture(1, 1),
    samples: 4,
  })
  const uniforms = {
    picture: { value: target.texture },
    depthMap: { value: target.depthTexture },
    pixel: { value: new Vector2() },
    lens: { value: new Vector3() },
  }
  const material = new ShaderMaterial({
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
  })
  const screen = new FullScreenQuad(material)
  return { target, uniforms, screen, material }
}

export function PhotographicPass() {
  const gl = useThree((s) => s.gl)
  const pass = useMemo(() => (gl.extensions.has('EXT_color_buffer_float') ? makePass() : null), [gl])
  useEffect(
    () => () => {
      pass?.screen.dispose()
      pass?.material.dispose()
      pass?.target.dispose()
    },
    [pass],
  )

  useFrame(({ scene, camera }) => {
    if (!pass) {
      gl.render(scene, camera)
      return
    }
    const { target, uniforms, screen } = pass
    const { width, height } = gl.domElement
    target.setSize(width, height)
    uniforms.pixel.value.set(1 / width, 1 / height)
    uniforms.lens.value.set(camera.near, camera.far, (height * camera.projectionMatrix.elements[5]) / 2)
    gl.setRenderTarget(target)
    gl.render(scene, camera)
    gl.setRenderTarget(null)
    screen.render(gl)
  }, 1)
  return null
}
