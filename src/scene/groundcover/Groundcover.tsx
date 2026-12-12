import { randomStream } from '../random.ts'
import { useEffect, useMemo } from 'react'
import { CanvasTexture, DoubleSide } from 'three'
import type { Season } from '../../model/daylight.ts'
import { baseScene } from '../../model/index.ts'
import { growGroundcover } from './plants.ts'

// One alpha atlas for all four seasons. The first eight tufts are shorter,
// the next eight have long arching blades and occasional seed heads.
function tuftAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  const random = randomStream(8945)
  ctx.fillRect(0, 0, 1024, 1024)
  ctx.fillStyle = 'white'
  for (let i = 0; i < 16; i++) {
    ctx.setTransform(1, 0, 0, -1, 256 * (i % 4), 1024 - 256 * Math.floor(i / 4))
    const tilt = random() * 52 - 26
    for (let j = 0; j < 46; j++) {
      const x = 69 + random() * 118
      const spread = (x - 128) * 0.55 + (random() - 0.5) * 56
      const tx = x + spread + tilt
      const h = 70 + random() * 147 - Math.abs(spread)
      const width = 2 + random() * 5
      const bend = i < 8 ? 0.7 : 1.15
      ctx.beginPath()
      ctx.moveTo(x, 4)
      ctx.quadraticCurveTo(x, h * bend, tx, h)
      ctx.quadraticCurveTo(x + width * 0.85, h * bend, x + width, 4)
      ctx.fill()
      if (i >= 8 && j % 15 === 0) {
        ctx.beginPath()
        ctx.ellipse(tx, h + 9, 2, 12, -spread * 0.007, 0, 2 * Math.PI)
        ctx.fill()
      }
    }
  }
  const map = new CanvasTexture(canvas)
  map.anisotropy = 2
  return map
}

export function Groundcover({ season }: { season: Season }) {
  const atlas = useMemo(() => tuftAtlas(), [])
  const { grass, herbs } = useMemo(() => growGroundcover(baseScene, season), [season])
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
          alphaTest={0.35}
          alphaToCoverage
          side={DoubleSide}
        />
      </mesh>
      <mesh geometry={herbs} castShadow receiveShadow raycast={() => null}>
        <meshLambertMaterial vertexColors side={DoubleSide} />
      </mesh>
    </group>
  )
}
