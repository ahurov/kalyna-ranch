import { useEffect } from 'react'
import './App.css'
import { presetIds } from './model/index.ts'
import { SceneCanvas } from './scene/SceneCanvas.tsx'
import { useStore } from './state/store.ts'
import { Panel } from './ui/Panel.tsx'

function App() {
  // Хоткеи 1/2/3 переключают пресеты.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return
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
