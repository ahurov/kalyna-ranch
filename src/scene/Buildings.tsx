import { useMemo } from 'react'
import { Shape } from 'three'
import type { Building, Rect } from '../model/index.ts'

const WALL_COLORS: Record<Building['kind'], string> = {
  house: '#ebe4d2',
  annex: '#c9a184',
  porch: '#a9aaac',
  shed: '#a67c52',
  cellar: '#a9aaac',
  toilet: '#b9735a',
  shower: '#c2a276',
}

const ROOF_COLOR = '#6e757c'

/** Двускатная крыша: конёк вдоль длинной стороны. */
function GableRoof({ rect, y, rise, overhang }: { rect: Rect; y: number; rise: number; overhang: number }) {
  const alongZ = rect.d >= rect.w
  const span = (alongZ ? rect.w : rect.d) + overhang * 2
  const length = (alongZ ? rect.d : rect.w) + overhang * 2

  const gable = useMemo(() => {
    const shape = new Shape()
    shape.moveTo(-span / 2, 0)
    shape.lineTo(span / 2, 0)
    shape.lineTo(0, rise)
    shape.closePath()
    return shape
  }, [span, rise])

  return (
    <mesh
      position={
        alongZ
          ? [rect.x + rect.w / 2, y, rect.z - overhang]
          : [rect.x - overhang, y, rect.z + rect.d / 2]
      }
      rotation-y={alongZ ? 0 : Math.PI / 2}
    >
      <extrudeGeometry args={[gable, { depth: length, bevelEnabled: false }]} />
      <meshStandardMaterial color={ROOF_COLOR} />
    </mesh>
  )
}

export function Buildings({ buildings }: { buildings: Building[] }) {
  return (
    <group>
      {buildings.map((building) => (
        <group key={building.id} name={building.id}>
          {building.parts.map((part, i) => (
            <mesh
              key={i}
              position={[part.x + part.w / 2, building.height / 2, part.z + part.d / 2]}
            >
              <boxGeometry args={[part.w, building.height, part.d]} />
              <meshStandardMaterial color={WALL_COLORS[building.kind]} />
            </mesh>
          ))}
          {building.roof && (
            <GableRoof
              rect={building.parts[0]}
              y={building.height}
              rise={building.roof.rise}
              overhang={building.roof.overhang}
            />
          )}
        </group>
      ))}
    </group>
  )
}
