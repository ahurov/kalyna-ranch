import { Check, MousePointer2 } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { formatArea, formatNumber, messages } from '../i18n.ts'
import { assembleScene, baseScene, views } from '../model/index.ts'
import { useStore } from '../state/store.ts'
import { usePicking } from '../state/picking.ts'
import { editName } from './design.ts'

export function SiteInfo() {
  const { language, layers, toggleLayer, preset } = useStore()
  const text = messages[language]
  const scene = useMemo(() => assembleScene(baseScene, preset), [preset])
  return (
    <div className="info">
      {(['model', 'variants', 'parcels'] as const).map((id) => (
        <label key={id} className="switch-row">
          {text[id]}
          <input type="checkbox" checked={layers[id]} onChange={() => toggleLayer(id)} />
        </label>
      ))}
      <h3>{text.parcels}</h3>
      {scene.site.parcels.map((parcel) => (
        <p key={parcel.id} className="info-row">
          {parcel.label[language]}
          <span>{formatArea(language, parcel.declaredArea)}</span>
        </p>
      ))}
      {scene.quantities.length > 0 && <h3>{text.quantities}</h3>}
      {scene.quantities.map((q) => (
        <p key={q.objectId} className="info-row">
          {q.label[language]}
          <span>
            {formatNumber(language, q.lengthM, 2)} {text.lengthUnit} ·{' '}
            {formatArea(language, q.areaM2, 1)}
            {q.cost !== null && ' · ' + formatNumber(language, q.cost)}
          </span>
        </p>
      ))}
    </div>
  )
}

export function ViewGallery({ close }: { close: () => void }) {
  const { language, view, setView } = useStore()
  const current = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    current.current?.scrollIntoView({ block: 'nearest' })
  }, [view])
  return (
    <div className="views">
      {views.map((v) => (
        <button
          key={v.id}
          ref={v.id === view ? current : null}
          aria-pressed={v.id === view}
          data-view={v.id}
          onClick={() => {
            setView(v.id)
            close()
          }}
        >
          <img alt="" src={'/views/' + v.id + '.webp'} width="256" height="144" />
          <span>{v.label[language]}</span>
          {v.id === view && <Check size={17} />}
        </button>
      ))}
    </div>
  )
}

export function Help() {
  const { language, flySpeed, setFlySpeed } = useStore()
  const text = messages[language]
  const keys = [
    [text.movement, 'W A S D'],
    [text.speed, 'Shift'],
    [text.elevation, 'Q E'],
    [text.pan, 'Shift + ' + text.drag],
    [text.look, text.rightDrag],
    [text.focus, 'F'],
    [text.returnView, 'R'],
    [text.compareHelp, 'C'],
  ]
  return (
    <div className="help">
      <p className="description">{text.focusTip}</p>
      {keys.map(([label, shortcut]) => (
        <p className="info-row" key={label}>
          {label}
          <kbd>{shortcut}</kbd>
        </p>
      ))}
      <label className="speed">
        <span className="info-row">
          {text.cameraSpeed}
          <span>
            {formatNumber(language, flySpeed, 1)} {text.unitSpeed}
          </span>
        </span>
        <input
          type="range"
          min="0.5"
          max="60"
          step="0.5"
          value={flySpeed}
          onChange={(e) => setFlySpeed(e.currentTarget.valueAsNumber)}
        />
      </label>
    </div>
  )
}

export function PickHint() {
  const language = useStore((s) => s.language)
  const id = usePicking((s) => s.hovered)
  return id ? (
    <div className="pick-hint">
      <MousePointer2 size={14} />
      <span>
        {messages[language].change} · {editName(id, language)}
      </span>
    </div>
  ) : null
}
