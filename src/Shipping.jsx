import React, { useState } from 'react'
import { PackingInspection } from './studio/Inspection.jsx'
import {
  IconInfoCircle,
  IconCircleCheck,
  IconArrowRight,
  IconCheck,
  IconChevronRight,
  IconMinus,
  IconPlus,
  IconBox,
  IconRefresh,
  IconArrowUpRight,
} from '@tabler/icons-react'
import {
  Brand,
  Next,
  I,
  useShop,
  ListLine,
  Once,
  PanelTitle,
  RefLink,
  Select,
  Stepper,
  Tag,
  Action,
} from './core.jsx'
import {
  money,
  heldId,
  unitWeight,
  packingOptions,
  priceEach,
  weightFor,
  boxes,
  arrives,
  destinations,
  dimsText,
  sampleRates,
  round,
  initialCart,
  units as quantityText,
} from './model.js'

// A dimensioned orthographic cutaway. All points use the actual interior
// dimensions of one carton and the chosen axis permutation of each item.
export function BoxView({ box }) {
  const { inside, orient, units } = box
  const turn = inside[2] > inside[0] * 2
  const view = ([l, w, h]) => (turn ? [h, l, w] : [l, w, h])
  const [l, w, h] = view(inside),
    [a, b, c] = view(orient)
  const elev = 0.395,
    dx = 0.92,
    dy = 0.71
  const sc = Math.min(334 / (dx * l + dy * w), 158 / (elev * (l + w) + h))
  function p(x, y, z) {
    return [
      216 + sc * ((x - l * 0.5) * dx - (y - w * 0.5) * dy),
      104 + sc * ((x + y - (l + w) * 0.5) * elev - (z - h / 2)),
    ]
  }
  const face = (points, fill, stroke, width = 1, opts = {}) => (
    <polygon
      points={points.join(' ')}
      fill={fill}
      stroke={stroke}
      strokeWidth={width}
      strokeLinejoin="round"
      {...opts}
    />
  )
  const top = (x, y, z, wid, dep) => [
    p(x, y, z),
    p(x + wid, y, z),
    p(x + wid, y + dep, z),
    p(x, y + dep, z),
  ]
  const side = (x, y, z, wid, ht) => [
    p(x, y, z),
    p(x + wid, y, z),
    p(x + wid, y, z + ht),
    p(x, y, z + ht),
  ]
  const end = (x, y, z, dep, ht) => [
    p(x, y, z),
    p(x, y + dep, z),
    p(x, y + dep, z + ht),
    p(x, y, z + ht),
  ]
  const rule = (pt1, pt2, k) => <line key={k} x1={pt1[0]} y1={pt1[1]} x2={pt2[0]} y2={pt2[1]} />
  const axis = (start, stop, n, ox, oy, tx, ty) => {
    const a = [start[0] + ox, start[1] + oy],
      b = [stop[0] + ox, stop[1] + oy]
    return (
      <g>
        <g stroke="#9d9f97" strokeWidth=".9">
          {rule(a, b)}
          {[a, b].map((v, k) =>
            rule([v[0] - ox * 0.22, v[1] - oy * 0.22], [v[0] + ox * 0.22, v[1] + oy * 0.22], k),
          )}
        </g>
        <text
          x={(a[0] + b[0]) / 2 + tx}
          y={(a[1] + b[1]) / 2 + ty}
          textAnchor="middle"
          fill="#585d59"
          fontSize="13"
        >
          {n}″
        </text>
      </g>
    )
  }
  return (
    <svg
      className="box-diagram"
      role="img"
      aria-label={quantityText(units, 'item') + ' arranged in a ' + dimsText(inside) + ' carton'}
      viewBox="0 0 436 221"
    >
      {face(top(0, 0, 0, l, w), '#c49a66', '#93764f')}
      {face(side(0, 0, 0, l, h), '#e8c79a', '#ae8b5a')}
      {face(end(0, 0, 0, w, h), '#c9a574', '#ae8b5a')}
      {face(top(0, 0, h, l, w), 'none', '#926c42', 1.2)}
      {Array.from({ length: units }, (_, i) => {
        const gap = (l - a * units) / (units + 1)
        const x = gap + i * (a + gap),
          y = (w - b) * 0.5,
          z = (h - c) * 0.5
        const label = p(x + a * 0.5, y + b * 0.51, z + c)
        return (
          <g key={i}>
            {face(side(x, y + b, z, a, c), '#79a9a4', '#4f7773')}
            {face(end(x + a, y, z, b, c), '#5a8d8a', '#4f7773')}
            {face(top(x, y, z + c, a, b), '#c6e1db', '#59837f')}
            {face(top(x + a * 0.38, y, z + c, a * 0.24, b), '#e0efec', 'none', 0)}
            {face(side(x + a * 0.38, y + b, z + c - 1.7, a * 0.24, 1.7), '#a3c7c0', 'none', 0)}
            <text
              x={label[0]}
              y={label[1] + 4}
              fill="#224841"
              fontSize="13"
              fontWeight="600"
              textAnchor="middle"
            >
              {i + 1}
            </text>
          </g>
        )
      })}
      {face(side(0, w, 0, l, h), '#f5dcb2b0', '#ac8754', 1.1)}
      {face(end(l, 0, 0, w, h), '#d7aa72b0', '#a67d4b', 1.1)}
      {face(side(0, w, 0, l, h * 0.23), '#edc892', '#ac8754', 0.7)}
      {face(end(l, 0, 0, w, h * 0.23), '#c99d62', '#ac8754', 0.7)}
      {axis(p(0, w, 0), p(l, w, 0), l, -6, 10, -7, 14)}
      {axis(p(l, w, 0), p(l, 0, 0), w, 7, 10, 9, 13)}
      {axis(p(l, 0, 0), p(l, 0, h), h, 11, 0, 16, 4)}
    </svg>
  )
}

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
                {quantityText(r.days, 'business day')} · {arrives(r.days)}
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
                  {r.index === 3 && rates === sampleRates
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
function Method({ cartons, chosen, lb, dest }) {
  return (
    <Once title="How these estimates work">
      <p>
        These are simulated contract rates, not carrier quotes. Every carton is billed at the larger
        of packed weight or outside volume divided by a sample divisor, rounded up to pounds.
      </p>
      {cartons.map((box, i) => (
        <p key={i}>
          <strong>{box.id}:</strong> {dimsText(box.outside)} outside, {weightFor(box, lb)} lb
          packed. Billable: {chosen.billable[i]} lb.
        </p>
      ))}
      <p>
        For {chosen.carrier} {chosen.service}, the demo uses a divisor of {chosen.divisor}. Each
        label costs ({money(chosen.base)} + {money(chosen.increment)} per billable lb) ×{' '}
        {destinations[dest].factor} for the lane
        {chosen.index === 2 ? ' × 0.84 up to 19 billable lb' : ''}
        {chosen.index === 1 && destinations[dest].factor <= 0.8 ? ' × 0.83 for a short haul' : ''}.
        A carton longer than 45 in adds $18.
      </p>
      <p>
        Dollars are rounded per label. The estimated transit clock starts on Tuesday, Dec 15 and
        skips weekends. No availability, holiday, insurance, address or account checks are
        performed.
      </p>
    </Once>
  )
}
function cartonLabel(option) {
  const u = option.cartons.map((b) => b.units)
  if (u.length === 1) return option.cartons[0].id === boxes[3].id ? 'Tall carton' : 'One carton'
  return u.length + ' cartons · ' + u.join(' + ')
}
export default function Shipping({ options }) {
  const { s, go, open, change, toast } = useShop()
  const [quantity, setQty] = useState(options.quantity || 3)
  const [lb, setLb] = useState(options.lb ?? unitWeight)
  const [dest, setDest] = useState(options.dest || 0)
  const [variant, setVariant] = useState(options.variant ?? 0)
  const [choice, pick] = useState(options.choice ?? null)
  const [unit, setUnit] = useState(0)
  const check = lb >= 0.1 && lb <= 10
  const opts = packingOptions(quantity, check ? +lb : unitWeight, dest)
  const chosen = opts[variant] || opts[0]
  const { cartons, materials, fill, rates } = chosen
  const carton = cartons[unit] || cartons[0]
  const special =
    quantity === 3 &&
    +lb === unitWeight &&
    dest === 0 &&
    variant === 0 &&
    (!options.id || options.id === heldId)
  const approved = special && s.rate != null
  const rate = rates.find((r) => r.index === (choice ?? (approved ? s.rate : null))) || rates[0]
  const saved = s.savedQuote
  const comparable =
    check && saved && saved.quantity === quantity && saved.lb === +lb && saved.dest === dest
  const isSaved = comparable && saved.variant === variant && saved.choice === rate.index
  const difference = comparable ? round(materials + rate.quote - saved.total) : null
  const saveQuote = () =>
    change(
      {
        savedQuote: {
          quantity,
          lb: +lb,
          dest,
          variant,
          choice: rate.index,
          id: options.id,
          service: rate.carrier + ' ' + rate.service,
          packing: cartonLabel(chosen),
          total: round(rate.quote + materials),
        },
      },
      'Quote saved for comparison. No label purchased.',
    )
  const norm = () => {
    setVariant(0)
    pick(null)
    setUnit(0)
  }
  const reset = () => {
    norm()
    setDest(0)
    setQty(3)
    setLb(unitWeight)
  }
  const extent = carton.orient.map(
    (d, i) => d * (i === (carton === boxes[3] ? 2 : 0) ? carton.units : 1),
  )
  const slack = carton.inside.map((d, i) => d - extent[i])
  const every = cartons.filter((b, i) => cartons.indexOf(b) === i)
  const addSupply = () => {
    const draft = [...(s.cart || initialCart)]
    every.forEach((b) => {
      const idx = boxes.indexOf(b)
      draft[idx] = Math.max(1, draft[idx])
    })
    change({ cart: draft, po: null })
    go('supplies')
    toast('Cartons included in your Uline draft. Review before ordering.')
  }
  return (
    <>
      <div className="intro-row">
        <p>
          {special
            ? 'Amazon Buy Shipping · Order #' + heldId + (approved ? ' · Label approved' : '')
            : 'Rate simulator' + (options.id ? ' · from #' + options.id : '')}{' '}
          · Richardson, TX to {destinations[dest].name}
        </p>
        <div className="btn-row">
          <button
            className="btn"
            onClick={() =>
              go('finder', { settings: { qty: quantity, dest, lb: check ? +lb : unitWeight } })
            }
          >
            Box finder <I as={IconArrowUpRight} size={16} />
          </button>
          <button className="btn ghost" onClick={reset}>
            <I as={IconRefresh} size={16} />
            Reset inputs
          </button>
        </div>
      </div>
      <section className="card quote-inputs">
        <div>
          <label>Item dimensions</label>
          <strong>15 × 12 × 10 in</strong>
        </div>
        <div>
          <label>Quantity</label>
          <Stepper
            value={quantity}
            label="quantity"
            min={1}
            max={6}
            onChange={(q) => {
              setQty(q)
              norm()
            }}
          />
        </div>
        <div>
          <label htmlFor="unit-lb">Weight per item</label>
          <div className="numeric">
            <input
              id="unit-lb"
              type="number"
              min=".1"
              max="10"
              step="any"
              value={lb}
              aria-invalid={!check}
              onChange={(e) => {
                setLb(e.target.value)
                norm()
              }}
            />
            <span>lb</span>
          </div>
        </div>
        <div>
          <label>Destination</label>
          <Select
            label="Destination"
            value={dest}
            onChange={(v) => {
              setDest(+v)
              norm()
            }}
          >
            {destinations.map((d, i) => (
              <option key={i} value={i}>
                {d.name}
              </option>
            ))}
          </Select>
        </div>
      </section>
      {saved && (
        <section className="card saved-quote" aria-label="Saved quote">
          <div>
            <strong>
              Saved: {saved.service} · {money(saved.total)} total
            </strong>
            <p className="detail muted">
              {quantityText(saved.quantity, 'item')} at {saved.lb} lb each ·{' '}
              {destinations[saved.dest].name} · {saved.packing}
            </p>
            {comparable && !isSaved && (
              <p className="detail" aria-live="polite">
                This selection{' '}
                {difference === 0
                  ? 'costs the same.'
                  : 'costs ' + money(Math.abs(difference)) + (difference < 0 ? ' less.' : ' more.')}
              </p>
            )}
          </div>
          <div className="btn-row">
            {!isSaved && (
              <button className="btn" onClick={() => go('shipping', saved)}>
                Load quote
              </button>
            )}
            <button className="btn ghost" onClick={() => change({ savedQuote: null })}>
              Clear saved quote
            </button>
          </div>
        </section>
      )}
      {!check ? (
        <div className="notice warn" role="alert">
          Enter a weight from 0.1 to 10 lb for this sample catalog.
        </div>
      ) : (
        <>
          <div className="two-col quote-grid">
            <section className="card panel packing-detail">
              <PanelTitle action={<span className="muted detail">{fill}% filled</span>}>
                Box fit
              </PanelTitle>
              {cartons.length > 1 && (
                <div className="carton-choose">
                  {cartons.map((b, i) => (
                    <button key={i} aria-pressed={unit === i} onClick={() => setUnit(i)}>
                      Box {i + 1}
                    </button>
                  ))}
                </div>
              )}
              {special && cartons.length === 1 && carton === boxes[2] ? (
                <PackingInspection />
              ) : (
                <BoxView box={carton} />
              )}
              <div className="spread box-descr">
                <h3>{dimsText(carton.inside)}</h3>
                <RefLink url={carton.url}>Uline {carton.id}</RefLink>
              </div>
              <p className="muted">
                {carton.units === 1
                  ? 'One item takes '
                  : carton === boxes[3]
                    ? 'Stack three on their 12 × 10 in faces for '
                    : 'Line up ' + carton.units + ' items with the 10 in sides end to end for '}
                {dimsText(extent)}. That leaves {dimsText(slack)} of total clearance inside the
                carton.
              </p>
              <p className="detail muted">
                Assumes preboxed, rotatable goods. Test cushioning, weight and closure before
                buying.
              </p>
              <div className="shopping-row">
                <div>
                  <strong>{money(priceEach(carton, carton.bundle))} each</strong>
                  <p className="detail muted">Bundle of {carton.bundle} · catalog snapshot</p>
                </div>
                <button className="btn" onClick={addSupply}>
                  Add to Uline draft
                </button>
              </div>
            </section>
            <section className="card panel compare-panel">
              <PanelTitle
                subtitle={
                  cartons.length +
                  ' ' +
                  (cartons.length === 1 ? 'label' : 'labels') +
                  ' · simulated rates and arrival dates'
                }
              >
                Carrier comparison
              </PanelTitle>
              <Rates rates={rates} selection={rate.index} onPick={pick} />
              <div className="cost-result">
                <div>
                  <strong>{money(rate.quote + materials)} total</strong>
                  <p className="detail muted">
                    {money(rate.quote)} postage + {money(materials)} for{' '}
                    {quantityText(cartons.length, 'carton')}
                  </p>
                </div>
                <button
                  className="btn primary"
                  disabled={!special && !!isSaved}
                  onClick={() => (special ? open('review', 'rate', rate.index) : saveQuote())}
                >
                  {approved
                    ? 'View decision'
                    : special
                      ? 'Review label'
                      : isSaved
                        ? 'Quote saved'
                        : saved
                          ? 'Replace quote'
                          : 'Save quote'}
                  <I as={special ? IconArrowRight : IconCheck} size={16} />
                </button>
              </div>
              {approved && rate.index !== s.rate && (
                <p className="detail muted">
                  This is a comparison only. To change the approved service, reopen the decision.
                </p>
              )}
              <Method cartons={cartons} chosen={rate} lb={+lb} dest={dest} />
            </section>
          </div>
          <section className="card panel arrangements">
            <PanelTitle subtitle="These presets use reserved stock sizes. Open Box finder to compare every stock combination and made-to-fit sizes.">
              Stock packing presets
            </PanelTitle>
            <div className="arrange-row headers">
              <span>Arrangement</span>
              <span>Inside dimensions (in)</span>
              <span>Cartons</span>
              <span>Postage</span>
              <span>Combined</span>
            </div>
            {opts.map((option, i) => (
              <button
                key={i}
                className="arrange-row"
                aria-pressed={chosen === option}
                onClick={() => {
                  setVariant(i)
                  pick(null)
                  setUnit(0)
                }}
              >
                <span>
                  <i className="radio" />
                  <b>{cartonLabel(option)}</b>
                </span>
                <span>{option.cartons.map((b) => b.inside.join(' × ')).join(' / ')}</span>
                <span>{money(option.materials)}</span>
                <span>{money(option.rates[0].quote)}</span>
                <span>
                  <strong>{money(option.total)}</strong>
                  {!i && <span className="positive detail">Lowest</span>}
                </span>
              </button>
            ))}
          </section>
          <p className="footnote">
            The simulator compares listed box sizes and simple splits only. Estimates exclude void
            fill, tape, supplier freight and tax. Actual label choices depend on your selling
            channel.
          </p>
        </>
      )}
    </>
  )
}
