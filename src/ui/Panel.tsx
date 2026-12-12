import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Cloud,
  Eye,
  EyeOff,
  Footprints,
  Grid2X2,
  Layers,
  Map as Plan,
  Moon,
  MountainSnow,
  Network,
  Orbit,
  Plane,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { languages, messages } from '../i18n.ts'
import { seasonOf, sunlight } from '../model/daylight.ts'
import { views } from '../model/index.ts'
import { usePicking } from '../state/picking.ts'
import { useStore } from '../state/store.ts'
import { MODES, NAVIGATIONS, type Navigation } from '../state/url.ts'
import { CompareButton, DesignMenu, PickedItem } from './DesignMenu.tsx'
import { useChangeCount } from './design.ts'
import { MovementPad } from './MovementPad.tsx'
import { SiteMap } from './SiteMap.tsx'
import { SunMenu } from './SunMenu.tsx'
import { Help, PickHint, SiteInfo, ViewGallery } from './ViewerMenus.tsx'

const navIcons = { orbit: Orbit, walk: Footprints, fly: Plane }
const modes = { realistic: MountainSnow, utilities: Network, overlay: Box }
type Menu = 'browse' | 'map' | 'design' | 'light' | 'layers' | 'help'

function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
        <path d="M16 15C5 15 3 10 2 3c8 1 14 5 14 12M17 15C17 5 24 2 32 2c-2 9-7 13-15 13" />
        <g fill="#ff896d">
          <circle cx="10" cy="21" r="4.5" />
          <circle cx="21" cy="21" r="4.5" />
          <circle cx="15.5" cy="30" r="4.5" />
        </g>
      </svg>
      <span>Kalyna Ranch</span>
    </div>
  )
}

function NavigationBar({ close, quiet }: { close: () => void; quiet: boolean }) {
  const language = useStore((s) => s.language)
  const nav = useStore((s) => s.navigation)
  const [hint, setHint] = useState<Navigation | null>(null)
  const text = messages[language]
  const resetTitle = text.returnView + ' (R)'
  useEffect(() => {
    if (!hint) return
    const timer = window.setTimeout(() => setHint(null), 3600)
    return () => window.clearTimeout(timer)
  }, [hint])
  return (
    <div className="nav glass segments" role="group" aria-label={text.camera}>
      {NAVIGATIONS.map((id) => {
        const Icon = navIcons[id]
        return (
          <button
            key={id}
            data-nav={id}
            aria-pressed={nav === id}
            title={text[id]}
            onClick={() => {
              close()
              setHint(id)
              useStore.getState().setNavigation(id)
            }}
          >
            <Icon size={19} />
            {text[id]}
          </button>
        )
      })}
      <i />
      <button
        className="icon reset"
        aria-label={resetTitle}
        title={resetTitle}
        onClick={() => {
          close()
          setHint(null)
          const state = useStore.getState()
          state.setView(state.view)
        }}
      >
        <RotateCcw size={17} />
      </button>
      {hint && !quiet && (
        <div className="nav-tip glass" role="status">
          <span>{text[`${hint}Tip`]}</span>
          <span>
            {hint === 'orbit' ? text.touchOrbit : hint === 'walk' ? text.touchWalk : text.touchFly}
          </span>
        </div>
      )}
    </div>
  )
}

function Lighting({ open, onClick }: { open: boolean; onClick: () => void }) {
  const { dateTime, sky, language } = useStore(
    useShallow(({ dateTime, sky, language }) => ({ dateTime, sky, language })),
  )
  const text = messages[language]
  const season = seasonOf(dateTime)
  const time = dateTime.slice(11)
  const Icon = sunlight(dateTime, 0).altitude < 0 ? Moon : sky === 'overcast' ? Cloud : Sun
  return (
    <button
      className="light glass"
      aria-expanded={open}
      data-menu="light"
      onClick={onClick}
      aria-label={text.light}
      title={text.light + ' · ' + text[sky]}
    >
      <Icon size={21} />
      <span>{text[season]}</span>
      <time>{time}</time>
      <ChevronDown size={14} />
    </button>
  )
}

function closeMenu() {
  usePicking.getState().select(null)
}

export function Panel() {
  const { language, view, mode, layers, comparing, navigation } = useStore(
    useShallow(({ language, view, mode, layers, comparing, navigation }) => ({
      language,
      view,
      mode,
      layers,
      comparing,
      navigation,
    })),
  )
  const changes = useChangeCount()
  const selected = usePicking((s) => s.selected)
  const yardItem = selected !== 'street' && selected !== 'trim' ? selected : null
  const [open, setOpen] = useState<Menu | null>(null)
  const [hidden, setHidden] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const text = messages[language]
  const index = views.findIndex((v) => v.id === view)
  const current = views[index]
  const originals = changes > 0 && layers.model && layers.variants
  const close = () => {
    closeMenu()
    setOpen(null)
  }
  const toggle = (menu: Menu) => {
    closeMenu()
    setOpen(open === menu ? null : menu)
  }
  const jump = (direction: number) => {
    close()
    useStore.getState().setView(views[(index + direction + views.length) % views.length].id)
  }

  useEffect(
    () =>
      usePicking.subscribe(({ selected }, previous) => {
        if (selected && selected !== previous.selected)
          setOpen(selected === 'street' || selected === 'trim' ? 'design' : null)
      }),
    [],
  )
  useEffect(() => {
    usePicking
      .getState()
      .setEnabled(!hidden && !comparing && mode !== 'utilities' && layers.model && layers.variants)
  }, [hidden, comparing, mode, layers.model, layers.variants])

  useEffect(() => {
    const finishCompare = () => {
      const state = useStore.getState()
      if (state.comparing) state.setComparing(false)
    }
    function keydown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        finishCompare()
        closeMenu()
        setOpen(null)
        setHidden(false)
        return
      }
      if (
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.repeat ||
        e.isComposing ||
        (e.target instanceof HTMLElement &&
          (e.target.isContentEditable || e.target.closest('input, select, textarea')))
      )
        return
      const state = useStore.getState()
      switch (e.code) {
        case 'KeyH':
          closeMenu()
          setOpen(null)
          setHidden((old) => !old)
          break
        case 'KeyR':
          state.setView(state.view)
          break
        case 'KeyC':
          if (originals) state.setComparing(true)
          break
      }
    }
    const keyup = (e: KeyboardEvent) => {
      if (e.code === 'KeyC') finishCompare()
    }
    const dismiss = (e: PointerEvent) => {
      if (e.target instanceof Element && panel.current?.contains(e.target)) return
      closeMenu()
      setOpen((old) => (old === 'map' ? old : null))
    }
    window.addEventListener('pointerdown', dismiss)
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup)
    window.addEventListener('blur', finishCompare)
    document.addEventListener('visibilitychange', finishCompare)
    return () => {
      window.removeEventListener('pointerdown', dismiss)
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', finishCompare)
      document.removeEventListener('visibilitychange', finishCompare)
      finishCompare()
    }
  }, [originals])

  if (hidden)
    return (
      <aside ref={panel} className="panel clean">
        <button
          className="restore glass"
          title={text.show}
          aria-label={text.show}
          onClick={() => setHidden(false)}
        >
          <Eye size={18} />
        </button>
      </aside>
    )

  const tools = { layers: Layers, help: CircleHelp }
  return (
    <aside ref={panel} className="panel" data-open={open}>
      <Brand />
      <div className="modes glass segments" role="group" aria-label={text.mode}>
        {MODES.map((id) => {
          const Icon = modes[id]
          return (
            <button
              key={id}
              title={text[id]}
              aria-label={text[id]}
              aria-pressed={mode === id}
              onClick={() => {
                close()
                useStore.getState().setMode(id)
              }}
            >
              <Icon size={17} />
              <span>{text[id]}</span>
            </button>
          )
        })}
      </div>

      <div className="tools glass">
        <div role="group" aria-label={text.language} className="language">
          {(['en', 'uk'] as const).map((code) => (
            <button
              key={code}
              lang={code}
              title={languages[code]}
              aria-label={languages[code]}
              aria-pressed={language === code}
              onClick={() => useStore.getState().setLanguage(code)}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>
        <i />
        {(['layers', 'help'] as const).map((menu) => {
          const Icon = tools[menu]
          return (
            <button
              className="icon"
              key={menu}
              title={text[menu]}
              aria-label={text[menu]}
              data-menu={menu}
              aria-expanded={open === menu}
              onClick={() => toggle(menu)}
            >
              <Icon size={18} />
            </button>
          )
        })}
        <button
          className="icon"
          title={text.hide}
          aria-label={text.hide}
          onClick={() => {
            close()
            setHidden(true)
          }}
        >
          <EyeOff size={18} />
        </button>
      </div>

      {comparing ? (
        <div role="status" className="caption glass original">
          {text.lookingAtOriginal}
        </div>
      ) : mode === 'utilities' ? (
        <div className="caption glass">
          <div className="legend">
            <span className="gas">{text.gas}</span>
            <span className="power">{text.power}</span>
            <span className="water">{text.water}</span>
          </div>
          <small>{text.utilityNote}</small>
        </div>
      ) : (
        mode === 'overlay' && (
          <button className="caption glass" onClick={() => toggle('design')}>
            {changes ? text.overlayNote : text.chooseDesign}
          </button>
        )
      )}

      <div className="locations">
        <div className="places glass">
          <button
            className="view-select"
            data-menu="browse"
            aria-expanded={open === 'browse'}
            aria-label={text.browse + ' · ' + current.label[language]}
            onClick={() => toggle('browse')}
          >
            {!view.startsWith('frame-') && (
              <img alt="" src={'/views/' + view + '.webp'} width="64" height="42" />
            )}
            <span className="view-title">
              <small>
                <Grid2X2 size={11} />
                {text.view} {String(index + 1).padStart(2, '0')} / {views.length}
              </small>
              <strong>{current.label[language]}</strong>
            </span>
          </button>
          <button
            className="icon"
            aria-label={text.previous}
            title={text.previous}
            onClick={() => jump(-1)}
          >
            <ChevronLeft size={19} />
          </button>
          <button className="icon" aria-label={text.next} title={text.next} onClick={() => jump(1)}>
            <ChevronRight size={19} />
          </button>
          <i />
          <button
            className="icon"
            aria-label={text.map}
            title={text.map}
            aria-expanded={open === 'map'}
            data-menu="map"
            onClick={() => toggle('map')}
          >
            <Plan size={19} />
          </button>
        </div>
      </div>
      <NavigationBar quiet={!!open || !!yardItem} close={close} />
      <div className="actions">
        <Lighting open={open === 'light'} onClick={() => toggle('light')} />
        {originals && (
          <div className="quick-compare glass">
            <CompareButton compact />
          </div>
        )}
        <button
          className="design-open"
          data-menu="design"
          aria-label={text.design}
          aria-expanded={open === 'design'}
          onClick={() => toggle('design')}
        >
          <SlidersHorizontal size={17} />
          <span>{text.design}</span>
          {changes > 0 && <b>{changes}</b>}
        </button>
      </div>
      {!open && yardItem && <PickedItem id={yardItem} close={close} />}
      {navigation !== 'orbit' && !open && !yardItem && <MovementPad />}
      {open && (
        <section
          className={'sheet glass sheet-' + open}
          role="dialog"
          aria-label={text[open]}
          key={open}
        >
          <header>
            <h2>{text[open]}</h2>
            <button className="icon" onClick={close} aria-label={text.close}>
              <X size={18} />
            </button>
          </header>
          <div className="sheet-body">
            {open === 'design' && <DesignMenu close={close} />}
            {open === 'light' && <SunMenu />}
            {open === 'map' && <SiteMap onChoose={close} />}
            {open === 'browse' && <ViewGallery close={close} />}
            {open === 'layers' && <SiteInfo />}
            {open === 'help' && <Help />}
          </div>
        </section>
      )}
      <PickHint />
    </aside>
  )
}
