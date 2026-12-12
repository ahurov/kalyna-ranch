import { useEffect, useRef, type PointerEvent } from 'react'
import { useStore } from '../state/store.ts'
import './MovementPad.css'

const labels = {
  en: 'Drag to move. Release to stop.',
  uk: 'Перетягніть для руху. Відпустіть, щоб зупинитися.',
}

function move(x: number, z: number) {
  const { stick, setStick } = useStore.getState()
  if (x !== stick.x || z !== stick.z) setStick(x, z)
}

export function MovementPad() {
  const language = useStore((s) => s.language)
  const stick = useStore((s) => s.stick)
  const pad = useRef<HTMLDivElement>(null)
  const pointer = useRef<number | null>(null)

  function stop() {
    const id = pointer.current
    if (id === null) return
    pointer.current = null
    if (pad.current?.hasPointerCapture(id)) pad.current.releasePointerCapture(id)
    move(0, 0)
  }

  useEffect(() => {
    window.addEventListener('blur', stop)
    document.addEventListener('visibilitychange', stop)
    return () => {
      window.removeEventListener('blur', stop)
      document.removeEventListener('visibilitychange', stop)
      stop()
    }
  }, [])

  function drag(event: PointerEvent<HTMLDivElement>) {
    if (pointer.current !== event.pointerId) return
    const { left, top, width } = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - left - width / 2
    const z = top + width / 2 - event.clientY
    const distance = Math.hypot(x, z)
    // Ignore small shifts at rest, then ramp up to full speed at the thumb's travel limit.
    const deadZone = width * 0.07
    if (distance <= deadZone) return move(0, 0)
    const speed = Math.min(1, (distance - deadZone) / (width * 0.3 - deadZone))
    move((speed * x) / distance, (speed * z) / distance)
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    if (pointer.current === event.pointerId) stop()
  }

  return (
    <div
      ref={pad}
      className="movement-pad"
      role="group"
      aria-label={labels[language]}
      onPointerDown={(event) => {
        if (pointer.current !== null || event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        pointer.current = event.pointerId
        drag(event)
      }}
      onPointerMove={drag}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d="M45 15l5-4 5 4M85 45l4 5-4 5M45 85l5 4 5-4M15 45l-4 5 4 5" />
        <circle cx={50 + stick.x * 30} cy={50 - stick.z * 30} r="18" />
      </svg>
    </div>
  )
}
