import SunCalc from 'suncalc'
import type { Vec3 } from './schema.ts'

// Rounded to half a degree to avoid publishing the property's exact coordinates.
const location = { latitude: 50.5, longitude: 30, approx: true }
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Kyiv',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const
export type Season = (typeof SEASONS)[number]
export const TIMES = ['early', 'morning', 'midday', 'afternoon', 'late'] as const
export type DayPart = (typeof TIMES)[number]

const dates: Record<Season, string> = {
  spring: '04-24',
  summer: '06-21',
  autumn: '10-24',
  winter: '01-16',
}

export function seasonOf(dateTime: string): Season {
  const month = Number(dateTime.slice(5, 7))
  return SEASONS[Math.floor(((month + 9) % 12) / 3)]
}

/** Space the choices around solar noon, staying just inside the daylight hours. */
export function daylightTimes(date: string) {
  const { sunrise, solarNoon, sunset } = SunCalc.getTimes(
    new Date(date.slice(0, 10) + 'T12:00Z'),
    location.latitude,
    location.longitude,
  )
  const noon = solarNoon.getTime()
  const fromNoon = (end: Date, fraction: number) =>
    clock.format(noon + (end.getTime() - noon) * fraction)
  return {
    early: fromNoon(sunrise, 0.89),
    morning: fromNoon(sunrise, 0.46),
    midday: clock.format(noon),
    afternoon: fromNoon(sunset, 0.46),
    late: fromNoon(sunset, 0.89),
  }
}

export function changeSeason(dateTime: string, season: Season) {
  const date = dateTime.slice(0, 5) + dates[season]
  const times = daylightTimes(dateTime)
  const part = TIMES.find((key) => times[key] === dateTime.slice(11))
  return date + 'T' + (part ? daylightTimes(date)[part] : dateTime.slice(11))
}

function minutes(time: string) {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
}

/** Resolve the site's civil time independently of the viewer's time zone. */
function localInstant(dateTime: string) {
  const noon = Date.parse(dateTime.slice(0, 10) + 'T12:00Z')
  const elapsed = minutes(dateTime.slice(11)) - minutes(clock.format(noon))
  const instant = noon + elapsed * 60_000
  // The UTC offset can change between midnight and noon on DST transition days.
  const correction = minutes(dateTime.slice(11)) - minutes(clock.format(instant))
  return new Date(instant + (Math.abs(correction) === 60 ? correction * 60_000 : 0))
}

export function sunlight(dateTime: string, northAngle: number) {
  const { altitude, azimuth } = SunCalc.getPosition(
    localInstant(dateTime),
    location.latitude,
    location.longitude,
  )
  // SunCalc measures from south towards west. In the site frame west is approximately +X.
  const angle = azimuth + (northAngle * Math.PI) / 180
  const horizontal = Math.cos(altitude)
  const direction: Vec3 = [
    horizontal * Math.sin(angle),
    Math.sin(altitude),
    -horizontal * Math.cos(angle),
  ]
  return { direction, altitude }
}
