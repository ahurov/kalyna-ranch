import {
  Check,
  Eye,
  EyeOff,
  LocateFixed,
  RotateCcw,
  Columns2,
  Fence,
  Shirt,
  Logs,
  Sprout,
  DoorOpen,
  ScanEye,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatNumber, messages } from '../i18n.ts'
import { baseScene, presetIds } from '../model/index.ts'
import { trimFinishes, trimIds } from '../model/trim.ts'
import { yardIds, yardOptions, yardSegments, type YardId } from '../model/yard.ts'
import { usePicking, type EditId } from '../state/picking.ts'
import { useStore } from '../state/store.ts'
import { editName, useChangeCount } from './design.ts'
import './DesignMenu.css'

const icons = { garden: Sprout, pen: Fence, rear: DoorOpen, laundry: Shirt, wood: Logs }
const fences = ['garden', 'pen', 'rear'] as const
const existingRuns = yardSegments(true)
const options = { existing: [], openYard: fences, clear: yardIds }
const tabs = ['yard', 'street', 'finish'] as const
type Tab = (typeof tabs)[number]

export function PickedItem({ id, close }: { id: YardId; close: () => void }) {
  const language = useStore((s) => s.language)
  const hidden = useStore((s) => s.removed.includes(id))
  const comparing = useStore((s) => s.comparing)
  const text = messages[language]
  const Icon = icons[id]
  const label = editName(id, language)
  return (
    <div className="picked-item glass" role="group" aria-label={label}>
      <Icon size={18} />
      <span>{label}</span>
      <button
        className="toggle-item"
        disabled={comparing}
        onClick={() => useStore.getState().toggleYard(id)}
      >
        {hidden ? text.restore : text.remove}
      </button>
      <button className="icon" onClick={close} aria-label={text.close}>
        <X size={17} />
      </button>
    </div>
  )
}

function usePreview() {
  const highlight = usePicking((s) => s.setOverList)
  useEffect(() => () => highlight(null), [highlight])
  return (id: EditId) => ({
    onPointerEnter: () => highlight(id),
    onPointerLeave: () => highlight(null),
    onFocus: () => highlight(id),
    onBlur: () => highlight(null),
  })
}

function GoTo({ id, close }: { id: EditId; close: () => void }) {
  const language = useStore((s) => s.language)
  const text = messages[language]
  const label = text.locate + ' · ' + editName(id, language)
  return (
    <button
      className="locate"
      title={label}
      aria-label={label}
      onClick={() => {
        useStore
          .getState()
          .setView(id === 'street' ? 'gate' : id === 'trim' ? 'facade' : yardOptions[id].view)
        close()
      }}
    >
      <LocateFixed size={16} />
    </button>
  )
}

function YardChoices({ close }: { close: () => void }) {
  const { language, removed, setRemoved, toggleYard } = useStore()
  const text = messages[language]
  const preview = usePreview()
  const length = existingRuns.reduce(
    (sum, run) => (removed.includes(run.id) ? sum + run.lengthM : sum),
    0,
  )
  return (
    <>
      <div className="recipes">
        {(Object.keys(options) as (keyof typeof options)[]).map((key) => {
          const ids: readonly YardId[] = options[key]
          return (
            <button
              key={key}
              aria-pressed={removed.length === ids.length && ids.every((id) => removed.includes(id))}
              onClick={() => setRemoved(ids)}
            >
              {text[key]}
            </button>
          )
        })}
      </div>
      <div className="yard-items">
        {yardIds.map((id) => {
          const Icon = icons[id]
          const hidden = removed.includes(id)
          const action = hidden ? text.restore : text.remove
          const label = yardOptions[id].label[language]
          return (
            <div key={id} data-item={id} className="yard-row" {...preview(id)}>
              <button
                className="yard-toggle"
                aria-pressed={hidden}
                aria-label={action + ' · ' + label}
                onClick={() => {
                  usePicking.getState().setOverList(null)
                  toggleYard(id)
                }}
              >
                <Icon size={17} />
                <span>{label}</span>
                <span className="visibility" title={action}>
                  {hidden ? <EyeOff size={16} /> : <Eye size={16} />}
                </span>
              </button>
              <GoTo id={id} close={close} />
            </div>
          )
        })}
      </div>
      {length ? (
        <p className="description info-row" aria-live="polite">
          {text.fenceRemoval}
          <strong>
            ≈ {formatNumber(language, length, 1)} {text.lengthUnit}
          </strong>
        </p>
      ) : (
        <p className="description">{text.focusTip}</p>
      )}
    </>
  )
}

function FinishChoices({ close }: { close: () => void }) {
  const { language, trim, setTrim, matchVeranda, setMatchVeranda } = useStore()
  const text = messages[language]
  return (
    <>
      <div className="subhead">
        {text.trim}
        <GoTo id="trim" close={close} />
      </div>
      <div className="swatches">
        {trimIds.map((id) => {
          const finish = trimFinishes[id]
          return (
            <button
              key={id}
              title={finish.label[language]}
              aria-label={finish.label[language]}
              aria-pressed={trim === id}
              onClick={() => setTrim(id)}
            >
              <span
                className={finish.face ? 'paint' : 'paint raw'}
                style={{ backgroundColor: finish.face ?? undefined }}
              >
                {trim === id && <Check size={15} />}
              </span>
              {finish.label[language]}
            </button>
          )
        })}
      </div>
      <label className="switch-row">
        <span>{text.matchVeranda}</span>
        <input
          type="checkbox"
          checked={matchVeranda}
          onChange={(e) => setMatchVeranda(e.target.checked)}
        />
      </label>
    </>
  )
}

function StreetChoices({ close }: { close: () => void }) {
  const { language, preset, setPreset } = useStore()
  const text = messages[language]
  return (
    <>
      <div className="subhead">
        {text.preset}
        <GoTo id="street" close={close} />
      </div>
      <div className="front-options">
        {presetIds.map((id, i) => (
          <button key={id} aria-pressed={id === preset} onClick={() => setPreset(id)} data-preset={id}>
            <span className="fence-sample" />
            <span>{baseScene.zones[0].variants.find((v) => v.id === id)?.label[language]}</span>
            {id === preset ? <Check size={18} /> : <kbd>{i + 1}</kbd>}
          </button>
        ))}
      </div>
      <p className="description">{text.newFenceNote}</p>
    </>
  )
}

export function CompareButton({
  compact = false,
  disabled = false,
}: {
  compact?: boolean
  disabled?: boolean
}) {
  const language = useStore((s) => s.language)
  const compare = useStore((s) => s.setComparing)
  const comparing = useStore((s) => s.comparing)
  const title = messages[language].compare + ' (C)'
  return (
    <button
      className="compare"
      disabled={disabled}
      aria-label={title}
      title={title}
      aria-pressed={comparing}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        compare(true)
      }}
      onPointerUp={() => compare(false)}
      onLostPointerCapture={() => compare(false)}
      onPointerCancel={() => compare(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.code === 'Space' || e.code === 'Enter') compare(true)
      }}
      onKeyUp={(e) => {
        if (e.code === 'Space' || e.code === 'Enter') compare(false)
      }}
      onBlur={() => compare(false)}
    >
      <Columns2 size={18} />
      {!compact && (
        <>
          {messages[language].compare} <kbd>C</kbd>
        </>
      )}
    </button>
  )
}

export function DesignMenu({ close }: { close: () => void }) {
  const { language, layers, resetDesign } = useStore()
  const text = messages[language]
  const selected = usePicking((s) => s.selected)
  const [tab, setTab] = useState<Tab>('yard')
  const active =
    selected === 'street' ? 'street' : selected === 'trim' ? 'finish' : selected ? 'yard' : tab
  const changes = useChangeCount()
  return (
    <div className="design-menu">
      <div className="segments tabs">
        {tabs.map((id) => (
          <button
            key={id}
            aria-pressed={active === id}
            onClick={() => {
              setTab(id)
              usePicking.getState().select(null)
            }}
          >
            {text[id]}
          </button>
        ))}
      </div>
      {!layers.model || !layers.variants ? (
        <button
          className="reveal-layers"
          onClick={() => useStore.setState({ layers: { ...layers, model: true, variants: true } })}
        >
          <ScanEye size={18} />
          {text.showLayers}
        </button>
      ) : active === 'yard' ? (
        <YardChoices close={close} />
      ) : active === 'street' ? (
        <StreetChoices close={close} />
      ) : (
        <FinishChoices close={close} />
      )}
      <div className="design-actions">
        {layers.model && layers.variants && <CompareButton disabled={!changes} />}
        <button
          title={text.resetDesign}
          disabled={!changes}
          aria-label={text.resetDesign}
          onClick={() => {
            usePicking.getState().setOverList(null)
            resetDesign()
          }}
        >
          <RotateCcw size={16} />
          <span>{text.resetDesign}</span>
        </button>
      </div>
    </div>
  )
}
