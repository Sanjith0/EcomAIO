import React from 'react'
import { money, sizeBand, sizeFees, sizeLimits } from '../model.js'
import './length-fee.css'

// Categorical steps, not a linear inch scale. A dot identifies the single
// applicable price tier, even for cartons longer than the last threshold.
function FeeSteps({ index, band, compact = false }) {
  const limits = [0, ...sizeLimits]
  const fees = [0, ...sizeFees[index]]
  const tier = limits.indexOf(band.limit)
  const high = Math.max(...fees)
  const y = fees.map((fee) => 35 - 29 * (fee / high))
  const width = fees.length * 40
  const stair = y.map((h, i) => (i ? 'V' : 'M0 ') + h + 'h40').join('')
  return (
    <span
      className={'pf-stair' + (compact ? ' is-mini' : '')}
      aria-hidden={compact}
      style={{
        '--dot-x': ((tier + 0.5) * 100) / fees.length + '%',
        '--dot-y': y[tier] * 2.5 + '%',
      }}
    >
      <svg viewBox={'0 0 ' + width + ' 40'} preserveAspectRatio="none" aria-hidden="true">
        <path d={stair + 'V40H0Z'} fill="#f1f5f4" />
        <path
          d={stair}
          fill="none"
          stroke="#b5c6c6"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={'M' + tier * 40 + ' ' + y[tier] + 'h40V40h-40Z'}
          fill="currentColor"
          opacity=".11"
        />
        <path
          d={'M' + tier * 40 + ' ' + y[tier] + 'h40'}
          stroke="currentColor"
          strokeWidth="2.4"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span className="pf-stair-dot" />
      {!compact &&
        limits.map((limit, i) => (
          <span className={'pf-band' + (i === tier ? ' is-current' : '')} key={limit}>
            <span>{limit ? 'Over ' + limit + '″' : 'Up to ' + limits[1] + '″'}</span>
            <b style={{ top: y[i] * 2.5 + '%' }}>{money(fees[i])}</b>
            {i === tier && <span className="sr-only"> selected</span>}
          </span>
        ))}
    </span>
  )
}

const inches = (edge) => +edge.toFixed(5) + '″'

export function FeeMeter({ cartons, rate, onOpen }) {
  const band = cartons
    .map((box) => sizeBand(box, rate.index))
    .reduce((a, b) => (a.edge >= b.edge ? a : b))
  const { edge } = band
  const fee = rate.oversize
  const caption = fee
    ? money(fee) + ' length fee' + (cartons.length > 1 ? 's' : '')
    : 'No length fee'
  const title =
    'Longest outside edge: ' + inches(edge) + '. ' + caption + '. View the cost breakdown.'
  return (
    <button
      type="button"
      className={'pf-fee-meter' + (fee ? ' has-fee' : '')}
      aria-label={title}
      title={title}
      onClick={onOpen}
    >
      <FeeSteps index={rate.index} band={band} compact />
      <span className="pf-meter-caption">
        <span>{inches(edge)} outside</span>
        <strong>{caption}</strong>
      </span>
    </button>
  )
}

export function LabelFee({ box, label }) {
  const band = sizeBand(box, label.index)
  return (
    <div className={'pf-fee-detail' + (band.fee ? ' has-fee' : '')}>
      <div className="pf-detail-row">
        <strong>Sample length fees</strong>
        <span>
          Longest outside edge: <b>{inches(band.edge)}</b>
          {band.limit > 0 && ' · ' + inches(band.edge - band.limit) + ' over ' + inches(band.limit)}
        </span>
      </div>
      <FeeSteps index={label.index} band={band} />
      <div className="pf-fee-math">
        <span>{money(label.quote - band.fee)} base</span>
        <span>+</span>
        <b>{money(band.fee)} length fee</b>
        <span>=</span>
        <strong>{money(label.quote)} per label</strong>
      </div>
    </div>
  )
}
