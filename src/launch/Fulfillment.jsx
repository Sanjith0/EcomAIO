import React, { useId, useMemo, useRef, useState } from 'react'
import { IconArrowRight, IconLock, IconPackages } from '@tabler/icons-react'
import {
  Brand,
  Channel,
  I,
  ListLine,
  Modal,
  Next,
  Segs,
  Select,
  Stepper,
  Tag,
  useShop,
} from '../core.jsx'
import { clock, dimsText, heldId, money, num, priceEach, supplies, units } from '../model.js'
import { presets } from '../cargo.js'
import GarageComparison from '../garage/GarageComparison.jsx'
import { VehicleInspection } from '../studio/Inspection.jsx'
import { PackModel } from '../studio/PackModel.jsx'
import { editRestock, manifest, restockItems, shippingPlan } from './launch.js'
import { OrderDetail } from './Orders.jsx'

function Rolls({ paper, tape }) {
  const id = useId()
  const paints = {
    kraft: ['#976439', '#dfb886', '#f5d7a9', '#d7ab77', '#ad7847', '#734628'],
    sheet: ['#cc9e67', '#eac292', '#f0cda1', '#deac75', '#c68d55'],
    film: ['#969889', '#e2e2d0', '#faf8ec', '#e7e7d5', '#d5d6c8', '#b6b9ac'],
    core: ['#845831', '#573015', '#42210e', '#72461d', '#ba8f61'],
  }
  const paint = (key) => 'url(#' + id + key + ')'
  function roll(x, y, w, h, hole, isPaper = false) {
    const height = w * 0.35
    return (
      <g key={y} transform={'translate(' + x + ' ' + y + ')'}>
        <path
          d={`M${-w} 0 V${h} a${w} ${height} 0 0 0 ${2 * w} 0 V0`}
          fill={paint(isPaper ? 'kraft' : 'film')}
          stroke={isPaper ? '#c39966' : '#bdbba4'}
        />
        {Array.from({ length: 37 }, (_, i) => {
          const theta = ((i + 1) * Math.PI) / 38
          return (
            <line
              key={i}
              x1={Math.cos(theta) * w}
              y1={height * Math.sin(theta)}
              x2={Math.cos(theta) * w}
              y2={height * Math.sin(theta) + h}
              stroke={i % 3 ? '#5e4529' : 'white'}
              opacity={isPaper ? 0.035 : 0.08}
            />
          )
        })}
        <ellipse
          rx={w}
          ry={height}
          fill={isPaper ? '#e2bd86' : '#f5f3e6'}
          stroke={isPaper ? '#b48d58' : '#cccbb9'}
        />
        {Array.from({ length: Math.floor((w - hole) / 2) }, (_, i) => (
          <ellipse
            key={i}
            rx={w - i * 2}
            ry={height - i * 0.7}
            stroke={i % 2 ? '#946b46' : '#766a53'}
            opacity=".26"
            fill="none"
            strokeWidth=".8"
          />
        ))}
        <ellipse
          rx={hole}
          ry={hole * 0.35}
          fill={paint('core')}
          stroke={isPaper ? '#ba884d' : '#c7995d'}
          strokeWidth="3"
        />
      </g>
    )
  }
  return (
    <svg className="ld-rolls" viewBox="0 0 460 470" aria-hidden="true">
      <defs>
        {Object.entries(paints).map(([key, colors]) => (
          <linearGradient key={key} id={id + key}>
            {colors.map((color, i) => (
              <stop key={i} offset={i / (colors.length - 1)} stopColor={color} />
            ))}
          </linearGradient>
        ))}
        <radialGradient id={id + 'shadow'}>
          <stop stopColor="#443316" stopOpacity=".3" />
          <stop offset="1" stopColor="#443316" stopOpacity="0" />
        </radialGradient>
      </defs>
      {paper && (
        <g transform={tape ? '' : 'translate(65 0)'}>
          <ellipse cx="154" cy="386" rx="156" ry="56" fill={paint('shadow')} />
          {roll(155, 72, 99, 306, 24, true)}
          <path
            d="M75 92 Q110 122 319 84 L319 390 Q110 428 75 398 Z"
            fill={paint('sheet')}
            stroke="#bc915e"
          />
        </g>
      )}
      {tape && (
        <g transform={paper ? '' : 'translate(-74 -36)'}>
          <ellipse cx="298" cy="413" rx="150" ry="52" fill={paint('shadow')} />
          {[327, 248, 169].map((y) => roll(303, y, 112, 78, 72))}
        </g>
      )}
      {!paper && !tape && (
        <IconPackages x={150} y={130} size={160} color="var(--line)" stroke={1} />
      )}
    </svg>
  )
}

function Totals({ po }) {
  return (
    <div className="ld-totals" aria-live="polite">
      <ListLine label="Shipping" value={money(po.ship)} />
      <ListLine label="Estimated tax" value={money(po.tax)} />
      <ListLine em label="Estimate" value={money(po.total)} />
    </div>
  )
}

export function Supplies({ batch, review }) {
  const { setLaunch, launch, go } = useShop()
  const { po, poApproved } = batch
  const quantities = restockItems.map((item) => launch.cart[supplies.indexOf(item)])
  return (
    <div className="ld-fulfillment">
      <section className="ld-stock">
        <Rolls paper={quantities[0] > 0} tape={quantities[1] > 0} />
        <div>
          <h2>Restock supplies</h2>
          <div className="row">
            <b>Uline</b>
            <Tag type={poApproved ? 'good' : 'neutral'}>
              {poApproved ? 'Approved draft' : 'Draft order'}
            </Tag>
          </div>
          {restockItems.map((item, i) => {
            const value = quantities[i]
            const qty = value * item.bundle
            const price = priceEach(item, qty)
            const unit = item.bundle === 1 ? 'rolls' : 'cases'
            return (
              <div className="ld-stock-line" key={item.id}>
                <div className="spread">
                  <h3>{item.title}</h3>
                  <b>{money(price * qty)}</b>
                </div>
                <p className="muted detail">
                  {item.id} · {item.desc} · {money(price)} per roll
                </p>
                <div className="row wrap">
                  <Stepper
                    label={item.title + ' ' + unit}
                    value={value}
                    onChange={(n) => setLaunch((old) => editRestock(old, item.id, n))}
                  />
                  <span>
                    {item.bundle === 1
                      ? value === 1
                        ? 'roll'
                        : 'rolls'
                      : (value === 1 ? 'case' : 'cases') +
                        ' × ' +
                        item.bundle +
                        ' = ' +
                        num(qty) +
                        ' rolls'}
                  </span>
                </div>
              </div>
            )
          })}
          <Totals po={po} />
          <div className="spread wrap">
            <span className="row muted detail">
              <I as={IconLock} size={16} />
              Not purchased
            </span>
            <button className="btn primary" disabled={!po.total} onClick={() => review('restock')}>
              {poApproved ? 'View approval' : 'Request approval'}
              <I as={IconArrowRight} />
            </button>
          </div>
          <p className="footnote">
            {poApproved
              ? 'Changing quantities clears this approval.'
              : po.total
                ? 'Sample quantity discounts apply automatically.'
                : 'Add a roll or case to prepare a draft.'}
          </p>
        </div>
      </section>
      <div className="ld-footer spread wrap">
        <span className="muted">Planning for {num(batch.merchant)} merchant orders</span>
        <button className="btn" onClick={() => go('dispatch')}>
          Plan dispatch <Next />
        </button>
      </div>
    </div>
  )
}

export function ReviewRestock({ batch, onClose }) {
  const { setLaunch, go } = useShop()
  const { po, poApproved } = batch
  return (
    <Modal title="Review Uline restock" kind="centered" onClose={onClose}>
      <div className="modal-body">
        <p aria-live="polite">
          {poApproved
            ? 'Draft approved. No order was placed.'
            : 'Approve this supply draft only? No order or payment will be sent to Uline.'}
        </p>
        {po.lines.map((line) => (
          <ListLine key={line.id} label={line.qty + ' × ' + line.title} value={money(line.total)} />
        ))}
        <Totals po={po} />
        <div className="btn-row wrap">
          <button className="btn" onClick={() => go('supplies')}>
            Edit quantities
          </button>
          <button
            disabled={!po.total}
            className={poApproved ? 'btn' : 'btn primary'}
            onClick={() =>
              setLaunch((old) => ({ ...old, approvedCart: poApproved ? null : old.cart.join(':') }))
            }
          >
            {poApproved ? 'Undo approval' : 'Approve restock'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function Schedule({ batch }) {
  const { go, launch, setLaunch } = useShop()
  const events = [
    [480, 'Packing shifts', batch.merchant, 'Merchant'],
    [870, 'Carrier pickups', batch.pickups, 'Carrier pickup'],
    [930, 'Local drop-offs', batch.local, 'Local drop-off'],
  ]
  return (
    <section className="ld-schedule">
      <div className="spread wrap">
        <div className="row wrap">
          <h2>Proposed schedule</h2>
          <span className="muted detail">Central time · Not booked</span>
        </div>
        <Select
          label="Adjust proposed schedule"
          value={launch.shift}
          onChange={(n) => setLaunch((old) => ({ ...old, shift: Number(n) }))}
        >
          {[-60, -30, 0, 30, 60].map((shift) => (
            <option key={shift} value={shift}>
              Start at {clock(480 + shift)}
            </option>
          ))}
        </Select>
      </div>
      <div className="ld-agenda">
        {events.map(([time, label, n, method]) => (
          <button key={time} onClick={() => go('orders', { method })}>
            <span>{clock(time + launch.shift)}</span>
            <b>{label}</b>
            <span>
              {num(n)} <Next />
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

export function Dispatch({ batch }) {
  const { options } = useShop()
  const [view, showView] = useState(options.tab || 'load')
  const { trips, unplaced } = useMemo(() => manifest({ pairs: batch.pairs }), [batch.pairs])
  const firstId = options.orderId ?? heldId
  const [tripIndex, setTrip] = useState(() =>
    Math.max(
      0,
      trips.findIndex((t) => t.packages.some((p) => p.id === firstId)),
    ),
  )
  const [selected, select] = useState(firstId)
  const [hover, inspect] = useState(null)
  const [detail, show] = useState(null)
  const location = useRef(null)
  function locate(id) {
    select(id)
    location.current?.focus({ preventScroll: true })
    location.current?.scrollIntoView({ block: 'center' })
  }
  const trip = trips[tripIndex]
  const box = trip.packages.find((p) => p.id === (hover || selected)) || trip.packages[0]
  const plan = shippingPlan(box.order, batch, true)
  const bay = presets[0]
  const loads = (
    <div className="ld-fulfillment">
      <Schedule batch={batch} />
      <div className="ld-route">
        <section aria-label="Vehicle loads">
          <h2>2023 Hyundai Palisade</h2>
          <Segs
            items={trips.map((_, n) => [n, 'Trip ' + (n + 1)])}
            value={tripIndex}
            label="Select trip"
            onChange={(index) => {
              setTrip(index)
              select(trips[index].packages[0].id)
              inspect(null)
            }}
          />
          <p className="ld-parcels">{units(trip.packages.length, 'parcel')}</p>
          <div className="row wrap">
            {trip.stops.map((carrier) => (
              <span key={carrier} className="channel">
                <Brand name={carrier} size={24} />
                {carrier} <b>{trip.packages.filter((p) => p.carrier === carrier).length}</b>
              </span>
            ))}
          </div>
          <button ref={location} className="ld-location" onClick={() => show(box.order)}>
            <span>
              <PackModel carton={plan.cartons[0]} />
            </span>
            <span>
              <b>
                <Channel name={box.order.channel} /> #{box.id}
              </b>
              {box.carrier} {plan.rate.service}
              <small>Proposed label</small>
            </span>
            <Next />
          </button>
          <p className="footnote">
            Proposed load: {trip.weight.toFixed(2)} lb · {Math.round(trip.utilization * 100)}% of
            bay volume
          </p>
        </section>
        <VehicleInspection
          trip={trip}
          visible={trip.packages}
          selectedId={box.id}
          onInspect={inspect}
          onSelect={select}
        />
      </div>
      <p className="ld-safety footnote">
        {bay.name} · {dimsText([bay.length, bay.width, bay.height])} assumed bay · {bay.payload} lb
        assumed available. Verify cargo space, payload and securement before loading.
      </p>
      {!!unplaced.length && (
        <p className="warning">{units(unplaced.length, 'parcel')} could not be placed.</p>
      )}
      <section className="ld-manifest">
        <div className="spread wrap">
          <h2>Trip {tripIndex + 1} manifest</h2>
          <span className="muted detail">
            Unload in this order · {batch.approved ? 'Box plan approved' : 'Proposed box plan'}
          </span>
        </div>
        <div className="ld-cargo ld-order-head" aria-hidden="true">
          <span>Order</span>
          <span>Stop</span>
          <span>Load position</span>
          <span>Weight</span>
          <span>Box exterior</span>
        </div>
        {trip.packages.map((p) => (
          <div key={p.id} className="ld-cargo" data-selected={p.id === box.id}>
            <button
              className="mono"
              aria-label={'Locate order ' + p.id}
              aria-pressed={selected === p.id}
              onClick={() => locate(p.id)}
            >
              #{p.id}
            </button>
            <span className="channel">
              <Brand name={p.carrier} />
              {p.carrier}
            </span>
            <span>Load {p.load}</span>
            <span>{p.weight.toFixed(2)} lb</span>
            <span>{dimsText(p.dims)}</span>
            <button
              className="icon-button"
              aria-label={'View order ' + p.id}
              onClick={() => show(p.order)}
            >
              <Next />
            </button>
          </div>
        ))}
      </section>
      {detail && <OrderDetail order={detail} batch={batch} fromTrip onClose={() => show(null)} />}
    </div>
  )
  return (
    <>
      <Segs
        label="Dispatch view"
        className="dispatch-views"
        items={[
          ['load', 'Schedule & loads'],
          ['garage', 'Compare pickup'],
        ]}
        value={view}
        onChange={showView}
      />
      {view === 'garage' ? <GarageComparison trips={trips} unplaced={unplaced} /> : loads}
    </>
  )
}
