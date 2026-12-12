import { afterEach, expect, it, vi } from 'vitest'
import { effectiveDesign, useStore } from './store.ts'
import { toQuery } from './url.ts'

const state = useStore.getState
afterEach(() => {
  useStore.setState(useStore.getInitialState())
})

it('previews the existing site without changing the shared design', () => {
  const baseline = effectiveDesign(state())
  state().setPreset('a')
  state().setTrim('pine')
  state().setMatchVeranda(false)
  state().setRemoved(['wood', 'garden', 'wood'])
  state().toggleYard('pen')
  state().toggleYard('wood')
  const design = effectiveDesign(state())
  expect(design).toEqual({
    preset: 'a',
    trim: 'pine',
    matchVeranda: false,
    removed: ['garden', 'pen'],
  })
  const query = toQuery(state())
  state().setComparing(true)
  expect(effectiveDesign(state())).toEqual(baseline)
  expect(toQuery(state())).toBe(query)
  state().toggleLayer('variants')
  state().setComparing(false)
  expect(effectiveDesign(state())).toEqual(baseline)
  state().toggleLayer('variants')
  expect(effectiveDesign(state())).toEqual(design)
})

it('resets only design choices and keeps stick motion transient', () => {
  state().setNavigation('walk')
  state().setSky('overcast')
  state().setView(state().view)
  const before = state()
  state().setStick(1, -1)
  expect(toQuery(state())).toBe(toQuery(before))
  state().setPreset('b')
  state().setTrim('brick')
  state().setMatchVeranda(false)
  state().toggleYard('rear')
  state().resetDesign()
  expect(state()).toEqual({ ...before, stick: { x: 1, z: -1 } })
  state().setNavigation('fly')
  expect(state().stick).toEqual({ x: 0, z: 0 })
})

it('skips history writes for transient controls', async () => {
  const replaceState = vi.fn()
  vi.stubGlobal('window', {
    location: { pathname: '/', search: '?nav=walk&remove=pen' },
    history: { replaceState },
  })
  try {
    vi.resetModules()
    const { useStore } = await import('./store.ts')
    const current = useStore.getState()
    expect(current).toMatchObject({ navigation: 'walk', removed: ['pen'] })
    replaceState.mockClear()
    current.setStick(0, 1)
    current.setComparing(true)
    expect(replaceState).not.toHaveBeenCalled()
    current.toggleYard('wood')
    expect(replaceState).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
    vi.resetModules()
  }
})
