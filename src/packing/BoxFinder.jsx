import React, { useMemo, useRef, useState } from 'react'
import {
  IconAlertCircle,
  IconArrowRight,
  IconArrowUpRight,
  IconBox,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconDeviceMobile,
  IconPackageImport,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
  IconRulerMeasure,
  IconTruckDelivery,
} from '@tabler/icons-react'
import { Brand, useShop } from '../core.jsx'
import {
  boxes,
  heldId,
  money,
  names,
  original,
  round,
  sourceLabel,
  typical,
  units,
} from '../model.js'
import { progress, ramp } from '../studio/story.js'
import { SwarmLayer, SwarmMark } from '../swarm/SwarmLayer.jsx'
import { AllPlans, CarrierTable, PlanTable } from './Comparison.jsx'
import { CustomSize, Inputs, Settings, Sheet } from './Controls.jsx'
import { OrderQueue } from './OrderQueue.jsx'
import { FeeMeter } from './LengthFee.jsx'
import { PackPreview } from './ParcelArt.jsx'
import { PriceDetail } from './PriceDetail.jsx'
import {
  batchQuote,
  finishAt,
  inspectors,
  isReserved,
  makeDesk,
  pricedAt,
  previewIndex,
  ratesAt,
  revealAt,
  scanTimes,
  strokeProgress,
} from './desk.js'
import {
  compareSizes,
  comparisonText,
  label,
  orderBy,
  shapeText,
  transit,
  whole,
} from './present.js'
import { useRun } from './useRun.js'
import './finder.css'
import './panels.css'
import './responsive.css'

const titles = {
  orders: 'Choose an order',
  settings: 'Packing settings',
  custom: 'Check a box',
  all: 'All packing options',
  details: 'Cost breakdown',
  large: 'Packing view',
}

function NoMatch({ edit, relax }) {
  return (
    <div className="pf-no-result">
      <IconBox size={43} stroke={1.35} />
      <h2>No stock size fits.</h2>
      <p>Try made-to-fit sizes or reduce padding only if the items are protected.</p>
      <div className="pf-buttons">
        <button className="pf-soft" onClick={edit}>
          Edit settings
        </button>
        <button className="pf-primary" onClick={relax}>
          Try made to fit <IconArrowRight size={17} />
        </button>
      </div>
    </div>
  )
}

function RunButton({ clock, disabled, start }) {
  if (clock.t != null)
    return (
      <div className="pf-run is-active" role="group" aria-label="Liveswarm controls">
        <button
          aria-label={clock.paused ? 'Resume Liveswarm' : 'Pause Liveswarm'}
          onClick={clock.toggle}
        >
          {clock.paused ? <IconPlayerPlay size={15} /> : <IconPlayerPause size={15} />}
          {clock.paused ? 'Resume' : 'Pause'}
        </button>
        <i />
        <button aria-label="Skip to results" onClick={clock.finish}>
          Skip
        </button>
      </div>
    )
  return (
    <button className="pf-run" disabled={disabled} onClick={start}>
      <SwarmMark size={18} /> Run Liveswarm
    </button>
  )
}

function RunStatus({ clock, count, plan, service, ready }) {
  const { t } = clock
  const text =
    t < 1.9
      ? 'Checking the item and destination'
      : t < revealAt
        ? 'Comparing ' +
          whole(count) +
          (count === 1 ? ' layout' : ' layouts') +
          ' with the same product volume'
        : t < pricedAt
          ? 'Comparing cost and transit across ' +
            whole(count * (plan?.rates.length ?? 0)) +
            ' sample rates'
          : !service
            ? 'No service meets the delivery limit'
            : ready
              ? 'Ready for review. No label purchased.'
              : 'Comparison complete. No order changed.'
  return (
    <div className="pf-handoff pf-status">
      <SwarmMark />
      <span role="status">{text}</span>
      <div className="pf-progress">
        <i style={{ transform: 'scaleX(' + t / finishAt + ')' }} />
      </div>
      <button className="pf-link" onClick={clock.cancel}>
        Cancel
      </button>
    </div>
  )
}

function BatchHandoff({ batch, quote, reset, service }) {
  if (!quote)
    return (
      <div className="pf-handoff">
        <div>
          <b>What-if estimate</b>
          <span>Restore the stacked two-pack and its service to review this batch.</span>
        </div>
        <button className="pf-soft" onClick={reset}>
          Restore two-pack
        </button>
      </div>
    )
  return (
    <div className="pf-handoff pf-batch">
      <div>
        <b>
          {batch.approved ? 'Box plan approved' : 'Estimated savings'} · {money(quote.total)}
        </b>
        <span>
          {money(quote.saving)} less per order × {units(batch.count, 'order')} · {label(service)} ·{' '}
          {transit(service)}
        </span>
      </div>
      <button className="pf-primary" onClick={() => batch.onReview()}>
        <IconDeviceMobile size={17} /> {batch.approved ? 'View box plan' : 'Review box plan'}
      </button>
    </div>
  )
}

function BatchSummary({ quote, service }) {
  return (
    <div className="pf-pair">
      <div>
        End to end<b>{money(quote.before)}</b>
      </div>
      <IconArrowRight size={25} stroke={1.6} />
      <div>
        Stacked<b>{money(quote.after)}</b>
      </div>
      <div>
        <strong>{money(quote.saving)} less per order</strong>
        Same {service.days}-day delivery
      </div>
    </div>
  )
}

function Handoff({ order, settings, plan, service, open, reset }) {
  const { plan: dispatch, go, cart, change, toast } = useShop()
  const isHeld = order?.stage === 'On hold'
  const matched = isReserved(order, settings, plan, service)
  const specific = order?.id === heldId
  const trip = dispatch.trips.findIndex((t) => t.packages.some((p) => p.id === order?.id))
  const catalog = plan?.cartons.every((c) => c.id.startsWith('S-'))
  const addDraft = () => {
    const next = [...cart]
    for (const carton of plan.cartons) {
      const i = boxes.findIndex((b) => b.id === carton.id)
      if (i >= 0) next[i] = Math.max(1, next[i])
    }
    if (next.some((n, i) => n !== cart[i])) change({ cart: next, po: null })
    go('supplies')
    toast('Selected sizes included in your Uline draft. Nothing ordered.')
  }
  if (matched && isHeld)
    return (
      <div className="pf-handoff pf-alert">
        <IconAlertCircle size={21} stroke={1.75} />
        <div>
          <b>High shipping cost</b>
          <span>
            {label(original)} is {money(original.quote)} vs. {money(typical)} typical.
          </span>
        </div>
        <button className="pf-phone" onClick={() => open('phone', 'rate', service.index)}>
          <IconDeviceMobile size={17} stroke={1.7} /> Phone preview
        </button>
        <button
          className="pf-primary pf-review"
          onClick={() => open('review', 'rate', service.index)}
        >
          Review label <IconArrowRight size={16} />
        </button>
      </div>
    )
  if (matched)
    return (
      <div className="pf-handoff pf-done">
        <IconCheck size={20} />
        <div>
          <b>Approved for #{order.id}</b>
          <span>
            {order.carrier} {order.service} · {money(order.cost)} label
            {trip >= 0 ? ' · Trip ' + (trip + 1) : ' · Check load plan'}
          </span>
        </div>
        <button className="pf-link" onClick={() => open('review', 'rate')}>
          View decision
        </button>
        <button
          className="pf-primary pf-dispatch"
          onClick={() => go('dispatch', { id: order.id, trip: Math.max(0, trip) })}
        >
          <IconTruckDelivery size={18} /> View load plan
        </button>
      </div>
    )
  return (
    <div className="pf-handoff">
      <div>
        <b>{order ? sourceLabel(order) : 'Estimate only'}</b>
        <span>
          {specific
            ? 'The reserved box for #' + order.id + ' hasn’t changed.'
            : 'Confirm protection, packed weight and label eligibility.'}
        </span>
      </div>
      {catalog && (
        <button className="pf-link" onClick={addDraft}>
          Add to Uline draft <IconArrowUpRight size={16} />
        </button>
      )}
      {order ? (
        <button className="pf-soft" onClick={specific ? reset : () => open('order', order.id)}>
          {specific ? 'Restore #' + order.id : 'View #' + order.id} <IconArrowRight size={16} />
        </button>
      ) : (
        <button className="pf-soft" onClick={reset}>
          Load #{heldId}
          <IconArrowRight size={16} />
        </button>
      )}
    </div>
  )
}

function samplePose(t, n) {
  if (t == null) return undefined
  const transitions = scanTimes.slice(1, n)
  const start = transitions.findLast((at) => t >= at)
  const mesh = transitions.reduce(
    (m, at) => Math.max(m, ramp(t, at - 0.51, at - 0.04) * (1 - ramp(t, at + 0.04, at + 0.61))),
    0,
  )
  return {
    progress: 1,
    mesh,
    scan: start == null ? progress(t, 0.7, 1.84) : progress(t, start + 0.05, start + 1.12),
    angle: 12 * Math.sin(0.84 * t) * (1 - ramp(t, 8.45, 10.5)),
    explode: 0.78 * ramp(t, 0.1, 0.81) * (1 - ramp(t, 1.12, 2.08)),
  }
}

export default function BoxFinder({ full = false, batch }) {
  const { orders, desk, setDesk, options, motion, open: overlay } = useShop()
  const { settings, mine, orderId, chosenId, pickRate, view } = desk
  const order = batch ? null : orders.find((o) => o.id === orderId && !o.fba)
  const [modal, sheet] = useState(null)
  const root = useRef(null)
  const setFields = (patch) => setDesk((prior) => ({ ...prior, ...patch }))
  const clock = useRun(motion?.packTime, options.run, () => {
    setFields({ by: 'total', chosenId: null, pickRate: null, view: 'rates' })
    const el = root.current
    if (!el || el.clientWidth > 690 || document.querySelector('dialog[open]')) return
    const bounds = el.querySelector('.pf-work').getBoundingClientRect()
    if (bounds.top > innerHeight || bounds.bottom < 0) return
    requestAnimationFrame(() => {
      if (el.isConnected)
        el.querySelector('.pf-handoff')?.scrollIntoView({
          block: 'end',
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'instant'
            : 'smooth',
        })
    })
  })
  const t = clock.t
  const running = t != null
  const by = running ? 'total' : desk.by
  const { plans, singles, custom, myPlan, rejected } = useMemo(
    () => compareSizes(settings, mine),
    [settings, mine],
  )
  const rows = useMemo(() => orderBy(plans, by), [plans, by])
  const best = rows[0]?.rate ? rows[0] : null
  const chosen = running
    ? rows[previewIndex(t, rows.length)]
    : (rows.find((p) => p.id === chosenId) ?? rows[0])
  const service =
    (!running && chosen?.rates.find((r) => r.index === pickRate && r.eligible)) || chosen?.rate
  const amount = service ? round(service.quote + chosen.materials) : null
  const reference = by === 'total' ? amount : service?.quote
  const top = rows.slice(0, 4)
  if (chosen && !top.includes(chosen)) top[3] = chosen
  const agents = useMemo(() => inspectors(Math.max(1, top.length)), [top.length])
  const scale = Math.max(...top.map((p) => p.total || 1))
  const product = order?.product ?? 0
  const priceView = running ? t >= ratesAt : view === 'rates'
  const isStock = settings.mode === 'stock'
  const quote = batch ? batchQuote({ ...desk, by }, plans, chosen, service, batch.count) : null
  const reserved = isReserved(order, settings, chosen, service)
  const scenario =
    order &&
    (order.qty !== settings.qty ||
      order.dest !== settings.dest ||
      settings.stepped ||
      (order.id === heldId && !reserved && !running))
  const last = top.at(-1)
  const reveal = running && t >= revealAt && last?.rate && last.total > best?.total
  const remaining = top.filter(
    (p, i) => p.rate && (p.total === best.total || strokeProgress(t, i, top.length) < 1),
  ).length
  // A launch decision always uses the end-to-end baseline. The daily
  // estimator keeps its separate-box comparison outside playback.
  const deal =
    running && service
      ? reveal && priceView
        ? 'Save ' +
          money(round(last.total - best.total)) +
          ' vs. ' +
          shapeText(last).toLowerCase() +
          '.'
        : money(service.quote) + ' + ' + money(chosen.materials)
      : quote
        ? money(quote.saving) + ' less than ' + money(quote.before) + ' end to end.'
        : best && service
          ? comparisonText(reference, singles, best[by], settings.qty, by)
          : ''
  const activeScan = running && t < (priceView ? pricedAt : revealAt)
  const emphasis = reveal ? Math.sin(Math.PI * progress(t, revealAt, revealAt + 0.56)) : 0
  const reset = () => {
    clock.cancel()
    sheet(null)
    setDesk(batch ? makeDesk({ settings: {} }) : makeDesk())
  }
  const open = (kind) => {
    if (running && chosen)
      setFields({ by, chosenId: chosen.id, pickRate: null, view: priceView ? 'rates' : 'boxes' })
    clock.cancel()
    sheet(kind)
  }
  const apply = (patch) => {
    clock.cancel()
    sheet(null)
    setFields(patch)
  }
  const update = (patch) => {
    const next = { ...settings, ...patch }
    const keep = next.mode === settings.mode ? mine : null
    apply({
      settings: next,
      mine: keep,
      chosenId: null,
      pickRate: null,
      view: next.qty === 1 && next.mode === 'exact' && !keep ? 'rates' : 'boxes',
    })
  }
  // A before/after comparison in the breakdown keeps this carton and service.
  // If another service wins after rounding, show both on the rates tab.
  const changeBilling = (stepped, keepService) =>
    setFields({
      settings: { ...settings, stepped },
      chosenId: chosen.id,
      pickRate: service.index,
      view: keepService || priceView ? 'rates' : 'boxes',
    })
  const load = (o) => {
    clock.cancel()
    sheet(null)
    setDesk(makeDesk({ settings, order: o }))
    if (root.current.getBoundingClientRect().top < 0)
      root.current.scrollIntoView({ block: 'start' })
  }
  const selectPlan = (p) => apply({ chosenId: p.id, pickRate: null, view: 'boxes' })
  const sort = (key) => {
    clock.cancel()
    setFields({ by: key, chosenId: null, pickRate: null })
  }
  const switchTab = (view) => apply({ view, chosenId: chosen?.id ?? null, pickRate: null })
  const setCustom = (inside) =>
    apply({
      mine: inside,
      chosenId: inside ? compareSizes(settings, inside).myPlan?.id : null,
      pickRate: null,
      view: 'boxes',
    })
  const start = () => {
    const bounds = root.current.querySelector('.pf-work').getBoundingClientRect()
    if (bounds.bottom > window.innerHeight || bounds.top < 0)
      root.current.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      })
    clock.run()
  }
  return (
    <section className="pf-root" ref={root} aria-label="Box finder">
      <div
        className={'pf-work' + (running ? ' pf-running' : '') + (activeScan ? ' pf-scanning' : '')}
      >
        <div className="pf-top">
          <div className="pf-heading">
            {!full && <h2>Box finder</h2>}
            {batch ? (
              <>
                <b className="pf-sample-count">{units(batch.count, 'two-pack')}</b>
                <span className="pf-stage">{!running && !quote ? 'What-if' : 'Sample rates'}</span>
              </>
            ) : (
              <button
                className="pf-open-orders"
                onClick={() => open('orders')}
                aria-label={
                  order ? 'Load order, ' + names[order.channel] + ' #' + order.id : 'Load order'
                }
              >
                {order ? <Brand name={order.channel} size={20} /> : <IconPackageImport size={18} />}
                {order ? (
                  <span>
                    <span>{names[order.channel]} </span>#{order.id}
                  </span>
                ) : (
                  'Load order'
                )}
                <IconChevronDown size={15} stroke={1.65} />
              </button>
            )}
            {order && (
              <span
                className={'pf-stage' + (order.stage === 'On hold' && !scenario ? ' is-hold' : '')}
              >
                {scenario ? 'What-if' : order.stage}
              </span>
            )}
          </div>
          <div className="pf-toolbox">
            <button
              className="pf-reset"
              title="Reset inputs"
              aria-label="Reset inputs"
              onClick={reset}
            >
              <IconRefresh size={17} stroke={1.7} />
            </button>
            <button className="pf-action" onClick={() => open('custom')}>
              <IconRulerMeasure size={18} stroke={1.65} />
              {mine ? 'Edit my box' : 'Check a box'}
            </button>
            <RunButton clock={clock} start={start} disabled={!chosen} />
          </div>
        </div>
        <Inputs settings={settings} update={update} order={order} open={open} />
        {custom && !custom.fits && (
          <div className="pf-live-note" role="status">
            Your box fits {custom.capacity} of {settings.qty}.{' '}
            <button className="pf-link" onClick={() => open('custom')}>
              Adjust its dimensions <IconArrowRight size={15} />
            </button>
          </div>
        )}
        <div className={'pf-main-result' + (!chosen ? ' pf-empty' : '')}>
          <div className="pf-model">
            <div className="pf-mode" role="group" aria-label="Box source">
              <button aria-pressed={!isStock} onClick={() => update({ mode: 'exact' })}>
                Made to fit
              </button>
              <button aria-pressed={isStock} onClick={() => update({ mode: 'stock' })}>
                Stock boxes
              </button>
            </div>
            {chosen ? (
              <PackPreview
                key={chosen.id + product}
                plan={chosen}
                service={service}
                stepped={settings.stepped}
                product={product}
                openLarge={() => open('large')}
                pose={motion?.pose ?? samplePose(t, top.length)}
                onInteract={running ? clock.cancel : undefined}
              />
            ) : (
              <NoMatch edit={() => open('settings')} relax={() => update({ mode: 'exact' })} />
            )}
          </div>
          {chosen && (
            <section className="pf-results" aria-label="Packing recommendations">
              <div className="pf-summary" aria-live={running ? 'off' : 'polite'} aria-atomic="true">
                {quote && priceView ? (
                  <BatchSummary quote={quote} service={service} />
                ) : service ? (
                  <>
                    <h3
                      key={reference}
                      className={
                        reveal ? 'pf-reveal' : running && service.oversize ? 'pf-fee-total' : ''
                      }
                      style={
                        emphasis
                          ? { transform: 'scale(' + (1 + 0.075 * emphasis) + ')' }
                          : undefined
                      }
                    >
                      {money(reference)}
                    </h3>
                    <div className="pf-summary-copy">
                      <b>
                        {running && !priceView
                          ? 'Postage + ' + (chosen.cartons.length === 1 ? 'carton' : 'cartons')
                          : by === 'total'
                            ? 'Estimated total'
                            : 'Postage only'}
                      </b>
                      <p className={reference > best?.[by] ? 'pf-over' : ''}>{deal}</p>
                    </div>
                    <FeeMeter
                      cartons={chosen.cartons}
                      rate={service}
                      onOpen={() => open('details')}
                    />
                  </>
                ) : (
                  <div className="pf-no-deadline">
                    <b>No rate within {units(settings.days, 'day')}.</b>
                    <p>
                      The items fit.{' '}
                      <button className="pf-link" onClick={() => update({ days: 0 })}>
                        Remove the delivery limit
                      </button>{' '}
                      to see rates.
                    </p>
                  </div>
                )}
              </div>
              <div className="pf-choices">
                <div className="pf-tabs" role="group" aria-label="Compare">
                  <button aria-pressed={!priceView} onClick={() => switchTab('boxes')}>
                    Box options <span>{whole(rows.length)}</span>
                  </button>
                  <button
                    className="pf-tab-rate"
                    aria-pressed={priceView}
                    onClick={() => switchTab('rates')}
                  >
                    Carrier rates <span>{chosen.rates.length}</span>
                  </button>
                  {rows.length > 4 && (
                    <button className="pf-all" onClick={() => open('all')}>
                      View all <IconChevronRight size={15} />
                    </button>
                  )}
                  {running && !priceView && rows.length <= 4 && best && (
                    <span className="pf-remaining">{units(remaining, 'option')} left</span>
                  )}
                </div>
                {priceView ? (
                  <CarrierTable
                    plan={chosen}
                    onRate={(index) =>
                      apply({ chosenId: chosen.id, pickRate: index, view: 'rates' })
                    }
                    chosen={service}
                    time={clock.finished ? finishAt : t}
                  />
                ) : (
                  <PlanTable
                    rows={top}
                    selected={chosen}
                    by={by}
                    onSort={sort}
                    onPick={selectPlan}
                    cheapest={best?.[by]}
                    max={scale}
                    customID={myPlan?.id}
                    time={t}
                  />
                )}
                {rejected.length > 0 && (
                  <p className="pf-footnote">
                    {rejected.length} of 4 stock sizes excluded for insufficient space.
                  </p>
                )}
                {service && (
                  <div className="pf-service">
                    <span>
                      <Brand name={service.carrier} size={21} />
                      <span>
                        <b>{label(service)}</b> · {transit(service)}
                      </span>
                    </span>
                    {running && !priceView && best && last?.total > best.total && (
                      <span className="pf-scan-delta">
                        {amount > best.total
                          ? money(round(amount - best.total)) + ' above lowest'
                          : money(round(last.total - best.total)) + ' less per order'}
                      </span>
                    )}
                    <button className="pf-link" onClick={() => open('details')}>
                      Cost breakdown <IconArrowUpRight size={16} />
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
        {running ? (
          <RunStatus
            clock={clock}
            count={rows.length}
            plan={chosen}
            service={service}
            ready={batch ? !!quote && !batch.approved : reserved && order?.stage === 'On hold'}
          />
        ) : batch ? (
          <BatchHandoff batch={batch} quote={quote} service={service} reset={reset} />
        ) : (
          <Handoff
            order={order}
            settings={settings}
            plan={chosen}
            service={service}
            open={overlay}
            reset={reset}
          />
        )}
        {running && <SwarmLayer time={t} agents={agents} />}
      </div>
      {full && !batch && (
        <div className="pf-incoming">
          <h2>Orders awaiting packing or review</h2>
          <OrderQueue orders={orders} settings={settings} onChoose={load} />
        </div>
      )}
      {modal && (
        <Sheet kind={modal} title={titles[modal]} onClose={() => sheet(null)}>
          {!batch && modal === 'orders' && (
            <OrderQueue orders={orders} settings={settings} onChoose={load} />
          )}
          {modal === 'settings' && <Settings settings={settings} onApply={update} />}
          {modal === 'custom' && (
            <CustomSize
              settings={settings}
              mine={mine}
              product={product}
              chosen={chosen}
              plans={plans}
              onSet={setCustom}
            />
          )}
          {modal === 'details' && service && (
            <PriceDetail
              plan={chosen}
              rate={service}
              settings={settings}
              onBilling={changeBilling}
            />
          )}
          {modal === 'large' && (
            <PackPreview
              key={chosen.id + product}
              plan={chosen}
              service={service}
              stepped={settings.stepped}
              product={product}
              large
            />
          )}
          {modal === 'all' && (
            <AllPlans
              rows={rows}
              select={selectPlan}
              by={by}
              chosen={chosen}
              onSort={sort}
              customID={myPlan?.id}
              settings={settings}
              rejected={rejected}
            />
          )}
        </Sheet>
      )}
    </section>
  )
}
