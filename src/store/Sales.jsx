import React, { useState } from 'react'
import { IconArrowRight, IconChevronLeft, IconPackages, IconReceipt2 } from '@tabler/icons-react'
import { I, Channel, Modal, ListLine, Next, Select, Tag, useShop } from '../core.jsx'
import { money, names, num, units } from '../model.js'
import { channelIds, monthDay } from './helpers.js'
import { isQueue } from './ledger.js'
import { stores, sources } from './sources.js'

const cash = (n) => (n == null ? '—' : money(n))
const labelSources = { Amazon: 'buyshipping', Walmart: 'pirateship', TikTok: 'tiktokshipping' }
const sourceFor = (channel) => stores.find((id) => channelIds[id] === channel)

function EmptyOrders() {
  const { go, shop, options, storeData } = useShop()
  const id = sourceFor(options.channel) ?? shop.selected.find((id) => stores.includes(id))
  const unit = shop.feeds[id]
  return (
    <section className="card panel ms-stat">
      <I as={IconReceipt2} size={31} />
      <h2>{unit ? 'No matching orders' : 'Add an order report'}</h2>
      <p className="ms-subline">
        {unit
          ? 'Try a report with different dates.'
          : 'Start with a seller report to see sales, merchant fulfillment and shipping costs. Unknown costs stay blank.'}
      </p>
      {storeData.unmatched > 0 && (
        <p className="ms-note">
          {units(storeData.unmatched, 'label')} waiting for a matching channel and order ID.
        </p>
      )}
      <div className="ms-actionbar">
        <button
          className="btn primary"
          onClick={() => go('connections', id ? { source: id } : { chooseSources: true })}
        >
          {id ? (unit ? 'Update ' : 'Set up ') + sources[id].name : 'Choose an order source'}
          <I as={IconArrowRight} size={17} />
        </button>
        {id && (
          <button className="btn" onClick={() => go('connections')}>
            All connections
          </button>
        )}
      </div>
    </section>
  )
}

function Spending() {
  const { storeData: d, go } = useShop()
  const days = d.days.slice(-14)
  const [day, setDay] = useState(days.length - 1)
  const selected = days[day]
  const max = Math.max(1, ...days.map((r) => r.value))
  return (
    <section className="card panel ms-stat">
      <h2>Daily postage</h2>
      {selected ? (
        <>
          <div className="ms-bar-readout" aria-live="polite">
            <b>
              {monthDay(selected.date)} · {cash(selected.value)}
            </b>
            <span className="muted">{units(selected.records, 'cost record')}</span>
          </div>
          <div className="ms-spend-bars" role="group" aria-label="Daily label costs">
            {days.map((point, i) => (
              <button
                key={point.date}
                aria-label={point.date + ', ' + cash(point.value)}
                aria-pressed={i === day}
                onClick={() => setDay(i)}
                onFocus={() => setDay(i)}
                onMouseEnter={() => setDay(i)}
              >
                <span style={{ height: Math.max(1, (100 * point.value) / max) + '%' }} />
              </button>
            ))}
          </div>
          <div className="ms-bar-readout muted">
            <span>{monthDay(days[0].date)}</span>
            {days.length > 1 && <span>{monthDay(days.at(-1).date)}</span>}
          </div>
          <p className="ms-subline">
            {days.length === 1
              ? 'One day with reported costs.'
              : 'Latest ' + units(days.length, 'day') + ' with costs.'}{' '}
            Order date is used if no label date is supplied. Excludes unmatched and conflicting
            reports.
          </p>
        </>
      ) : (
        <p className="ms-subline">
          No matched seller postage yet. Add actual costs from a label report. No fees are inferred
          from sales or sample prices.
        </p>
      )}
      <div className="ms-actionbar">
        <button
          className="text-action"
          onClick={() =>
            go('connections', { source: labelSources[d.merchant[0]?.channel] ?? 'pirateship' })
          }
        >
          Add label report <Next />
        </button>
      </div>
    </section>
  )
}
function Receipt({ order: o, dismiss }) {
  const { go, shop, editShop, toast } = useShop()
  const local = o.fulfillment === 'Merchant' && o.status !== 'Cancelled'
  function review() {
    editShop({ reviewed: { ...shop.reviewed, [o.key]: !o.reviewed } })
    dismiss()
    toast(o.reviewed ? 'Review reopened.' : 'Cost reviewed in this tab. No label purchased.')
  }
  return (
    <Modal title={'Order #' + o.id} onClose={dismiss}>
      <div className="modal-body ms-modal">
        <div className="ms-split-head">
          <Channel name={o.channel} />
          <Tag type="neutral">{o.status}</Tag>
        </div>
        <div>
          <ListLine label="Order date" value={o.date} />
          <ListLine
            label="Fulfilled by"
            value={o.fulfillment === 'FBA' ? 'Amazon FBA' : o.fulfillment}
          />
          <ListLine label="SKU" value={o.sku || 'Not supplied'} />
          <ListLine label="Quantity" value={o.qty ?? 'Unknown'} />
          <ListLine label="Merchandise" value={cash(o.sales)} em />
        </div>
        {local ? (
          <div>
            <ListLine label="Postage source" value={o.labelSource || 'Not supplied'} />
            <ListLine
              label="Service"
              value={
                o.labels > 1
                  ? units(o.labels, 'label')
                  : [o.carrier, o.service].filter(Boolean).join(' ') || 'Not supplied'
              }
            />
            <ListLine label="Seller postage" value={cash(o.shipping)} em />
            {o.limit && <ListLine label="Review threshold" value={cash(o.limit)} />}
            {o.typical && <ListLine label="Group median" value={cash(o.typical)} />}
          </div>
        ) : (
          <p className="ms-note">
            {o.fulfillment === 'FBA' ? 'Fulfilled by Amazon. ' : ''}Excluded from local packing,
            dispatch and merchant postage.
          </p>
        )}
        {o.conflict && (
          <p className="ms-error">
            Multiple label reports cover this order. Keep the correct source and reimport before
            relying on the total.
          </p>
        )}
        {local && o.shipping == null && (
          <button
            className="btn"
            onClick={() => go('connections', { source: labelSources[o.channel] })}
          >
            Review label source <Next />
          </button>
        )}
        {o.limit && (
          <div className="ms-review">
            <p>
              Reviewing acknowledges this cost here only. It does not approve a new shipment or
              contact a carrier.
            </p>
            <button className="btn primary" onClick={review}>
              {o.reviewed ? 'Reopen review' : 'Mark cost reviewed'}
            </button>
          </div>
        )}
        {isQueue(o) && (
          <button className="btn" onClick={() => go('finder', { orderKey: o.key })}>
            <I as={IconPackages} /> Compare boxes
          </button>
        )}
      </div>
    </Modal>
  )
}
function Totals({ data: d }) {
  return (
    <section className="ms-figures" aria-label="Report totals">
      {[
        ['Orders', num(d.active.length), num(d.fba) + ' FBA · excludes cancellations'],
        ['Merchandise', cash(d.sales), 'Reported on ' + units(d.salesCount, 'order')],
        [
          'Seller postage',
          cash(d.spend),
          num(d.priced.length) + ' of ' + units(d.merchant.length, 'merchant order'),
        ],
        ['Cost reviews', num(d.pending), units(d.queue.length, 'order') + ' in packing queue'],
      ].map(([label, value, help]) => (
        <div key={label}>
          <span>{label}</span>
          <b>{value}</b>
          <small>{help}</small>
        </div>
      ))}
    </section>
  )
}
function Home() {
  const { storeData: d, go, shop } = useShop()
  const [inspect, setInspect] = useState(null)
  const showSales = d.orders.length > 0
  const needsOrders = shop.selected.some((id) => ['order', 'label'].includes(sources[id].kind))
  const excluded = [
    d.unmatched && units(d.unmatched, 'unmatched label'),
    d.archived && units(d.archived, 'label') + ' on non-merchant or cancelled orders',
    d.conflicts && units(d.conflicts, 'conflicting order'),
    d.unverified && units(d.unverified, 'order') + ' with unknown fulfillment',
  ].filter(Boolean)
  return (
    <div className="ms-home">
      <div className="ms-split-head">
        <div className="ms-intro">
          <h2>{shop.name || 'My store'}</h2>
          <p>Across your imported reports. Amounts are in USD.</p>
        </div>
        <button className="btn" onClick={() => go('connections')}>
          Manage reports <Next />
        </button>
      </div>
      {showSales ? (
        <>
          <Totals data={d} />
          {!!excluded.length && (
            <p className="ms-note">Excluded from postage: {excluded.join('; ')}.</p>
          )}
          <div className="ms-cols">
            <Spending />
            <section className="card panel ms-stat">
              <div className="ms-split-head">
                <h2>Shipping exceptions</h2>
                <button className="text-action" onClick={() => go('approvals')}>
                  Review <Next />
                </button>
              </div>
              {d.exceptions
                .filter((o) => !o.reviewed)
                .slice(0, 4)
                .map((o) => (
                  <button className="ms-row" key={o.key} onClick={() => setInspect(o)}>
                    <span>
                      #{o.id}
                      <small>
                        {names[o.channel]} · Above {cash(o.limit)}
                      </small>
                    </span>
                    <span className="warning">
                      {cash(o.shipping)} <Next />
                    </span>
                  </button>
                ))}
              {!d.pending && (
                <p className="ms-subline">
                  No outstanding cost reviews. Set your own limit in Approvals, or compare groups of
                  at least four orders with the same quantity and channel.
                </p>
              )}
              <button className="ms-row" onClick={() => go('orders', { scope: 'queue' })}>
                <I as={IconPackages} />
                Open & packed
                <span>
                  {num(d.queue.length)} <Next />
                </span>
              </button>
            </section>
          </div>
        </>
      ) : needsOrders ? (
        <EmptyOrders />
      ) : null}
      <section className="card panel">
        <h2>Your reports</h2>
        {stores
          .filter((id) => shop.selected.includes(id))
          .map((id) => {
            const ch = channelIds[id]
            const has = shop.feeds[id]
            return (
              <button
                className="ms-row"
                key={id}
                onClick={() =>
                  has ? go('orders', { channel: ch }) : go('connections', { source: id })
                }
              >
                <Channel name={ch} />
                <span>
                  {has ? units(d.counts[ch], 'order') : 'Set up'} <Next />
                </span>
              </button>
            )
          })}
        {shop.selected
          .filter((id) => !stores.includes(id))
          .map((id) => {
            const feed = shop.feeds[id]
            const spec = sources[id]
            function openReport() {
              if (!feed || spec.kind === 'label') return go('connections', { source: id })
              if (id === 'supplies') return go('supplies')
              if (id === 'calendar') return go('dispatch')
              go('growth', { tab: id })
            }
            return (
              <button key={id} className="ms-row" onClick={openReport}>
                {spec.name}
                <span>
                  {feed ? units(feed.rows.length, spec.units.replace(/s$/, '')) : 'Set up'} <Next />
                </span>
              </button>
            )
          })}
        {!shop.selected.length && (
          <button className="ms-row" onClick={() => go('connections')}>
            Choose sources <Next />
          </button>
        )}
      </section>
      {inspect && <Receipt order={inspect} dismiss={() => setInspect(null)} />}
    </div>
  )
}

function ReviewLimit() {
  const { shop, editShop } = useShop()
  const [raw, write] = useState(shop.ceiling ?? '')
  const n = Number(raw)
  const valid =
    raw === '' || (Number.isFinite(n) && n > 0 && n <= 1000000 && /^\d+(?:\.\d{1,2})?$/.test(raw))
  return (
    <section className="ms-review">
      <h2>Flag high shipping costs</h2>
      <p>
        {shop.ceiling
          ? 'Flag seller postage above ' + cash(shop.ceiling) + ' per order.'
          : 'Flag postage more than 50% above the median for the same channel and quantity. The comparison needs four or more positive costs.'}{' '}
        Changing the rule resets previous reviews. No real label is approved.
      </p>
      <form
        className="ms-book-tools"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) editShop({ ceiling: n || null, reviewed: {} })
        }}
      >
        <div>
          <input
            type="number"
            step="0.01"
            min=".01"
            aria-label="Limit in USD"
            placeholder="Limit in USD"
            value={raw}
            onChange={(e) => write(e.target.value)}
          />
          <button className="btn" disabled={!valid || !raw || shop.ceiling === n}>
            Set limit
          </button>
          {!!shop.ceiling && (
            <button
              type="button"
              className="text-action"
              onClick={() => {
                write('')
                editShop({ ceiling: null, reviewed: {} })
              }}
            >
              Use median
            </button>
          )}
        </div>
      </form>
      {!valid && (
        <p className="ms-error">
          Enter a positive USD amount up to 1,000,000 with at most two decimals.
        </p>
      )}
    </section>
  )
}
function Book({ reviews }) {
  const { storeData: d, options, orderChannel } = useShop()
  const [term, search] = useState('')
  const [page, turn] = useState(0)
  const [scope, filter] = useState(options.scope ?? 'all')
  const [receipt, inspect] = useState(null)
  const channel = options.channel
  if (!d.orders.length) return <EmptyOrders />
  const all = reviews ? d.exceptions : d.orders
  const query = term.replace(/^#/, '').trim().toLowerCase()
  const matches = all.filter(
    (o) =>
      (!channel || o.channel === channel) &&
      (!query ||
        [o.id, o.sku, o.carrier, o.service].some((v) => v?.toLowerCase().includes(query))) &&
      (scope === 'all' ||
        (scope === 'queue' && isQueue(o)) ||
        scope === o.fulfillment ||
        (scope === 'pending' && !o.reviewed) ||
        (scope === 'reviewed' && o.reviewed)),
  )
  const size = 25,
    total = matches.length,
    pages = Math.ceil(total / size)
  const index = pages ? Math.min(page, pages - 1) : 0
  return (
    <section className="ms-book">
      {reviews && <ReviewLimit />}
      <div className="ms-book-tools">
        <div>
          <input
            type="search"
            placeholder="Find order, carrier or SKU"
            aria-label="Find imported order"
            value={term}
            onChange={(e) => {
              search(e.target.value)
              turn(0)
            }}
          />
          {!reviews && (
            <Select
              label="Channel"
              value={channel || 'All'}
              onChange={(v) => {
                orderChannel(v)
                turn(0)
              }}
            >
              <option value="All">All channels</option>
              {Object.entries(names).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          )}
          <Select
            label="Filter orders"
            value={scope}
            onChange={(v) => {
              filter(v)
              turn(0)
            }}
          >
            <option value="all">{reviews ? 'All flagged costs' : 'All fulfillment'}</option>
            {(reviews
              ? [
                  ['pending', 'Needs review'],
                  ['reviewed', 'Reviewed'],
                ]
              : [
                  ['queue', 'Packing queue'],
                  ['Merchant', 'Merchant'],
                  ['FBA', 'Amazon FBA'],
                  ['Platform', 'Platform'],
                  ['Unknown', 'Unknown'],
                ]
            ).map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <span aria-live="polite">{units(total, 'order')}</span>
          {pages > 1 && (
            <>
              <button
                className="icon-button"
                aria-label="Previous page"
                disabled={!index}
                onClick={() => turn(index - 1)}
              >
                <I as={IconChevronLeft} />
              </button>
              <span>
                Page {index + 1} of {pages}
              </span>
              <button
                className="icon-button"
                aria-label="Next page"
                disabled={index >= pages - 1}
                onClick={() => turn(index + 1)}
              >
                <Next />
              </button>
            </>
          )}
        </div>
      </div>
      {total ? (
        <div>
          <div className="ms-order ms-order-head" aria-hidden="true">
            <span>Order</span>
            <span>Channel</span>
            <span>Fulfillment</span>
            <span>Sales</span>
            <span>Postage</span>
          </div>
          {matches.slice(index * size, (index + 1) * size).map((o) => (
            <button className="ms-order" key={o.key} onClick={() => inspect(o)}>
              <span>
                <b>#{o.id}</b>
                <small>{o.date}</small>
              </span>
              <Channel name={o.channel} />
              <span>
                {o.fulfillment}
                <small>{o.status}</small>
              </span>
              <span>{cash(o.sales)}</span>
              <span className={o.limit && !o.reviewed ? 'warning' : ''}>
                {cash(o.shipping)}
                {o.limit && <small>{o.reviewed ? 'Reviewed' : 'Review cost'}</small>}
                {o.conflict && <small>Conflict</small>}
              </span>
              <Next />
            </button>
          ))}
        </div>
      ) : (
        <p className="ms-note">
          {reviews && !all.length
            ? 'No costs exceed your rule. Unreported costs are not compared.'
            : 'No matching orders. Try another filter or clear your search.'}
        </p>
      )}
      <p className="ms-subline">
        Dashes mean unavailable or excluded, not zero. Only merchant orders marked Open or Packed
        enter the packing queue.
      </p>
      {receipt && <Receipt order={receipt} dismiss={() => inspect(null)} />}
    </section>
  )
}

export default function Sales() {
  const { current } = useShop()
  return current === 'overview' ? <Home /> : <Book reviews={current === 'approvals'} />
}
