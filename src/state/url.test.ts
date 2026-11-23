import { describe, expect, it } from 'vitest'
import { DEFAULT_DATE_TIME, DEFAULT_LAYERS, parseQuery, toQuery } from './url.ts'

const options = { presets: ['baseline', 'a', 'b'], views: ['top', 'road', 'eye'] }

describe('синхронизация с URL', () => {
  it('пустой URL даёт значения по умолчанию', () => {
    expect(parseQuery('', options)).toEqual({
      preset: 'baseline',
      view: 'top',
      layers: DEFAULT_LAYERS,
      dateTime: DEFAULT_DATE_TIME,
    })
  })

  it('читает ?preset=a&view=road', () => {
    expect(parseQuery('?preset=a&view=road', options)).toMatchObject({ preset: 'a', view: 'road' })
  })

  it('неизвестные значения заменяет на умолчания', () => {
    expect(parseQuery('?preset=zzz&view=moon&t=вчера', options)).toMatchObject({
      preset: 'baseline',
      view: 'top',
      dateTime: DEFAULT_DATE_TIME,
    })
  })

  it('туда и обратно без потерь', () => {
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

  it('умолчания в URL не попадают', () => {
    expect(toQuery(parseQuery('?preset=a&view=road', options))).toBe('?preset=a&view=road')
  })
})
