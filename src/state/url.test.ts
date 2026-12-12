import { describe, expect, it } from 'vitest'
import { DEFAULT_DATE_TIME, DEFAULT_LAYERS, parseQuery, toQuery } from './url.ts'

const options = { presets: ['baseline', 'a', 'b'], views: ['top', 'road', 'eye'] }

describe('URL state', () => {
  it('uses defaults for an empty query', () => {
    expect(parseQuery('', options)).toEqual({
      preset: 'baseline',
      view: 'top',
      layers: DEFAULT_LAYERS,
      dateTime: DEFAULT_DATE_TIME,
    })
  })

  it('reads the preset and view', () => {
    expect(parseQuery('?preset=a&view=road', options)).toMatchObject({ preset: 'a', view: 'road' })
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
      layers: { ...DEFAULT_LAYERS, variants: false },
      dateTime: '2026-12-21T09:30',
    }
    const query = toQuery(state)
    expect(query).toBe('?preset=b&view=eye&layers=model&t=2026-12-21T09:30')
    expect(parseQuery(query, options)).toEqual(state)
  })

  it('omits default layers and time from the URL', () => {
    expect(toQuery(parseQuery('?preset=a&view=road', options))).toBe('?preset=a&view=road')
  })
})
