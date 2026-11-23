import { useMemo } from 'react'
import { assembleScene, baseScene, presetIds, views } from '../model/index.ts'
import type { LayerId } from '../model/index.ts'
import { PARCEL_COLORS } from '../scene/colors.ts'
import { useStore } from '../state/store.ts'

const LAYER_LABELS: Partial<Record<LayerId, string>> = {
  model: 'model',
  variants: 'variants',
}

export function Panel() {
  const preset = useStore((s) => s.preset)
  const view = useStore((s) => s.view)
  const layers = useStore((s) => s.layers)
  const setPreset = useStore((s) => s.setPreset)
  const setView = useStore((s) => s.setView)
  const toggleLayer = useStore((s) => s.toggleLayer)

  const scene = useMemo(() => assembleScene(baseScene, preset), [preset])

  return (
    <aside className="panel">
      <section>
        <h2>Пресет</h2>
        <div className="row">
          {presetIds.map((id, i) => (
            <button key={id} className={id === preset ? 'active' : ''} onClick={() => setPreset(id)}>
              <kbd>{i + 1}</kbd> {id}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>Ракурс</h2>
        <div className="row">
          {views.map((v) => (
            <button key={v.id} className={v.id === view ? 'active' : ''} onClick={() => setView(v.id)}>
              {v.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>Слои</h2>
        <div className="row">
          {(Object.keys(LAYER_LABELS) as LayerId[]).map((id) => (
            <label key={id}>
              <input type="checkbox" checked={layers[id]} onChange={() => toggleLayer(id)} />
              {LAYER_LABELS[id]}
            </label>
          ))}
        </div>
      </section>

      <section>
        <h2>Участки</h2>
        {scene.site.parcels.map((parcel) => (
          <p key={parcel.id} className="legend">
            <i style={{ background: PARCEL_COLORS[parcel.kind] }} />
            {parcel.label}, {parcel.declaredArea} м²
          </p>
        ))}
      </section>

      {scene.quantities.length > 0 && (
        <section>
          <h2>Количества</h2>
          {scene.quantities.map((q) => (
            <p key={q.objectId}>
              {q.label}: {q.lengthM.toFixed(2)} пог. м, {q.areaM2.toFixed(1)} м²
              {q.cost !== null && `, ${Math.round(q.cost)}`}
            </p>
          ))}
        </section>
      )}
    </aside>
  )
}
