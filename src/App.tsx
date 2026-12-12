import { useEffect } from 'react'
import './App.css'
import { presetIds } from './model/index.ts'
import { SceneCanvas } from './scene/SceneCanvas.tsx'
import { useStore } from './state/store.ts'
import { Panel } from './ui/Panel.tsx'

function App() {
  const language = useStore((s) => s.language)
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  // Number keys select presets in display order.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable || event.target.closest('input, select, textarea')))
      )
        return
      const preset = presetIds[Number(event.key) - 1]
      if (preset) useStore.getState().setPreset(preset)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <div className="app">
      <SceneCanvas />
      <Panel />
    </div>
  )
}

export default App
