import React, { useState } from 'react'
import {
  IconSearch,
  IconChevronLeft,
  IconAlertTriangle,
  IconTruck,
  IconArrowRight,
} from '@tabler/icons-react'
import {
  cartonForOrder,
  item,
  weightFor,
  channels,
  names,
  dateLabel,
  archives,
  ready,
  money,
  stats,
  sourceLabel,
  stores,
  dimsText,
  confirmed,
  original,
  creators,
  campaigns,
} from './model.js'
import {
  Action,
  Brand,
  Channel,
  Picture,
  Status,
  Select,
  I,
  Next,
  RefLink,
  ListLine,
  useShop,
} from './core.jsx'

export function OrderTable({ data, compact = false }) {
  const { open } = useShop()
  return (
    <div className={'order-list' + (compact ? ' mini' : '')}>
      <table className="order-table">
        <thead>
          <tr>
            <th scope="col">Order</th>
            <th scope="col" className="order-ch">
              Channel
            </th>
            {!compact && (
              <>
                <th className="city-col" scope="col">
                  Destination
                </th>
                <th scope="col" className="carrier-col">
                  Carrier
                </th>
              </>
            )}
            <th className="money-col" scope="col">
              Total
            </th>
            <th className="ship-col" scope="col">
              Shipping
            </th>
            <th scope="col" className="status-col">
              Status
            </th>
            <th className="arr-col" aria-label="Open order"></th>
          </tr>
        </thead>
        <tbody>
          {data.map((o) => (
            <tr key={o.id} onClick={() => open('order', o.id)}>
              <td>
                <div className="order-main">
                  <Picture item={o.product} size={36} />
                  <div>
                    <button className="order-link" aria-label={'View order ' + o.id}>
                      #{o.id}
                    </button>
                    <span className="order-little">
                      {o.day ? dateLabel(-o.day) : o.qty + ' × ' + o.items.name}
                    </span>
                    <span className="mob-channel">
                      <Brand name={o.channel} size={14} />
                      {names[o.channel]}
                    </span>
                  </div>
                </div>
              </td>
              <td className="order-ch">
                <Channel name={o.channel} />
              </td>
              {!compact && (
                <>
                  <td className="city-col">{o.city}</td>
                  <td className="carrier-col">{o.fba ? 'Amazon' : o.carrier}</td>
                </>
              )}
              <td className="money-col">{money(o.sales, 0)}</td>
              <td className={'ship-col ' + (o.stage === 'On hold' ? 'flagged' : '')}>
                <span>
                  {o.stage === 'On hold' && <I as={IconAlertTriangle} size={15} />}
                  {o.fba ? (
                    <span className="muted" title="FBA fees excluded">
                      N/A
                    </span>
                  ) : (
                    money(o.cost)
                  )}
                </span>
              </td>
              <td className="status-col">
                <Status value={o.stage} />
              </td>
              <td className="arr-col">
                <Next />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Orders({ options }) {
  const { orders, orderChannel } = useShop()
  const [day, setDay] = useState(options.day || 0)
  const ch = options.channel || 'All'
  const [filter, setFilter] = useState(options.filter || 'All')
  const [search, setSearch] = useState('')
  const [page, toPage] = useState(0)
  const daily = day === 0 ? orders : archives[day]
  const f = daily.filter((o) => ch === 'All' || o.channel === ch)
  const arr = f.filter(
    (o) =>
      (filter === 'All' ||
        (filter === 'Labels' && confirmed(o)) ||
        (filter === 'Dispatch' && ready(o)) ||
        o.stage === filter) &&
      (!search.trim() ||
        [
          o.id,
          o.city,
          o.items.name,
          names[o.channel],
          o.items.sku,
          o.carrier,
          sourceLabel(o),
          creators[o.affiliate]?.name,
          creators[o.affiliate]?.handle,
          campaigns[o.campaign],
        ]
          .join(' ')
          .toLowerCase()
          .includes(search.toLowerCase().trim().replace(/^#/, ''))),
  )
  const d = stats(arr)
  const totalPages = Math.ceil(arr.length / 10)
  const current = Math.max(0, Math.min(totalPages - 1, page))
  const reset = () => {
    orderChannel('All')
    setFilter('All')
    setSearch('')
    toPage(0)
  }
  return (
    <>
      <div className="order-summary">
        <p aria-live="polite">
          {d.orders} {d.orders === 1 ? 'order' : 'orders'} · {money(d.sales, 0)} gross sales ·{' '}
          {money(d.spend)} on {d.labels} confirmed {d.labels === 1 ? 'label' : 'labels'}
          {d.fba ? ' · ' + d.fba + ' FBA' : ''}
        </p>
        <Select
          label="Order date"
          value={day}
          onChange={(v) => {
            setDay(+v)
            toPage(0)
          }}
        >
          {archives.slice(0, 30).map((_, i) => (
            <option key={i} value={i}>
              {i === 0 ? 'Today, ' : ''}
              {dateLabel(-i)}
            </option>
          ))}
        </Select>
      </div>
      <section className="card order-card">
        <div className="filter-row">
          <label className="search-field">
            <I as={IconSearch} size={18} />
            <input
              type="search"
              aria-label="Search orders"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                toPage(0)
              }}
              placeholder="Search orders, products or cities"
            />
          </label>
          <Select
            label="Sales channel"
            value={ch}
            onChange={(v) => {
              orderChannel(v)
              toPage(0)
            }}
          >
            <option value="All">All channels</option>
            {channels.map((c) => (
              <option key={c} value={c}>
                {names[c]}
              </option>
            ))}
          </Select>
          <Select
            label="Order status"
            value={filter}
            onChange={(v) => {
              setFilter(v)
              toPage(0)
            }}
          >
            <option value="All">All statuses</option>
            {[
              'On hold',
              'To pack',
              'Packed',
              'In transit',
              'Delivered',
              'FBA',
              'Labels',
              'Dispatch',
            ].map((c) => (
              <option key={c} value={c}>
                {c === 'Labels'
                  ? 'Confirmed labels'
                  : c === 'Dispatch'
                    ? 'In dispatch plan'
                    : c === 'FBA'
                      ? 'Amazon FBA'
                      : c}
              </option>
            ))}
          </Select>
          {(search || ch !== 'All' || filter !== 'All') && (
            <button className="btn ghost" onClick={reset}>
              Clear
            </button>
          )}
        </div>
        {arr.length ? (
          <>
            <OrderTable data={arr.slice(current * 10, current * 10 + 10)} />
            <div className="table-end">
              <span>
                {current * 10 + 1}–{Math.min(current * 10 + 10, arr.length)} of {arr.length}{' '}
                {arr.length === 1 ? 'order' : 'orders'}
              </span>
              <div className="row">
                <button
                  className="icon-button"
                  disabled={!current}
                  onClick={() => toPage(current - 1)}
                  aria-label="Previous orders"
                >
                  <I as={IconChevronLeft} />
                </button>
                <span>
                  {current + 1} / {totalPages}
                </span>
                <button
                  className="icon-button"
                  disabled={current + 1 >= totalPages}
                  onClick={() => toPage(current + 1)}
                  aria-label="Next orders"
                >
                  <Next />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="empty">
            <h3>No matching orders</h3>
            <p>Try another search or remove a filter.</p>
            <button className="btn" onClick={reset}>
              Clear filters
            </button>
          </div>
        )}
      </section>
      <p className="footnote">
        Shipping shows merchant label costs. An orange price is a held quote. FBA fulfillment fees
        are not included.
      </p>
    </>
  )
}

export function OrderDetail({ id }) {
  const { orders, plan, go, open, s, change, close, mode } = useShop()
  const o = orders.find((x) => x.id === id) || archives.flat().find((x) => x.id === id)
  if (!o) return <div className="modal-body">No matching order.</div>
  // The launch uses a separate historical attribution window. A receipt
  // from that window is evidence, not a launch packing/approval action.
  const historical = mode === 'launch'
  const trip = plan.trips.findIndex((t) => t.packages.some((p) => p.id === id))
  const held = !historical && o.stage === 'On hold'
  const canPack = !historical && ready(o)
  const carton = cartonForOrder(o)
  const compare = (tab) => go('finder', { order: o, settings: { qty: o.qty, dest: o.dest }, tab })
  return (
    <>
      <div className="modal-body stack">
        <div className="spread">
          <Channel name={o.channel} />
          {historical ? (
            <span className="muted">Historical sample</span>
          ) : (
            <Status value={o.stage} />
          )}
        </div>
        {historical && (
          <p className="footnote">
            Attribution window only. This receipt is not included in launch orders, costs or
            dispatch.
          </p>
        )}
        <div className="featured-order">
          <Picture item={o.product} size={76} />
          <div>
            <h3>{o.items.name}</h3>
            <p className="muted">
              {o.qty} × {money(o.items.price)} · {o.items.sku}
            </p>
          </div>
          <strong>{money(o.sales)}</strong>
        </div>
        {held && (
          <div className="notice warn">
            <I as={IconAlertTriangle} />
            <div>
              <strong>Shipping cost needs review</strong>
              <p>
                Nothing has been printed. This order stays off the load plan until you approve a
                rate.
              </p>
            </div>
          </div>
        )}
        <div className="ledger">
          <ListLine label="Order date">{dateLabel(-o.day, { year: 'numeric' })}</ListLine>
          <ListLine label="Destination">{o.city}</ListLine>
          <ListLine label="Fulfillment">{o.fba ? 'Amazon FBA' : 'Merchant'}</ListLine>
          <ListLine label={o.fba ? 'Handled by' : 'Label source'}>
            <RefLink url={stores[o.channel].url}>{sourceLabel(o)}</RefLink>
          </ListLine>
          {!o.fba && (
            <>
              <ListLine label="Service">
                {o.carrier} {o.service}
              </ListLine>
              <ListLine label={held ? 'Label quote' : 'Label spend'} em>
                {money(o.cost)}
              </ListLine>
              {o.special && !held && o.cost < original.quote && (
                <ListLine label="Saved on this label">
                  <span className="positive">{money(original.quote - o.cost)}</span>
                </ListLine>
              )}
            </>
          )}
        </div>
        {historical ? null : o.fba ? (
          <p className="muted">
            Amazon handles packing and delivery. This order counts toward sales, not your label
            costs, local inventory reservations or vehicle load.
          </p>
        ) : (
          <div className="detail-section">
            <h3>{o.special ? 'Reserved made-to-fit box' : 'Reserved stock box'}</h3>
            <p>
              {o.qty} {o.qty === 1 ? 'item' : 'items'}, {dimsText(item)} each.
              {o.special ? ' Stacked in one box' : ' Packed in one box'} measuring{' '}
              {dimsText(carton.inside)} inside, approximately {weightFor(carton)} lb packed.
            </p>
            <div className="spread">
              {carton.url ? (
                <RefLink url={carton.url}>Uline {carton.id}</RefLink>
              ) : (
                <span className="muted">
                  {money(carton.price)} box · {money(o.cost + carton.price)} with label
                </span>
              )}
              <Action onClick={() => compare('rates')}>Compare rates</Action>
            </div>
            <button className="btn full" onClick={() => compare('boxes')}>
              Compare box sizes <Next />
            </button>
          </div>
        )}
        {canPack && (
          <button
            className="detail-row"
            onClick={() => go('dispatch', { trip: Math.max(0, trip), id })}
          >
            <I as={IconTruck} size={22} />
            <div>
              <strong>
                {trip >= 0 ? 'Trip ' + (trip + 1) + ' · ' + o.carrier : 'No fit in current vehicle'}
              </strong>
              <p className="muted">See package placement and stop order</p>
            </div>
            <Next />
          </button>
        )}
        {!historical && o.special && !held && (
          <button className="text-action" onClick={() => open('review', 'rate')}>
            View shipping decision <Next />
          </button>
        )}
        {o.channel === 'TikTok' && (
          <>
            {(o.affiliate != null || o.campaign != null) && (
              <div className="detail-section">
                <h3>TikTok attribution</h3>
                {o.affiliate != null && (
                  <button className="attribution-link" onClick={() => open('video', o.affiliate)}>
                    <span>Affiliate video</span>
                    <strong>{creators[o.affiliate].handle}</strong>
                    <Next />
                  </button>
                )}
                {o.campaign != null && (
                  <button
                    className="attribution-link"
                    onClick={() => open('video', o.campaign, 15 - o.day)}
                  >
                    <span>Campaign</span>
                    <strong>{campaigns[o.campaign]}</strong>
                    <Next />
                  </button>
                )}
                {o.discount > 0 && (
                  <p className="detail">
                    {money(o.discount)} off in the ad report. Gross sales are shown before
                    discounts.
                  </p>
                )}
              </div>
            )}
            <p className="footnote">
              The carrier shown is a sample TikTok Shipping assignment. Rate comparisons are for
              planning only.
            </p>
          </>
        )}
      </div>
      {(held || canPack) && (
        <div className="modal-actions">
          {held ? (
            <button className="btn primary full" onClick={() => open('review', 'rate')}>
              Review {money(o.cost)} quote <I as={IconArrowRight} />
            </button>
          ) : (
            <button
              className="btn primary full"
              onClick={() => {
                change({ packed: { ...s.packed, [id]: o.stage !== 'Packed' } })
                close('Packing status and calendar updated')
              }}
            >
              {o.stage === 'Packed' ? 'Return to packing queue' : 'Mark as packed'}
            </button>
          )}
        </div>
      )}
    </>
  )
}
