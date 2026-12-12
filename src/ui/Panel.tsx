import {
  Box,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Cloud,
  Eye,
  EyeOff,
  Fence,
  Flower2,
  Layers,
  Leaf,
  Moon,
  MountainSnow,
  Network,
  Snowflake,
  Sun,
  Sunrise,
  Sunset,
  Trees,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { formatArea, formatNumber, languages, messages } from '../i18n.ts'
import type { Language } from '../i18n.ts'
import { changeSeason, daylightTimes, SEASONS, seasonOf, TIMES } from '../model/daylight.ts'
import { assembleScene, baseScene, presetIds, views } from '../model/index.ts'
import { trimIds, trimFinishes } from '../model/trim.ts'
import { useStore } from '../state/store.ts'
import { MODES, SKIES } from '../state/url.ts'

const skies = { sunny: Sun, overcast: Cloud }
const seasons = { spring: Flower2, summer: Trees, autumn: Leaf, winter: Snowflake }
const modes = { realistic: MountainSnow, utilities: Network, overlay: Box }
type Menu = 'view' | 'trim' | 'daylight' | 'layers' | 'help'

function TrimSwatch({ color }: { color: string | null }) {
  return color === null ? (
    <span className="swatch raw-brick" />
  ) : (
    <span className="swatch" style={{ backgroundColor: color }} />
  )
}

function TrimPicker({ open, toggle }: { open: boolean; toggle: () => void }) {
  const { language, trim, setTrim, matchVeranda, setMatchVeranda, layers } = useStore()
  const text = messages[language]
  const finish = trimFinishes[trim]
  const title = `${text.trim} · ${finish.label[language]}`
  return (
    <>
      <button
        className="trim-toggle"
        title={title}
        aria-label={title}
        aria-expanded={open}
        onClick={toggle}
      >
        <TrimSwatch color={finish.face} />
        <span className="trim-label">{text.trim}</span>
        <ChevronDown className="caret" />
      </button>
      {open && (
        <div className="sheet trim-menu" role="group" aria-label={text.trim}>
          <h2>
            {text.trim}
            <span> · {finish.label[language]}</span>
          </h2>
          <div className="swatches">
            {trimIds.map((id) => (
              <button
                key={id}
                title={trimFinishes[id].label[language]}
                aria-label={trimFinishes[id].label[language]}
                aria-pressed={trim === id}
                onClick={() => setTrim(id)}
              >
                <TrimSwatch color={trimFinishes[id].face} />
                <span className="paint-name">{trimFinishes[id].label[language]}</span>
                {trim === id && <Check />}
              </button>
            ))}
          </div>
          <label>
            <input
              type="checkbox"
              checked={matchVeranda}
              onChange={(event) => setMatchVeranda(event.currentTarget.checked)}
            />
            {text.matchVeranda}
          </label>
          {(!layers.model || !layers.variants) && <small>{text.showFinish}</small>}
        </div>
      )}
    </>
  )
}

function SiteInfo() {
  const { language, layers, toggleLayer, preset } = useStore()
  const text = messages[language]
  const scene = useMemo(() => assembleScene(baseScene, preset), [preset])
  return (
    <div className="sheet info">
      <h2>{text.layers}</h2>
      {(['model', 'variants', 'parcels'] as const).map((id) => (
        <label key={id} className="pair">
          {text[id]}
          <input type="checkbox" checked={layers[id]} onChange={() => toggleLayer(id)} />
        </label>
      ))}
      <h2>{text.parcels}</h2>
      {scene.site.parcels.map((parcel) => (
        <p key={parcel.id} className="pair">
          {parcel.label[language]}
          <span>{formatArea(language, parcel.declaredArea)}</span>
        </p>
      ))}
      {scene.quantities.length > 0 && <h2>{text.quantities}</h2>}
      {scene.quantities.map((q) => (
        <p key={q.objectId}>
          {q.label[language]}
          <br />
          {formatNumber(language, q.lengthM, 2)} {text.lengthUnit} · {formatArea(language, q.areaM2, 1)}
          {q.cost !== null && ` · ${formatNumber(language, q.cost)}`}
        </p>
      ))}
    </div>
  )
}

function SunMenu() {
  const { language, dateTime, setDateTime, sky, setSky } = useStore()
  const text = messages[language]
  const times = daylightTimes(dateTime)
  return (
    <div className="sheet sun-menu">
      <h2>{text.season}</h2>
      <div className="season-options">
        {SEASONS.map((key) => {
          const Icon = seasons[key]
          return (
            <button
              key={key}
              aria-pressed={seasonOf(dateTime) === key}
              onClick={() => setDateTime(changeSeason(dateTime, key))}
            >
              <Icon />
              {text[key]}
            </button>
          )
        })}
      </div>
      <h2>{text.sky}</h2>
      <div className="sky-options" role="group" aria-label={text.sky}>
        {SKIES.map((key) => {
          const Icon = skies[key]
          return (
            <button key={key} aria-pressed={sky === key} onClick={() => setSky(key)}>
              <Icon />
              {text[key]}
            </button>
          )
        })}
      </div>
      <h2>{text.time}</h2>
      {TIMES.map((part) => (
        <button
          className="pair"
          key={part}
          aria-pressed={dateTime.slice(11) === times[part]}
          onClick={() => setDateTime(dateTime.slice(0, 11) + times[part])}
        >
          {text[part]}
          <time>{times[part]}</time>
        </button>
      ))}
      <input
        className="date-input"
        aria-label={text.date}
        type="datetime-local"
        value={dateTime}
        onChange={(event) => setDateTime(event.currentTarget.value)}
      />
      <small>{text.sunlight}</small>
    </div>
  )
}

function ModeNote() {
  const { language, preset, mode, view, setView, layers } = useStore()
  const text = messages[language]
  if (mode === 'overlay' && preset === 'baseline') {
    return <p className="caption">{text.chooseDesign}</p>
  }
  if (
    mode !== 'utilities' &&
    preset !== 'baseline' &&
    layers.variants &&
    ['house', 'path', 'court', 'garden', 'orchard'].includes(view)
  ) {
    return (
      <button className="caption" onClick={() => setView('gate')}>
        <Camera />
        {text.seeFence}
      </button>
    )
  }
  if (mode !== 'utilities') return null
  return (
    <div className="caption">
      <div className="legend">
        <span className="gas">{text.gas}</span>
        <span className="power">{text.power}</span>
        <span className="water">{text.water}</span>
      </div>
      <small>{text.utilityNote}</small>
    </div>
  )
}

export function Panel() {
  const {
    language,
    setLanguage,
    view,
    setView,
    preset,
    setPreset,
    mode,
    setMode,
    dateTime,
    sky,
    flySpeed,
  } = useStore()
  const text = messages[language]
  const [open, setOpen] = useState<Menu | null>(null)
  const [hidden, setHidden] = useState(false)
  const index = views.findIndex((v) => v.id === view)
  const select = (i: number) => {
    setView(views[(i + views.length) % views.length].id)
    setOpen(null)
  }
  useEffect(() => {
    if (open === 'view') {
      document.querySelector('.views [aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
    }
  }, [open, view])
  const toggle = (menu: Menu) => setOpen((old) => (old === menu ? null : menu))
  const season = seasonOf(dateTime)
  const SeasonIcon = seasons[season]
  const times = daylightTimes(dateTime)
  const time = dateTime.slice(11)
  const TimeIcon =
    time < times.early || time > times.late
      ? Moon
      : sky === 'overcast'
        ? Cloud
        : time === times.early
          ? Sunrise
          : time === times.late
            ? Sunset
            : Sun

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(null)
        setHidden(false)
      }
      if (
        event.code !== 'KeyH' ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.repeat ||
        event.target instanceof HTMLInputElement
      )
        return
      setOpen(null)
      setHidden((old) => !old)
    }
    function dismiss(event: PointerEvent) {
      if (!(event.target instanceof Element && event.target.closest('.panel .anchor'))) setOpen(null)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', dismiss)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', dismiss)
    }
  }, [])

  if (hidden)
    return (
      <aside className="panel">
        <button
          className="restore"
          title={text.show}
          aria-label={text.show}
          onClick={() => setHidden(false)}
        >
          <Eye />
        </button>
      </aside>
    )

  return (
    <aside className="panel">
      <div className="brand">
        <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
          <path
            fill="currentColor"
            d="M16 15C5 15 3 10 2 3c8 1 14 5 14 12M17 15C17 5 24 2 32 2c-2 9-7 13-15 13"
          />
          <g fill="#ff805f">
            <circle cx="10" cy="21" r="4.5" />
            <circle cx="21" cy="21" r="4.5" />
            <circle cx="15.5" cy="30" r="4.5" />
          </g>
        </svg>
        Kalyna Ranch
      </div>
      <div className="mode-anchor">
        <div className="bar modes" role="group" aria-label={text.mode}>
          {MODES.map((id) => {
            const Icon = modes[id]
            return (
              <button
                key={id}
                title={text[id]}
                aria-label={text[id]}
                aria-pressed={mode === id}
                onClick={() => setMode(id)}
              >
                <Icon />
                <span>{text[id]}</span>
              </button>
            )
          })}
        </div>
        <ModeNote />
      </div>
      <div className="bar tools anchor">
        <div role="group" aria-label={text.language} className="language">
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
        <i />
        <button
          title={text.layers}
          aria-label={text.layers}
          aria-expanded={open === 'layers'}
          onClick={() => toggle('layers')}
        >
          <Layers />
        </button>
        <button
          title={text.help}
          aria-label={text.help}
          aria-expanded={open === 'help'}
          onClick={() => toggle('help')}
        >
          <CircleHelp />
        </button>
        <button
          title={text.hide}
          aria-label={text.hide}
          onClick={() => {
            setOpen(null)
            setHidden(true)
          }}
        >
          <EyeOff />
        </button>
        {open === 'layers' && <SiteInfo />}
        {open === 'help' && (
          <div className="sheet help">
            <h2>{text.help}</h2>
            <p>{text.controls(formatNumber(language, flySpeed, 1))}</p>
            <p>{text.hide}</p>
          </div>
        )}
      </div>
      <div className="bar designs anchor">
        <div className="fences" role="group" aria-label={text.preset}>
          <Fence aria-hidden="true" />
          <span>{text.preset}</span>
          <i />
          {presetIds.map((id, i) => (
            <button
              key={id}
              title={`${i + 1} · ${baseScene.zones[0].variants.find((v) => v.id === id)?.label[language]}`}
              aria-pressed={preset === id}
              onClick={() => setPreset(id)}
            >
              {id === 'baseline' ? text.baseline : id.toUpperCase()}
            </button>
          ))}
        </div>
        <i />
        <TrimPicker open={open === 'trim'} toggle={() => toggle('trim')} />
      </div>
      <div className="bar cameras anchor">
        <button aria-label={text.previous} title={text.previous} onClick={() => select(index - 1)}>
          <ChevronLeft />
        </button>
        <button className="view-select" aria-expanded={open === 'view'} onClick={() => toggle('view')}>
          <Camera />
          {views[index].label[language]}
          <ChevronDown className="caret" />
        </button>
        <button aria-label={text.next} title={text.next} onClick={() => select(index + 1)}>
          <ChevronRight />
        </button>
        {open === 'view' && (
          <div className="sheet views" role="group" aria-label={text.view}>
            <h2>{text.view}</h2>
            {views.map((v, i) => (
              <button key={v.id} className="pair" aria-pressed={v.id === view} onClick={() => select(i)}>
                {v.label[language]}
                {v.id === view && <Check />}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="bar light anchor">
        <button title={text[sky]} aria-expanded={open === 'daylight'} onClick={() => toggle('daylight')}>
          <SeasonIcon />
          <span>{text[season]}</span>
          <i />
          <TimeIcon />
          <time>{time}</time>
          <ChevronDown className="caret" />
        </button>
        {open === 'daylight' && <SunMenu />}
      </div>
    </aside>
  )
}
