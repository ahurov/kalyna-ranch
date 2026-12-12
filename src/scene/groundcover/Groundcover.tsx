import { useEffect, useMemo } from 'react'
import { CanvasTexture, DoubleSide, type MeshLambertMaterial } from 'three'
import type { Season } from '../../model/daylight.ts'
import { baseScene } from '../../model/index.ts'
import { randomStream } from '../random.ts'
import { growGroundcover } from './plants.ts'

// The last tile lies flat under the old fruit trees. Leave holes between
// overlapping scraps so the grass and larger curled leaves show through.
function leafMat(ctx: CanvasRenderingContext2D) {
  const random = randomStream(635)
  for (let i = 0; i < 23; i++) {
    const theta = random() * Math.PI * 2
    const r = 86 * Math.sqrt(random())
    ctx.save()
    ctx.translate(128 + Math.sin(theta) * r, 128 + Math.cos(theta) * r)
    ctx.rotate(random() * Math.PI * 2)
    ctx.scale(0.42 + random() * 0.68, 0.4 + random() * 0.67)
    const tone = 38 + random() * 162
    const ochre = random() ** 4 * 92
    for (const side of [-1, 1]) {
      ctx.fillStyle = `rgb(${ochre},128,${tone + side * 32})`
      ctx.beginPath()
      ctx.moveTo(-20, 0)
      ctx.bezierCurveTo(-19, side * 17, 4, side * 14, 25, 0)
      ctx.fill()
    }
    ctx.restore()
  }
}

// Short pasture, bent couch grass and the taller flowering stems along the fence.
// Leave a narrow gutter around each silhouette so neighbouring plants don't
// appear in its tips as the texture is minified.
function tuftAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  const random = randomStream(8945)
  const detail = randomStream(509)
  for (let i = 0; i < 16; i++) {
    ctx.setTransform(1, 0, 0, -1, 256 * (i % 4), 1024 - 256 * Math.floor(i / 4))
    if (i === 15) {
      leafMat(ctx)
      continue
    }
    const long = i >= 8
    const tilt = random() * 66 - 33
    const centre = 76 + random() * 104
    // Several blades share a root. Let a few long, collapsed strands
    // cross the entire group at ankle level, especially in the short turf.
    const count = (long ? 38 : 66) + (i % 4) * 9
    let root = 0
    for (let j = 0; j < count; j++) {
      if (j % 4 === 0) root = 26 + random() * 204
      const x = root + (random() - 0.5) * 24
      const stalk = i >= 12 && j % 26 === 0
      const down = !stalk && random() < (long ? 0.19 : 0.36)
      const spread = (x - root) * 2 + (random() - 0.5) * (down ? 226 : long ? 126 : 71)
      // Turn stray tips back in instead of cutting them off at the tile border.
      const end = x + spread + tilt
      const tx = end > 242 ? 484 - end : end < 14 ? 28 - end : end
      const height = (84 + random() * 143) * (1 - Math.abs(x - centre) / 252)
      const h = stalk ? 158 + random() * 46 : down ? 12 + random() * 42 : height
      const width = stalk ? 1.6 : down ? 1.4 + random() * 2 : (2 + random() * 3.7) * (long ? 0.68 : 1)
      const bend = down ? 80 + random() * 105 : Math.min(242, h * (0.65 + random() * 1.12))
      const elbow = x + (tx - x) * random() * (down ? 0.84 : long ? 0.67 : 0.43)
      // Encode straw content, bend out of the tuft's plane, and
      // pigment variation in RGB respectively. The ends of live blades
      // can yellow independently of the season's overall colour.
      const straw = stalk || (down && random() < 0.73) || random() < 0.09
      const dry = straw ? (long ? 65 : 140) + random() * 115 : 0
      const tone = 80 + random() * 166
      const curl = (detail() - 0.5) * 248
      const faded = dry || detail() ** 5 * 220
      const pigment = ctx.createLinearGradient(x, 4, tx, h)
      pigment.addColorStop(0, `rgb(${dry},128,${tone * 0.8})`)
      pigment.addColorStop(0.65, `rgb(${dry},${128 + curl * 0.74},${tone})`)
      pigment.addColorStop(1, `rgb(${faded},${128 + curl},${tone + 24})`)
      ctx.fillStyle = pigment
      ctx.beginPath()
      ctx.moveTo(x, 4)
      // Along the bank some outer blades arch back towards the soil,
      // while flowering stems stay upright above them.
      const arch = long && !down && !stalk && detail() < 0.36
      const knee = arch ? Math.min(240, h * 1.35 + 40) : long ? bend * 0.73 : bend
      ctx.quadraticCurveTo(elbow, knee, tx, h)
      if (stalk) ctx.lineTo(tx + 1.1, h)
      const taper = down ? 5 : arch ? 3.2 : 1.6
      ctx.quadraticCurveTo(elbow + width, knee - Math.sign(tx - x) * taper, x + width, 4)
      ctx.fill()
      if (!stalk) continue
      // Let each seed head follow the lean of its own stem.
      ctx.save()
      ctx.translate(tx, h)
      ctx.rotate(Math.atan2(elbow - tx, Math.max(48, h - knee)))
      const grains = 6 + Math.floor(detail() * 5)
      for (let k = 0; k < grains; k++) {
        const left = k % 2 ? 1 : -1
        const spread = 1 - k / grains
        ctx.beginPath()
        ctx.ellipse(left * 2 * spread, k * 3, 1.4, 4 + 3 * spread, -left * spread * 0.5, 0, 2 * Math.PI)
        ctx.fill()
      }
      ctx.restore()
    }
  }
  const map = new CanvasTexture(canvas)
  // Average blade attributes by coverage in the generated mip levels.
  map.premultiplyAlpha = true
  map.anisotropy = 2
  return map
}

// A bundle of narrow translucent blades receives light from the whole sky.
// Keep some directional relief but avoid dark bands from the winding of the mesh.
const grassLighting: MeshLambertMaterial['onBeforeCompile'] = (shader) => {
  // Use the filtered area of the blades for multisample coverage. A shallow
  // cutoff keeps isolated strands from vanishing abruptly on approach.
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <alphamap_fragment>',
      `
      vec4 blade = texture2D(alphaMap, vAlphaMapUv);
      diffuseColor.a = smoothstep(alphaTest, .92, blade.a);
      vec3 tint = blade.rgb / max(.001, blade.a);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.39, .302, .158), .48 * tint.r)
                        * (.56 + .68 * tint.b);
    `,
    )
    .replace('#include <alphatest_fragment>', 'if (diffuseColor.a <= 0.) discard;')
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <normal_fragment_maps>',
    `vec3 up = mat3(viewMatrix) * vec3(0., 1., 0.);
     normal = normalize(up + (tint.g - .5) * .93 * normal * faceDirection);`,
  )
}

export function Groundcover({ season, lateAutumn }: { season: Season; lateAutumn: boolean }) {
  const atlas = useMemo(() => tuftAtlas(), [])
  const { grass, herbs } = useMemo(
    () => growGroundcover(baseScene, season, lateAutumn),
    [season, lateAutumn],
  )
  useEffect(() => () => atlas.dispose(), [atlas])
  useEffect(
    () => () => {
      grass.dispose()
      herbs.dispose()
    },
    [grass, herbs],
  )

  return (
    <group name="groundcover">
      <mesh geometry={grass} receiveShadow raycast={() => null}>
        <meshLambertMaterial
          vertexColors
          alphaMap={atlas}
          alphaTest={0.1}
          alphaToCoverage
          onBeforeCompile={grassLighting}
          side={DoubleSide}
        />
      </mesh>
      <mesh geometry={herbs} castShadow receiveShadow raycast={() => null}>
        <meshLambertMaterial vertexColors side={DoubleSide} />
      </mesh>
    </group>
  )
}
