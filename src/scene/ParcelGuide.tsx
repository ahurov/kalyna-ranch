import { streetGrade } from './terrain/frontage.ts'
import { Line } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { formatArea } from '../i18n.ts'
import { polygonCentroid } from '../model/index.ts'
import type { Parcel } from '../model/index.ts'
import { useStore } from '../state/store.ts'

const LABEL_WIDTH = 30
const LABEL_HEIGHT = 11.25

/** Ground labels stay legible from above without blocking eye-level views. */
function ParcelLabel({ parcel }: { parcel: Parcel }) {
  const language = useStore((s) => s.language)
  const label = parcel.label[language]
  const area = formatArea(language, parcel.declaredArea)
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 384
    const ctx = canvas.getContext('2d')!
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = '#000'
    ctx.shadowBlur = 16
    ctx.fillStyle = '#fffbea'
    ctx.font = '700 112px system-ui, sans-serif'
    ctx.fillText(label, 512, 130, 1000)
    ctx.font = '500 84px system-ui, sans-serif'
    ctx.fillText(area, 512, 270, 1000)
    const result = new CanvasTexture(canvas)
    result.colorSpace = SRGBColorSpace
    result.anisotropy = 8
    return result
  }, [label, area])

  useEffect(() => () => texture.dispose(), [texture])

  const [x, z] = parcel.labelAt ?? polygonCentroid(parcel.boundary)

  return (
    // Face the bottom of the text toward the road (−Z) for the overhead view.
    <mesh
      renderOrder={12}
      raycast={() => null}
      position={[x, 0.2, z]}
      rotation={[-Math.PI / 2, 0, Math.PI]}
    >
      <planeGeometry args={[LABEL_WIDTH, LABEL_HEIGHT]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} depthTest={false} fog={false} />
    </mesh>
  )
}

export function ParcelGuide({ parcel }: { parcel: Parcel }) {
  const points: [number, number, number][] = []
  parcel.boundary.forEach(([x, z], i) => {
    const [endX, endZ] = parcel.boundary[(i + 1) % parcel.boundary.length]
    const segments = Math.ceil(Math.hypot(endX - x, endZ - z) / 2)
    for (let k = 0; k < segments; k++) {
      const u = x + ((endX - x) * k) / segments,
        v = z + ((endZ - z) * k) / segments
      points.push([u, streetGrade(u, v) + 0.12, v])
    }
  })
  points.push(points[0])
  return (
    <group name={`parcel-${parcel.id}`}>
      <Line
        points={points}
        color="#f5e9a6"
        lineWidth={2}
        renderOrder={11}
        depthTest={false}
        depthWrite={false}
        transparent
        fog={false}
      />
      <ParcelLabel parcel={parcel} />
    </group>
  )
}
