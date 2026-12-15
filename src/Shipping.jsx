import React from 'react'
import { IconCheck } from '@tabler/icons-react'
import { Brand, I } from './core.jsx'
import { arrives, money, original, sampleRates, units } from './model.js'

export function Rates({ rates = sampleRates, selection, onPick, compact = false }) {
  const max = Math.max(...rates.map((r) => r.quote))
  return (
    <div
      className={'rate-group ' + (compact ? 'compact' : '')}
      role="group"
      aria-label="Compare shipping rates"
    >
      {rates.map((r, i) => {
        const selected = selection === r.index,
          cheapest = i === 0
        return (
          <button
            className={'rate ' + (selected ? 'is-picked ' : '') + (cheapest ? 'cheapest' : '')}
            key={r.index}
            aria-pressed={selected}
            onClick={() => onPick(r.index)}
          >
            <Brand name={r.carrier} size={28} />
            <div className="rate-body">
              <div className="rate-first">
                <strong>
                  {r.carrier} {r.service}
                </strong>
                {cheapest && <span className="best">Cheapest</span>}
              </div>
              <p className="detail muted">
                {units(r.days, 'business day')} · {arrives(r.days)}
              </p>
              <div className="rate-bar">
                <i style={{ width: (r.quote / max) * 100 + '%' }} />
              </div>
            </div>
            <span className="rate-right">
              <strong>{money(r.quote)}</strong>
              {selected ? (
                <span className="selected">
                  <I as={IconCheck} size={14} /> Selected
                </span>
              ) : (
                <span className="muted">
                  {r.index === original.index && rates === sampleRates
                    ? 'Original'
                    : cheapest
                      ? 'Lowest rate'
                      : '+' + money(r.quote - rates[0].quote)}
                </span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}
