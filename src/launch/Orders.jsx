import React, { useMemo, useState } from 'react'
import { IconChevronLeft, IconSearch } from '@tabler/icons-react'
import { Brand, Channel, I, ListLine, Modal, Next, Picture, Select, useShop } from '../core.jsx'
import { channels, dimsText, money, names, num, products, units } from '../model.js'
import { filterOrders, shippingPlan, stacked } from './launch.js'

const size = 20
const product = products[0]

export function OrderDetail({ order, batch, onClose, fromTrip = false }) {
  const { go } = useShop()
  const plan = shippingPlan(order, batch)
  const proposed = shippingPlan(order, batch, true)
  return (
    <Modal title={'Order #' + order.id} onClose={onClose}>
      <div className="modal-body">
        <div className="spread">
          <Channel name={order.channel} />
          <span>{order.method}</span>
        </div>
        <div className="row">
          <Picture item={0} size={68} />
          <div>
            <h3>
              {order.qty} × {product.name}
            </h3>
            <p className="muted">
              {product.sku} · {money(product.price)} each
            </p>
          </div>
        </div>
        <ListLine label="Order total" value={money(order.qty * product.price)} em />
        {plan ? (
          <>
            <h3>Shipping estimate</h3>
            <ListLine label="Sample route" value="Richardson, TX to Denver, CO" />
            <ListLine label="Service">
              <span className="row">
                <Brand name={order.carrier} />
                {order.carrier} {plan.rate.service}
              </span>
            </ListLine>
            <ListLine label="Box interior" value={dimsText(plan.cartons[0].inside)} />
            <ListLine label="Postage" value={money(plan.rate.quote)} />
            <ListLine label="Carton" value={money(plan.materials)} />
            <ListLine label="Estimated cost" value={money(plan.total)} em />
            {proposed !== plan && (
              <p className="positive">
                Proposed: {dimsText(proposed.cartons[0].inside)} stacked box for{' '}
                {money(proposed.total)}. Save {money(plan.total - proposed.total)} on this order.
              </p>
            )}
            {order.qty === 2 && (
              <p className="muted">
                {proposed === stacked
                  ? batch.approved
                    ? 'Stacked box approved.'
                    : 'Waiting for box plan approval.'
                  : 'Outside the selected batch.'}{' '}
                No labels purchased.
              </p>
            )}
            {order.qty === 2 && (
              <button className="btn primary full" onClick={() => go('finder', { run: true })}>
                Compare boxes <Next />
              </button>
            )}
            {!!order.localIndex && !fromTrip && (
              <button className="btn full" onClick={() => go('dispatch', { orderId: order.id })}>
                Locate in vehicle <Next />
              </button>
            )}
          </>
        ) : (
          <p className="notice">
            Fulfilled by Amazon. This order counts toward gross sales but is excluded from merchant
            shipping estimates, packing, and dispatch.
          </p>
        )}
      </div>
    </Modal>
  )
}

export default function Orders({ batch }) {
  const { options, orderChannel } = useShop()
  const channel = options.channel || 'All'
  const [query, setQuery] = useState('')
  const [method, setMethod] = useState(options.method || 'All')
  const [scope, setScope] = useState(options.scope || 'All')
  const [page, setPage] = useState(0)
  const [selected, select] = useState(null)
  const matches = useMemo(
    () => filterOrders({ query, method, scope, channel }, { pairs: batch.pairs }),
    [query, method, scope, channel, batch.pairs],
  )
  const count = matches.length
  const pages = Math.ceil(count / size)
  const start = page * size
  const update = (setter) => (value) => {
    setPage(0)
    setter(value)
  }
  function reset() {
    setQuery('')
    setScope('All')
    setMethod('All')
    setPage(0)
    orderChannel('All')
  }
  return (
    <section className="ld-orders">
      <div className="ld-filters">
        <label>
          <I as={IconSearch} />
          <input
            type="search"
            placeholder="Search order, SKU or carrier"
            aria-label="Search orders"
            value={query}
            onChange={(e) => update(setQuery)(e.target.value)}
          />
        </label>
        <Select label="Channel" value={channel} onChange={update(orderChannel)}>
          <option value="All">All channels</option>
          {channels.map((ch) => (
            <option key={ch} value={ch}>
              {names[ch]}
            </option>
          ))}
        </Select>
        <Select label="Fulfillment" value={method} onChange={update(setMethod)}>
          <option value="All">All fulfillment</option>
          <option value="Merchant">All merchant</option>
          <option>Carrier pickup</option>
          <option>Local drop-off</option>
          <option value="FBA">Amazon FBA</option>
        </Select>
        <Select label="Order size" value={scope} onChange={update(setScope)}>
          <option value="All">All sizes</option>
          <option value="1">Single item</option>
          <option value="2">Two-packs</option>
          <option value="Batch">Selected batch</option>
        </Select>
      </div>
      <div className="ld-pager spread wrap">
        <div className="row wrap">
          <span aria-live="polite">
            {count ? num(start + 1) + '–' + num(Math.min(start + size, count)) + ' of ' : ''}
            {units(count, 'order')}
          </span>
          {count !== batch.total && (
            <button className="btn ghost" onClick={reset}>
              Clear filters
            </button>
          )}
        </div>
        {pages > 1 && (
          <div className="row">
            <button
              aria-label="Previous page"
              className="icon-button"
              disabled={!page}
              onClick={() => setPage(page - 1)}
            >
              <I as={IconChevronLeft} />
            </button>
            <span>
              Page {num(page + 1)} of {num(pages)}
            </span>
            <button
              aria-label="Next page"
              className="icon-button"
              disabled={page + 1 === pages}
              onClick={() => setPage(page + 1)}
            >
              <Next size={18} />
            </button>
          </div>
        )}
      </div>
      {!count ? (
        <p className="notice">
          No orders match these filters. Try another channel or order number.
        </p>
      ) : (
        <>
          <div className="ld-order-grid ld-order-head" aria-hidden="true">
            <span>Order</span>
            <span>Channel</span>
            <span>Fulfillment</span>
            <span>Carrier</span>
            <span>Sales</span>
            <span>Est. shipping</span>
          </div>
          {matches.slice(start, start + size).map((order) => {
            const plan = shippingPlan(order, batch)
            return (
              <button key={order.id} className="ld-order-grid" onClick={() => select(order)}>
                <span>
                  <b className="mono">#{order.id}</b>
                  <small>
                    {order.qty} × {product.name}
                  </small>
                </span>
                <Channel name={order.channel} />
                <span>{order.method}</span>
                <span className="row">
                  {order.carrier ? (
                    <>
                      <Brand name={order.carrier} />
                      {order.carrier}
                    </>
                  ) : (
                    'Amazon'
                  )}
                </span>
                <span>
                  <span className="sr-only">Sales </span>
                  {money(order.qty * product.price)}
                </span>
                <span className={plan?.total > 25 ? 'warning' : ''}>
                  <span className="sr-only">Estimated shipping </span>
                  {plan ? money(plan.total) : 'Excluded'}
                </span>
                <Next />
              </button>
            )
          })}
        </>
      )}
      {selected && <OrderDetail order={selected} batch={batch} onClose={() => select(null)} />}
    </section>
  )
}
