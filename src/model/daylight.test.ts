import { describe, expect, it } from 'vitest'
import { changeSeason, daylightTimes, SEASONS, seasonOf, sunlight, TIMES } from './daylight.ts'

describe('site daylight', () => {
  it.each(SEASONS)('keeps the selected daylight period in %s', (season) => {
    const date = '2026-10-24'
    for (const part of TIMES) {
      const changed = changeSeason(date + 'T' + daylightTimes(date)[part], season)
      expect(seasonOf(changed)).toBe(season)
      expect(changed.slice(11)).toBe(daylightTimes(changed)[part])
      expect(sunlight(changed, 2).altitude).toBeGreaterThan(0)
    }
  })

  it('places the morning sun in the east and the afternoon sun in the west', () => {
    const date = '2026-06-21'
    const times = daylightTimes(date)
    const direction = (part: keyof typeof times) => sunlight(date + 'T' + times[part], 0).direction
    expect(direction('morning')[0]).toBeLessThan(0)
    expect(direction('afternoon')[0]).toBeGreaterThan(0)
    expect(direction('midday')[0]).toBeCloseTo(0, 1)
    expect(direction('midday')[2]).toBeLessThan(0)
    expect(Math.hypot(...direction('midday'))).toBeCloseTo(1)
  })

  it('uses local civil time and accounts for winter shadows', () => {
    const summer = sunlight('2026-06-21T13:00', 0)
    const winter = sunlight('2026-12-21T12:00', 0)
    expect(summer.altitude).toBeCloseTo(1.1, 1)
    expect(winter.altitude).toBeCloseTo(0.28, 1)
    expect(sunlight('2026-06-21T13:00', 90).direction[0]).toBeCloseTo(-summer.direction[2])
    expect(sunlight('2026-06-21T00:00', 2).altitude).toBeLessThan(0)
  })
})
