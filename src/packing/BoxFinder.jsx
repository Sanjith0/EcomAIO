import React, { useMemo, useState } from 'react'
import {
  IconArrowRight,
  IconArrowUpRight,
  IconBox,
  IconChevronRight,
  IconInfoCircle,
  IconPlayerPlayFilled,
  IconRefresh,
  IconRulerMeasure,
} from '@tabler/icons-react'
import { Brand, useShop } from '../core.jsx'
import { money, names, round, sourceLabel, units } from '../model.js'
import { Signature, Sample } from '../studio/Media.jsx'
import { clockText, duration } from '../studio/story.js'
import { AllPlans, CarrierTable, PlanTable } from './Comparison.jsx'
import { CustomSize, Inputs, Settings, Sheet } from './Controls.jsx'
import { OrderQueue } from './OrderQueue.jsx'
import { PackPreview } from './ParcelArt.jsx'
import { PriceDetail } from './PriceDetail.jsx'
import { previewOrders, savingsFor } from './queue.js'
import {
  compareSizes,
  comparisonText,
  defaults,
  label,
  orderBy,
  parcelText,
  transit,
  whole,
  stackWinsOnMaterials,
} from './present.js'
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

function FinderHeader({ play, back, onEnter }) {
  return (
    <header className="pf-head">
      <Signature />
      <div className="pf-nav">
        <Sample />
        <button className="pf-film" onClick={play} aria-label="Play demo">
          <IconPlayerPlayFilled size={16} />
          <span>Play demo</span>
          <small>{clockText(duration)}</small>
        </button>
        <button
          className="pf-work"
          onClick={onEnter}
          aria-label={back ? 'Back to workspace' : 'Open workspace'}
        >
          <span>{back ? 'Back to workspace' : 'Open workspace'}</span>
          <span>Workspace</span>
          <IconArrowUpRight size={18} stroke={1.7} />
        </button>
      </div>
    </header>
  )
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
          Try made to fit
          <IconArrowRight size={17} />
        </button>
      </div>
    </div>
  )
}

function QueuePeek({ orders, settings, onClick }) {
  const queue = useMemo(() => previewOrders(orders, settings), [orders, settings])
  const { count, savings } = savingsFor(queue)
  return (
    <button className="pf-queue-peek" onClick={onClick}>
      <span>
        {['Amazon', 'Walmart', 'TikTok'].map((ch) => (
          <Brand name={ch} key={ch} size={25} />
        ))}
      </span>
      {count > 0 && savings > 0 ? (
        <span>
          <b>{money(savings)} potential savings</b> across {count} multi-item orders
        </span>
      ) : (
        <span>
          <b>{units(queue.length, 'order')}</b> awaiting packing or review
        </span>
      )}
      <IconArrowRight size={18} stroke={1.65} />
    </button>
  )
}

export default function BoxFinder({ initial, play, onEnter, back }) {
  const { orders } = useShop()
  const [settings, setSettings] = useState(() => ({ ...defaults, ...initial?.settings }))
  const [order, setOrder] = useState(initial?.order ?? null)
  const [mine, remember] = useState(null)
  const [chosenId, choose] = useState(null)
  const [by, rank] = useState('total')
  const [pickRate, selectRate] = useState(null)
  const [view, display] = useState(initial?.tab ?? 'boxes')
  const [modal, open] = useState(null)
  const data = useMemo(() => compareSizes(settings, mine), [settings, mine])
  const { plans, singles, custom, myPlan, rejected } = data
  const rows = useMemo(() => orderBy(plans, by), [plans, by])
  const best = rows[0]?.rate ? rows[0] : null
  const chosen = rows.find((p) => p.id === chosenId) ?? rows[0]
  const service = chosen?.rates.find((r) => r.index === pickRate && r.eligible) ?? chosen?.rate
  const amount = service ? round(service.quote + chosen.materials) : null
  const reference = by === 'total' ? amount : service?.quote
  const top = rows.slice(0, 4)
  if (chosen && !top.includes(chosen)) top[3] = chosen
  const scale = Math.max(...top.map((p) => p.total || 1))
  const product = order?.product ?? 0
  const priceView = view === 'rates'
  const isStock = settings.mode === 'stock'
  const update = (patch, opts = {}) => {
    const next = { ...settings, ...patch }
    setSettings(next)
    if (opts.clear || opts.order || next.qty !== order?.qty || next.dest !== order?.dest)
      setOrder(opts.order ?? null)
    if (opts.clear || next.mode !== settings.mode || opts.order) remember(null)
    choose(null)
    selectRate(null)
    open(null)
    if (opts.clear || opts.order) rank('total')
    display(
      next.qty === 1 && next.mode === 'exact' && (!mine || opts.order || opts.clear)
        ? 'rates'
        : 'boxes',
    )
  }
  const selectPlan = (p) => {
    choose(p.id)
    selectRate(null)
    open(null)
    display('boxes')
  }
  const sort = (key) => {
    rank(key)
    choose(null)
    selectRate(null)
  }
  const switchTab = (rate) => {
    display(rate ? 'rates' : 'boxes')
    selectRate(null)
  }
  const setCustom = (inside) => {
    remember(inside)
    choose(inside ? compareSizes(settings, inside).myPlan?.id : null)
    selectRate(null)
    display('boxes')
    open(null)
  }
  const notice =
    custom && !custom.fits ? 'Your box fits ' + custom.capacity + ' of ' + settings.qty + '.' : null
  const winnerTie =
    best &&
    chosen === best &&
    by === 'total' &&
    service === best.rate &&
    !isStock &&
    settings.qty === 2 &&
    !mine &&
    stackWinsOnMaterials(rows)
  const deal = best && service ? comparisonText(reference, singles, best[by], settings.qty, by) : ''
  return (
    <div className="pf-root">
      <div className="pf-wrapper">
        <FinderHeader play={play} back={back} onEnter={() => onEnter()} />
        <main className="pf-main">
          <div className="pf-top">
            <div className="pf-heading">
              <h1>Box finder</h1>
              <div className="pf-mode" role="group" aria-label="Box source">
                <button aria-pressed={!isStock} onClick={() => update({ mode: 'exact' })}>
                  Made to fit
                </button>
                <button aria-pressed={isStock} onClick={() => update({ mode: 'stock' })}>
                  Stock boxes
                </button>
              </div>
            </div>
            <div className="pf-toolbox">
              <button className="pf-action" onClick={() => open('custom')}>
                <IconRulerMeasure size={18} stroke={1.7} />
                {mine ? 'Edit my box' : 'Check a box'}
              </button>
              <button
                className="pf-reset"
                title="Reset inputs"
                aria-label="Reset inputs"
                onClick={() => update(defaults, { clear: true })}
              >
                <IconRefresh size={18} stroke={1.7} />
              </button>
            </div>
          </div>
          <Inputs settings={settings} update={update} order={order} open={open} />
          {(notice || order) && (
            <div className="pf-live-note" role="status">
              {order && (
                <span>
                  {names[order.channel]} · {sourceLabel(order)} ·{' '}
                  {order.stage === 'On hold' ? 'Order stays on hold' : order.stage} · Estimate only
                </span>
              )}
              {notice && (
                <button onClick={() => open('custom')}>
                  {notice} Adjust its dimensions <IconArrowRight size={15} />
                </button>
              )}
            </div>
          )}
          {chosen ? (
            <div className="pf-main-result">
              <PackPreview
                key={chosen.id + product}
                plan={chosen}
                product={product}
                openLarge={() => open('large')}
              />
              <section className="pf-results" aria-label="Packing recommendations">
                <div className="pf-summary" aria-live="polite" aria-atomic="true">
                  <span className="pf-mobile-sample">Sample rates</span>
                  {service ? (
                    <>
                      <h2>
                        {by === 'total' ? 'Ship for ' : 'Postage: '}
                        <span>{money(reference)}</span>
                      </h2>
                      <p>{deal}</p>
                    </>
                  ) : (
                    <div className="pf-no-deadline">
                      <h2>No rate within {units(settings.days, 'day')}.</h2>
                      <p>
                        The items fit.{' '}
                        <button className="pf-link" onClick={() => update({ days: 0 })}>
                          Remove the delivery limit
                        </button>{' '}
                        to compare rates.
                      </p>
                    </div>
                  )}
                </div>
                <div className="pf-choices">
                  <div className="pf-tabs" role="group" aria-label="Compare">
                    <button aria-pressed={!priceView} onClick={() => switchTab(false)}>
                      Box options <span>{whole(rows.length)}</span>
                    </button>
                    <button aria-pressed={priceView} onClick={() => switchTab(true)}>
                      Carrier rates <span>{chosen.rates.length}</span>
                    </button>
                    {rows.length > 4 && (
                      <button className="pf-all" onClick={() => open('all')}>
                        View all
                        <IconChevronRight size={15} />
                      </button>
                    )}
                  </div>
                  {priceView ? (
                    <CarrierTable plan={chosen} onRate={selectRate} chosen={service} />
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
                        <Brand name={service.carrier} size={24} />
                        <span>
                          <b>{label(service)}</b> · {transit(service)}
                        </span>
                      </span>
                      <button className="pf-action" onClick={() => open('details')}>
                        Cost breakdown <IconArrowUpRight size={17} />
                      </button>
                    </div>
                  )}
                  {winnerTie && !priceView ? (
                    <p className="pf-rationale">
                      All three single boxes tie on postage. The stack uses the least cardboard.
                    </p>
                  ) : (
                    service && (
                      <p className="pf-rationale">
                        {parcelText(chosen.cartons.length)} · {money(service.quote)} postage +{' '}
                        {money(chosen.materials)} for{' '}
                        {chosen.cartons.length === 1 ? 'the box' : 'boxes'} = {money(amount)} total
                      </p>
                    )
                  )}
                </div>
              </section>
            </div>
          ) : (
            <NoMatch edit={() => open('settings')} relax={() => update({ mode: 'exact' })} />
          )}
        </main>
        <footer className="pf-bottom">
          <QueuePeek orders={orders} settings={settings} onClick={() => open('orders')} />
          <span>
            <IconInfoCircle size={16} stroke={1.7} />
            Sample rates ·{' '}
            {settings.pad ? settings.pad + ' in per wall' : 'Preprotected items, no extra padding'}
          </span>
        </footer>
        {modal && (
          <Sheet kind={modal} title={titles[modal]} onClose={() => open(null)}>
            {modal === 'orders' && (
              <OrderQueue
                orders={orders}
                settings={settings}
                onChoose={(o) => update({ qty: o.qty, dest: o.dest }, { order: o })}
              />
            )}
            {modal === 'settings' && (
              <Settings settings={settings} onApply={(values) => update(values)} />
            )}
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
              <PriceDetail plan={chosen} rate={service} settings={settings} />
            )}
            {modal === 'large' && (
              <PackPreview key={chosen.id + product} plan={chosen} product={product} large />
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
      </div>
    </div>
  )
}
