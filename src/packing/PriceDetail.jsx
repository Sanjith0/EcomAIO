import React from 'react'
import { IconChevronDown } from '@tabler/icons-react'
import {
  buildRates,
  destinations,
  dimensionSteps,
  item,
  money,
  ratedDimensions,
  round,
  units,
  vol,
  weightFor,
} from '../model.js'
import { LabelFee } from './LengthFee.jsx'
import './price-detail.css'

const inches = (dims) => dims.map((n) => +n.toFixed(5)).join(' × ') + ' in'

function labelGroups(cartons, rate, { lb, dest, stepped }) {
  const groups = new Map()
  for (const box of cartons) {
    // A partially filled carton can have a different billable weight.
    const key = box.id + '@' + box.units
    if (!groups.has(key)) {
      const label = buildRates([box], lb, dest, stepped).find((r) => r.index === rate.index)
      groups.set(key, { key, box, label, count: 0 })
    }
    groups.get(key).count++
  }
  return [...groups.values()]
}

function LabelGroup({ box, label, count, lb, stepped }) {
  const packed = weightFor(box, lb)
  const rated = ratedDimensions(box, stepped)
  const dimensional = vol(rated) / label.divisor
  return (
    <section className="pf-detail-group">
      <div className="pf-detail-row">
        <strong>{inches(box.inside)} inside</strong>
        <span>{count === 1 ? '1 box' : count + ' boxes'}</span>
      </div>
      <p>
        {inches(box.outside)} outside · {units(box.units, 'item')} per box · {box.tare.toFixed(2)}{' '}
        lb empty
      </p>
      {stepped && (
        <p className="pf-detail-rated">
          <strong>{inches(rated)} for billing only</strong> · {dimensionSteps.join(' / ')} in
          rounding (demo)
        </p>
      )}
      <dl className="pf-detail-stats">
        <div>
          <dt>Packed</dt>
          <dd>{packed.toFixed(2)} lb</dd>
        </div>
        <div>
          <dt>Dimensional</dt>
          <dd>
            {Math.ceil(round(dimensional)) < Math.ceil(dimensional)
              ? '>' + Math.floor(dimensional)
              : dimensional.toFixed(2)}{' '}
            lb
          </dd>
        </div>
        <div>
          <dt>Billed</dt>
          <dd>{label.billable[0]} lb</dd>
        </div>
        <div>
          <dt>Per label</dt>
          <dd>{money(label.quote)}</dd>
        </div>
        <div>
          <dt>Per box</dt>
          <dd>{money(box.price)}</dd>
        </div>
      </dl>
      <LabelFee box={box} label={label} />
    </section>
  )
}

function Method({ plan, rate, settings, lane, groups }) {
  const custom = plan.id.startsWith('custom:')
  const stock = !custom && settings.mode === 'stock'
  return (
    <details className="pf-detail-method">
      <summary>
        How we calculate this estimate <IconChevronDown size={17} aria-hidden="true" />
      </summary>
      <p>
        <strong>Fit.</strong> Each {inches(item)} item weighs {settings.lb} lb. We allow{' '}
        {settings.pad} in of clearance at each wall, none between items.
        {custom
          ? ' We test your inside measurements.'
          : stock
            ? ' We test catalog sizes, including partially filled boxes.'
            : ' We size theoretical boxes around full grids of items in their original orientation.'}
        {(stock || custom) &&
          ' We try six rotations and use one orientation per box, not mixed rotations.'}
        {settings.stack ? ' Stacking is allowed.' : ' Each box has one layer.'}
      </p>
      <p>
        <strong>Boxes.</strong>{' '}
        {stock
          ? 'We use the listed empty weight and the price per box at the smallest bundle tier, not the cost of a full bundle.'
          : 'We add the areas of all six inside faces in square inches. Each box costs $0.45 plus $0.0018 per square inch and weighs 0.0012 lb per square inch empty. We round both to two decimals. These sizes may not be available.'}
      </p>
      <p>
        <strong>Weight.</strong> Packed weight is the weight of all items in a box plus the empty
        box, rounded to 0.01 lb. We add 0.375 in to inside length and width and 0.625 in to height.{' '}
        {settings.stepped
          ? 'For this what-if, we sort the outside edges from longest to shortest and round them up to multiples of ' +
            dimensionSteps.join(' / ') +
            ' inches. The rounded volume'
          : 'The outside volume'}{' '}
        in cubic inches divided by {rate.divisor} gives dimensional weight. We use the larger weight
        before display rounding and round up to a whole pound for each label.
      </p>
      <p>
        <strong>Postage.</strong> We use one service for the order. For each label, we add{' '}
        {money(rate.increment)} per billed pound to {money(rate.base)}, then multiply by{' '}
        {lane.factor} for {lane.name}.
        {rate.index === 2 &&
          rate.billable.some((w) => w <= 19) &&
          ' Labels billed at 19 lb or less get 16% off.'}
        {rate.index === 1 &&
          lane.factor <= 0.8 &&
          ' This lane qualifies for 17% off FedEx Ground because its multiplier is 0.80 or less.'}{' '}
        We round each result to cents, then add a length fee for each box. Only the highest
        threshold exceeded by the physical carton applies. The fee tiers and rounding options are
        fictional, not carrier policies.
        {rate.oversize > 0 &&
          ' Postage includes ' + money(rate.oversize) + ' in length fees for this order.'}
      </p>
      {groups.map(({ key, box, label, count }) => (
        <div className="pf-detail-row pf-detail-line" key={key}>
          <span>
            {count} × ({money(label.quote)} label + {money(box.price)} box)
          </span>
          <strong>{money(round(count * (label.quote + box.price)))}</strong>
        </div>
      ))}
      <p>
        <strong>Before shipping.</strong> These sample rates and transit times are not carrier
        quotes or guarantees.{' '}
        {settings.days
          ? 'We only check whether estimated transit fits your ' + settings.days + '-day limit.'
          : 'No delivery deadline is applied.'}{' '}
        Tape, cushioning, labor, taxes and other carrier fees are excluded. Confirm cushioning,
        outside dimensions, packed weight, destination, label eligibility and the promised delivery
        date with the carrier.
      </p>
    </details>
  )
}

function Rounding({ plan, rate, settings, onBilling }) {
  const { stepped, lb, dest, days } = settings
  const alternate = buildRates(plan.cartons, lb, dest, !stepped)
  const sameService = alternate.find((r) => r.index === rate.index)
  const nextBest = alternate.find((r) => !days || r.days <= days)
  const billed = sameService.billable.reduce((a, b) => a + b, 0)
  return (
    <label className="pf-adjust-line pf-billing">
      <span>
        <strong>{dimensionSteps.join(' / ')} in rounding</strong> · Demo
        <small id="pf-billing-note">
          {stepped ? 'With measured edges' : 'With rounded edges'}: {billed} lb billed ·{' '}
          {money(round(sameService.quote + plan.materials))} total for the same service. Updates all
          estimates.
        </small>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={stepped}
        aria-label={dimensionSteps.join(' / ') + ' in rounding'}
        aria-describedby="pf-billing-note"
        onChange={(e) => onBilling(e.target.checked, nextBest.index !== rate.index)}
      />
    </label>
  )
}

export function PriceDetail({ plan, rate, settings, onBilling }) {
  const lane = destinations[settings.dest]
  const groups = labelGroups(plan.cartons, rate, settings)
  return (
    <div className="pf-detail">
      <div className="pf-detail-row">
        <strong>
          {rate.carrier} {rate.service}
        </strong>
        <span>
          {lane.name} · {units(rate.days, 'business day')}
        </span>
      </div>
      <div className="pf-detail-sum" aria-live="polite" aria-atomic="true">
        <div>
          Postage<strong>{money(rate.quote)}</strong>
        </div>
        <span>+</span>
        <div>
          Boxes<strong>{money(plan.materials)}</strong>
        </div>
        <span>=</span>
        <div>
          Est. total<strong>{money(round(rate.quote + plan.materials))}</strong>
        </div>
      </div>
      <Rounding plan={plan} rate={rate} settings={settings} onBilling={onBilling} />
      {groups.map(({ key, ...group }) => (
        <LabelGroup key={key} {...group} lb={settings.lb} stepped={settings.stepped} />
      ))}
      <p className="pf-detail-note">
        For each label, we round the higher of packed and dimensional weight up to a whole pound.
        These example prices and fees are not carrier quotes.
      </p>
      <Method plan={plan} rate={rate} settings={settings} lane={lane} groups={groups} />
    </div>
  )
}
