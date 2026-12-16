import React, { useEffect, useRef, useState } from 'react'
import {
  IconArrowBackUp,
  IconArrowsDownUp,
  IconChevronLeft,
  IconChevronRight,
  IconRotateClockwise,
  IconRotate,
  IconArrowsMaximize,
} from '@tabler/icons-react'
import { PackModel } from '../studio/PackModel.jsx'
import { billingEnvelope, item, ratedDimensions, sizeBand, units, vol } from '../model.js'
import { dims, whole } from './present.js'
import { clamp, out, ramp } from '../studio/story.js'

// Miniatures project a real arrangement, rather than repeating a generic
// box icon. There is no photo asset per SKU, size or number of units.
function Miniature({ carton, cx, cy, size }) {
  const [l, w, h] = carton.inside
  const s = size / Math.max(l * 0.88 + w * 0.59, (l * 0.34 + w * 0.48 + h * 0.95) * 1.14)
  const point = (x, y, z) => [
    cx + s * ((x - l / 2) * 0.88 - (y - w / 2) * 0.59),
    cy - s * ((x - l / 2) * 0.34 + (y - w / 2) * 0.48 + (z - h / 2) * 0.95),
  ]
  const a = point(0, 0, 0),
    b = point(l, 0, 0),
    c = point(0, w, 0)
  const A = point(0, 0, h),
    B = point(l, 0, h),
    C = point(0, w, h),
    D = point(l, w, h)
  const lines = []
  const [nx, ny, nz] = carton.grid
  for (let i = 1; i < nx; i++) {
    const x = (l * i) / nx
    lines.push([point(x, 0, 0), point(x, 0, h), point(x, w, h)])
  }
  for (let i = 1; i < ny; i++) {
    const y = (w * i) / ny
    lines.push([point(0, y, 0), point(0, y, h), point(l, y, h)])
  }
  for (let i = 1; i < nz; i++) {
    const z = (h * i) / nz
    lines.push([point(0, w, z), point(0, 0, z), point(l, 0, z)])
  }
  return (
    <g strokeLinejoin="round" stroke="#4d3d29" strokeWidth=".6">
      <polygon points={[a, b, B, A].join(' ')} fill="#c69258" />
      <polygon points={[a, c, C, A].join(' ')} fill="#936236" />
      <polygon points={[A, B, D, C].join(' ')} fill="#ebc189" />
      <path
        d={
          'M' +
          point(l * 0.4, 0, h) +
          'L' +
          point(l * 0.56, 0, h) +
          'L' +
          point(l * 0.56, w, h) +
          'L' +
          point(l * 0.4, w, h) +
          'Z'
        }
        fill="#ffda9f"
        stroke="none"
      />
      <path
        d={
          'M' +
          point(l * 0.4, 0, h) +
          'L' +
          point(l * 0.56, 0, h) +
          'L' +
          point(l * 0.56, 0, h * 0.73) +
          'L' +
          point(l * 0.4, 0, h * 0.73) +
          'Z'
        }
        fill="#edbb7b"
        stroke="none"
      />
      <path
        d={
          'M' +
          point(l * 0.69, 0, h * 0.54) +
          'L' +
          point(l * 0.9, 0, h * 0.54) +
          'L' +
          point(l * 0.9, 0, h * 0.27) +
          'L' +
          point(l * 0.69, 0, h * 0.27) +
          'Z'
        }
        fill="#fff6df"
        stroke="none"
      />
      {lines.map((p, i) => (
        <polyline key={i} points={p.join(' ')} fill="none" stroke="#663f2f" strokeWidth="1.3" />
      ))}
      <polyline points={[C, A, B, D, C, c, a, b, B].join(' ')} stroke="#ffe8bf88" fill="none" />
    </g>
  )
}

export function ParcelMark({ plan }) {
  const n = plan.cartons.length
  return (
    <svg aria-hidden="true" className="pf-mini" viewBox="0 0 72 54">
      {n === 1 ? (
        <Miniature carton={plan.cartons[0]} cx={36} cy={27} size={57} />
      ) : (
        <>
          <Miniature carton={plan.cartons[0]} cx={48} cy={19} size={37} />
          <Miniature carton={plan.cartons[1]} cx={23} cy={34} size={37} />
        </>
      )}
    </svg>
  )
}

const prefersReduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function Assembly({ cartons, product, angle, expanded, replay, pose, service, stepped }) {
  const [progress, setProgress] = useState(() => (prefersReduced() ? 1 : 0))
  const [spread, setSpread] = useState(0)
  const current = useRef(0)
  useEffect(() => {
    if (pose || prefersReduced()) return setProgress(1)
    const start = performance.now()
    let id
    function run(stamp) {
      const value = clamp((stamp - start) / (replay ? 2350 : 1060))
      setProgress(value)
      if (value < 1) id = requestAnimationFrame(run)
    }
    id = requestAnimationFrame(run)
    return () => cancelAnimationFrame(id)
  }, [replay])
  useEffect(() => {
    const to = Number(expanded),
      from = current.current
    if (from === to) return
    if (prefersReduced()) {
      current.current = to
      setSpread(to)
      return
    }
    const start = performance.now()
    let id
    function run(stamp) {
      const k = ramp(stamp - start, 0, 530)
      current.current = from + (to - from) * k
      setSpread(current.current)
      if (k < 1) id = requestAnimationFrame(run)
    }
    id = requestAnimationFrame(run)
    return () => cancelAnimationFrame(id)
  }, [expanded])
  return (
    <div className={'pf-art-canvas' + (cartons.length === 2 ? ' pf-art-split' : '')}>
      {cartons.map((carton, i) => (
        <div key={i}>
          <PackModel
            carton={carton}
            edgeFee={service ? sizeBand(carton, service.index).fee : null}
            billingSize={stepped ? billingEnvelope(carton) : null}
            scan={pose ? pose.scan : progress}
            progress={pose?.progress ?? progress}
            angle={
              pose?.angle ??
              clamp(angle - (prefersReduced() ? 0 : 10 * (1 - out(progress, 0, 1))), -20, 20)
            }
            product={product}
            explode={pose?.explode ?? spread}
            mesh={pose?.mesh ?? 0}
          />
          {cartons.length > 1 && (
            <span>
              Box {i + 1} · {dims(carton.inside)} in
            </span>
          )}
        </div>
      ))}
    </div>
  )
}

export function PackPreview({
  plan,
  service,
  stepped,
  product,
  openLarge,
  large = false,
  pose,
  onInteract,
}) {
  const [angle, changeAngle] = useState(0)
  const [expanded, expand] = useState(false)
  const [replay, setReplay] = useState(0)
  const [part, show] = useState(0)
  const drag = useRef(null)
  const cartons = plan.cartons
  const num = cartons.length
  const qty = cartons.reduce((sum, carton) => sum + carton.units, 0)
  const index = Math.min(part, num - 1)
  const box = cartons[index]
  const selected = num === 2 ? cartons : [box]
  const same = num === 2 && cartons[0].inside.join() === cartons[1].inside.join()
  const title =
    num === 2 ? (same ? '2 × (' + dims(box.inside) + ')' : 'Two different boxes') : dims(box.inside)
  const rotate = (d) => changeAngle((a) => clamp(a + d, -20, 20))
  return (
    <figure
      className={'pf-preview' + (large ? ' is-large' : '')}
      onPointerDownCapture={onInteract}
      onKeyDownCapture={onInteract}
    >
      <div
        className="pf-figure-frame"
        onPointerDown={(e) => {
          if (e.button !== 0 || e.target.closest('button')) return
          drag.current = { start: e.clientX, angle }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!drag.current) return
          changeAngle(clamp(drag.current.angle + (e.clientX - drag.current.start) * 0.19, -20, 20))
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
        onPointerCancel={() => {
          drag.current = null
        }}
      >
        <Assembly
          key={index}
          cartons={selected}
          service={service}
          stepped={stepped}
          product={product}
          angle={angle}
          expanded={expanded}
          replay={replay}
          pose={pose}
        />
        {!large && (
          <button
            type="button"
            className="pf-figure-expand"
            onClick={openLarge}
            title="Enlarge packing view"
            aria-label="Enlarge packing view"
          >
            <IconArrowsMaximize size={18} />
          </button>
        )}
      </div>
      <div className="pf-art-tools">
        <button
          title="Rotate left"
          aria-label="Rotate left"
          onClick={() => rotate(-10)}
          disabled={angle <= -20}
        >
          <IconRotate size={18} />
        </button>
        <button
          title="Rotate right"
          aria-label="Rotate right"
          onClick={() => rotate(10)}
          disabled={angle >= 20}
        >
          <IconRotateClockwise size={18} />
        </button>
        <i />
        <button aria-pressed={expanded} onClick={() => expand(!expanded)}>
          <IconArrowsDownUp size={17} />
          {expanded ? 'Pack items' : 'Lift items'}
        </button>
        <i />
        <button
          aria-label="Replay packing"
          title="Replay packing"
          onClick={() => {
            expand(false)
            changeAngle(0)
            setReplay((v) => v + 1)
          }}
        >
          <IconArrowBackUp size={18} />
        </button>
      </div>
      <figcaption>
        {num > 2 && (
          <div className="pf-preview-pager">
            <button
              aria-label="Previous box"
              onClick={() => show(index - 1)}
              disabled={index === 0}
            >
              <IconChevronLeft size={18} />
            </button>
            <span>
              Box {index + 1} of {num} · {box.units} {box.units === 1 ? 'item' : 'items'}
            </span>
            <button
              aria-label="Next box"
              onClick={() => show(index + 1)}
              disabled={index === num - 1}
            >
              <IconChevronRight size={18} />
            </button>
          </div>
        )}
        <div className="pf-box-size">
          {title} {num !== 2 || same ? <span>in</span> : null}
        </div>
        <p>
          Inside dimensions <b>·</b> {plan.fill}% filled
        </p>
        <p className="pf-volume">
          {units(qty, 'item')} <b>·</b> {whole(vol(item) * qty)} in³ of product per order
        </p>
        {stepped && (
          <p className="pf-envelope">
            {num === 2 && !same
              ? 'Rounded billing dimensions'
              : 'Billed as ' + dims(ratedDimensions(box, true)) + ' in' + (same ? ' each' : '')}
          </p>
        )}
      </figcaption>
    </figure>
  )
}
