import React, { useState } from 'react'
import { presets } from './cargo.js'
import { VehicleInspection } from './studio/Inspection.jsx'
import './load-diagram.css'

export const carrierColors = { UPS: '#CD8B32', USPS: '#567FA4', FedEx: '#BE654C' }
const faces = {
  UPS: { top: '#EFC580', end: '#B3762D', side: '#DDA351' },
  USPS: { top: '#A6C4DC', end: '#4B7496', side: '#759FBE' },
  FedEx: { top: '#EEAB91', end: '#A54E37', side: '#D67A5E' },
}
const inch = (n) => Number(n.toFixed(2)) + '″'
const order = (id) => (String(id).startsWith('#') ? id : '#' + id)
const layerLabel = (z) => (z === 0 ? 'Floor' : inch(z) + ' above floor')

// Orthographic camera on the hatch side, looking toward the front seats.
// Project every corner using the same scale, including the wireframe bay.
function projector({ length, width, height }, top) {
  const az = top ? 0 : Math.PI / 6
  const el = top ? Math.PI / 2 : Math.PI / 5
  const dx = Math.cos(az),
    dy = Math.sin(az)
  const rise = Math.sin(el),
    up = top ? 0 : Math.cos(el)
  const spanX = dx * length + dy * width
  const spanY = (dy * length + dx * width) * rise + height * up
  const scale = Math.min(436 / spanX, 284 / spanY)
  return (x, y, z = 0) => [
    230 + (dx * x + dy * y - spanX / 2) * scale,
    150 + (rise * (dy * (length - x) + dx * y) + up * (height - z) - spanY / 2) * scale,
  ]
}

// Painter's order: a box can obscure another only if it isn't farther
// away on any separating axis. This also handles unequal-sized stacks.
function paintOrder(boxes, top) {
  if (top) return [...boxes].sort((a, b) => a.z - b.z)
  const painted = new Set(),
    result = []
  function paint(a) {
    if (painted.has(a)) return
    painted.add(a)
    for (const b of boxes) {
      if (b.x + b.l <= a.x || b.y >= a.y + a.w || b.z >= a.z + a.h) continue
      if (b.x >= a.x + a.l || b.y + b.w <= a.y || b.z + b.h <= a.z) paint(b)
    }
    result.push(a)
  }
  boxes.forEach(paint)
  return result
}

function Frame({ bay, p, top }) {
  const { length: l, width: w, height: h } = bay
  const floor = [
    [0, 0],
    [l, 0],
    [l, w],
    [0, w],
  ]
  const rim = (z) => floor.map(([x, y]) => p(x, y, z)).join(' ')
  const grid = []
  for (let i = 1; i < 12; i++) {
    const x = (i * l) / 12,
      y = (i * w) / 12
    grid.push('M' + p(x, 0) + 'L' + p(x, w), 'M' + p(0, y) + 'L' + p(l, y))
  }
  return (
    <g aria-hidden="true" fill="none" stroke="var(--muted)" strokeLinejoin="round">
      <polygon points={rim(0)} fill="var(--soft)" strokeOpacity=".65" />
      <path d={grid.join(' ')} strokeOpacity=".15" strokeWidth=".75" />
      {!top && (
        <g strokeDasharray="4 4" strokeOpacity=".5">
          <polygon points={rim(h)} />
          {floor.map(([x, y], i) => (
            <path key={i} d={'M' + p(x, y) + 'L' + p(x, y, h)} />
          ))}
        </g>
      )}
      <path d={'M' + p(0, 0) + 'L' + p(0, w)} stroke="var(--teal)" strokeWidth="3" />
    </g>
  )
}

function Carton({ box, p, top, selected, dim, onToggle, onInspect }) {
  const { x, y, z, l, w, h, carrier, id, load } = box
  const color = faces[carrier]
  const at = (u, v, t = 1) => p(x + u * l, y + v * w, z + h * t)
  const lid = (a, b, c, d) => [at(a, b), at(c, b), at(c, d), at(a, d)].join(' ')
  const side = [at(0, 1), at(1, 1), at(1, 1, 0), at(0, 1, 0)].join(' ')
  const end = [at(0, 0), at(0, 1), at(0, 1, 0), at(0, 0, 0)].join(' ')
  const center = at(0.5, 0.5)
  const description = [
    order(id),
    carrier,
    'Load ' + load,
    layerLabel(z),
    inch(x) + ' from hatch',
  ].join(', ')
  const fontSize = Math.min(
    17,
    (at(1, 0)[0] - at(0, 0)[0]) * 0.48,
    (at(0, 1)[1] - at(0, 0)[1]) * 0.57,
  )
  return (
    <g
      className="ld-carton"
      role="button"
      tabIndex={0}
      aria-label={description}
      aria-pressed={selected}
      opacity={dim ? 0.14 : 1}
      strokeLinejoin="round"
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onToggle()
        }
      }}
      onFocus={() => onInspect(id)}
      onBlur={() => onInspect(null)}
      onMouseEnter={() => onInspect(id)}
      onMouseLeave={() => onInspect(null)}
    >
      <title>{description}</title>
      <g className="ld-faces" strokeWidth={top ? 2 : 1.25}>
        {!top && (
          <>
            <polygon points={side} fill={color.side} />
            <polygon points={end} fill={color.end} />
          </>
        )}
        <polygon points={lid(0, 0, 1, 1)} fill={color.top} />
      </g>
      {top ? (
        <text
          x={center[0]}
          y={center[1]}
          fontSize={fontSize}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#1E3030"
          fontFamily="var(--mono)"
          fontWeight="600"
        >
          {load}
        </text>
      ) : (
        <g pointerEvents="none">
          <polygon points={lid(0, 0.43, 1, 0.57)} fill="white" opacity=".32" />
          <polygon
            points={[at(0, 0.43), at(0, 0.57), at(0, 0.57, 0.73), at(0, 0.43, 0.73)].join(' ')}
            fill="white"
            opacity=".27"
          />
          <path
            d={'M' + at(0, 0.5) + 'L' + at(1, 0.5)}
            stroke="#183439"
            strokeOpacity=".28"
            strokeWidth=".75"
          />
          <polygon points={lid(0.13, 0.66, 0.46, 0.89)} fill="#FFFEF8" />
          {[0.18, 0.205, 0.25, 0.28, 0.33, 0.365, 0.405].map((a, i) => (
            <polygon
              key={a}
              points={lid(a, 0.705, a + (i % 2 ? 0.024 : 0.012), 0.845)}
              fill="#334349"
            />
          ))}
        </g>
      )}
    </g>
  )
}

export default function LoadDiagram({ trip, bay, highlight, onHighlight, angle, setAngle }) {
  const standard = ['length', 'width', 'height'].every((k) => bay[k] === presets[0][k])
  const top = angle === 'Top'
  const vehicle = standard && angle === 'Vehicle'
  const [layer, setLayer] = useState('all')
  const [inspect, setInspect] = useState(null)
  const packages = trip?.packages ?? []
  if (!packages.length) return null
  const boxes = packages.map((box, i) => ({ ...box, load: packages.length - i }))
  const selected = boxes.find((b) => b.id === highlight)
  const levels = [...new Set(boxes.map((b) => b.z))].sort((a, b) => a - b)
  const active = levels.length > 1 && levels.includes(layer) ? (selected?.z ?? layer) : 'all'
  const visible = boxes.filter((b) => active === 'all' || b.z === active)
  const detail = selected || visible.find((b) => b.id === inspect)
  const sorted = paintOrder(visible, top)
  if (selected) sorted.push(...sorted.splice(sorted.indexOf(selected), 1))
  const p = projector(bay, top)
  const clear = () => {
    setInspect(null)
    onHighlight(null)
  }
  return (
    <section
      className="ld-plan"
      aria-label="Cargo placement"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && selected) clear()
      }}
    >
      <div className="ld-toolbar">
        <div className="ld-mode" role="group" aria-label="View angle">
          {(standard ? ['3D', 'Top', 'Vehicle'] : ['3D', 'Top']).map((mode) => (
            <button
              type="button"
              key={mode}
              aria-pressed={mode === (angle === 'Vehicle' && !standard ? '3D' : angle)}
              onClick={() => {
                setInspect(null)
                setAngle(mode)
              }}
            >
              {mode}
            </button>
          ))}
        </div>
        {levels.length > 1 && (
          <select
            aria-label="Visible cargo layer"
            value={active}
            onChange={(e) => {
              const next = e.target.value === 'all' ? 'all' : Number(e.target.value)
              setLayer(next)
              if (selected && next !== 'all' && next !== selected.z) clear()
            }}
          >
            <option value="all">All layers</option>
            {levels.map((z) => (
              <option key={z} value={z}>
                {layerLabel(z)}
              </option>
            ))}
          </select>
        )}
      </div>
      {vehicle ? (
        <VehicleInspection
          trip={trip}
          visible={visible}
          selectedId={selected?.id}
          onInspect={setInspect}
          onSelect={(id) => (id === selected?.id || id == null ? clear() : onHighlight(id))}
        />
      ) : (
        <div className="ld-scene">
          <span className="ld-front">Front →</span>
          <span className="ld-hatch">← Hatch</span>
          <svg
            viewBox="0 0 460 300"
            role="group"
            aria-label="Select a carton to locate its order"
            onClick={() => {
              if (selected) clear()
            }}
          >
            <Frame bay={bay} top={top} p={p} />
            {sorted.map((b) => (
              <Carton
                key={b.id}
                box={b}
                p={p}
                top={top}
                selected={selected === b}
                dim={!!selected && selected !== b}
                onInspect={setInspect}
                onToggle={() => (selected === b ? clear() : onHighlight(b.id))}
              />
            ))}
          </svg>
        </div>
      )}
      <div className="ld-legend">
        {trip.stops.map((carrier) => {
          const count = visible.filter((b) => b.carrier === carrier).length
          return (
            count > 0 && (
              <span key={carrier}>
                <i style={{ background: carrierColors[carrier] }} />
                {carrier} <b>{count}</b>
              </span>
            )
          )
        })}
      </div>
      <div className="ld-detail" aria-live="polite">
        {detail ? (
          <>
            <div>
              <div>
                <strong>{order(detail.id)}</strong> · {detail.carrier} · Load {detail.load} of{' '}
                {boxes.length}
              </div>
              <div>
                {layerLabel(detail.z)} · {inch(detail.x)} from hatch
              </div>
            </div>
            {selected && (
              <button type="button" onClick={clear}>
                Clear
              </button>
            )}
          </>
        ) : (
          <span>
            {top
              ? 'Numbers show loading order. Select a box for details.'
              : 'Select a box to see its order and loading position.'}
          </span>
        )}
      </div>
    </section>
  )
}
