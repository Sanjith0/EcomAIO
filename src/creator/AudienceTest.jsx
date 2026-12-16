import React, { useState } from 'react'
import { IconLock, IconPlayerPause, IconPlayerPlay } from '@tabler/icons-react'
import { BudgetCloud } from './BudgetCloud.jsx'
import { allocation, arms, comparison, draftFor, outcome, readiness, usd } from './audience.js'
import './audience.css'

const icon = { size: 16, stroke: 1.75, 'aria-hidden': true }

function Results({ draft, update }) {
  return (
    <section className="aud-results">
      <h3>Compare actual results</h3>
      <p>Use the same creative, dates and attribution window. Count each first-time buyer once.</p>
      <div className="aud-values">
        {arms.map(({ id, name }) => {
          const { cost, invalidSpend, invalidOrders, missingOrders } = outcome(draft, id)
          return (
            <fieldset key={id}>
              <legend>{name}</legend>
              <label>
                Spend (USD)
                <input
                  aria-label={name + ' spend (USD)'}
                  inputMode="decimal"
                  placeholder="0.00"
                  value={draft[id + 'Spend']}
                  aria-invalid={invalidSpend}
                  onChange={(event) => update({ [id + 'Spend']: event.target.value })}
                />
              </label>
              <label>
                First orders
                <input
                  aria-label={name + ' first orders'}
                  inputMode="numeric"
                  placeholder="0"
                  value={draft[id + 'Orders']}
                  aria-invalid={invalidOrders}
                  onChange={(event) => update({ [id + 'Orders']: event.target.value })}
                />
              </label>
              <div className="aud-cost">
                Cost per first order
                <strong>
                  {cost == null ? (missingOrders ? 'No orders' : 'Not calculated') : usd(cost)}
                </strong>
              </div>
            </fieldset>
          )
        })}
      </div>
      <p role="status" className="aud-advice">
        {comparison(draft)}
      </p>
    </section>
  )
}

// Controlled, deliberately isolated from shop state: no order data, audience lists
// or sample-only model imports. Callers supply only their own draft and defaults.
export function AudienceTest({ value, onChange, isSample = false, defaults }) {
  const draft = draftFor(value, defaults)
  const [moving, setMoving] = useState(true)
  const amounts = allocation(draft)
  const update = (patch) => onChange({ ...draft, ...patch })
  const pause = moving ? 'Pause animation' : 'Resume animation'
  return (
    <section className="aud-root" aria-label="TikTok Ads audience test">
      <div className="aud-content">
        <header className="aud-header">
          <span>
            <img src="./images/tiktok.com.png" width="22" height="22" alt="" /> TikTok Ads
          </span>
          <h2>Test two audiences</h2>
          <span>
            <IconLock {...icon} />
            {isSample ? 'Sample draft' : 'Draft only'}
          </span>
        </header>
        <div className="aud-visual">
          {arms.map(({ id, name }) => {
            const share = id === 'broad' ? draft.split : 100 - draft.split
            return (
              <div key={id}>
                <BudgetCloud buyer={id === 'buyer'} share={share} moving={moving} />
                <h3>{name}</h3>
                <p>
                  <strong>{share}%</strong> of budget
                </p>
                <div className="aud-amount">{amounts ? usd(amounts[id]) : 'No allocation'}</div>
              </div>
            )
          })}
          <button
            type="button"
            className="aud-pause"
            aria-label={pause}
            title={pause}
            onClick={() => setMoving(!moving)}
          >
            {moving ? <IconPlayerPause {...icon} /> : <IconPlayerPlay {...icon} />}
          </button>
        </div>
        <div className="aud-controls">
          <label>
            Test budget (USD)
            <input
              inputMode="decimal"
              value={draft.budget}
              placeholder="Enter total"
              aria-invalid={draft.budget !== '' && !amounts}
              onChange={(event) => update({ budget: event.target.value })}
            />
          </label>
          <div className="aud-range">
            <div>
              <span>Broad share</span>
              <button
                type="button"
                onClick={() => update({ split: 50 })}
                disabled={draft.split === 50}
              >
                Split evenly
              </button>
            </div>
            <input
              type="range"
              min="10"
              max="90"
              step="5"
              value={draft.split}
              aria-label="Broad share of budget"
              aria-valuetext={draft.split + '% Broad, ' + (100 - draft.split) + '% Buyer lookalike'}
              onChange={(event) => update({ split: Number(event.target.value) })}
            />
          </div>
          <label>
            Shared creative
            <input
              value={draft.creative}
              placeholder="Ad name or reference"
              onChange={(event) => update({ creative: event.target.value })}
            />
          </label>
          <label>
            Buyer seed review
            <select value={draft.seed} onChange={(event) => update({ seed: event.target.value })}>
              <option value="unknown">Not checked</option>
              <option value="unavailable">No permitted seed</option>
              <option value="reviewed">Reviewed in ad account</option>
            </select>
          </label>
        </div>
        <p className="aud-note" role="status">
          {readiness(draft)}
        </p>
        <p className="aud-scope">
          The shapes illustrate budget share, not reach. This draft uses no buyer records and
          launches no ads.
        </p>
        <Results draft={draft} update={update} />
      </div>
    </section>
  )
}
