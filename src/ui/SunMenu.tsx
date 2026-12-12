import { Cloud, Flower2, Leaf, Moon, Snowflake, Sun, Sunrise, Sunset, Trees } from 'lucide-react'
import { useId, useMemo, useRef, useState } from 'react'
import { messages } from '../i18n.ts'
import { changeSeason, daylightTimes, SEASONS, seasonOf, sunlight, TIMES } from '../model/daylight.ts'
import { useStore } from '../state/store.ts'
import { SKIES } from '../state/url.ts'
import './SunMenu.css'

const seasons = { spring: Flower2, summer: Trees, autumn: Leaf, winter: Snowflake }
const skies = { sunny: Sun, overcast: Cloud }
const labels = {
  en: { time: 'Kyiv time', elevation: 'Sun elevation' },
  uk: { time: 'Київський час', elevation: 'Висота сонця' },
}

function clock(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

const horizon = 54
// Compress the part of the trajectory below the horizon so daylight remains legible.
function height(altitude: number) {
  return horizon - Math.sin(altitude) * (altitude < 0 ? 22 : 48)
}

function SunPath() {
  const { language, dateTime, setDateTime } = useStore()
  const text = messages[language]
  const label = labels[language]
  const date = dateTime.slice(0, 11)
  const times = useMemo(() => daylightTimes(date), [date])
  const gradient = useId()
  const dragging = useRef(false)
  const [preview, setPreview] = useState<number | null>(null)
  const [hour, minute] = dateTime.slice(11).split(':').map(Number)
  const minutes = preview ?? hour * 60 + minute
  const time = clock(minutes)
  const { altitude } = sunlight(date + time, 0)
  const path = useMemo(() => {
    // Sample in Kyiv civil time, using the same solar position as the scene.
    return Array.from({ length: 97 }, (_, index) => {
      const minute = Math.min(index * 15, 1439)
      return `${index * 3},${height(sunlight(date + clock(minute), 0).altitude)}`
    }).join(' ')
  }, [date])

  return (
    <div>
      <div className="sun-readout" title={text.sunlight}>
        <time>{time}</time>
        <span>{label.time}</span>
        <span>
          {label.elevation} {Math.round((altitude * 180) / Math.PI)}°
        </span>
      </div>
      <div className="sun-chart">
        <svg aria-hidden="true" viewBox="0 0 288 84" preserveAspectRatio="none">
          <defs>
            <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".28" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 54H288 M72 8V78 M144 8V78 M216 8V78"
            stroke="white"
            opacity=".16"
            strokeDasharray="2 3"
          />
          <polyline points={`0,84 ${path} 288,84`} fill={`url(#${gradient})`} />
          <polyline points={path} fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
        <div
          aria-hidden="true"
          className="sun-marker"
          style={{ left: `${(100 * minutes) / 1439}%`, top: height(altitude) }}
        >
          {altitude < 0 && <Moon size={13} />}
        </div>
        <input
          type="range"
          min={0}
          max={1439}
          value={minutes}
          aria-label={label.time}
          aria-valuetext={time}
          onPointerDown={(event) => {
            if (event.button !== 0) return
            dragging.current = true
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onChange={(event) => {
            const value = event.currentTarget.valueAsNumber
            if (dragging.current) setPreview(value)
            else setDateTime(date + clock(value))
          }}
          onLostPointerCapture={(event) => {
            if (dragging.current) setDateTime(date + clock(event.currentTarget.valueAsNumber))
            dragging.current = false
            setPreview(null)
          }}
          onPointerCancel={() => {
            dragging.current = false
            setPreview(null)
          }}
        />
        <div className="sun-axis" aria-hidden="true">
          {['00', '06', '12', '18', '24'].map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>
      </div>
      <div className="sun-options sun-presets" role="group" aria-label={text.time}>
        {TIMES.map((part) => {
          const Icon = part === 'early' ? Sunrise : part === 'late' ? Sunset : Sun
          return (
            <button
              key={part}
              title={text[part]}
              aria-label={`${text[part]} ${times[part]}`}
              aria-pressed={time === times[part]}
              onClick={() => setDateTime(date + times[part])}
            >
              <Icon size={part === 'morning' || part === 'afternoon' ? 15 : 18} />
              <time>{times[part]}</time>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function SunMenu() {
  const { language, dateTime, setDateTime, sky, setSky } = useStore()
  const text = messages[language]
  return (
    <div className="sun-menu">
      <SunPath />
      <div>
        <div className="sun-label">{text.season}</div>
        <div className="sun-options" role="group" aria-label={text.season}>
          {SEASONS.map((key) => {
            const Icon = seasons[key]
            return (
              <button
                key={key}
                aria-pressed={seasonOf(dateTime) === key}
                onClick={() => setDateTime(changeSeason(dateTime, key))}
              >
                <Icon size={18} />
                {text[key]}
              </button>
            )
          })}
        </div>
      </div>
      <div>
        <div className="sun-label">{text.sky}</div>
        <div className="sun-options sun-sky" role="group" aria-label={text.sky}>
          {SKIES.map((key) => {
            const Icon = skies[key]
            return (
              <button key={key} aria-pressed={sky === key} onClick={() => setSky(key)}>
                <Icon size={17} />
                {text[key]}
              </button>
            )
          })}
        </div>
      </div>
      <label>
        <span className="sun-label">{text.date}</span>
        <input
          type="datetime-local"
          value={dateTime}
          onChange={(event) => setDateTime(event.currentTarget.value)}
        />
      </label>
    </div>
  )
}
