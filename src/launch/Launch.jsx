import React, { useId, useState } from 'react'
import { curveMonotoneX, line } from 'd3-shape'
import {
  IconAlertTriangle,
  IconArrowRight,
  IconBattery4,
  IconCheck,
  IconClockHour4,
  IconLock,
  IconPackages,
  IconWifi,
} from '@tabler/icons-react'
import {
  Action,
  Brand,
  Face,
  I,
  ListLine,
  Modal,
  Next,
  Picture,
  Tag,
  imagePath,
  useShop,
} from '../core.jsx'
import { channels, money, names, num, products, units } from '../model.js'
import { Logo } from '../studio/Media.jsx'
import BoxFinder from '../packing/BoxFinder.jsx'
import { difference, eligible, long, resizeBatch, stacked } from './launch.js'
import { Dispatch, Supplies, ReviewRestock } from './Fulfillment.jsx'
import Orders from './Orders.jsx'
import './launch.css'

const dollars = (amount) => money(amount, Number.isInteger(amount) ? 0 : 2)
const days = ['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Today']
const tender = {
  Amazon: 'Buy Shipping + FBA',
  Walmart: 'Walmart Seller',
  TikTok: 'TikTok Shipping',
}

function Trend({ batch }) {
  const id = useId()
  const [active, setActive] = useState(null)
  const values = [96548, 103505, 98430, 115467, 128075, 123911, batch.spend]
  const points = values.map((value, i) => [i * 100, 159 - (145 * (value - 88000)) / 87000])
  const path = line().curve(curveMonotoneX)(points)
  const current = active ?? 6
  return (
    <div
      className="ld-trend"
      role="group"
      aria-label="Seven-day shipping estimates"
      onMouseLeave={() => setActive(null)}
      onBlur={() => setActive(null)}
    >
      <svg viewBox="0 0 600 165" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".15" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[13, 86, 159].map((y) => (
          <line
            key={y}
            x1="0"
            x2="600"
            y1={y}
            y2={y}
            stroke="var(--line)"
            strokeDasharray={y === 159 ? '' : '4 5'}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path d={path + 'L600 165H0Z'} fill={'url(#' + id + ')'} />
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
          strokeLinecap="round"
        />
      </svg>
      {days.map((day, i) => (
        <button
          key={day}
          aria-label={day + ', ' + money(values[i])}
          className={i === current ? 'ld-point marked' : 'ld-point'}
          style={{ left: (i * 100) / 6 + '%', '--ld-y': (points[i][1] / 165) * 100 + '%' }}
          onMouseEnter={() => setActive(i)}
          onFocus={() => setActive(i)}
          onClick={() => setActive(i)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setActive(null)
            if (e.key === 'ArrowLeft') e.currentTarget.previousElementSibling?.focus?.()
            if (e.key === 'ArrowRight') e.currentTarget.nextElementSibling?.focus()
          }}
        >
          <span>{day}</span>
          {i === active && <strong aria-hidden="true">{money(values[i])}</strong>}
        </button>
      ))}
    </div>
  )
}

function Overview({ batch, review }) {
  const { go } = useShop()
  const { approved, pairs, merchant, pickups, spend, savings } = batch
  return (
    <div className="ld-overview">
      <section className="ld-channels" aria-label="Orders by channel">
        {channels.map((ch) => (
          <button key={ch} onClick={() => go('orders', { channel: ch })}>
            <span>
              <Brand name={ch} size={28} />
              {names[ch]}
              <b>{num(batch.counts[ch])}</b>
            </span>
            <small>{tender[ch]}</small>
          </button>
        ))}
      </section>
      <div className="ld-split">
        <section className="ld-estimate">
          <h2>Today’s shipping estimate</h2>
          <div className="ld-spend" title={money(spend)}>
            {money(spend, 0)}
          </div>
          <p className="muted">Postage + boxes for {num(merchant)} merchant orders</p>
          <Trend batch={batch} />
          <button
            className="ld-fba"
            onClick={() => go('orders', { channel: 'Amazon', method: 'FBA' })}
          >
            <Brand name="Amazon" size={19} />
            {num(batch.fba)} FBA orders excluded <Next />
          </button>
        </section>
        <section className="ld-anomaly">
          <h2 className={approved ? 'positive' : 'warning'}>
            <I as={approved ? IconCheck : IconAlertTriangle} size={24} />
            {approved ? 'Box plan approved' : 'High shipping cost'}
          </h2>
          <button className="ld-product" onClick={() => go('orders', { scope: 'Batch' })}>
            <Picture item={0} size={78} />
            <span>
              <b>{products[0].name}</b>
              {pairs === eligible
                ? units(pairs, 'two-pack')
                : num(pairs) + ' of ' + units(eligible, 'two-pack')}
            </span>
            <Next />
          </button>
          <div className="ld-rate">
            <b>{money(approved ? stacked.total : long.total)}</b> / order
          </div>
          <p className="muted">
            {approved
              ? pairs === eligible
                ? 'Stacked · UPS Ground'
                : units(eligible - pairs, 'order') + ' still at ' + money(long.total)
              : 'End to end · $25 review threshold'}
          </p>
          <div className="ld-savings">
            <b>
              {dollars(savings)} {approved ? 'estimated savings' : 'potential savings'}
            </b>
            <p>{money(difference)} less per order with stacked boxes</p>
          </div>
          <button
            className="btn primary"
            onClick={() => (approved ? review('batch') : go('finder', { run: true }))}
          >
            <I as={IconPackages} size={21} />
            {approved ? 'View approval' : 'Compare boxes'}
            <I as={IconArrowRight} />
          </button>
        </section>
      </div>
      <section className="ld-next" aria-label="Launch day operations">
        <button onClick={() => go('orders')}>
          <b>
            {num(batch.total)} orders <Next />
          </b>
          <span>{money(batch.gross, 0)} gross sales</span>
        </button>
        <button onClick={() => go('dispatch')}>
          <b>
            Dispatch plan <Next />
          </b>
          <span>
            {num(pickups)} pickups · {batch.local} local drop-offs
          </span>
        </button>
        <button onClick={() => go('approvals')}>
          <b>
            Approvals <Next />
          </b>
          <span>
            {batch.pending
              ? units(batch.pending, 'decision') + ' pending'
              : 'All decisions reviewed'}
          </span>
        </button>
      </section>
    </div>
  )
}

function EditBatch({ batch, onClose }) {
  const { setLaunch } = useShop()
  const [draft, setDraft] = useState(String(batch.pairs))
  const pairs = Number(draft)
  const valid = Number.isInteger(pairs) && pairs >= 1 && pairs <= eligible
  return (
    <Modal kind="centered" title="Edit matching orders" onClose={onClose}>
      <form
        className="modal-body"
        onSubmit={(e) => {
          e.preventDefault()
          if (!valid) return
          setLaunch((old) => resizeBatch(old, pairs))
          onClose()
        }}
      >
        <p>
          Choose how many of the {num(eligible)} eligible two-packs to switch, starting with local
          orders. Other orders keep their current boxes.
        </p>
        <label className="ld-field">
          Matching orders
          <input
            type="number"
            inputMode="numeric"
            value={draft}
            min={1}
            max={eligible}
            step={1}
            required
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <div aria-live="polite">
          {valid ? (
            <ListLine label="Estimated savings" value={money(pairs * difference)} />
          ) : (
            <p className="warning">Enter 1 to {num(eligible)} whole orders.</p>
          )}
        </div>
        {batch.approved && <p className="warning">Changing the batch clears its approval.</p>}
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => setDraft(String(eligible))}>
            Select all
          </button>
          <button className="btn primary" disabled={!valid}>
            Apply batch
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Finder({ batch, review }) {
  const { go } = useShop()
  return (
    <>
      <div className="ld-batch spread wrap">
        <div className="row wrap">
          <strong>{units(batch.pairs, 'matching order')}</strong>
          <Action onClick={() => review('edit')}>Edit batch</Action>
        </div>
        <Action onClick={() => go('orders', { scope: 'Batch' })}>View orders</Action>
      </div>
      <BoxFinder
        full
        batch={{ count: batch.pairs, approved: batch.approved, onReview: () => review('batch') }}
      />
    </>
  )
}

function ReviewBatch({ batch, onClose }) {
  const { setLaunch, s, go } = useShop()
  const { approved, pairs, po, poApproved, pending } = batch
  const setApproval = (value) =>
    setLaunch((old) => ({ ...old, approvedPairs: value ? pairs : null }))
  return (
    <Modal title="Phone preview" kind="centered ld-preview" onClose={onClose}>
      <div className="modal-body stack">
        <div className="ld-phone">
          <div className="spread ld-os" aria-hidden="true">
            <b>9:41</b>
            <i />
            <span>
              <I as={IconWifi} size={16} />
              <I as={IconBattery4} size={18} />
            </span>
          </div>
          <div className="ld-logo">
            <Logo dark={false} />
          </div>
          <div className="row detail muted">
            <img width="24" height="24" src={imagePath('store.webp')} alt="" />
            Ridgeline Supply
          </div>
          <div aria-live="polite">
            {approved ? (
              <div className="ld-receipt">
                <I as={IconCheck} size={48} />
                <h3>Box plan approved</h3>
                <p>{units(pairs, 'two-pack')} · No labels purchased</p>
              </div>
            ) : (
              <>
                <h3>Switch to stacked boxes?</h3>
                <div className="ld-saving-total">
                  Estimated savings<strong>{dollars(batch.savings)}</strong>
                </div>
              </>
            )}
          </div>
          {approved ? (
            <>
              <div className="row muted detail">
                <I as={IconClockHour4} />
                {pending ? 'Still pending' : 'No other approvals pending'}
              </div>
              {!poApproved && po.total > 0 && (
                <ListLine label="Uline restock" value={money(po.total)} />
              )}
              {!s.incentive && <ListLine label="Creator commission" value="10% to 13%" />}
            </>
          ) : (
            <>
              <ListLine label="Two-packs" value={num(pairs)} />
              <ListLine
                label="Per order"
                value={money(long.total) + ' to ' + money(stacked.total)}
              />
              <ListLine label="UPS Ground" value={units(stacked.rate.days, 'day')} />
            </>
          )}
          <div className="ld-phone-actions">
            {!approved && (
              <p className="muted detail">
                <I as={IconLock} size={15} /> No labels will be purchased
              </p>
            )}
            <button
              className="btn primary full"
              onClick={() => (approved ? go('finder') : setApproval(true))}
            >
              {approved ? 'View box plan' : 'Approve box plan'}
            </button>
            <button
              className="btn ghost full"
              onClick={() => (approved ? setApproval(false) : onClose())}
            >
              {approved ? 'Undo approval' : 'Keep reviewing'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}

function Approvals({ batch, review }) {
  const { s, open, go } = useShop()
  const rows = [
    {
      key: 'batch',
      art: <Picture item={0} size={52} />,
      name: 'Switch to stacked boxes',
      detail:
        units(batch.pairs, 'two-pack') + ' · ' + dollars(batch.savings) + ' estimated savings',
      status: batch.approved ? 'Approved' : null,
      page: 'finder',
      link: 'Compare boxes',
    },
    {
      key: 'restock',
      art: <I as={IconPackages} size={36} />,
      name: 'Uline restock',
      detail: batch.po.total
        ? units(
            batch.po.lines.reduce((sum, l) => sum + l.qty, 0),
            'roll',
          ) +
          ' · ' +
          money(batch.po.total) +
          ' including shipping and tax'
        : 'Add supplies to request approval',
      status: batch.poApproved ? 'Approved' : !batch.po.total ? 'Empty draft' : null,
      page: 'supplies',
      link: 'Edit quantities',
    },
    {
      key: 'incentive',
      art: <Face size={52} />,
      name: 'Creator commission',
      detail: '@mayapacks · 10% to 13% for 7 days',
      status: s.incentive === 'approved' ? 'Approved' : s.incentive ? 'Kept at 10%' : null,
      page: 'growth',
      link: 'View creator',
      options: { tab: 'affiliates' },
    },
  ]
  return (
    <section className="ld-reviews">
      <h2>
        {batch.pending ? units(batch.pending, 'decision') + ' pending' : 'All decisions reviewed'}
      </h2>
      <p className="muted">Decisions apply only to this sample. Nothing is sent or purchased.</p>
      {rows.map((r) => (
        <div key={r.key} className="ld-review">
          <div className="ld-avatar">{r.art}</div>
          <div>
            <h3>{r.name}</h3>
            <p className="muted">{r.detail}</p>
            <Action onClick={() => go(r.page, r.options)}>{r.link}</Action>
          </div>
          <Tag type={r.status === 'Approved' ? 'good' : r.status ? 'neutral' : 'warn'}>
            {r.status || 'Pending'}
          </Tag>
          <button
            className="btn"
            onClick={() =>
              r.key === 'incentive'
                ? open('review', 'incentive')
                : r.status === 'Empty draft'
                  ? go('supplies')
                  : review(r.key)
            }
          >
            {r.status === 'Empty draft'
              ? 'Add supplies'
              : r.status
                ? 'View decision'
                : r.key === 'batch'
                  ? 'Phone preview'
                  : 'Review'}
            <span className="sr-only"> for {r.name}</span>
            <Next />
          </button>
        </div>
      ))}
    </section>
  )
}

const pages = {
  overview: Overview,
  orders: Orders,
  approvals: Approvals,
  finder: Finder,
  supplies: Supplies,
  dispatch: Dispatch,
}
const dialogs = { batch: ReviewBatch, restock: ReviewRestock, edit: EditBatch }

export default function Launch() {
  const { current, options, batch } = useShop()
  const [dialog, review] = useState(options.review)
  const Page = pages[current] || Overview
  const Dialog = dialogs[dialog]
  return (
    <>
      <Page batch={batch} review={review} />
      {Dialog && <Dialog batch={batch} onClose={() => review(null)} />}
    </>
  )
}
