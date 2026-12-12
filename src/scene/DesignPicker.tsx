import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  DoubleSide,
  EqualDepth,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Vector2,
} from 'three'
import { usePicking, type EditId } from '../state/picking.ts'
import { hitTest, visitMeshes } from './picking/hit.ts'

function primary(e: PointerEvent) {
  return e.isPrimary && !e.altKey && !e.ctrlKey && !e.shiftKey && !e.metaKey
}

function moved(start: PointerEvent, end: PointerEvent) {
  return Math.hypot(start.clientX - end.clientX, start.clientY - end.clientY) > 5
}

export function DesignPicker() {
  const { gl, camera, scene, invalidate } = useThree()
  const enabled = usePicking((s) => s.enabled)
  const active = usePicking((s) => s.overList ?? s.hovered)
  const previous = useRef(new Matrix4())
  const overlays = useRef<Mesh[]>([])
  const glow = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#ffac42',
        opacity: 0.16,
        transparent: true,
        blending: AdditiveBlending,
        side: DoubleSide,
        forceSinglePass: true,
        depthWrite: false,
        // Match only covered samples, including the holes in cutout wire.
        depthFunc: EqualDepth,
      }),
    [],
  )
  const ghost = useMemo(
    () =>
      new MeshBasicMaterial({
        color: '#ffb74f',
        opacity: 0.28,
        transparent: true,
        side: DoubleSide,
        forceSinglePass: true,
        depthWrite: false,
      }),
    [],
  )
  useEffect(
    () => () => {
      glow.dispose()
      ghost.dispose()
    },
    [glow, ghost],
  )
  useEffect(() => {
    invalidate()
  }, [active, enabled, invalidate])

  // Glazing samples the unmodified scene at 0.75. Keep the extra draw calls
  // confined to PhotographicPass (1), without touching shared materials.
  useFrame(() => {
    if (!enabled) return
    camera.updateMatrixWorld()
    const view = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const { hovered, overList, setHovered } = usePicking.getState()
    const changed = !previous.current.equals(view)
    previous.current.copy(view)
    if (changed && hovered) setHovered(null)
    const id = overList ?? (changed ? null : hovered)
    if (!id) return
    visitMeshes(scene, camera, (mesh, target) => {
      if (target !== id) return
      const opaque = Array.isArray(mesh.material) || mesh.material.depthWrite
      const overlay = new Mesh(mesh.geometry, opaque ? glow : ghost)
      overlay.matrixAutoUpdate = false
      overlay.matrix.copy(mesh.matrixWorld)
      overlay.renderOrder = 10
      overlay.layers.mask = mesh.layers.mask
      overlays.current.push(overlay)
    })
    if (!overList && !overlays.current.length) setHovered(null)
    for (const mesh of overlays.current) scene.add(mesh)
  }, 0.9)
  useFrame(() => {
    for (const mesh of overlays.current) mesh.removeFromParent()
    overlays.current.length = 0
  }, 1.1)

  useEffect(() => {
    if (!enabled) return
    const canvas = gl.domElement
    let start: PointerEvent | null = null
    let frame = 0
    let timer = 0
    let lastTap: PointerEvent | null = null
    const pick = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const ndc = new Vector2(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
      )
      return hitTest(scene, camera, ndc)
    }
    const hover = (id: EditId | null) => {
      const state = usePicking.getState()
      if (state.hovered !== id) state.setHovered(id)
    }
    const unsubscribe = usePicking.subscribe(({ hovered }, prev) => {
      if (hovered === prev.hovered) return
      if (hovered) canvas.style.cursor = 'pointer'
      else if (canvas.style.cursor === 'pointer') canvas.style.cursor = ''
    })
    const leave = () => {
      cancelAnimationFrame(frame)
      start = null
      hover(null)
    }
    const cancel = () => {
      leave()
      clearTimeout(timer)
    }
    const down = (e: PointerEvent) => {
      cancel()
      if (primary(e) && e.button === 0) start = e
    }
    const move = (e: PointerEvent) => {
      if (start && (moved(start, e) || !primary(e))) start = null
      if (e.buttons) return
      if (e.pointerType === 'touch' || !primary(e)) return leave()
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const id = pick(e)
        if (!id) return hover(null)
        const style = document.documentElement.style
        style.setProperty('--pick-x', e.clientX + 'px')
        style.setProperty('--pick-y', e.clientY + 'px')
        hover(id)
      })
    }
    const up = (e: PointerEvent) => {
      const from = start
      start = null
      if (!from || e.pointerId !== from.pointerId || e.button !== 0 || !primary(e) || moved(from, e))
        return
      if (e.pointerType === 'touch') {
        const prior = lastTap
        lastTap = e
        if (
          prior &&
          e.timeStamp - prior.timeStamp <= 300 &&
          Math.hypot(prior.clientX - e.clientX, prior.clientY - e.clientY) <= 24
        ) {
          lastTap = null
          return
        }
      }
      const id = pick(e)
      if (!id) return
      // Give camera focus (double click or double tap) first refusal.
      camera.updateMatrixWorld()
      const view = camera.matrixWorld.clone()
      const pending = usePicking.getState()
      timer = window.setTimeout(() => {
        const state = usePicking.getState()
        if (state.enabled && pending.selected === state.selected && view.equals(camera.matrixWorld)) {
          state.select(id)
        }
      }, 310)
    }
    const controller = new AbortController()
    const options = { signal: controller.signal }
    canvas.addEventListener('pointerdown', down, options)
    canvas.addEventListener('pointermove', move, options)
    canvas.addEventListener('pointerup', up, options)
    canvas.addEventListener('pointerleave', leave, options)
    canvas.addEventListener('pointercancel', cancel, options)
    canvas.addEventListener('dblclick', cancel, options)
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.target !== canvas) cancel()
      },
      options,
    )
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'Escape') cancel()
      },
      options,
    )
    window.addEventListener('blur', cancel, options)
    return () => {
      controller.abort()
      cancel()
      unsubscribe()
    }
  }, [enabled, gl, scene, camera])
  return null
}
