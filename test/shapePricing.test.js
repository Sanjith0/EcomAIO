import test from 'node:test'
import assert from 'node:assert/strict'
import {
  billingEnvelope,
  boxes,
  buildRates,
  cartonForOrder,
  heldBox,
  initState,
  ratedDimensions,
  sizeBand,
  sizeLimits,
  stats,
  todaysOrders,
  weightFor,
} from '../src/model.js'
import { checkCarton, estimatePacking } from '../src/packing.js'
import { defaults } from '../src/packing/present.js'

test('each service applies exactly one band, only after the longest outside edge crosses a limit', () => {
  assert.deepEqual(sizeLimits, [22, 30, 45])
  for (const [edge, limit, fees] of [
    [22, 0, [0, 0, 0, 0]],
    [22.001, 22, [5, 1.5, 4.5, 6]],
    [30, 22, [5, 1.5, 4.5, 6]],
    [30.001, 30, [10, 8.75, 10, 12]],
    [45, 30, [10, 8.75, 10, 12]],
    [45.001, 45, [18, 18, 18, 20]],
  ]) {
    for (const outside of [
      [edge, 10, 12],
      [12, edge, 10],
      [10, 12, edge],
    ]) {
      fees.forEach((fee, index) =>
        assert.deepEqual(sizeBand({ outside }, index), { edge, limit, fee }),
      )
    }
  }
})

test('a discounted lane adds each label’s full fee after rounding its postage', () => {
  const [fedex] = buildRates(boxes.slice(1), 3, 1)
  assert.equal(fedex.index, 1)
  assert.deepEqual(fedex.billable, [39, 64, 73])
  assert.equal(fedex.oversize, 28.25)
  // 75% lane factor and 17% discount on base charges only.
  assert.equal(fedex.quote, 98.97)
})

test('stepped DIM rounds ordered axes without changing actual size, weight or length fees', () => {
  assert.equal(defaults.stepped, false)
  assert.equal(ratedDimensions(heldBox), heldBox.outside)
  assert.deepEqual(ratedDimensions({ outside: [12, 22, 16] }, true), [22, 16, 12])
  assert.deepEqual(ratedDimensions(heldBox, true), [22, 16, 15])
  assert.deepEqual(billingEnvelope(heldBox), [16, 15, 22])
  assert.deepEqual(billingEnvelope({ outside: [15.375, 24.375, 10.625] }), [16, 26, 12])
  assert.deepEqual(billingEnvelope({ outside: [12, 18, 18] }), [12, 18, 20])
  assert.deepEqual(heldBox.outside, [15.375, 12.375, 20.625])
  const inside = [15, 12, 44.375]
  const normal = checkCarton({ inside }).plan
  const stepped = checkCarton({ inside, stepped: true }).plan
  assert.deepEqual(stepped.cartons, normal.cartons)
  assert.deepEqual(ratedDimensions(stepped.cartons[0], true), [46, 16, 15])
  assert.deepEqual([normal.rate.billable[0], stepped.rate.billable[0]], [62, 80])
  assert.equal(stepped.rate.oversize, 10)
  assert.equal(stepped.postage, 54.9)
  assert.equal(weightFor(heldBox, 30), 61.73)
  assert.deepEqual(buildRates([heldBox], 30, 0, true), buildRates([heldBox], 30))
})

test('stepped billing reprices each layout and can change how three items should split', () => {
  const { plans } = estimatePacking({ stepped: true })
  assert.deepEqual(
    plans.map((p) => [p.rate.index, p.rate.billable, p.postage, p.total]),
    [
      [0, [38], 24.32, 27.36],
      [1, [36], 27.58, 30.73],
      [2, [19, 19], 31.56, 35.7],
      [0, [45], 37.75, 41.01],
    ],
  )
  const normal = estimatePacking({ qty: 3 }).best
  const stepped = estimatePacking({ qty: 3, stepped: true }).best
  assert.deepEqual(
    normal.cartons.map((b) => b.units),
    [2, 1],
  )
  assert.equal(normal.total, 38.07)
  assert.deepEqual(
    stepped.cartons.map((b) => b.inside),
    [[15, 36, 10]],
  )
  assert.equal(stepped.total, 45.9)
})

test('new quote rules leave shipped labels and booked spend on their original rates', () => {
  const orders = todaysOrders(initState())
  const shipped = orders.find((o) => o.id === '10433')
  assert.equal(shipped.stage, 'In transit')
  assert.equal(shipped.cost, 26.05)
  const estimate = buildRates([cartonForOrder(shipped)], 3, shipped.dest).find(
    (r) => r.carrier === shipped.carrier && r.service === shipped.service,
  )
  assert.equal(estimate.quote, 31.05)
  assert.equal(estimate.oversize, 5)
  const { labels, spend, holds } = stats(orders)
  assert.deepEqual([labels, spend, holds], [52, 1028.52, 48.32])
})
