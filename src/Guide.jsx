import React, { useState } from 'react'
import { IconArrowUp, IconArrowRight, IconRotate, IconArrowUpRight } from '@tabler/icons-react'
import { I, Next, useShop, Brand, RefLink, Once, imagePath } from './core.jsx'
import {
  names,
  stores,
  money,
  stats,
  rateById,
  best,
  original,
  typical,
  clock,
  sourceLabel,
  units,
} from './model.js'
import { growthStats } from './Growth.jsx'
import { estimatePacking } from './packing.js'
import { packingQuestion, shortSize } from './packing/present.js'

export function Guide({ source = false }) {
  const { go, open, playDemo, orders } = useShop()
  const demo = [
    [
      'Compare boxes and rates with Liveswarm',
      'Run the comparison on your current order or start with #10482, two Trail Coolers going to Denver. Only you can approve the label.',
      () => playDemo(),
    ],
    [
      'Compare box sizes by quantity',
      'Select End to end, then open Cost breakdown to see why the longest box costs more. Try 2 / 4 / 3 in rounding to change how each service bills for volume.',
      () => go('finder'),
    ],
    [
      'Review the high label quote',
      'Compare services for the reserved box on #10482. Approve a label to add the order to the load plan.',
      () => open('review', 'rate'),
    ],
    [
      'Compare stock boxes for three items',
      'Try a separate three-item example with Uline cartons. Compare one box with split shipments.',
      () => go('finder', { settings: { qty: 3, mode: 'stock' } }),
    ],
    [
      'Locate a package in the Palisade',
      'Choose Vehicle and select a carton to see its order. Change the seats to recalculate the load.',
      () => go('dispatch'),
    ],
    [
      'See the team’s calendar',
      'Adjust packing speed or staffing to move the drop-off blocks.',
      () => go('dispatch', { tab: 'calendar' }),
    ],
    [
      'Review four outreach drafts',
      'Run Liveswarm in Creator Scout, compare creators and edit a pitch without sending it.',
      () => go('growth', { tab: 'scout' }),
    ],
  ]
  return (
    <div className="modal-body stack">
      <div className="brand-profile">
        <img src={imagePath('store.webp')} width="48" height="48" alt="" />
        <div>
          <h3>Ridgeline Supply</h3>
          <p>Demo store · Tuesday, Dec 15, 2026</p>
        </div>
      </div>
      <p>
        Explore a sample store on Amazon, Walmart and TikTok Shop. Actions update this preview only
        and reset on refresh.
      </p>
      {!source && (
        <div className="guide-list">
          {demo.map(([t, d, fn], i) => (
            <button className="guide-row" key={i} onClick={fn}>
              <span>{i + 1}</span>
              <div>
                <strong>{t}</strong>
                <p>{d}</p>
              </div>
              <Next />
            </button>
          ))}
        </div>
      )}
      <h3>Data and connections</h3>
      <div className="data-list">
        {['Amazon', 'Walmart', 'TikTok'].map((k) => (
          <div key={k} className="data-line">
            <Brand name={k} size={23} />
            <div>
              <strong>{names[k]}</strong>
              <p>
                {k === 'Amazon'
                  ? 'FBA and seller orders via Amazon Buy Shipping'
                  : k === 'TikTok'
                    ? 'TikTok Shipping, affiliate videos and TikTok Ads'
                    : 'Sample merchant orders via Pirate Ship or FedEx direct'}
              </p>
            </div>
            <span>{orders.filter((o) => o.channel === k).length} orders</span>
          </div>
        ))}
      </div>
      <p className="muted">
        Orders, customers, locations of origin, quotes, schedules, ad results and creators are
        fictional. All products use your 15 × 12 × 10 in example and an editable 3 lb sample unit
        weight. No seller, supplier, phone or calendar account is connected.
      </p>
      <Once title="Reference details">
        <p>
          See <RefLink url={stores.Amazon.url}>Amazon fulfillment</RefLink>,{' '}
          <RefLink url={stores.TikTok.url}>TikTok Shipping</RefLink> and{' '}
          <RefLink url={stores.Walmart.url}>Pirate Ship label options</RefLink>. Catalog cartons use
          sample Uline prices. Made-to-fit boxes use estimated material costs and do not consume
          Uline cartons. Length fees and dimensional rounding are fictional examples, not carrier
          policies. Verify prices and physical fit before shipping.
        </p>
        <p>
          Catalog prices are a snapshot, not live checkout totals. The sample creator shortlist does
          not represent verified people or outreach. No payment, calendar event, label, message or
          order can leave this preview.
        </p>
      </Once>
      <button className="btn" onClick={() => open('reset')}>
        <I as={IconRotate} />
        Reset demo
      </button>
    </div>
  )
}

export function Reset() {
  const { close, reset } = useShop()
  return (
    <>
      <div className="modal-body">
        <p>
          Restore the sample orders, approvals, vehicle, calendar and creator shortlist to their
          starting state. No live accounts will be affected.
        </p>
      </div>
      <div className="modal-actions btn-row">
        <button className="btn" onClick={() => close()}>
          Cancel
        </button>
        <button className="btn primary" onClick={reset}>
          Reset demo
        </button>
      </div>
    </>
  )
}

export function Ask() {
  const { orders, s, plan, po, go, open } = useShop()
  const [input, setInput] = useState('')
  const [question, ask] = useState('')
  const examples = [
    'Why is order #10482 on hold?',
    'What stock box fits three items?',
    'How much did I spend on shipping?',
    'What goes on the second trip?',
    'Which creator should I reward?',
  ]
  const d = stats(orders),
    q = question.toLowerCase()
  const match = orders.find((o) => q.includes(o.id))
  const response = () => {
    if (
      /(high (shipping|postage|label|cost)|outlier|on hold|10482|expensive|exception|unusual|costly|flagged)/.test(
        q,
      )
    ) {
      const r = s.rate == null ? best : rateById(s.rate)
      return [
        s.rate == null
          ? 'Order #10482 has two Trail Coolers stacked in one box to Denver. It is on hold because ' +
            money(original.quote) +
            ' for FedEx 2Day is more than double the ' +
            money(typical) +
            ' median. ' +
            best.carrier +
            ' ' +
            best.service +
            ' would save ' +
            money(original.quote - best.quote) +
            ' on the same box and still arrive by Dec 21.'
          : 'Order #10482 is approved at ' +
            money(r.quote) +
            ' for ' +
            r.carrier +
            ' ' +
            r.service +
            '. It is no longer on hold.',
        s.rate == null ? 'Review label' : 'View decision',
        () => open('review', 'rate'),
      ]
    }
    if (match)
      return [
        'Order #' +
          match.id +
          ' contains ' +
          match.qty +
          ' × ' +
          match.items.name +
          ' for ' +
          match.city +
          '. ' +
          sourceLabel(match) +
          ' · ' +
          match.stage +
          '. ' +
          (match.fba ? 'No local label is needed.' : 'Label: ' + money(match.cost) + '.'),
        'View order',
        () => open('order', match.id),
      ]
    if (
      /(suppl|reorder|restock|tape|paper)/.test(q) ||
      (/(uline|stock)/.test(q) && !/(box|carton|fit|pack|size)/.test(q))
    ) {
      return [
        po.lines.length
          ? 'Your Uline ' +
            (s.po === 'approved'
              ? 'approved demo order'
              : s.po === 'declined'
                ? 'declined request'
                : 'draft') +
            ' contains ' +
            po.lines.map((p) => p.qty + ' × ' + p.title.toLowerCase()).join(', ') +
            '. The estimate is ' +
            money(po.total) +
            ' with tax and freight.'
          : 'Your Uline draft is empty. Rebuild it from reserved stock to see recommended quantities.',
        'Review supplies',
        () => go('supplies'),
      ]
    }
    if (
      /(trip|drive|dispatch|\bcar\b|vehicle|\bvan\b|suv|palisade|drop|round|route|loading order|cargo)/.test(
        q,
      )
    ) {
      const named = ['first', 'second', 'third', 'fourth'].findIndex((x) => q.includes(x))
      const tripNo = Number(q.match(/(?:trip|round)\s*#?(\d+)/)?.[1] || named + 1 || 1)
      const i = tripNo - 1,
        t = plan.trips[i],
        placed = plan.count - plan.unplaced.length
      const detail = t
        ? 'Trip ' +
          tripNo +
          ' leaves at ' +
          clock(t.depart) +
          ' with ' +
          units(t.packages.length, 'package') +
          ' for ' +
          t.stops.join(', then ') +
          '. Load ' +
          t.stops.at(-1) +
          ' first.'
        : 'No such trip is needed.'
      const manifest =
        t && /(what|which|orders|manifest|load order)/.test(q)
          ? ' Load in this order: ' +
            [...t.packages]
              .reverse()
              .map((p) => '#' + p.id)
              .join(', ') +
            '.'
          : ''
      return [
        units(placed, 'package') +
          (placed === 1 ? ' fits' : ' fit') +
          ' across ' +
          units(plan.trips.length, 'trip') +
          ' in the current model. ' +
          detail +
          manifest +
          (plan.unplaced.length ? ' ' + plan.unplaced.length + ' won’t fit.' : ''),
        'Open load plan',
        () => go('dispatch', { trip: t ? i : 0 }),
      ]
    }
    if (/(calendar|employee|staff|schedule|pack time|packing time|time block|people)/.test(q))
      return [
        'Packing queue: ' +
          units(plan.pack, 'order') +
          ' for ' +
          units(s.staff, 'packer') +
          ' at ' +
          s.pace +
          ' minutes each. The work starts at ' +
          clock(plan.start) +
          ' and ends at ' +
          clock(plan.end) +
          '.' +
          (plan.unplaced.length ? ' This excludes driving for packages that won’t fit.' : ''),
        'See calendar',
        () => go('dispatch', { tab: 'calendar' }),
      ]
    if (/(box|carton|fit|3 item|three|packing|compare|cheap|rate)/.test(q)) {
      const settings = packingQuestion(q)
      if (!settings)
        return [
          'Box finder compares whole quantities from 1 to 12. Try a smaller order.',
          'Open Box finder',
          () => go('finder'),
        ]
      const { qty, mode } = settings
      const o = estimatePacking({ qty, mode }).best
      return [
        'For ' +
          units(qty, 'item') +
          ', the recommended inside dimensions are ' +
          shortSize(o) +
          ' in. The lowest sample cost to Denver is ' +
          money(o.total) +
          ' including cartons and postage. Test the fit with your cushioning first.',
        'Open Box finder',
        () => go('finder', { settings: { qty, mode } }),
      ]
    }
    if (
      /(lookalike|scout|find.*(affiliate|creator)|prospect|discover|outreach|new creator)/.test(q)
    )
      return [
        'Creator Scout matches outdoor creators by similarity to past winners or competitor collaborations. You have ' +
          (s.growth.shortlist?.length || 0) +
          ' on your shortlist. Outreach stays in drafts.',
        'See prospects',
        () => go('growth', { tab: 'scout' }),
      ]
    if (/(\bads?\b|roas|adverti|campaign)/.test(q))
      return [
        'Today’s TikTok spend is ' +
          money(growthStats.adSpend) +
          ' for ' +
          money(growthStats.attributedSales) +
          ' in attributed sales, or ' +
          growthStats.roas.toFixed(2) +
          '× return on ad spend. Don’t add these sales to creator revenue; attribution can overlap.',
        'Inspect campaigns',
        () => go('growth', { tab: 'ads' }),
      ]
    if (/(creator|video|incentive|affiliate|maya|reward)/.test(q))
      return [
        'Maya Brooks drove 48 orders from 600 clicks last week, an 8% conversion rate. A 3-point commission lift would cost $113.76 more at the same sales volume.' +
          (s.incentive ? ' The proposal was ' + s.incentive + '.' : ''),
        'Review incentive',
        () => open('review', 'incentive'),
      ]
    if (/(sales|orders|fba|walmart|amazon|tiktok)/.test(q)) {
      const c = q.includes('fba')
        ? 'Amazon'
        : Object.keys(names).find((k) => q.includes(k.toLowerCase()))
      const f = stats(orders.filter((o) => !c || o.channel === c))
      return [
        'Today ' +
          (c ? names[c] : 'all three stores') +
          ' recorded ' +
          f.orders +
          ' orders for ' +
          money(f.sales) +
          ' in gross sales. ' +
          f.labels +
          ' labels cost ' +
          money(f.spend) +
          '.' +
          (f.fba ? ' ' + f.fba + ' orders are FBA.' : ''),
        'View orders',
        () => go('orders', { channel: c }),
      ]
    }
    if (/(ship|spend|cost|label|postage)/.test(q))
      return [
        money(d.spend) +
          ' across ' +
          d.labels +
          ' merchant labels today, averaging ' +
          money(d.avg) +
          ' per label. ' +
          (d.holds ? 'The held ' + money(d.holds) + ' quote is excluded. ' : '') +
          'FBA fulfillment fees are separate.',
        'See cost breakdown',
        () => open('spend'),
      ]
    return [
      'I can answer questions about this sample day’s orders, labels, packing, trips, supplies, ads and creators. Try one of the examples below.',
    ]
  }
  const [answer, act, fn] = response()
  return (
    <>
      <div className="modal-body stack ask-body">
        <p className="footnote">Guided answers from your demo store · No live account access</p>
        {question ? (
          <div aria-live="polite" className="ask-result">
            <span className="my-question">{question}</span>
            <p>{answer}</p>
            {act && (
              <button className="btn" onClick={fn}>
                {act}
                <I as={IconArrowRight} size={16} />
              </button>
            )}
          </div>
        ) : (
          <h3 className="lead">What would you like to check?</h3>
        )}
        <div className="prompt-list">
          {examples
            .filter((s) => s !== question)
            .map((ex) => (
              <button
                key={ex}
                onClick={() => {
                  ask(ex)
                  setInput('')
                }}
              >
                {ex}
                <I as={IconArrowUpRight} size={16} />
              </button>
            ))}
        </div>
      </div>
      <form
        className="modal-actions"
        onSubmit={(e) => {
          e.preventDefault()
          if (input.trim()) {
            ask(input.trim())
            setInput('')
          }
        }}
      >
        <div className="ask-field">
          <input
            aria-label="Ask about the demo store"
            placeholder="Ask about orders, costs or creators"
            maxLength={300}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button className="icon-button" aria-label="Ask" disabled={!input.trim()}>
            <I as={IconArrowUp} size={20} />
          </button>
        </div>
      </form>
    </>
  )
}
