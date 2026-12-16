import React, { useId, useState } from 'react'
import { IconAdjustments, IconAlertTriangle, IconCheck, IconRotate } from '@tabler/icons-react'
import { Brand, I, useShop } from '../core.jsx'
import { money, num, units } from '../model.js'
import { DEFAULT_COSTS, validCost, weeklyComparison } from './costs.js'
import GarageMap, { routeColor } from './GarageMap.jsx'
import './garage.css'

const plans = { drive: 'Self-delivery', pickup: 'Carrier pickup' }

function PlanChoice({ preview, onChange, totals }) {
  const name = useId()
  const winner = totals?.savings > 0 ? 'drive' : totals?.savings < 0 ? 'pickup' : null
  return (
    <div className="garage-choice">
      <div className="garage-plans" role="group" aria-label="Preview a dispatch plan">
        {Object.entries(plans).map(([id, label]) => (
          <label key={id} data-lower={winner === id}>
            <span>
              <input
                type="radio"
                name={name}
                aria-label={label}
                aria-describedby={name + id}
                value={id}
                checked={preview === id}
                onChange={() => onChange(id)}
              />
              {label}
            </span>
            <span id={name + id}>
              <b>{totals ? money(totals[id]) : '—'}</b> / week
            </span>
          </label>
        ))}
      </div>
      <p className={winner ? 'positive' : ''} role="status">
        {!totals ? (
          'Complete all costs to compare plans.'
        ) : winner ? (
          <>
            <I as={IconCheck} stroke={2.5} />
            {plans[winner]} saves {money(Math.abs(totals.savings))} per week
          </>
        ) : (
          'Both plans cost the same per week.'
        )}
      </p>
    </div>
  )
}

function CostEditor({ costs, update }) {
  const id = useId()
  const field = (key, label) => {
    const count = key === 'days' || key === 'pickups'
    const min = key === 'days' ? 1 : 0
    const invalid = !validCost(key, costs[key])
    return (
      <label className="field">
        <span>{label}</span>
        <span className="numeric">
          {!count && <span aria-hidden="true">$</span>}
          <input
            aria-label={label}
            type="number"
            inputMode={count ? 'numeric' : 'decimal'}
            min={min}
            max={count ? 7 : 9999.99}
            step={count ? 1 : 0.01}
            value={costs[key]}
            onChange={(event) => update({ ...costs, [key]: event.target.value })}
            aria-invalid={invalid}
            aria-describedby={invalid ? id + key : undefined}
          />
        </span>
        {invalid && (
          <span className="negative detail" id={id + key}>
            {count
              ? 'Whole number from ' + min + ' to 7.'
              : 'Enter $0 to $9,999.99 in dollars and cents.'}
          </span>
        )}
      </label>
    )
  }
  return (
    <div className="garage-edit">
      <h3>Self-delivery</h3>
      <p className="footnote">Daily costs cover all trips, including returns.</p>
      <div>
        {field('fuel', 'Fuel per day')}
        {field('labor', 'Driver time per day')}
        {field('days', 'Dispatch days per week')}
      </div>
      <h3>Carrier pickup</h3>
      <div>
        {field('ups', 'UPS per week')}
        {field('fedex', 'FedEx per week')}
        {field('usps', 'USPS per pickup')}
        {field('pickups', 'USPS pickups per week')}
      </div>
    </div>
  )
}

function DrivingCosts({ costs, totals }) {
  return (
    <section className="garage-driving">
      <h3>Driving costs</h3>
      <p className="footnote">Daily costs cover all trips, including returns.</p>
      {[
        ['Fuel', costs.fuel, totals.fuelTotal],
        ['Driver time', costs.labor, totals.laborTotal],
      ].map(([label, amount, weekly]) => (
        <div className="spread" key={label}>
          <span>{label}</span>
          <span className="muted detail">
            {money(amount)} × {units(+costs.days, 'day')}
          </span>
          <b>{money(weekly)}</b>
        </div>
      ))}
    </section>
  )
}

function TripLegend({ trips }) {
  return (
    <section className="garage-trips">
      <h3>Carrier drop-offs</h3>
      <p className="footnote">Each trip starts and ends at your shipping garage.</p>
      {trips.map((trip, index) => (
        <div className="spread" key={index}>
          <span>
            <i style={{ background: routeColor(index) }} />
            Trip {index + 1}
          </span>
          <b>{trip.stops.join(' → ')}</b>
          <span className="muted detail">{units(trip.packages.length, 'parcel')}</span>
        </div>
      ))}
    </section>
  )
}

function PickupFees({ parcels, costs, totals, freeUSPS }) {
  return (
    <section className="garage-fees">
      <h2>Pickup at your garage</h2>
      <p className="muted">Carriers collect the same local parcels. No drop-off trips needed.</p>
      {['UPS', 'USPS', 'FedEx'].map((carrier) => {
        const postal = carrier === 'USPS'
        const key = carrier.toLowerCase()
        const rate = validCost(key, costs[key]) ? money(costs[key]) : '—'
        const count = validCost('pickups', costs.pickups) ? +costs.pickups : '—'
        return (
          <div className="garage-fee" key={carrier}>
            <Brand name={carrier} size={36} />
            <span>
              <b>{carrier}</b>
              <span className="muted detail">
                {units(parcels.filter((p) => p.carrier === carrier).length, 'parcel')}
              </span>
            </span>
            <span className="muted">
              {rate} {postal ? 'per pickup × ' + count : 'per week'}
            </span>
            <b>{postal ? (totals ? money(totals.uspsTotal) : '—') : rate}</b>
          </div>
        )
      })}
      <div className="spread">
        <h3>Weekly pickup fees</h3>
        <b>{totals ? money(totals.pickup) : '—'}</b>
      </div>
      {totals?.uspsTotal > 0 && (
        <button className="btn" onClick={freeUSPS}>
          Try $0 USPS pickup
        </button>
      )}
    </section>
  )
}

export default function GarageComparison({ trips, unplaced }) {
  const { s, change, mode, batch } = useShop()
  const { preview = 'drive', costs = DEFAULT_COSTS } = s.garage || {}
  const totals = weeklyComparison(costs)
  const [editing, edit] = useState(!totals)
  const update = (patch) => change({ garage: { preview, costs, ...patch } })
  const parcels = trips.flatMap((trip) => trip.packages)
  if (unplaced.length || !parcels.length)
    return (
      <div className="notice warn">
        <I as={IconAlertTriangle} />
        <div>
          <strong>
            {unplaced.length
              ? units(unplaced.length, 'parcel') + ' won’t fit in the vehicle.'
              : 'No local parcels to compare.'}
          </strong>
          <p>Check the vehicle settings and loads before comparing weekly costs.</p>
        </div>
      </div>
    )
  const changed = Object.keys(DEFAULT_COSTS).some((key) => +costs[key] !== DEFAULT_COSTS[key])
  return (
    <section className="garage" aria-label="Compare pickup">
      <div className="garage-grid">
        <div className="garage-main">
          <div className="spread wrap">
            <div>
              <h2>Your shipping garage</h2>
              <p className="muted detail">{units(parcels.length, 'local parcel')} · Sample costs</p>
            </div>
            <button
              className="btn"
              disabled={!totals}
              aria-expanded={editing}
              onClick={() => edit(!editing)}
            >
              {!editing && <I as={IconAdjustments} />}
              {editing ? 'Done' : 'Edit costs'}
            </button>
          </div>
          <PlanChoice
            preview={preview}
            onChange={(preview) => update({ preview })}
            totals={totals}
          />
          {editing && <CostEditor costs={costs} update={(costs) => update({ costs })} />}
          {changed && (
            <button className="text-action" onClick={() => update({ costs: DEFAULT_COSTS })}>
              <I as={IconRotate} size={16} />
              Reset costs
            </button>
          )}
        </div>
        <div className="garage-preview">
          {preview === 'drive' ? (
            <GarageMap trips={trips} />
          ) : (
            <PickupFees
              parcels={parcels}
              costs={costs}
              totals={totals}
              freeUSPS={() => update({ costs: { ...costs, usps: 0 } })}
            />
          )}
        </div>
        {!editing && (
          <div className="garage-breakdown">
            <DrivingCosts costs={costs} totals={totals} />
            {preview === 'drive' && <TripLegend trips={trips} />}
          </div>
        )}
      </div>
      <p className="footnote">
        Local handoff only. Excludes postage, FBA and{' '}
        {mode === 'launch' ? num(batch.pickups) + ' bulk pickup parcels' : 'bulk pickups'}. Preview
        only. No bookings or schedule changes.
      </p>
    </section>
  )
}
