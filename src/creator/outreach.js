import { useEffect, useEffectEvent, useState } from 'react'
import { prospects } from '../prospects.js'

export const duration = 8.4
export const progress = (time, from, to) => Math.max(0, Math.min(1, (time - from) / (to - from)))

// Each cursor and its UI share one playhead. No independent timers to drift
// during a pause, a resize, or frame-by-frame playback.
export const lanes = prospects.map(({ code }, index) => {
  const profile = 0.85 + index * 0.14
  const match = 1.8 + index * 0.17
  const write = 2.74 + index * 0.23
  const ready = 6.08 + index * 0.24
  const left = index % 2 === 1
  const at = (time, part, x, y) => [time, '.scout-' + code + ' .scout-' + part, left ? 1 - x : x, y]
  const start = 0.03 + index * 0.12
  return {
    profile,
    match,
    write,
    ready,
    cursor: {
      start,
      end: ready + 1.42,
      index,
      left,
      label: 'Scout ' + (index + 1),
      clicks: [profile, match, write, ready + 0.47],
      track: [
        [start, '.scout-controls', 0.16 + index * 0.18, 0.65],
        at(profile - 0.06, 'portrait', 0.34, 0.51),
        at(profile + 0.17, 'portrait', 0.34, 0.51),
        at(match - 0.08, 'fit', 0.22, 0.47),
        at(match + 0.17, 'fit', 0.22, 0.47),
        at(write - 0.09, 'copy', 0.14, 0.14),
        at(write + 0.1, 'copy', 0.14, 0.14),
        at(write + 0.82, 'copy', 0.4, 0.34),
        at(write + 1.55, 'copy', 0.2, 0.5),
        at(write + 2.24, 'copy', 0.42, 0.65),
        at(ready, 'copy', 0.28, 0.82),
        at(ready + 0.4, 'outcome', 0.37, 0.24),
        at(ready + 0.8, 'outcome', 0.37, 0.24),
        at(ready + 1.42, 'outcome', 0.29, 0.3),
      ],
    },
  }
})
export const agents = lanes.map((lane) => lane.cursor)

export function laneAt(person, time, keep, approved, valid) {
  const { profile, match, write, ready } = lanes[prospects.findIndex((p) => p.code === person.code)]
  const complete = time >= ready + 0.47
  const phase =
    time < profile
      ? 'looking'
      : time < match
        ? 'profile'
        : time < write
          ? 'fit'
          : time < ready
            ? 'pitch'
            : 'check'
  const fraction = progress(time, write, ready)
  const light = (from, to) =>
    progress(time, from - 0.04, from + 0.16) * (1 - progress(time, to - 0.3, to))
  const style = {
    '--scout-reading': light(profile, match),
    '--scout-matching': light(match, write),
    '--scout-writing': light(write, ready + 0.42),
  }
  let outcome = 'Reading profile'
  if (phase === 'fit') outcome = 'Matching product'
  if (phase === 'pitch') outcome = keep ? 'Checking draft' : 'Writing pitch'
  if (phase === 'check') outcome = 'Checking fit'
  if (complete) {
    if (approved) outcome = 'Approved'
    else if (!valid) outcome = 'Empty draft'
    else outcome = keep ? 'Edit kept' : 'Ready for review'
  }
  return {
    phase,
    style,
    outcome,
    complete,
    fraction,
    fade: keep ? 1 : progress(Math.abs(time - write), 0, 0.2),
    rotation: (time - profile) * 390,
  }
}

export function statusLine({ active, time, paused }, staged, valid, approved) {
  if (!active) {
    if (!staged) return 'Draft 4 personalized pitches. Nothing is sent.'
    const total = prospects.length
    const count = valid + (valid === 1 ? ' unsent draft' : ' unsent drafts')
    if (valid < total) return count + ' · ' + (total - valid) + ' empty'
    return count + (approved === total ? ' · All approved' : ' · Ready for review')
  }
  if (paused) return 'Liveswarm paused'
  if (time < lanes[0].match) return '4 agents reading creator profiles'
  if (time < lanes[0].write) return 'Matching products to 4 creators'
  if (time < lanes.at(-1).ready) return 'Preparing 4 unsent pitches'
  return 'Checking drafts for review'
}

export function useOutreachRun(override, onFinish) {
  const [age, setAge] = useState(null)
  const [paused, setPaused] = useState(false)
  const running = age !== null && override == null
  const finish = useEffectEvent(onFinish)
  const reduce = '(prefers-reduced-motion: reduce)'

  function start() {
    if (window.matchMedia(reduce).matches) {
      onFinish()
      return
    }
    setPaused(false)
    setAge(0)
  }

  function cancel() {
    setAge(null)
    setPaused(false)
  }

  useEffect(() => {
    if (!running) return
    function key(event) {
      if (event.key === 'Escape') cancel()
    }
    const media = window.matchMedia(reduce)
    function skip() {
      if (media.matches) {
        cancel()
        finish()
      }
    }
    document.addEventListener('keydown', key)
    media.addEventListener('change', skip)
    return () => {
      document.removeEventListener('keydown', key)
      media.removeEventListener('change', skip)
    }
  }, [running])

  useEffect(() => {
    if (!running || paused) return
    let frame
    const startAt = performance.now() - age * 1000
    function tick(now) {
      const elapsed = Math.max(0, (now - startAt) / 1000)
      if (elapsed >= duration) {
        setAge(null)
        finish()
      } else {
        setAge(elapsed)
        frame = requestAnimationFrame(tick)
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running, paused])

  const time = override ?? age
  return {
    time,
    active: time != null && time >= 0 && time < duration,
    paused,
    toggle: () => setPaused((previous) => !previous),
    cancel,
    start,
  }
}
