import React, { useMemo, useRef, useState } from 'react'
import { useShop } from '../core.jsx'
import LoadDiagram from '../LoadDiagram.jsx'
import { channelIds, download } from './helpers.js'
import { isQueue } from './ledger.js'
import {
  batchSize,
  calendar,
  compareServices,
  dispatchPlan,
  layouts,
  restock,
  validSlot,
} from './fulfillment.js'
import './fulfillment.css'

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const money = (value) => (value == null ? 'Price missing' : usd.format(value))
const size = (dims) => dims.join(' × ') + ' in'
const qtyLabel = (n, word) => n + ' ' + word + (n === 1 ? '' : word === 'box' ? 'es' : 's')
const axes = ['Length', 'Width', 'Height']
const empty = []
const nameOf = (o) => o.channel + ' · ' + o.id

export default function Fulfillment() {
  const { current, shop, editShop, options, storeData } = useShop()
  const work = shop.work || {}
  const data = work[current] || {}
  const update = (patch, extra = {}) =>
    editShop({ ...extra, work: { ...work, [current]: { ...data, ...patch } } })
  const props = {
    data,
    update,
    orders: storeData.orders,
    stock: shop.feeds.supplies?.rows || empty,
  }
  return (
    <div className="sf stack">
      {current === 'finder' ? (
        <Finder key={options?.orderKey} {...props} />
      ) : current === 'supplies' ? (
        <Supplies {...props} />
      ) : (
        <Dispatch {...props} />
      )}
    </div>
  )
}

function Import({ supplies = false }) {
  const { go, shop } = useShop()
  const source = supplies
    ? 'supplies'
    : shop.selected?.find((s) => Object.hasOwn(channelIds, s)) || 'amazon'
  return (
    <button className="btn" onClick={() => go('connections', { source })}>
      {supplies ? 'Import supplies' : 'Import orders'}
    </button>
  )
}

function Field({ label, value, onChange, type = 'number', ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type={type}
        min={type === 'number' ? 0 : undefined}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      />
    </label>
  )
}

// Orthographic unit boxes in packing order on three projected axes.
function Parcel({ group }) {
  const {
    inside: [l, w, h],
    grid: [x, y, z],
    units,
  } = group
  const scale = Math.min(110 / (l + w), 82 / (h + 0.38 * (l + w)))
  const p = (u, v, t) => [
    60 + scale * ((u / x - 0.5) * l - (v / y - 0.5) * w),
    46 + scale * ((0.5 - t / z) * h + 0.38 * ((u / x - 0.5) * l + (v / y - 0.5) * w)),
  ]
  return (
    <svg
      aria-hidden="true"
      width="106"
      height="82"
      viewBox="0 0 120 92"
      stroke="white"
      strokeWidth="1"
      strokeLinejoin="round"
    >
      {Array.from({ length: units }, (_, i) => {
        const a = i % x,
          b = Math.floor(i / x) % y,
          c = Math.floor(i / (x * y))
        const front = p(a + 1, b + 1, c + 1),
          left = p(a, b + 1, c + 1),
          right = p(a + 1, b, c + 1),
          foot = p(a + 1, b + 1, c)
        return (
          <g key={i}>
            <polygon fill="#578584" points={[left, front, foot, p(a, b + 1, c)].join(' ')} />
            <polygon fill="#325c60" points={[front, right, p(a + 1, b, c), foot].join(' ')} />
            <polygon fill="#bbd9d6" points={[p(a, b, c + 1), right, front, left].join(' ')} />
          </g>
        )
      })}
    </svg>
  )
}

function Finder({ data, update, orders, stock }) {
  const { shop, options, go } = useShop()
  const [key, setKey] = useState(options?.orderKey ?? data.key ?? '')
  const [query, setQuery] = useState('')
  const queue = useMemo(() => orders.filter(isQueue), [orders])
  const selected = queue.find((o) => o.key === key)
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase()
    return queue.filter((o) => o !== selected && (!term || nameOf(o).toLowerCase().includes(term)))
  }, [queue, selected, query])
  const inScope = data.key === (selected?.key ?? '')
  const qty = inScope && data.qty != null ? data.qty : selected ? (selected.qty ?? '') : 1
  const dims = shop.dimensions || data.dimensions || ['', '', '']
  const values = dims.map(Number)
  const limit = data.limit ?? ''
  const scope = JSON.stringify([selected?.key, selected?.sku, selected?.qty, values, Number(qty)])
  const plans = useMemo(() => layouts(values, Number(qty), stock), [...values, qty, stock])
  const { rows, quotes, best, next, ties, count, qualifying } = compareServices(plans, data, scope)
  function switchOrder(next) {
    setKey(next)
    setQuery('')
    update({ key: next, qty: null, quotes: {} })
  }
  function measure(i, value) {
    const dimensions = dims.map((n, j) => (i === j ? value : n))
    const numbers = dimensions.map(Number)
    update(
      { key: selected?.key ?? '', qty, dimensions, quotes: {} },
      {
        dimensions: numbers.every((n) => Number.isFinite(n) && n > 0 && n <= 10000)
          ? numbers
          : null,
      },
    )
  }
  return (
    <>
      <section className="card panel sf-form">
        <div className="spread wrap">
          <h2>Protected item</h2>
          {!queue.length ? (
            <Import />
          ) : (
            <div className="row wrap sf-picker">
              {queue.length > 60 && (
                <input
                  type="search"
                  aria-label="Find order"
                  placeholder="Find order"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              )}
              <select
                aria-label="Order"
                value={selected?.key ?? ''}
                onChange={(e) => switchOrder(e.target.value)}
              >
                <option value="">Custom quantity</option>
                {[...(selected ? [selected] : []), ...matches.slice(0, 60)].map((o) => (
                  <option key={o.key} value={o.key}>
                    {nameOf(o)} · {o.qty ?? 'Unknown'} units
                  </option>
                ))}
                {matches.length > 60 && <option disabled>Search to narrow the list</option>}
                {query && !matches.length && <option disabled>No other matches</option>}
              </select>
            </div>
          )}
        </div>
        <p className="footnote">
          Measure one item with padding in inches.{' '}
          {selected
            ? 'Confirm the store dimensions match ' + (selected.sku || 'this order') + '. '
            : ''}
          Changing the order, quantity or size clears the quotes.
        </p>
        <div className="sf-fields">
          {axes.map((axis, i) => (
            <Field
              key={axis}
              label={axis}
              value={dims[i]}
              min="0"
              step="any"
              inputMode="decimal"
              onChange={(value) => measure(i, value)}
            />
          ))}
          <Field
            label="Items (1–12)"
            value={qty}
            min="1"
            max="12"
            onChange={(qty) => update({ key: selected?.key ?? '', qty, quotes: {} })}
          />
          <Field
            label="Max days"
            placeholder="Any"
            value={limit}
            onChange={(limit) => update({ limit })}
          />
        </div>
        {selected && Number(qty) !== selected.qty && (
          <p className="sf-warn">
            Order quantity: {selected.qty ?? 'unknown'}. This comparison uses a custom quantity.
          </p>
        )}
        {!plans.length && (
          <p className="footnote">
            {values.some((n) => n > 10000)
              ? 'Check the dimensions. Each must be 10,000 inches or less.'
              : 'Enter three positive dimensions and 1 to 12 identical items to compare layouts.'}
          </p>
        )}
      </section>
      {!!plans.length && (
        <section className="card">
          <div className="panel sf-form">
            <div className="spread wrap">
              <h2>Compare shipping quotes</h2>
              {stock.length ? (
                <button className="btn" onClick={() => go('supplies')}>
                  Review supplies
                </button>
              ) : (
                <Import supplies />
              )}
            </div>
            <p className="footnote">
              Each sketch shows one parcel and its minimum inside dimensions. Stock matches allow
              rotation. Check protection, stacking and actual outside measurements before pricing.
            </p>
            <p>
              Enter the carrier service, longest transit and combined costs for{' '}
              <strong>all parcels</strong> in each option. Verify the destination and carrier
              eligibility yourself. No live rates or checkout.
            </p>
            {!!count && (
              <p className="sf-comparison" role="status">
                {!best ? (
                  'None of the completed quotes qualify. Check the delivery limit.'
                ) : (
                  <>
                    <strong>
                      {best.name} · {best.quote.service} · {money(best.total)} ·{' '}
                      {qtyLabel(Number(best.quote.days), 'day')}
                    </strong>
                    <span>
                      {count === 1
                        ? 'Add another service to compare prices'
                        : qualifying + ' of ' + count + ' quotes qualify'}
                      {ties > 1
                        ? ' · ' + ties + ' tied for lowest'
                        : next
                          ? ' · ' +
                            money(next.total - best.total) +
                            ' below the next qualifying quote'
                          : ''}
                    </span>
                  </>
                )}
              </p>
            )}
          </div>
          {rows.map(({ name, id, groups, entries, prices }) => {
            const multiple = entries.length > 1
            const save = (updated) =>
              update({
                key: selected?.key ?? '',
                qty,
                scope,
                quotes: { ...quotes, [id]: updated },
              })
            return (
              <article
                key={id}
                aria-label={name}
                className={
                  'sf-quote' +
                  (!multiple && best && !prices[0].reason && prices[0].total === best.total
                    ? ' sf-best'
                    : '')
                }
              >
                <div>
                  <h3>{name}</h3>
                  {groups.map((g) => (
                    <div key={g.units} className="sf-pack">
                      <Parcel group={g} />
                      <div>
                        <strong>
                          {qtyLabel(g.count, 'box')} · {qtyLabel(g.units, 'item')}
                          {g.count > 1 ? ' each' : ''}
                        </strong>
                        <p>{size(g.inside)}</p>
                        {stock.length > 0 && (
                          <p className="footnote">
                            {g.box
                              ? 'In stock: ' + g.box.sku + ' · ' + size(g.box.inside)
                              : 'No single stock match'}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="sf-services">
                  {prices.map(({ quote, total, reason }, index) => {
                    const winner = !reason && total === best?.total
                    const set = (field) => (value) =>
                      save(
                        entries.map((entry, i) =>
                          i === index ? { ...entry, [field]: value } : entry,
                        ),
                      )
                    return (
                      <div
                        role="group"
                        aria-label={name + ' service ' + (index + 1)}
                        key={quote.key ?? 0}
                        className={'sf-service' + (multiple && winner ? ' sf-best' : '')}
                      >
                        <div className="sf-prices">
                          <Field
                            type="text"
                            label="Service"
                            value={quote.service}
                            maxLength="80"
                            onChange={set('service')}
                          />
                          <Field label="Days" value={quote.days} onChange={set('days')} />
                          {['postage', 'packaging'].map((field, i) => (
                            <Field
                              key={field}
                              label={i ? 'Packaging $' : 'Postage $'}
                              step="0.01"
                              inputMode="decimal"
                              value={quote[field]}
                              onChange={set(field)}
                            />
                          ))}
                        </div>
                        <div className="sf-total" aria-live="polite">
                          <strong>{total == null ? 'No total' : money(total)}</strong>
                          <span>
                            {reason ||
                              (winner ? 'Lowest qualifying' : money(total - best.total) + ' more')}
                          </span>
                          {multiple && (
                            <button
                              className="sf-service-action"
                              onClick={() => save(entries.filter((_, i) => i !== index))}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                  <button
                    className="sf-service-action"
                    onClick={() => save([...entries, { key: (entries.at(-1).key ?? 0) + 1 }])}
                  >
                    Add service
                  </button>
                </div>
              </article>
            )
          })}
        </section>
      )}
    </>
  )
}

function Supplies({ data, update, stock }) {
  const { toast } = useShop()
  const [review, setReview] = useState(false)
  const [limit, setLimit] = useState(40)
  const copyArea = useRef()
  if (!stock.length)
    return (
      <section className="card panel sf-form">
        <h2>Build a restock list</h2>
        <p>
          Import Uline model numbers with on-hand units, target units and units per bundle. Include
          inside dimensions to match cartons in Box finder.
        </p>
        <div>
          <Import supplies />
        </div>
      </section>
    )
  const { lines, selected, total, text } = restock(stock, data.changes || {})
  const reviewing = review && !!text
  const display = reviewing ? selected : lines
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      toast('Copied model numbers and unit quantities.')
    } catch {
      copyArea.current?.select()
      toast('Copy the selected lines with your device’s Copy command.')
    }
  }
  function toggle() {
    setReview(!reviewing)
    setLimit(40)
  }
  return (
    <section className="card">
      <div className="panel sf-form">
        <div className="spread wrap">
          <h2>{reviewing ? 'Review Uline list' : 'Replenish to target'}</h2>
          <div className="row wrap">
            {!reviewing && data.changes && (
              <button className="btn" onClick={() => update({ changes: null })}>
                Reset quantities
              </button>
            )}
            <button
              className={'btn' + (reviewing ? '' : ' primary')}
              disabled={!text}
              onClick={toggle}
            >
              {reviewing ? 'Edit bundles' : 'Review list'}
            </button>
          </div>
        </div>
        <p>
          {qtyLabel(selected.length, 'model')} ·{' '}
          {qtyLabel(
            selected.reduce((n, l) => n + l.units, 0),
            'unit',
          )}{' '}
          · {total == null ? 'Subtotal unavailable' : money(total) + ' before freight and tax'}
        </p>
        {reviewing ? (
          <>
            <p className="footnote">
              Model, unit quantity. Verify each model, selling unit, availability and price in Uline
              before ordering. Nothing is submitted here.
            </p>
            <textarea
              aria-label="Quick Order lines"
              readOnly
              ref={copyArea}
              value={text}
              rows={Math.min(8, selected.length + 1)}
            />
            <div className="row wrap">
              <button className="btn primary" onClick={copy}>
                Copy lines
              </button>
              <a
                className="btn"
                href="https://www.uline.com/Ordering/QuickOrder"
                rel="noopener noreferrer"
                target="_blank"
              >
                Open Uline Quick Order
              </a>
            </div>
          </>
        ) : (
          <p className="footnote">
            Suggestions round the shortage up to whole bundles. Enter zero to skip a model.
            {lines.some((l) => l.error) && (
              <span className="sf-warn"> Correct invalid quantities or models before review.</span>
            )}
          </p>
        )}
      </div>
      {display.slice(0, limit).map((line) => {
        const { sku, title, stock, reorder, bundle, packs, price, units, error, amount } = line
        return (
          <div key={sku} className="sf-supply">
            <div>
              <strong>{title || sku}</strong>
              <p className="footnote">
                {title ? sku + ' · ' : ''}
                {price == null ? 'Unit price missing' : money(price) + ' each'}
              </p>
            </div>
            <div>
              <p>{stock ?? 'Unknown'} on hand</p>
              <p className="footnote">Target: {reorder ?? 'unknown'}</p>
            </div>
            {reviewing ? (
              <span>
                {packs} × {bundle}
              </span>
            ) : bundle > 0 ? (
              <Field
                label={'Bundles of ' + bundle}
                aria-label={'Bundles for ' + sku}
                value={packs}
                onChange={(value) => update({ changes: { ...data.changes, [sku]: value } })}
              />
            ) : (
              <span className="sf-warn">Import bundle size</span>
            )}
            <div>
              {error ? (
                <p className="sf-warn">{error}</p>
              ) : (
                <>
                  <strong>{qtyLabel(units, 'unit')}</strong>
                  <p className="footnote">{money(amount)}</p>
                </>
              )}
            </div>
          </div>
        )
      })}
      <div className="panel spread wrap">
        {display.length > limit && (
          <button className="btn" onClick={() => setLimit(limit + 40)}>
            Show more models
          </button>
        )}
        <Import supplies />
      </div>
    </section>
  )
}

function Exceptions({ items, title }) {
  const [limit, setLimit] = useState(40)
  if (!items.length) return null
  return (
    <details className="sf-details">
      <summary>
        {title} ({items.length})
      </summary>
      {items.slice(0, limit).map((o) => (
        <div className="spread wrap" key={o.key}>
          <strong>{nameOf(o)}</strong>
          <span>{o.reason || size(o.dims) + ' · ' + o.weight + ' lb'}</span>
        </div>
      ))}
      {items.length > limit && (
        <button className="btn" onClick={() => setLimit(limit + 40)}>
          Show more
        </button>
      )}
    </details>
  )
}

function Manifest({ trip, bay }) {
  const [highlight, setHighlight] = useState(null)
  const [angle, setAngle] = useState('3D')
  const boxes = trip.packages.map((box) => ({ ...box, id: nameOf(box) }))
  return (
    <div className="sf-manifest">
      <LoadDiagram
        trip={{ ...trip, packages: boxes }}
        bay={bay}
        highlight={highlight}
        onHighlight={setHighlight}
        angle={angle}
        setAngle={setAngle}
      />
      <div className="sf-list">
        <h3>Unload from the hatch</h3>
        <p className="footnote">
          Unload from the top of this list. Numbers match the loading sequence in Top view.
        </p>
        {boxes.map((box, i) => (
          <button
            key={box.key}
            aria-pressed={highlight === box.id}
            onClick={() => setHighlight(highlight === box.id ? null : box.id)}
          >
            <strong>
              Load {boxes.length - i} · {box.id}
            </strong>
            <span>
              {box.carrier} · {box.status}
            </span>
            <span className="footnote">
              {size(box.dims)} · {box.weight} lb
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

function Availability() {
  const { shop, go } = useShop()
  const windows = shop.feeds.calendar?.rows || empty
  const [limit, setLimit] = useState(20)
  if (!windows.length)
    return (
      <button className="btn" onClick={() => go('connections', { source: 'calendar' })}>
        Import open times
      </button>
    )
  return (
    <details className="sf-details" open>
      <summary>Imported open times ({windows.length})</summary>
      <p className="footnote">
        Check that the calendar time zone matches each window. Times are shown as imported, without
        conversion or live conflict checks.
      </p>
      <div className="sf-windows">
        {windows.slice(0, limit).map((w, i) => (
          <div key={i}>
            <strong>
              {w.date} · {w.start}–{w.end}
            </strong>
            <p className="footnote">{w.zone}</p>
          </div>
        ))}
        {windows.length > limit && (
          <button className="btn" onClick={() => setLimit(limit + 20)}>
            Show more times
          </button>
        )}
      </div>
    </details>
  )
}

function Dispatch({ data, update, orders }) {
  const { length, width, height, payload, batch = 0 } = data
  const bay = useMemo(
    () => ({ length: +length, width: +width, height: +height, payload: +payload }),
    [length, width, height, payload],
  )
  const result = useMemo(() => dispatchPlan(orders, bay, batch), [orders, bay, batch])
  const { trips, held, unplaced, ready, count, index, waiting, measured } = result
  const signature = JSON.stringify(
    trips.map((t) => t.packages.map((p) => [p.key, p.carrier, p.dims, p.weight])),
  )
  const slots = data.signatures?.[index] === signature ? data.slots?.[index] || {} : {}
  const file = calendar(trips, slots, index)
  function setTime(i, key, value) {
    update({
      signatures: { ...data.signatures, [index]: signature },
      slots: { ...data.slots, [index]: { ...slots, [i]: { ...slots[i], [key]: value } } },
    })
  }
  return (
    <>
      <section className="card panel sf-form">
        <div className="spread wrap">
          <h2>Vehicle and parcels</h2>
          <Import />
        </div>
        <p>
          {qtyLabel(waiting, 'open or packed merchant order')} · {ready} with package data ·{' '}
          {held.length} held for review
        </p>
        <p className="footnote">
          Only UPS, USPS and FedEx. Import one packed parcel per order with exterior inches and
          packed pounds. Use the remaining payload after passengers and other cargo.
        </p>
        <div className="sf-fields">
          {['length', 'width', 'height', 'payload'].map((key, i) => (
            <Field
              key={key}
              label={i === 3 ? 'Payload left (lb)' : 'Bay ' + key + ' (in)'}
              step="any"
              inputMode="decimal"
              value={data[key]}
              onChange={(v) => update({ [key]: v, slots: {} })}
            />
          ))}
        </div>
        {ready > 0 && !measured && (
          <p className="sf-warn">
            {Object.values(bay).some((n) => n > 10000)
              ? 'Measurements cannot exceed 10,000.'
              : 'Enter all four measurements above zero to plan a load.'}
          </p>
        )}
        <Exceptions title="Held out of all batches" items={held} />
        <div>
          <Availability />
        </div>
        {count > 1 && (
          <div className="spread wrap">
            <p>
              Batch {index + 1} of {count} · Up to {batchSize} parcels per plan and download
            </p>
            <div className="row">
              <button
                className="btn"
                disabled={!index}
                onClick={() => update({ batch: index - 1 })}
              >
                Previous
              </button>
              <button
                className="btn"
                disabled={index + 1 >= count}
                onClick={() => update({ batch: index + 1 })}
              >
                Next batch
              </button>
            </div>
          </div>
        )}
        <Exceptions title="Over size or payload in this batch" items={unplaced} />
      </section>
      {!!trips.length && (
        <section className="card panel sf-form">
          <div className="spread wrap">
            <h2>
              {qtyLabel(trips.length, 'trip')} ·{' '}
              {qtyLabel(result.packages.length - unplaced.length, 'parcel')}
            </h2>
            <button
              className="btn primary"
              disabled={!file}
              onClick={() => download('dispatch-' + (index + 1) + '.ics', file, 'text/calendar')}
            >
              Download .ics
            </button>
          </div>
          <p>
            Check the opening, rotation, stacking and securement before loading. Confirm all open
            orders are packed and check carrier drop-off cutoffs.
          </p>
          <p className="footnote">
            Enter non-overlapping local times in trip order, including loading and travel. No route
            times are assumed. The file contains tentative events in the importing calendar’s local
            time, without order IDs or guests. No calendar is changed.
          </p>
          {trips.map((trip, i) => (
            <article className="sf-trip sf-form" key={i}>
              <div className="spread wrap">
                <h3>
                  Trip {i + 1} · {trip.stops.join(' → ')}
                </h3>
                <p>
                  {qtyLabel(trip.packages.length, 'parcel')} · {Number(trip.weight.toFixed(3))} lb ·{' '}
                  {Math.round(trip.utilization * 100)}% of volume
                </p>
              </div>
              <div className="sf-fields">
                {['start', 'end'].map((key) => (
                  <Field
                    key={key}
                    label={key === 'start' ? 'Start' : 'End'}
                    aria-label={'Trip ' + (i + 1) + ' ' + key}
                    type="datetime-local"
                    value={slots[i]?.[key]}
                    onChange={(value) => setTime(i, key, value)}
                  />
                ))}
              </div>
              {slots[i]?.end &&
                slots[i]?.start &&
                (!validSlot(slots[i]) || slots[i]?.start < slots[i - 1]?.end) && (
                  <p className="sf-warn">
                    End after the start and avoid overlap with the previous trip.
                  </p>
                )}
              <details className="sf-details" open={i === 0}>
                <summary>Load plan and manifest</summary>
                <Manifest key={index + ':' + signature} trip={trip} bay={bay} />
              </details>
            </article>
          ))}
        </section>
      )}
    </>
  )
}
