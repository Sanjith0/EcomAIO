import test from 'node:test'
import assert from 'node:assert/strict'
import { item, vol } from '../src/model.js'
import {
  batchQuote,
  makeDesk,
  pricedAt,
  previewIndex,
  ratesAt,
  revealAt,
  strokeProgress,
} from '../src/packing/desk.js'
import { compareSizes, defaults, rateNote } from '../src/packing/present.js'

test('one product volume across the alternatives, independent of padding or box capacity', () => {
  for (const qty of [1, 2, 3, 12]) {
    for (const pad of [0, 0.5]) {
      const { plans } = compareSizes({ ...defaults, qty, pad })
      for (const plan of plans) {
        const volume = plan.cartons.reduce((total, c) => total + vol(item) * c.units, 0)
        assert.equal(volume, qty * 1800)
        assert.equal(plan.volume === volume, !pad)
      }
    }
  }
})

test('only one price is crossed out at a time, most expensive first, while its model is visible', () => {
  for (const rates of [false, true]) {
    for (const count of rates ? [4] : [1, 2, 3, 4]) {
      const seen = new Set()
      const times = Array(count).fill(0)
      const until = rates ? pricedAt : revealAt
      for (let t = rates ? ratesAt : 0; t < until; t += 0.02) {
        let drawing = 0
        for (let index = 0; index < count; index++) {
          const amount = strokeProgress(t, index, count, rates)
          if (amount > 0 && amount < 1) {
            drawing++
            times[index]++
            seen.add(index)
            if (!rates) assert.equal(previewIndex(t, count), index)
          }
        }
        assert.ok(drawing <= 1)
      }
      assert.deepEqual(
        [...seen],
        Array.from({ length: count - 1 }, (_, i) => count - 1 - i),
      )
      assert.equal(strokeProgress(until, 0, count, rates), 0)
      for (const index of seen) {
        assert.ok(times[index] >= 35)
        assert.equal(strokeProgress(until, index, count, rates), 1)
      }
    }
  }
})

test('carrier reasons use the cheapest eligible service, not an assumed rush premium', () => {
  const { best } = compareSizes(defaults)
  assert.deepEqual(
    best.rates.map((r) => rateNote(best, r)),
    [
      '$19.91 postage + $3.04 carton',
      '$2.47 more and one day slower',
      '$2.53 more for the same delivery time',
      '$28.41 more to arrive one day earlier',
    ],
  )
  const rush = compareSizes({ ...defaults, days: 2 }).best
  assert.equal(rateNote(rush, rush.rate), '$48.32 postage + $3.04 carton')
  assert.equal(rateNote(rush, rush.rates[0]), 'Misses the delivery limit')
  const late = compareSizes({ ...defaults, days: 1 }).plans[0]
  assert.ok(late.rates.every((r) => rateNote(late, r) === 'Misses the delivery limit'))
})

test('batch review requires the original layout, full price, default settings and matched service', () => {
  const desk = makeDesk({ settings: defaults })
  const { best, plans } = compareSizes(defaults)
  assert.equal(desk.orderId, null)
  assert.deepEqual(batchQuote(desk, plans, best, best.rate, 3000), {
    before: 33.17,
    after: 22.95,
    saving: 10.22,
    total: 30660,
  })
  assert.equal(batchQuote(desk, plans, best, best.rate, 17).total, 173.74)
  for (const count of [0, -1, 2.5, NaN]) {
    assert.equal(batchQuote(desk, plans, best, best.rate, count), null)
  }
  for (const patch of [{ mine: [15, 12, 20] }, { by: 'postage' }]) {
    assert.equal(batchQuote({ ...desk, ...patch }, plans, best, best.rate, 3000), null)
  }
  for (const patch of [
    { qty: 1 },
    { days: 3 },
    { lb: 4 },
    { dest: 1 },
    { pad: 1 },
    { stack: false },
    { mode: 'stock' },
    { stepped: true },
  ]) {
    const changed = makeDesk({ settings: patch })
    assert.equal(batchQuote(changed, plans, best, best.rate, 3000), null)
  }
  for (const plan of plans.slice(1))
    assert.equal(batchQuote(desk, plans, plan, plan.rate, 3000), null)
  for (const service of best.rates.slice(1))
    assert.equal(batchQuote(desk, plans, best, service, 3000), null)
  const long = plans.at(-1)
  for (const patch of [{ days: 4 }, { index: 2 }]) {
    const mismatch = { ...long, rate: { ...long.rate, ...patch } }
    assert.equal(batchQuote(desk, [best, mismatch], best, best.rate, 3000), null)
  }
})
