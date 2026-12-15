import React, { useMemo, useState } from 'react'
import { IconSearch } from '@tabler/icons-react'
import { Brand, I, Next } from '../core.jsx'
import { dimsText, money, names, units } from '../model.js'
import { matchOrders, previewOrders, savingsFor } from './queue.js'
import './order-queue.css'

function Comparison({ rows }) {
  if (!rows.length) return 'No matching orders. Try a different search or quantity.'
  if (!rows.some(({ order }) => order.qty > 1))
    return 'Single-unit orders already ship one per carton.'
  const { count, held, savings } = savingsFor(rows)
  if (!count) return 'No multi-unit orders have comparable rates with these settings.'
  return (
    <>
      {savings > 0 ? (
        <strong>{money(savings)} in potential savings</strong>
      ) : (
        'No estimated savings'
      )}
      {' vs. one carton per unit across ' + units(count, 'order')}
      {held > 0 && ' (' + held + ' on hold)'}.
    </>
  )
}

function Cartons({ best, unavailable }) {
  if (!best) return <span className="pf-q-sub">{unavailable}</span>
  const { cartons, rate } = best
  const sizes = new Map()
  for (const box of cartons) {
    const size = dimsText(box.inside)
    sizes.set(size, (sizes.get(size) ?? 0) + 1)
  }
  return (
    <>
      {[...sizes].map(([size, count]) => (
        <span key={size} className="pf-q-size">
          {size}
          {sizes.size > 1 && count > 1 && ' (' + count + ')'}
        </span>
      ))}
      <span className="pf-q-sub">
        {units(cartons.length, 'carton')} · {rate.carrier} · {units(rate.days, 'day')}
      </span>
    </>
  )
}

function Preview({ row, onChoose }) {
  const { order, best, unavailable, savings } = row
  return (
    <button type="button" className="pf-q-grid pf-q-row" onClick={() => onChoose(order)}>
      <span className="pf-q-order">
        <span>
          <span className="sr-only">Inspect order </span>#{order.id}
          {order.stage === 'On hold' && <span className="pf-q-hold">On hold</span>}
        </span>
        <span className="pf-q-channel pf-q-sub">
          <Brand name={order.channel} size={16} />
          {names[order.channel]}
        </span>
      </span>
      <span className="pf-q-lane">
        <span>{order.city}</span>
        <span className="pf-q-sub">
          <span className="pf-q-inline-qty">{order.qty} × </span>
          {order.items.name}
        </span>
      </span>
      <span className="pf-q-qty">
        <span className="sr-only">Quantity </span>
        {order.qty}
      </span>
      <span className="pf-q-plan">
        {best && <span className="sr-only">Inside dimensions </span>}
        <Cartons best={best} unavailable={unavailable} />
      </span>
      <span className="pf-q-total">
        {best ? (
          <>
            <span className="sr-only">Estimated total </span>
            <strong>{money(best.total)}</strong>
            {savings > 0 && (
              <span className="pf-q-saving">
                {money(savings)} less
                <span className="sr-only"> than shipping each unit separately</span>
              </span>
            )}
          </>
        ) : (
          <span className="pf-q-sub">No quote</span>
        )}
      </span>
      <span className="pf-q-arrow">
        <Next />
      </span>
    </button>
  )
}

export function OrderQueue({ orders, onChoose, settings }) {
  const [search, setSearch] = useState('')
  const [qty, setQty] = useState(0)
  const previews = useMemo(() => previewOrders(orders, settings), [orders, settings])
  const matches = useMemo(() => matchOrders(previews, search), [previews, search])
  const rows = qty ? matches.filter(({ order }) => order.qty === qty) : matches

  if (!previews.length) return <p className="pf-q-empty">No orders are waiting to be packed.</p>
  return (
    <div className="pf-q-root">
      <p className="pf-q-intro">
        Select an order to inspect its plan. Estimates include all cartons and postage.
      </p>
      <div className="pf-q-controls">
        <label className="pf-q-search">
          <I as={IconSearch} />
          <input
            type="search"
            aria-label="Search by order, city, item or channel"
            placeholder="Order, city, item or channel"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <div role="group" aria-label="Units per order" className="pf-q-options">
          {[0, 1, 2, 3].map((n) => {
            const count = n ? matches.filter(({ order }) => order.qty === n).length : matches.length
            return (
              <button type="button" key={n} aria-pressed={qty === n} onClick={() => setQty(n)}>
                {n ? units(n, 'unit') : 'All'} <span>({count})</span>
              </button>
            )
          })}
        </div>
      </div>
      <p className="pf-q-summary" role="status" aria-atomic="true">
        <span className="sr-only">{units(rows.length, 'result')}. </span>
        <Comparison rows={rows} />
      </p>
      {rows.length > 0 && (
        <>
          <div className="pf-q-grid pf-q-head" aria-hidden="true">
            <span>Order</span>
            <span>Destination</span>
            <span className="pf-q-qty">Qty</span>
            <span>Inside dimensions</span>
            <span className="pf-q-total">Est. total</span>
          </div>
          <ul className="pf-q-list" aria-label="Order estimates">
            {rows.map((row) => (
              <li key={row.order.id}>
                <Preview row={row} onChoose={onChoose} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
