import { useEffect, useEffectEvent, useState } from 'react'
import { finishAt } from './desk.js'

const reduced = '(prefers-reduced-motion: reduce)'

export function useRun(override, initial, onDone) {
  const [age, seek] = useState(initial ? 0 : null)
  const [paused, pause] = useState(false)
  const active = age != null && override == null
  const cancel = () => {
    seek(null)
    pause(false)
  }
  const finish = () => {
    cancel()
    onDone()
  }
  const done = useEffectEvent(finish)
  function run() {
    if (window.matchMedia(reduced).matches) return finish()
    pause(false)
    seek(0)
  }
  useEffect(() => {
    if (!active) return
    const keys = (e) => {
      if (e.key === 'Escape') cancel()
    }
    const media = window.matchMedia(reduced)
    const skip = () => {
      if (media.matches) done()
    }
    skip()
    document.addEventListener('keydown', keys)
    media.addEventListener('change', skip)
    return () => {
      document.removeEventListener('keydown', keys)
      media.removeEventListener('change', skip)
    }
  }, [active])
  useEffect(() => {
    if (!active || paused) return
    const start = performance.now() - age * 1000
    let frame
    const advance = (now) => {
      const elapsed = Math.max(0, (now - start) / 1000)
      if (elapsed >= finishAt) return done()
      seek(elapsed)
      frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  }, [active, paused])
  return { t: override ?? age, run, paused, toggle: () => pause(!paused), cancel, finish }
}
