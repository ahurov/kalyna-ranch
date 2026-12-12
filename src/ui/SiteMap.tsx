import { useLayoutEffect, useRef, useState } from 'react'
import { Vector3 } from 'three'
import { assembleScene, baseScene, views } from '../model/index.ts'
import { yardSegments } from '../model/yard.ts'
import { cameraPosition, watchCamera } from '../scene/mapCamera.ts'
import { garden } from '../scene/garden/layout.ts'
import { roadSkew } from '../scene/terrain/context.ts'
import { planting } from '../scene/trees/grow.ts'
import { useEffectiveDesign, useStore } from '../state/store.ts'
import './SiteMap.css'

const { site, buildings } = baseScene
const { well } = site
const lane = site.road.rect
const maps = {
  yard: {
    x: 0,
    z: 11,
    scale: 3.65,
    metres: 10,
    left: ['orchard', 'porch', 'court', 'house', 'gate'],
    right: ['garden', 'lane'],
  },
  whole: {
    x: 3,
    z: 51,
    scale: 1.7,
    metres: 20,
    left: ['field', 'porch', 'yard'],
    right: ['village', 'aerial', 'garden', 'lane'],
  },
}
type MapArea = keyof typeof maps
const shortNames: Record<string, { en: string; uk: string }> = {
  lane: { en: 'Lane', uk: 'Вулиця' },
  yard: { en: 'Yard aerial', uk: 'Двір згори' },
  aerial: { en: 'From above', uk: 'Над садом' },
}
const labels = {
  en: {
    yard: 'Yard',
    whole: 'Whole site',
    north: 'N',
    unit: 'm',
    camera: 'Camera',
    views: 'Saved views',
  },
  uk: {
    yard: 'Подвір’я',
    whole: 'Вся ділянка',
    north: 'Пн',
    unit: 'м',
    camera: 'Камера',
    views: 'Збережені ракурси',
  },
}

// Looking inland (+Z) puts the entrance (+X) on the left.
function project(area: MapArea, x: number, z: number) {
  const map = maps[area]
  return [150 + (map.x - x) * map.scale, 156 + (map.z - z) * map.scale]
}

function Grounds({ area }: { area: MapArea }) {
  const { scale } = maps[area]
  const { preset, removed } = useEffectiveDesign()
  const overlay = useStore((s) => s.mode === 'overlay')
  const [x, y] = project(area, 0, 0)
  return (
    <g transform={`translate(${x} ${y}) scale(${-scale})`} strokeWidth={0.85 / scale}>
      <defs>
        <pattern id="map-rows" width="1.4" height="1" patternUnits="userSpaceOnUse">
          <path d="M0.7 0v1" stroke="#c5bc85" strokeOpacity=".26" strokeWidth=".35" />
        </pattern>
      </defs>
      <g transform={`matrix(1 ${roadSkew} 0 1 0 0)`}>
        <rect x="-100" y={lane.z} width="200" height={lane.d} fill="#494a40" stroke="#918974" />
        <path
          d={`M-100 ${lane.z + lane.d / 2}h200`}
          stroke="#c9bea7"
          strokeOpacity=".5"
          strokeDasharray="2 2"
        />
      </g>
      {site.parcels.map((parcel) => (
        <polygon
          key={parcel.id}
          points={parcel.boundary.join(' ')}
          stroke="#c4c39b"
          fill={parcel.kind === 'yard' ? '#49553c' : 'url(#map-rows)'}
        />
      ))}
      {[garden.greens, garden.strawberry].map((b) => (
        <rect
          key={b.left}
          x={b.left}
          y={b.front}
          width={b.right - b.left}
          height={b.back - b.front}
          fill="url(#map-rows)"
          stroke="#a6a67e"
        />
      ))}
      {/* Simplified centreline of the approximate footpath in terrain/yard.ts. */}
      <path
        d="M6.3 -19 C7 -12 9 -6 9.6 0 S11 8 13.3 12 S14 31 11.8 39"
        fill="none"
        stroke="#b7a883"
        strokeWidth=".8"
        opacity=".72"
      />
      {assembleScene(baseScene, preset).objects.map((obj) => (
        <polyline
          key={obj.id}
          points={obj.path.join(' ')}
          stroke={obj.layer === 'variants' ? '#68dcff' : '#c4c39b'}
          fill="none"
          strokeDasharray=".6 .5"
        />
      ))}
      {area === 'yard' &&
        yardSegments(overlay || preset === 'baseline').map(({ id, a, b }, i) => {
          const hidden = removed.includes(id)
          if (hidden && !overlay) return null
          return (
            <line
              key={i}
              x1={a[0]}
              y1={a[1]}
              x2={b[0]}
              y2={b[1]}
              stroke={hidden ? '#ff8873' : '#c4c39b'}
              strokeDasharray={hidden ? '.6 .5' : undefined}
            />
          )
        })}
      {buildings.flatMap((b) =>
        b.parts.map((part, i) => (
          <rect
            key={b.id + i}
            x={part.x}
            y={part.z}
            width={part.w}
            height={part.d}
            fill={b.kind === 'house' ? '#be976f' : '#877b64'}
            stroke="#ffedc7"
          />
        )),
      )}
      <circle cx={well.x} cy={well.z} r={well.radius} stroke="#ddd6b8" fill="#537987" />
      {planting.groups.flat().map(([cx, cy, size], i) => (
        <g key={i} transform={`translate(${cx} ${cy})`}>
          <circle r={2 * size} fill={i % 2 ? '#657b48' : '#506d49'} stroke="#a6b37a" />
          <circle r={0.42 * size} fill="#bed091" />
        </g>
      ))}
    </g>
  )
}

function CameraMark({ area }: { area: MapArea }) {
  const marker = useRef<SVGGElement>(null)
  const cone = useRef<SVGPathElement>(null)
  const edge = useRef<SVGPathElement>(null)
  useLayoutEffect(() => {
    const direction = new Vector3()
    return watchCamera((camera) => {
      const [x, y] = project(area, camera.position.x, camera.position.z)
      const ratio = Math.max(1, Math.abs(x - 150) / 138, Math.abs(y - 156) / 144)
      const px = 150 + (x - 150) / ratio
      const py = 156 + (y - 156) / ratio
      marker.current!.setAttribute('transform', `translate(${px} ${py})`)
      if (ratio > 1) {
        const angle = (Math.atan2(x - px, py - y) * 180) / Math.PI
        edge.current!.setAttribute('transform', `rotate(${angle})`)
        edge.current!.style.display = ''
        cone.current!.style.display = 'none'
        return
      }
      edge.current!.style.display = 'none'
      camera.getWorldDirection(direction)
      const heading = (Math.atan2(-direction.x, direction.z) * 180) / Math.PI
      const half = Math.atan(1 / camera.projectionMatrix.elements[0])
      const w = 45 * Math.sin(half)
      const h = 45 * Math.cos(half)
      cone.current!.style.display = Math.abs(direction.y) > 0.999 ? 'none' : ''
      cone.current!.setAttribute('transform', `rotate(${heading})`)
      cone.current!.setAttribute('d', `M0 0L${-w} ${-h}A45 45 0 0 1 ${w} ${-h}Z`)
    })
  }, [area])

  return (
    <g ref={marker} transform="translate(-100 -100)" fill="var(--accent)">
      <defs>
        <radialGradient id="map-cone" cx="0" cy="0" r="45" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--accent)" />
          <stop offset="1" stopColor="var(--accent)" stopOpacity=".1" />
        </radialGradient>
      </defs>
      <path ref={cone} fill="url(#map-cone)" />
      <path ref={edge} d="M0 -11L7 -1H-7Z" />
      <circle r="6" stroke="#27271d" strokeWidth="1.5" />
    </g>
  )
}

export function SiteMap({ onChoose }: { onChoose: () => void }) {
  const language = useStore((s) => s.language)
  const text = labels[language]
  const [area, setArea] = useState<MapArea>(() => {
    const eye = cameraPosition()
    if (!eye) return 'yard'
    const [x, y] = project('yard', eye.x, eye.z)
    return x < 12 || x > 288 || y < 12 || y > 300 ? 'whole' : 'yard'
  })
  const map = maps[area]
  const scaleWidth = map.metres * map.scale
  return (
    <div className="site-map">
      <div className="map-switch">
        {(['yard', 'whole'] as const).map((id) => (
          <button key={id} type="button" aria-pressed={area === id} onClick={() => setArea(id)}>
            {text[id]}
          </button>
        ))}
      </div>
      <div className="map-plan" role="group" aria-label={text.views}>
        <svg viewBox="0 0 300 312" aria-hidden="true">
          <Grounds area={area} />
          <g fill="#e5e6cf" textAnchor="middle" fontSize="11">
            <text x="276" y="20">
              {text.north}
            </text>
            <path transform={`translate(276 35) rotate(${site.northAngle})`} d="M0 -11L5 7L0 4L-5 7Z" />
            <text x={14 + scaleWidth / 2} y="21">
              {map.metres} {text.unit}
            </text>
            <path d={`M14 25v4h${scaleWidth}v-4`} fill="none" stroke="currentColor" />
          </g>
        </svg>
        {[...map.left, ...map.right].map((id) => {
          const view = views.find((v) => v.id === id)!
          const [x, y] = project(area, view.position[0], view.position[2])
          return (
            <button
              key={id}
              type="button"
              aria-label={view.label[language]}
              className={`map-pin ${map.left.includes(id) ? 'west' : 'east'}`}
              style={{ left: `${x / 3}%`, top: `${y / 3.12}%` }}
              onClick={() => {
                useStore.getState().setView(id)
                onChoose()
              }}
            >
              <span>{(shortNames[id] ?? view.label)[language]}</span>
            </button>
          )
        })}
        <svg viewBox="0 0 300 312" aria-hidden="true">
          <CameraMark area={area} />
        </svg>
      </div>
      <div className="map-key">
        <span>{text.camera}</span>
        <span>{text.views}</span>
      </div>
    </div>
  )
}
