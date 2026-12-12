import { useMemo } from 'react'
import { formatArea, formatNumber, languages, messages } from '../i18n.ts'
import type { Language } from '../i18n.ts'
import { assembleScene, baseScene, presetIds, views } from '../model/index.ts'
import { PARCEL_COLORS } from '../scene/colors.ts'
import { useStore } from '../state/store.ts'

const visibleLayers = ['model', 'variants'] as const

export function Panel() {
  const language = useStore((s) => s.language)
  const setLanguage = useStore((s) => s.setLanguage)
  const text = messages[language]
  const preset = useStore((s) => s.preset)
  const view = useStore((s) => s.view)
  const layers = useStore((s) => s.layers)
  const setPreset = useStore((s) => s.setPreset)
  const setView = useStore((s) => s.setView)
  const toggleLayer = useStore((s) => s.toggleLayer)
  const flySpeed = useStore((s) => s.flySpeed)

  const scene = useMemo(() => assembleScene(baseScene, preset), [preset])

  return (
    <aside className="panel">
      <section>
        <div className="panel-header">
          <h2>{text.preset}</h2>
          <div className="language" role="group" aria-label={text.language}>
            {(Object.keys(languages) as Language[]).map((code) => (
              <button
                key={code}
                lang={code}
                title={languages[code]}
                aria-label={languages[code]}
                aria-pressed={language === code}
                onClick={() => setLanguage(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="row">
          {presetIds.map((id, i) => (
            <button key={id} className={id === preset ? 'active' : ''} onClick={() => setPreset(id)}>
              <kbd>{i + 1}</kbd> {id === 'baseline' ? text.baseline : id.toUpperCase()}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>{text.view}</h2>
        <div className="row">
          {views.map((v) => (
            <button key={v.id} className={v.id === view ? 'active' : ''} onClick={() => setView(v.id)}>
              {v.label[language]}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>{text.camera}</h2>
        <p className="note">{text.controls(formatNumber(language, flySpeed, 1))}</p>
      </section>

      <section>
        <h2>{text.layers}</h2>
        <div className="row">
          {visibleLayers.map((id) => (
            <label key={id}>
              <input type="checkbox" checked={layers[id]} onChange={() => toggleLayer(id)} />
              {text[id]}
            </label>
          ))}
        </div>
      </section>

      <section>
        <h2>{text.parcels}</h2>
        {scene.site.parcels.map((parcel) => (
          <p key={parcel.id} className="legend">
            <i style={{ background: PARCEL_COLORS[parcel.kind] }} />
            {parcel.label[language]} · {formatArea(language, parcel.declaredArea)}
          </p>
        ))}
      </section>

      {scene.quantities.length > 0 && (
        <section>
          <h2>{text.quantities}</h2>
          {scene.quantities.map((q) => (
            <p key={q.objectId}>
              {q.label[language]}<br />
              {formatNumber(language, q.lengthM, 2)} {text.lengthUnit} · {formatArea(language, q.areaM2, 1)}
              {q.cost !== null && ` · ${formatNumber(language, q.cost)}`}
            </p>
          ))}
        </section>
      )}
    </aside>
  )
}
