import React, { useEffect, useState } from 'react'
import { IconPlayerPauseFilled, IconPlayerPlayFilled, IconRefresh } from '@tabler/icons-react'
import { CartonView } from './CartonView.jsx'
import { CargoView, vehicleShapes } from './CargoView.jsx'
import './inspection.css'

const duration = 8
const still = 4.7

export function PackingInspection() {
  // The fitted cutaway is a poster, not an autoplaying or partially played clip.
  const [time, setTime] = useState(null)
  const [start, setStart] = useState(null)
  const playing = start !== null
  const replay = time === duration
  const current = time ?? still
  useEffect(() => {
    if (start === null) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const from = performance.now()
    let frame
    function tick(now) {
      const next = Math.min(duration, start + Math.max(0, now - from) / 1000)
      // With motion reduction, user-requested playback advances between
      // stills. Explicit scrubbing always gives frame-level control.
      if (reduced && next < duration) setTime(start + Math.floor(next - start))
      else setTime(next)
      if (next >= duration) setStart(null)
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [start])
  const toggle = () => {
    if (playing) {
      setStart(null)
      return
    }
    const from = replay || time === null ? 0 : time
    setTime(from)
    setStart(from)
  }
  const Action = playing ? IconPlayerPauseFilled : replay ? IconRefresh : IconPlayerPlayFilled
  const label = playing ? 'Pause' : replay ? 'Replay' : 'Play'
  return (
    <div className="inspection inspection-pack" role="group" aria-label="Packing preview">
      <CartonView t={current} />
      <div className="inspection-bar">
        <button type="button" onClick={toggle} aria-label={label + ' packing'}>
          <Action size={16} stroke={1.8} aria-hidden="true" />
          {label}
        </button>
        <input
          type="range"
          min="0"
          max={duration}
          step=".05"
          value={current}
          aria-label="Packing progress"
          aria-valuetext={current.toFixed(1) + ' of 8 seconds'}
          onChange={(e) => {
            setStart(null)
            setTime(e.currentTarget.valueAsNumber)
          }}
        />
        <span className="inspection-time" aria-hidden="true">
          {current.toFixed(1)} / 8s
        </span>
      </div>
    </div>
  )
}

export function VehicleInspection({ trip, visible, selectedId, onInspect, onSelect }) {
  const [zoom, setZoom] = useState(0)
  const t = zoom * 0.028
  const shapes = vehicleShapes(t, visible, selectedId)
  return (
    <div className="inspection inspection-vehicle">
      <div className="inspection-stage">
        <CargoView t={t} trip={{ ...trip, packages: visible }} inspection selectedId={selectedId} />
        <svg
          viewBox="0 0 1160 770"
          role="group"
          aria-label="Select a carton to locate its order"
          onClick={() => onSelect(null)}
        >
          {shapes.map(({ box, points }) => {
            const description =
              '#' +
              box.id +
              ' · ' +
              box.carrier +
              ' · Load ' +
              box.load +
              ' · ' +
              (box.z ? box.z + '″ above floor' : 'Floor') +
              ' · ' +
              box.x +
              '″ from hatch'
            return (
              <polygon
                key={box.id}
                points={points}
                role="button"
                tabIndex={0}
                aria-label={description}
                aria-pressed={selectedId === box.id}
                onFocus={() => onInspect(box.id)}
                onBlur={() => onInspect(null)}
                onMouseEnter={() => onInspect(box.id)}
                onMouseLeave={() => onInspect(null)}
                onClick={(e) => {
                  e.stopPropagation()
                  onSelect(box.id)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect(box.id)
                  }
                }}
              >
                <title>{description}</title>
              </polygon>
            )
          })}
        </svg>
      </div>
      <div className="inspection-bar">
        <button type="button" onClick={() => setZoom(0)} aria-label="Show full vehicle">
          Full view
        </button>
        <input
          type="range"
          min="0"
          max="100"
          value={zoom}
          aria-label="Vehicle zoom"
          onChange={(e) => setZoom(e.currentTarget.valueAsNumber)}
        />
        <button type="button" onClick={() => setZoom(100)} aria-label="Zoom into cargo bay">
          Cargo bay
        </button>
      </div>
    </div>
  )
}
