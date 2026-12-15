import React, { useState } from 'react'
import { useShop } from '../core.jsx'
import { CargoView, vehicleShapes } from './CargoView.jsx'
import './inspection.css'

export function VehicleInspection({ trip, visible, selectedId, onInspect, onSelect }) {
  const [localZoom, setZoom] = useState(0)
  const controlled = useShop()?.motion?.vehicleZoom
  const zoom = Number.isFinite(controlled) ? Math.max(0, Math.min(100, controlled)) : localZoom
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
      <div className="inspection-bar" style={{ '--vehicle-zoom': zoom + '%' }}>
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
