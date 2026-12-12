import { DoubleSide, type BufferGeometry } from 'three'

// A grazing highlight and screen-space hatching keep thin wire runs legible at a distance.
const ghostVertex = /* glsl */ `
  varying vec3 viewDir, viewNormal;
  void main() {
    vec4 eye = modelViewMatrix * vec4(position, 1.);
    viewDir = -eye.xyz;
    viewNormal = normalMatrix * normal;
    gl_Position = projectionMatrix * eye;
  }
`
const ghostFragment = /* glsl */ `
  varying vec3 viewDir, viewNormal;
  void main() {
    float rim = 1. - abs(dot(normalize(viewDir), normalize(viewNormal)));
    float stripe = smoothstep(.46, .97, cos(.48 * (gl_FragCoord.x + gl_FragCoord.y)));
    gl_FragColor = vec4(1.1, .155, .085, .115 + .26 * rim * rim + .19 * stripe);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function RemovalGhost({ geometry }: { geometry: BufferGeometry }) {
  return (
    <mesh geometry={geometry}>
      <shaderMaterial
        vertexShader={ghostVertex}
        fragmentShader={ghostFragment}
        transparent
        forceSinglePass
        depthWrite={false}
        side={DoubleSide}
      />
    </mesh>
  )
}
