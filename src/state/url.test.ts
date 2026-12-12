import { describe, expect, it } from 'vitest'
import { DEFAULT_DATE_TIME, DEFAULT_LAYERS, parseQuery, toQuery } from './url.ts'

const options = { presets: ['baseline', 'a', 'b'], views: ['top', 'road', 'eye'] }

describe('URL state', () => {
  it('uses defaults for an empty query', () => {
    expect(parseQuery('', options)).toEqual({
      preset: 'baseline',
      view: 'top',
      navigation: 'orbit' as const,
      removed: [],
      mode: 'realistic',
      sky: 'sunny',
      trim: 'blue',
      matchVeranda: true,
      layers: DEFAULT_LAYERS,
      dateTime: DEFAULT_DATE_TIME,
    })
  })

  it('keeps the trim independent of the fence and falls back to existing paint', () => {
    const state = parseQuery('?preset=a&trim=oxblood', options)
    expect(state).toMatchObject({ trim: 'oxblood', matchVeranda: true, preset: 'a' })
    expect(parseQuery(toQuery(state), options)).toEqual(state)
    expect(parseQuery('?trim=unknown', options).trim).toBe('blue')
  })

  it('preserves exposed brick with the existing blue veranda', () => {
    const state = parseQuery('?trim=brick&veranda=blue', options)
    expect(state).toMatchObject({ trim: 'brick', matchVeranda: false })
    expect(parseQuery(toQuery(state), options)).toEqual(state)
  })

  it('keeps overcast lighting across shared views and validates sky choices', () => {
    const state = parseQuery('?sky=overcast&t=2026-11-22T15:40', options)
    expect(state.sky).toBe('overcast')
    expect(parseQuery(toQuery(state), options)).toEqual(state)
    expect(parseQuery('?sky=unknown', options).sky).toBe('sunny')
  })

  it('round-trips navigation and canonicalizes repeated yard selections', () => {
    const state = parseQuery('?nav=walk&remove=wood,pen,unknown&remove=garden,wood', options)
    expect(state.removed).toEqual(['garden', 'pen', 'wood'])
    expect(toQuery(state)).toBe('?preset=baseline&view=top&nav=walk&remove=garden,pen,wood')
    expect(parseQuery(toQuery(state), options)).toEqual(state)
    expect(parseQuery('?nav=fly', options).navigation).toBe('fly')
    expect(toQuery(parseQuery('?nav=unknown&remove=old', options))).toBe('?preset=baseline&view=top')
  })

  it('reads the preset and view', () => {
    expect(parseQuery('?preset=a&view=road', options)).toMatchObject({ preset: 'a', view: 'road' })
  })

  it('retains the viewing mode and rejects impossible dates', () => {
    const state = parseQuery('?preset=a&mode=overlay&t=2026-02-31T35:00', options)
    expect(state.mode).toBe('overlay')
    expect(state.dateTime).toBe(DEFAULT_DATE_TIME)
    expect(parseQuery(toQuery(state), options)).toEqual(state)
    expect(parseQuery('?mode=invalid', options).mode).toBe('realistic')
    expect(parseQuery('?layers=model,utilities', options).mode).toBe('utilities')
  })

  it('falls back to defaults for invalid values', () => {
    expect(parseQuery('?preset=zzz&view=moon&t=yesterday', options)).toMatchObject({
      preset: 'baseline',
      view: 'top',
      dateTime: DEFAULT_DATE_TIME,
    })
  })

  it('ignores obsolete layers in old links', () => {
    expect(parseQuery('?layers=old', options).layers).toEqual(DEFAULT_LAYERS)
    expect(parseQuery('?layers=old,model', options).layers).toEqual({
      ...DEFAULT_LAYERS,
      variants: false,
    })
  })

  it('preserves an explicit request to hide every layer', () => {
    const state = parseQuery('?layers=', options)
    expect(Object.values(state.layers).every((enabled) => !enabled)).toBe(true)
    expect(parseQuery(toQuery(state), options)).toEqual(state)
  })

  it('round-trips the full state', () => {
    const state = {
      preset: 'b',
      view: 'eye',
      navigation: 'orbit' as const,
      removed: [],
      mode: 'realistic' as const,
      sky: 'sunny' as const,
      trim: 'pine' as const,
      matchVeranda: false,
      layers: { ...DEFAULT_LAYERS, variants: false },
      dateTime: '2026-12-21T09:30',
    }
    const query = toQuery(state)
    expect(query).toBe('?preset=b&view=eye&trim=pine&veranda=blue&layers=model&t=2026-12-21T09:30')
    expect(parseQuery(query, options)).toEqual(state)
  })

  it('omits default layers and time from the URL', () => {
    expect(toQuery(parseQuery('?preset=a&view=road', options))).toBe('?preset=a&view=road')
  })
})
