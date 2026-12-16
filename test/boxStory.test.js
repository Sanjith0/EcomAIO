import test from 'node:test'
import assert from 'node:assert/strict'
import { estimatePacking } from '../src/packing.js'
import {
  compareSizes,
  comparisonText,
  defaults,
  orderBy,
  packingQuestion,
  shapeText,
  shortSize,
} from '../src/packing/present.js'
import { heldId, initState, original, round, stats, todaysOrders } from '../src/model.js'
import {
  finishAt,
  inspectors,
  isReserved,
  makeDesk,
  previewIndex,
  pricedAt,
  ratesAt,
  scanTimes,
} from '../src/packing/desk.js'

test('the finder opens the held order by default but never attaches it to a manual estimate', () => {
  assert.equal(makeDesk().orderId, heldId)
  assert.equal(makeDesk({ settings: { ...defaults } }).orderId, null)
  const order = todaysOrders(initState()).find(
    (o) => o.stage === 'To pack' && o.qty === 1 && o.dest !== 0,
  )
  const desk = makeDesk({ order, settings: { qty: 12, dest: 0 }, tab: 'rates' })
  assert.equal(desk.orderId, order.id)
  assert.equal(desk.settings.qty, 1)
  assert.equal(desk.settings.dest, order.dest)
  assert.equal(desk.view, 'rates')
  assert.equal(desk.pickRate, null)
})

test('only a matching reserved carton, order and eligible quote can enter label review', () => {
  const held = todaysOrders(initState()).find((o) => o.id === heldId)
  const { best, plans } = compareSizes(defaults)
  for (const rate of best.rates) assert.equal(isReserved(held, defaults, best, rate), true)
  const settings = { ...defaults, stepped: true }
  const stepped = compareSizes(settings).best
  assert.equal(isReserved(held, settings, stepped, stepped.rate), false)
  for (const plan of plans.slice(1)) {
    assert.equal(isReserved(held, defaults, plan, plan.rate), false)
  }
  for (const change of [
    { lb: 4 },
    { pad: 0.5 },
    { dest: 1 },
    { mode: 'stock' },
    { stack: false },
    { stepped: true },
  ]) {
    assert.equal(isReserved(held, { ...defaults, ...change }, best, best.rate), false)
  }
  for (const order of [null, { ...held, id: 'other' }, { ...held, fba: true }]) {
    assert.equal(isReserved(order, defaults, best, best.rate), false)
  }
  for (const rate of [null, { ...best.rate, eligible: false }, { ...best.rate, quote: 0 }]) {
    assert.equal(isReserved(held, defaults, best, rate), false)
  }
})

test('Liveswarm scans available layouts and returns to the winner for carrier comparison', () => {
  assert.ok(ratesAt < pricedAt && pricedAt < finishAt)
  for (const count of [1, 2, 3, 4]) {
    const agents = inspectors(count)
    assert.equal(agents.length, 4)
    for (const { start, end, clicks, track } of agents) {
      assert.ok(start < end && end <= finishAt)
      assert.ok(clicks.every((t) => start <= t && t <= end))
      assert.ok(track.every(([t], i) => !i || track[i - 1][0] <= t))
      for (const [t, selector] of track) {
        const row = selector.match(/data-row="(\d+)"/)
        if (row) assert.ok(Number(row[1]) < (t < ratesAt ? count : 4))
      }
    }
    for (const [i, t] of scanTimes.slice(0, count).entries()) {
      assert.equal(previewIndex(t, count), count - i - 1)
    }
    for (const t of [null, ratesAt, pricedAt, finishAt]) assert.equal(previewIndex(t, count), 0)
  }
})

test('the held order compares four layouts and sixteen services at its own destination', () => {
  const order = todaysOrders(initState()).find((o) => o.id === heldId)
  const {
    plans,
    best: pair,
    singles: apart,
  } = compareSizes({ ...defaults, qty: order.qty, dest: order.dest })
  assert.equal(order.qty, 2)
  assert.equal(estimatePacking({ qty: 1 }).best.total, 14.22)
  assert.equal(plans.flatMap((p) => p.rates).length, 16)
  assert.equal(pair, plans[0])
  assert.equal(apart, plans[2])
  assert.deepEqual(
    plans.map((p) => [shapeText(p), shortSize(p), p.rate.carrier, p.postage, p.materials, p.total]),
    [
      ['Stacked', '15 × 12 × 20', 'UPS', 19.91, 3.04, 22.95],
      ['Side by side', '15 × 24 × 10', 'FedEx', 23.94, 3.15, 27.09],
      ['Separate boxes', '2 × (15 × 12 × 10)', 'USPS', 24.3, 4.14, 28.44],
      ['End to end', '30 × 12 × 10', 'UPS', 29.91, 3.26, 33.17],
    ],
  )
  assert.deepEqual(
    plans.map((p) => p.cartons.reduce((s, b) => s + b.area, 0)),
    [1440, 1500, 1800, 1560],
  )
  assert.equal(round(apart.total - pair.total), 5.49)
  assert.equal(
    comparisonText(pair.total, apart, pair.total, 2, 'total'),
    'Save $5.49 vs. $28.44 shipped separately.',
  )
  assert.equal(
    comparisonText(pair.postage, apart, pair.postage, 2, 'postage'),
    'Save $4.39 vs. $24.30 shipped separately.',
  )
  assert.equal(
    comparisonText(plans[1].total, apart, pair.total, 2, 'total'),
    '$4.14 above the lowest total.',
  )
})

test('postage ranking favors three stock singles while all-in ranking favors one triple', () => {
  const { plans, best, singles } = compareSizes({ ...defaults, mode: 'stock', qty: 3 })
  const ranked = orderBy(plans, 'postage')
  assert.equal(ranked[0], singles)
  assert.equal(plans[0], best)
  assert.deepEqual([singles.postage, singles.total], [45.51, 53.76])
  assert.deepEqual([best.postage, best.total], [47.06, 52.32])
  assert.equal(
    comparisonText(best.postage, singles, singles.postage, 3, 'postage'),
    '$1.55 above the lowest postage.',
  )
})

test('custom sizes add one comparable choice without double-counting or repricing an existing size', () => {
  const exact = compareSizes(defaults, [15, 12, 20])
  assert.equal(exact.myPlan, exact.best)
  assert.equal(exact.plans.length, 4)
  const stock = compareSizes({ ...defaults, mode: 'stock', qty: 3 }, [32, 16, 16])
  assert.equal(stock.myPlan, stock.best)
  assert.equal(stock.myPlan.materials, 5.26)
  assert.equal(stock.myPlan.total, 52.32)
  const alternate = compareSizes(defaults, [16, 16, 23])
  assert.equal(alternate.plans.length, 5)
  assert.equal(shapeText(alternate.myPlan), 'Your box')
  assert.equal(alternate.myPlan.total, 36.8)
  assert.equal(alternate.best.total, 22.95)
  assert.equal(alternate.singles.total, 28.44)
  const customWins = compareSizes({ ...defaults, mode: 'stock' }, [15, 12, 20])
  assert.equal(customWins.best, customWins.myPlan)
  assert.equal(customWins.singles.total, 35.84)
})

test('a short carton and a missed deadline have different outcomes and neither fabricates a quote', () => {
  const narrow = compareSizes(defaults, [15, 12, 19.99])
  assert.equal(narrow.custom.capacity, 1)
  assert.equal(narrow.custom.plan, null)
  assert.equal(narrow.myPlan, undefined)
  assert.deepEqual(narrow.plans, estimatePacking().plans)
  const late = compareSizes({ ...defaults, days: 1 }, [16, 16, 23])
  assert.equal(late.custom.fits, true)
  assert.equal(late.myPlan.total, null)
  assert.equal(late.best, null)
  assert.equal(late.singles, null)
  assert.equal(
    comparisonText(null, null, null, 2, 'total'),
    'No service meets this delivery limit.',
  )
})

test('comparing alternate boxes never books postage or combines the two savings baselines', () => {
  const state = initState()
  const orders = todaysOrders(state)
  const held = orders.find((o) => o.id === heldId)
  const { best, singles } = compareSizes(defaults)
  const fedex = best.rates.find((r) => r.index === original.index)
  assert.equal(held.cost, fedex.quote)
  assert.equal(round(fedex.quote + best.materials), 51.36)
  assert.equal(round(fedex.quote - best.postage), 28.41)
  assert.equal(round(singles.total - best.total), 5.49)

  const rush = compareSizes({ ...defaults, days: 2 })
  assert.equal(rush.best.rate.index, original.index)
  assert.equal(rush.best.total, 51.36)
  assert.equal(held.stage, 'On hold')
  assert.equal(state.rate, null)
  const before = stats(todaysOrders(state))
  assert.equal(before.holds, 48.32)
  assert.equal(before.spend, 1028.52)
  const after = stats(todaysOrders({ ...state, rate: best.rate.index }))
  assert.equal(after.spend, round(before.spend + best.postage))
  assert.equal(after.holds, 0)
})

test('guided packing answers read the quantity, not the 15 × 12 × 10 item dimensions', () => {
  assert.deepEqual(packingQuestion('Which box for 15 × 12 × 10 in goods, two items?'), {
    qty: 2,
    mode: 'exact',
  })
  assert.deepEqual(packingQuestion('Stock box for 3 coolers?'), { qty: 3, mode: 'stock' })
  assert.deepEqual(packingQuestion('Can one box fit six items?'), { qty: 6, mode: 'exact' })
  assert.deepEqual(packingQuestion('What box for qty 12?'), { qty: 12, mode: 'exact' })
  assert.equal(packingQuestion('Box for 13 items?'), null)
  assert.equal(packingQuestion('How to pack 1.5 items?'), null)
})
