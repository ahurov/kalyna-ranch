import { Line } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import { CanvasTexture, Shape, SRGBColorSpace } from 'three'
import { formatArea } from '../i18n.ts'
import { polygonCentroid } from '../model/index.ts'
import type { Parcel, Site as SiteModel } from '../model/index.ts'
import { useStore } from '../state/store.ts'
import { PARCEL_COLORS } from './colors.ts'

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
    ctx.fillStyle = 'rgba(20, 24, 28, 0.82)'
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
    <mesh position={[x, 0.03, z]} rotation={[-Math.PI / 2, 0, Math.PI]}>
      <planeGeometry args={[LABEL_WIDTH, LABEL_HEIGHT]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  )
}

function ParcelGround({ parcel }: { parcel: Parcel }) {
  // Rotate the XY shape by −90° about X to map (x, −z) to (x, 0, z) with an upward normal.
  const shape = useMemo(() => {
    const result = new Shape()
    parcel.boundary.forEach(([x, z], i) => (i === 0 ? result.moveTo(x, -z) : result.lineTo(x, -z)))
    result.closePath()
    return result
  }, [parcel.boundary])

  const outline = useMemo(
    () => [...parcel.boundary, parcel.boundary[0]].map(([x, z]) => [x, 0.04, z] as [number, number, number]),
    [parcel.boundary],
  )

  return (
    <group name={`parcel-${parcel.id}`}>
      <mesh rotation-x={-Math.PI / 2}>
        <shapeGeometry args={[shape]} />
        <meshStandardMaterial color={PARCEL_COLORS[parcel.kind]} />
      </mesh>
      <Line points={outline} color="#2b3036" lineWidth={2} />
      <ParcelLabel parcel={parcel} />
    </group>
  )
}

/** Terrain, parcels, road and well. */
export function Site({ site }: { site: SiteModel }) {
  const { road, well } = site

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.05, 50]}>
        <planeGeometry args={[600, 600]} />
        <meshStandardMaterial color="#b7bfa6" />
      </mesh>
      {site.parcels.map((parcel) => (
        <ParcelGround key={parcel.id} parcel={parcel} />
      ))}
      <mesh
        rotation-x={-Math.PI / 2}
        position={[road.rect.x + road.rect.w / 2, -0.02, road.rect.z + road.rect.d / 2]}
      >
        <planeGeometry args={[road.rect.w, road.rect.d]} />
        <meshStandardMaterial color="#84868a" />
      </mesh>
      <mesh position={[well.x, well.height / 2, well.z]}>
        <cylinderGeometry args={[well.radius, well.radius, well.height, 24]} />
        <meshStandardMaterial color="#a3a5a8" />
      </mesh>
    </group>
  )
}
