import React, { useState } from 'react'
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconDeviceMobile,
  IconArrowRight,
  IconBell,
  IconMessage,
  IconWifi,
  IconBattery3,
  IconAntennaBars5,
} from '@tabler/icons-react'
import {
  useShop,
  I,
  Face,
  PanelTitle,
  Tag,
  Action,
  ListLine,
  Next,
  Segs,
  Once,
  imagePath,
  Brand,
} from './core.jsx'
import {
  best,
  rateById,
  original,
  heldId,
  heldBox,
  dimsText,
  weightFor,
  outlier,
  historyQuotes,
  typical,
  money,
  round,
  arrives,
  planFor,
  todaysOrders,
  clock,
  units,
} from './model.js'
import { defaults } from './packing/present.js'
import { Rates } from './Shipping.jsx'
import { PurchaseSummary } from './Supplies.jsx'

export function reviews(s, po) {
  return {
    rate: {
      key: 'rate',
      title: 'High shipping cost',
      heading: 'Review shipping rate',
      detail: '#' + heldId + ' · ' + money(original.quote) + ' vs. ' + money(typical) + ' typical',
      status: s.rate == null ? null : 'approved',
      message:
        'Order #' +
        heldId +
        ' · ' +
        heldBox.units +
        ' Trail Coolers to Denver. FedEx 2Day costs ' +
        money(original.quote) +
        ', ' +
        Math.round(outlier) +
        '% above the usual ' +
        money(typical) +
        '.',
      link: 'Compare packing options',
      page: 'finder',
      resolved:
        s.rate != null
          ? rateById(s.rate).carrier +
            ' ' +
            rateById(s.rate).service +
            ' · ' +
            money(rateById(s.rate).quote)
          : '',
    },
    po: {
      key: 'po',
      title: 'Restock shipping supplies',
      heading: 'Review Uline order',
      detail: 'Uline · ' + units(po.lines.length, 'item') + ' · ' + money(po.total),
      status: s.po,
      message:
        'Uline draft: ' +
        po.lines.map((p) => p.qty + ' × ' + p.title.toLowerCase()).join(', ') +
        '. The estimate includes freight and tax.',
      link: 'Edit quantities',
      page: 'supplies',
      resolved: s.po === 'approved' ? 'Approved · ' + money(po.total) : 'Declined · No purchase',
    },
    incentive: {
      key: 'incentive',
      title: 'Increase creator commission',
      heading: 'Review creator incentive',
      detail: '@mayapacks · 10% to 13%',
      status: s.incentive,
      message:
        '@mayapacks drove 48 orders at 8% conversion in 7 days. Raise commission from 10% to 13% for 7 days? That adds $113.76 if sales repeat.',
      link: 'View affiliate video metrics',
      page: 'growth',
      resolved: s.incentive === 'approved' ? '13% for 7 days · Simulated' : 'Kept at 10%',
    },
  }
}
export function ReviewIcon({ id }) {
  if (id === 'rate')
    return (
      <div className="risk-icon">
        <I as={IconAlertTriangle} size={22} stroke={1.7} />
      </div>
    )
  if (id === 'po')
    return (
      <img src={imagePath('cartons.webp')} alt="" width="42" height="37" className="stock-icon" />
    )
  return <Face size={39} />
}
export function ReviewList({ compact = false, showClosed = false }) {
  const { open, allRequests } = useShop()
  const rows = allRequests.filter((x) => (showClosed ? x.status : !x.status))
  return (
    <div className={'review-rows' + (compact ? ' compact' : '')}>
      {rows.map((r) => (
        <button key={r.key} className="review-link" onClick={() => open('review', r.key)}>
          <span className="review-icon-slot">
            <ReviewIcon id={r.key} />
          </span>
          <div>
            <h3>{r.title}</h3>
            <p>{r.status ? r.resolved : r.detail}</p>
          </div>
          {!compact &&
            (r.status ? (
              <Tag type={r.status === 'approved' ? 'good' : 'neutral'}>
                {r.status === 'approved' ? 'Approved' : 'Declined'}
              </Tag>
            ) : (
              <span className="open-action">Review</span>
            ))}
          <Next size={18} />
        </button>
      ))}
      {!rows.length && (
        <div className="empty">
          {!showClosed && <I as={IconCircleCheck} size={28} className="positive" />}
          <h3>{showClosed ? 'No decisions yet' : 'You’re all caught up'}</h3>
          <p>
            {showClosed
              ? 'Completed approvals will appear here.'
              : 'No requests are waiting for you.'}
          </p>
        </div>
      )}
    </div>
  )
}
export default function Approvals() {
  const { pending, allRequests, open, change, s } = useShop()
  return (
    <>
      <div className="intro-row">
        <p>Review exceptions before labels, purchases or commission changes go through.</p>
      </div>
      <div className="two-col approval-columns">
        <div className="stack">
          <section className="card panel">
            <PanelTitle>
              Needs approval <span className="count attention">{pending.length}</span>
            </PanelTitle>
            <ReviewList />
          </section>
          <section className="card panel">
            <PanelTitle>
              Decision history <span className="count">{allRequests.length - pending.length}</span>
            </PanelTitle>
            <ReviewList showClosed />
          </section>
        </div>
        <section className="card panel stack">
          <h2>Phone approvals</h2>
          <div className="notification-icon">
            <I as={IconDeviceMobile} size={32} />
          </div>
          <p>
            Preview how a request would reach you. An approval here changes the same order, draft or
            incentive you see on the dashboard.
          </p>
          <Segs
            label="Notification preview"
            items={[
              ['app', 'Perplexity app'],
              ['sms', 'Text message'],
            ]}
            value={s.method}
            onChange={(method) => change({ method })}
          />
          <button
            disabled={!pending.length}
            className="btn primary"
            onClick={() => open('phone', pending[0].key)}
          >
            Preview next request <I as={IconArrowRight} size={17} />
          </button>
          <p className="footnote">
            Demo only. No phone numbers, push notifications or live changes.
          </p>
        </section>
      </div>
    </>
  )
}

function Phone({ r, approve, decline, label, hold, proposal }) {
  const { s, change } = useShop()
  const sms = s.method === 'sms'
  return (
    <div className="modal-body phone-preview">
      <Segs
        items={[
          ['app', 'Perplexity app'],
          ['sms', 'Text message'],
        ]}
        label="Preview channel"
        value={s.method}
        onChange={(method) => change({ method })}
      />
      <div className="phone">
        <div className="phone-status">
          <span>10:30</span>
          <i />
          <div>
            <I as={IconAntennaBars5} size={16} />
            <I as={IconWifi} size={16} />
            <I as={IconBattery3} size={18} />
          </div>
        </div>
        <div className="phone-title">
          <I as={sms ? IconMessage : IconBell} size={19} />
          {sms ? 'Store approvals' : 'Perplexity app'}
        </div>
        <div className="phone-content">
          <p className="phone-timestamp">Tue, Dec 15 · 10:30 AM</p>
          <div className={sms ? 'bubble' : 'phone-alert'}>
            {!sms && <ReviewIcon id={r.key} />}
            <h3>{r.title}</h3>
            <p>{r.message}</p>
            {r.key === 'rate' && <p>{proposal}</p>}
            {r.key === 'po' && (
              <p>
                <strong>Estimated total: {money(r.total)}</strong>
              </p>
            )}
            {sms && <p>Reply YES to approve or HOLD to leave it pending.</p>}
          </div>
        </div>
        <div className="phone-btns">
          <button className="btn primary" onClick={approve}>
            {sms ? 'Reply YES' : label}
          </button>
          <button className="btn" onClick={hold}>
            {sms ? 'Reply HOLD' : 'Keep pending'}
          </button>
        </div>
        <div className="phone-grip" />
      </div>
      <p className="footnote">Interactive preview only. No message will be sent.</p>
    </div>
  )
}

export function Decision({ id, startPhone = false, initialRate }) {
  const { s, open, close, go, change, allRequests, po, plan, orders } = useShop()
  const r = allRequests.find((x) => x.key === id)
  const [phone, setPhone] = useState(startPhone)
  const [selection, setRate] = useState(s.rate ?? initialRate ?? best.index)
  const selected = rateById(selection)
  const rate = id === 'rate',
    restock = id === 'po'
  const order = rate && orders.find((o) => o.id === heldId)
  const compare = () =>
    go('finder', {
      order,
      settings: { ...defaults, qty: order.qty, dest: order.dest },
      tab: 'boxes',
    })
  const saving = round(original.quote - selected.quote)
  const svc = selected.carrier + ' ' + selected.service
  const label = rate
    ? 'Use ' + selected.carrier + ' · ' + money(selected.quote)
    : restock
      ? 'Approve ' + money(po.total)
      : 'Approve 13% commission'
  const future = rate && s.rate == null ? planFor(todaysOrders({ ...s, rate: selection }), s) : plan
  const trip = future.trips.findIndex((x) => x.packages.some((p) => p.id === heldId)) + 1
  const proposal =
    svc +
    ' arrives ' +
    arrives(selected.days) +
    ' for ' +
    money(selected.quote) +
    '. ' +
    (saving > 0
      ? 'Save ' + money(saving) + ' and still meet the Dec 21 promise.'
      : 'Keep the original service.')
  const decide = (ok) => {
    const status = ok ? 'approved' : 'declined'
    change({ [id]: rate ? selection : status })
    close(
      rate
        ? (saving ? 'Saved ' + money(saving) + '. ' : 'Label approved. ') +
            (trip ? 'Added #10482 to trip ' + trip + '.' : 'No vehicle fit. Check dispatch.')
        : restock
          ? ok
            ? 'Uline draft approved. No charge or live order.'
            : 'Uline draft declined. Nothing purchased.'
          : ok
            ? '7-day incentive approved in the demo. No one contacted.'
            : 'Incentive declined. Commission stays at 10%.',
    )
  }
  const hold = () => close('Still pending. No changes made.')
  if (!r) return null
  if (r.status)
    return (
      <div className="modal-body stack">
        <div className="spread">
          <ReviewIcon id={id} />
          <Tag type={r.status === 'approved' ? 'good' : 'neutral'}>
            {r.status === 'approved' ? 'Approved' : 'Declined'} in demo
          </Tag>
        </div>
        <h3 className="lead">{r.resolved}</h3>
        {rate ? (
          <>
            <p>{proposal}</p>
            <div className="ledger">
              <ListLine label="Original quote">{money(original.quote)}</ListLine>
              <ListLine label="Label cost">{money(selected.quote)}</ListLine>
              <ListLine label="Saved on this label" em>
                <span className="positive">{money(saving)}</span>
              </ListLine>
              <ListLine label="Reserved box">
                {dimsText(heldBox.inside)} · {money(heldBox.price)}
              </ListLine>
              <ListLine label="Box and label" em>
                {money(selected.quote + heldBox.price)}
              </ListLine>
            </div>
            <Action onClick={compare}>{r.link}</Action>
            <button
              className="btn primary"
              onClick={() => go('dispatch', { trip: Math.max(0, trip - 1), id: heldId })}
            >
              {trip ? 'Find #10482 in trip ' + trip : 'Review cargo fit'} <Next />
            </button>
          </>
        ) : restock ? (
          <PurchaseSummary />
        ) : (
          <p>
            {r.status === 'approved'
              ? 'From Dec 16 to 22, the demo shows a 13% rate for @mayapacks. After that it returns to 10%.'
              : 'No change to the creator’s 10% commission.'}
          </p>
        )}
        <p className="footnote">This decision only affects the demo. No live action took place.</p>
        <button
          className="btn"
          onClick={() => {
            change({ [id]: null })
            close('Decision reopened. Approval is required again.')
          }}
        >
          Reopen decision
        </button>
      </div>
    )
  return (
    <>
      <div className="decision-tabs">
        <Segs
          label="Approval view"
          items={[
            [false, 'Details'],
            [
              true,
              <>
                <I as={IconDeviceMobile} size={16} /> Phone preview
              </>,
            ],
          ]}
          value={phone}
          onChange={setPhone}
        />
      </div>
      {phone ? (
        <Phone
          r={{ ...r, total: po.total }}
          approve={() => decide(true)}
          label={label}
          proposal={proposal}
          hold={hold}
        />
      ) : (
        <>
          <div className="modal-body decision-body">
            {rate ? (
              <>
                <div className="alert-summary">
                  <div className="spread">
                    <div className="row">
                      <Brand name="Amazon" />
                      <strong>Order #{heldId}</strong>
                    </div>
                    <Tag type="warn">On hold</Tag>
                  </div>
                  <p className="muted">
                    {order.qty} × {order.items.name} · {order.city} · Deliver by Dec 21
                  </p>
                  <p className="detail">
                    Stacked in one made-to-fit box · {dimsText(heldBox.inside)} inside ·{' '}
                    {weightFor(heldBox)} lb packed
                  </p>
                </div>
                <div className="notice warn">
                  <I as={IconAlertTriangle} size={20} />
                  <div>
                    <strong>
                      {money(original.quote)} is {Math.round(outlier)}% above typical
                    </strong>
                    <p>
                      FedEx 2Day was selected, but the median for similar shipments is{' '}
                      {money(typical)}. {best.carrier} Ground still meets the deadline.
                    </p>
                  </div>
                </div>
                <div className="spread">
                  <h3>Amazon Buy Shipping</h3>
                  <span className="muted detail">Sample rates</span>
                </div>
                <Rates selection={selection} onPick={setRate} compact />
                <p className="detail">
                  {money(selected.quote)} label + {money(heldBox.price)} reserved box ={' '}
                  <strong>{money(selected.quote + heldBox.price)}</strong>. Savings compare labels
                  on this same box, not separate shipments.
                </p>
                <p className="detail">
                  {trip
                    ? 'Order #10482 will join trip ' +
                      trip +
                      ' of ' +
                      future.trips.length +
                      '. The team will finish at ' +
                      clock(future.end) +
                      '.'
                    : 'This carton does not fit the current vehicle settings. Choose a different configuration before loading.'}
                </p>
                <Once title="Why this order was flagged">
                  <p>
                    Hold a quote when it exceeds the trailing median by 50% or more. The threshold
                    here is {money(typical * 1.5)}. This is a sample rule, not an Amazon policy.
                  </p>
                  <p>
                    The seven sample quotes for similar cartons and distances were{' '}
                    {historyQuotes.map((n) => money(n)).join(', ')}. The median is {money(typical)}.
                  </p>
                  <p>
                    Only approved orders get a simulated label and enter the packing queue. FBA
                    orders are excluded.
                  </p>
                </Once>
              </>
            ) : restock ? (
              <>
                <div className="spread">
                  <h3>Uline purchase request</h3>
                  <Tag type="warn">Pending</Tag>
                </div>
                <p className="muted">
                  The draft reserves whole packs for low stock. Review quantities and the estimated
                  total before approval.
                </p>
                <PurchaseSummary />
                <p className="footnote">
                  Simulated freight and 8.25% tax on supplies only. Check the final checkout,
                  delivery time and address before any real purchase.
                </p>
              </>
            ) : (
              <>
                <div className="row">
                  <Face size={58} />
                  <div>
                    <h3>Maya Brooks · @mayapacks</h3>
                    <p className="muted">Lunch for two on the trail</p>
                  </div>
                </div>
                <p>
                  Her Trail Cooler video passed both targets over the past 7 days: at least 40
                  orders and 6% click-to-order conversion.
                </p>
                <div className="ledger">
                  <ListLine label="Product clicks">600</ListLine>
                  <ListLine label="Orders">48 · 8.0% conversion</ListLine>
                  <ListLine label="Attributed sales">$3,792.00</ListLine>
                  <ListLine label="Commission">10% to 13%</ListLine>
                  <ListLine label="Effective window">Dec 16–22</ListLine>
                  <ListLine label="Extra cost at equal sales" em>
                    $113.76
                  </ListLine>
                </div>
                <p className="muted detail">
                  After 7 days the rate returns to 10%. The estimate is 3% of $3,792, not a
                  guaranteed payout.
                </p>
              </>
            )}
            <Action onClick={rate ? compare : () => go(r.page)}>{r.link}</Action>
          </div>
          <div className="modal-actions decision-actions">
            <div className="spread">
              {rate && saving > 0 ? (
                <strong className="positive">Save {money(saving)}</strong>
              ) : (
                <span className="muted">Demo only</span>
              )}
              <span className="detail muted">
                No live {rate ? 'label purchase' : restock ? 'purchase' : 'commission change'}
              </span>
            </div>
            <div className="btn-row">
              <button className="btn" onClick={rate ? hold : () => decide(false)}>
                {rate ? 'Keep on hold' : 'Decline'}
              </button>
              <button className="btn primary" onClick={() => decide(true)}>
                {label}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  )
}
